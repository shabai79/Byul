const test = require('node:test');
const assert = require('node:assert');
const { analyze } = require('../public/engine.js');

const base = { name: '테스트', age: '30', tight: 2, oil: 0, pore: 0, react: 0, concerns: [], acneFreq: 0, cleanse: 2, exfol: 0, actives: [], spf: 0, moist: 1, sleep: 2, stress: 0, env: [], flags: [] };
const run = (o) => analyze({ ...base, ...o });

test('문제 신호가 없으면 유지 단계', () => {
  const r = run({});
  assert.equal(r.stage.id, 'keep');
  assert.equal(r.type.label, '중성');
  assert.equal(r.checks[0].level, 'ok');
});

test('자주 따갑고 붉으면 진정 단계가 가장 먼저', () => {
  const r = run({ react: 2, concerns: ['redness', 'pigment', 'aging'], main: 'pigment', spf: 2, age: '40' });
  assert.equal(r.stage.id, 'calm');
  assert.ok(r.type.sensitive);
});

test('과한 각질 제거 + 건조는 진정 단계로 보내고 경고를 띄움', () => {
  const r = run({ tight: 0, exfol: 3, concerns: ['dryness'] });
  assert.equal(r.stage.id, 'calm');
  assert.ok(r.checks.some((c) => c.level === 'warn' && c.title.includes('각질')));
});

test('당김만 있으면 수분 단계', () => {
  const r = run({ tight: 0, concerns: ['dryness'] });
  assert.equal(r.stage.id, 'hydrate');
  assert.equal(r.type.base, '건성');
});

test('번들거리고 트러블이 잦으면 트러블 단계, 지성', () => {
  const r = run({ tight: 3, oil: 2, pore: 2, acneFreq: 2, concerns: ['whitehead', 'inflam'], main: 'inflam' });
  assert.equal(r.stage.id, 'acne');
  assert.equal(r.type.base, '지성');
  assert.equal(r.concerns[0].id, 'inflam');
});

test('넓게 계속되는 염증은 피부과 권유', () => {
  assert.ok(run({ acneFreq: 3, concerns: ['inflam'] }).seeDoctor);
  assert.ok(!run({ acneFreq: 1, concerns: ['inflam'] }).seeDoctor);
});

test('색소 고민 + 자외선 차단 없음은 톤 단계', () => {
  const r = run({ concerns: ['pigment', 'dull'], spf: 2 });
  assert.equal(r.stage.id, 'tone');
});

test('40대 탄력 고민은 탄력 단계, 임신 중이면 레티놀 제외', () => {
  const r = run({ age: '40', concerns: ['aging'] });
  assert.equal(r.stage.id, 'firm');
  assert.ok(r.routine.pm.some((x) => x.includes('레티놀(')));
  const p = run({ age: '40', concerns: ['aging'], flags: ['pregnant'], actives: ['retinol'] });
  assert.ok(p.routine.pm.some((x) => x.includes('레티놀 제외')));
  assert.ok(p.checks.some((c) => c.title.includes('임신')));
});

test('점수는 0~100, 빈 입력에도 동작', () => {
  const r = analyze({});
  for (const s of r.scores) assert.ok(s.score >= 0 && s.score <= 100);
  const max = run({ tight: 0, oil: 2, pore: 2, react: 2, acneFreq: 3, exfol: 3, spf: 2, age: '50', sleep: 0, moist: 0,
    concerns: ['whitehead', 'inflam', 'blackhead', 'pore', 'redness', 'sensitive', 'dryness', 'pigment', 'dull', 'aging'],
    actives: ['retinol', 'acid', 'scrub', 'device', 'heavy'], env: ['dryair', 'outdoor', 'mask'], flags: ['procedure'] });
  for (const s of max.scores) assert.ok(s.score <= 100);
  assert.ok(max.concerns.length <= 4);
});
