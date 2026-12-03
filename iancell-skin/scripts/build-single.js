// 서버 없이 열리는 한 장짜리 파일을 만듭니다: dist/iancell-skin.html (설문 기반 진단만 동작)
const fs = require('node:fs');
const path = require('node:path');
const pub = path.join(__dirname, '..', 'public');
let html = fs.readFileSync(path.join(pub, 'index.html'), 'utf8');
for (const name of ['config.js', 'engine.js']) {
  const code = fs.readFileSync(path.join(pub, name), 'utf8').replace(/<\/script/gi, '<\\/script');
  const tag = `<script src="${name}"></script>`;
  if (!html.includes(tag)) throw new Error(`index.html에 ${tag} 가 없습니다`);
  html = html.replace(tag, () => `<script>\n${code}\n</script>`);
}
const out = path.join(__dirname, '..', 'dist');
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'iancell-skin.html'), html);
// 인쇄가 막힌 뷰어(임베드·공유 페이지)용: 인쇄 버튼을 뺀 판
fs.mkdirSync(path.join(out, 'share'), { recursive: true });
fs.writeFileSync(path.join(out, 'share', 'index.html'), html.replace('window.SKIN_CONFIG = {', 'window.SKIN_CONFIG = {\n  noPrint: true,'));
console.log('dist/iancell-skin.html', (html.length / 1024).toFixed(0) + 'KB');
