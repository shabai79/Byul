// 이안셀 피부진단 서버
// - public/ 정적 파일 제공
// - POST /api/analyze : 정면 사진 + 설문 요약을 Claude에 보내 눈에 보이는 상태 소견을 받음 (사진은 저장하지 않음)
// - POST /api/lead    : 동의한 사람의 상담 연락처를 data/leads.jsonl 에 기록
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const Anthropic = require('@anthropic-ai/sdk');
const { CONCERNS } = require('./public/engine.js');
const CONCERN_LABEL = new Map(CONCERNS.map((c) => [c.id, c.label]));

const PORT = Number(process.env.PORT) || 3100;
const PUBLIC_DIR = path.join(__dirname, 'public');
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const MODEL = process.env.SKIN_MODEL || 'claude-opus-5-5';
const DAILY_LIMIT = Number(process.env.DAILY_LIMIT) || 5; // IP당 하루 사진 분석 횟수
const MAX_BODY = 6 * 1024 * 1024;

const AI_ENABLED = Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);
const client = AI_ENABLED ? new Anthropic() : null;

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };

const SYSTEM = `당신은 화장품 브랜드 이안셀의 피부 상담을 돕는 보조자입니다.
고객이 올린 정면 얼굴 사진에서 눈에 보이는 피부 상태만 부위별로 살펴보고, 설문 요약과 함께 참고 소견을 씁니다.

지켜야 할 것:
- 의료적 진단을 내리지 않습니다. 질환명을 단정하지 말고 "~처럼 보여요" 수준으로 눈에 보이는 상태만 적습니다.
- 사진으로 알 수 없는 것(수분도, 유분량 같은 수치, 피부 속 상태)은 추측하지 않습니다.
- 피부 상태 외의 것(인물이 누구인지, 나이·성별·인종 추정, 외모 평가)은 언급하지 않습니다.
- 얼굴이 아니거나, 너무 어둡거나 흐리거나, 얼굴이 아주 작게 찍혀 피부를 볼 수 없으면 photo_ok를 false로 하고 photo_issue에 이유와 다시 찍는 요령을 한 문장으로 적습니다. 이때 observations는 빈 배열입니다.
- 넓은 범위의 심한 염증, 진물, 상처처럼 전문의 진료가 필요해 보이는 상태가 보일 때만 see_doctor를 true로 합니다.
- observations는 2~5개, 부위(area)는 "이마", "볼", "코", "턱·입가", "눈가", "전체" 중에서 고르고, finding은 한두 문장의 부드러운 해요체로 씁니다.
- summary는 사진 소견과 설문 요약이 어떻게 맞닿는지 두 문장 이내로 씁니다. 설문으로 정해진 관리 단계를 바꾸라고 하지 않습니다.
- 특정 제품을 추천하지 않습니다.`;

const SCHEMA = {
  type: 'object',
  properties: {
    photo_ok: { type: 'boolean' },
    photo_issue: { type: 'string' },
    summary: { type: 'string' },
    observations: {
      type: 'array',
      items: {
        type: 'object',
        properties: { area: { type: 'string' }, finding: { type: 'string' } },
        required: ['area', 'finding'],
        additionalProperties: false,
      },
    },
    see_doctor: { type: 'boolean' },
  },
  required: ['photo_ok', 'photo_issue', 'summary', 'observations', 'see_doctor'],
  additionalProperties: false,
};

function send(res, status, body) {
  const json = JSON.stringify(body);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(json);
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > MAX_BODY) { reject(Object.assign(new Error('too large'), { status: 413 })); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => {
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')); }
      catch (_) { reject(Object.assign(new Error('bad json'), { status: 400 })); }
    });
    req.on('error', reject);
  });
}

// IP당 하루 횟수 제한 (메모리 보관, 재시작하면 초기화)
const usage = new Map();
function allow(ip) {
  const day = new Date().toISOString().slice(0, 10);
  const cur = usage.get(ip);
  if (!cur || cur.day !== day) { usage.set(ip, { day, n: 1 }); return true; }
  if (cur.n >= DAILY_LIMIT) return false;
  cur.n++;
  return true;
}
function clientIp(req) {
  const fwd = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  return fwd || req.socket.remoteAddress || 'unknown';
}

const text = (v, max) => String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').slice(0, max);

function surveyText(body) {
  const a = body.answers || {};
  const s = body.summary || {};
  const scores = Array.isArray(s.scores) ? s.scores.slice(0, 6).map((x) => `${text(x.label, 12)} ${Number(x.score) || 0}`).join(', ') : '';
  return [
    `연령대: ${text(a.age, 4)}대`,
    `설문 기반 피부 타입: ${text(s.type, 30)}`,
    `설문 기반 관리 단계: ${text(s.stage, 20)}`,
    `항목별 관리 필요도(0~100): ${scores}`,
    `고른 고민: ${(Array.isArray(a.concerns) ? a.concerns : []).map((x) => CONCERN_LABEL.get(x)).filter(Boolean).join(', ') || '없음'}`,
  ].join('\n');
}

async function analyze(body) {
  const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(String(body.photo || ''));
  if (!m) throw Object.assign(new Error('사진 형식을 읽을 수 없어요.'), { status: 400 });

  const response = await client.beta.messages.create({
    model: MODEL,
    max_tokens: 16000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    system: SYSTEM,
    output_config: { format: { type: 'json_schema', schema: SCHEMA } },
    messages: [{
      role: 'user',
      content: [
        { type: 'image', source: { type: 'base64', media_type: m[1], data: m[2] } },
        { type: 'text', text: `아래는 이 고객의 설문 요약입니다. 사진에서 보이는 피부 상태를 살펴봐 주세요.\n\n${surveyText(body)}` },
      ],
    }],
  });

  if (response.stop_reason === 'refusal') throw Object.assign(new Error('이 사진은 분석할 수 없어요.'), { status: 422 });
  if (response.stop_reason === 'max_tokens') throw Object.assign(new Error('분석이 중간에 끊겼어요. 다시 시도해 주세요.'), { status: 502 });
  const block = response.content.find((b) => b.type === 'text');
  if (!block) throw Object.assign(new Error('분석 결과를 받지 못했어요.'), { status: 502 });
  const out = JSON.parse(block.text);
  return {
    photo_ok: out.photo_ok !== false,
    photo_issue: text(out.photo_issue, 200),
    summary: text(out.summary, 400),
    observations: (Array.isArray(out.observations) ? out.observations : []).slice(0, 5)
      .map((o) => ({ area: text(o.area, 12), finding: text(o.finding, 240) })),
    see_doctor: out.see_doctor === true,
  };
}

function saveLead(body) {
  if (body.consent !== true) throw Object.assign(new Error('동의가 필요해요.'), { status: 400 });
  const contact = text(body.contact, 20).trim();
  if (!/^[0-9+\-\s]{9,20}$/.test(contact)) throw Object.assign(new Error('연락처 형식이 올바르지 않아요.'), { status: 400 });
  const row = {
    at: new Date().toISOString(), name: text(body.name, 20), age: text(body.age, 4), contact,
    stage: text(body.stage, 20), type: text(body.type, 30), consent: true,
  };
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.appendFileSync(path.join(DATA_DIR, 'leads.jsonl'), JSON.stringify(row) + '\n', { mode: 0o600 });
}

function serveStatic(req, res, pathname) {
  let rel;
  try { rel = decodeURIComponent(pathname); } catch (_) { res.writeHead(400); res.end(); return; }
  if (rel === '/') rel = '/index.html';
  const file = path.join(PUBLIC_DIR, rel);
  if (!file.startsWith(PUBLIC_DIR + path.sep)) { res.writeHead(403); res.end(); return; }
  fs.readFile(file, (err, buf) => {
    if (err) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('찾을 수 없는 페이지예요.'); return; }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(buf);
  });
}

const server = http.createServer(async (req, res) => {
  const { pathname } = new URL(req.url, 'http://localhost');
  try {
    if (req.method === 'GET' && pathname === '/api/status') return send(res, 200, { server: true, ai: AI_ENABLED });
    if (req.method === 'POST' && pathname === '/api/analyze') {
      if (!AI_ENABLED) return send(res, 503, { error: '사진 분석이 아직 연결되지 않았어요.' });
      const body = await readJson(req);
      if (!allow(clientIp(req))) return send(res, 429, { error: '사진 분석은 하루 이용 횟수가 정해져 있어요. 내일 다시 이용해 주세요.' });
      return send(res, 200, await analyze(body));
    }
    if (req.method === 'POST' && pathname === '/api/lead') {
      saveLead(await readJson(req));
      return send(res, 200, { ok: true });
    }
    if (req.method === 'GET' || req.method === 'HEAD') return serveStatic(req, res, pathname);
    res.writeHead(405); res.end();
  } catch (err) {
    if (err.status && err.status < 500 && !(err instanceof Anthropic.APIError)) return send(res, err.status, { error: err.message });
    if (err instanceof Anthropic.RateLimitError) return send(res, 503, { error: '지금 이용이 많아요. 잠시 후 다시 시도해 주세요.' });
    if (err instanceof Anthropic.AuthenticationError) { console.error('API 키를 확인하세요:', err.message); return send(res, 503, { error: '사진 분석이 아직 연결되지 않았어요.' }); }
    console.error(err instanceof Anthropic.APIError ? `Claude API 오류 ${err.status}: ${err.message}` : err);
    send(res, err.status === 502 ? 502 : 500, { error: err.status === 502 ? err.message : '사진 분석에 실패했어요. 잠시 후 다시 시도해 주세요.' });
  }
});

if (require.main === module) {
  server.listen(PORT, () => {
    console.log(`이안셀 피부진단: http://localhost:${PORT}  (사진 AI 분석 ${AI_ENABLED ? '켜짐' : '꺼짐 — ANTHROPIC_API_KEY 없음'})`);
  });
}

module.exports = { server };
