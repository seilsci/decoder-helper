// 파일 주소의 버전 번호: index.html이 부르는 js·css 주소 끝의 ?v=를 지금 버전(학습 판 수-APP_REV, 화면 js/ui.js의 APP_VER과 같은 값)으로 맞춤
// 언제 썼나: js/ui.js의 APP_REV를 올리거나 모델을 다시 맞춘 뒤(master.sh는 스스로 부름). 2026-12-24 사용자 "디코더 파일 주소에 버전 번호 붙여줘"
//   까닭: 브라우저가 파일마다 따로 10분씩 저장해 둬서, 주소가 늘 같으면 새 버전을 올린 직후 옛 파일과 새 파일이 섞임(rollout.js만 옛것이면 표를 벗어난 수부터 추천이 안 뜸)
// 쓰는 법: node tools/page/ver.js · 맞는지만 보기 node tools/page/ver.js --check        통과 기준: '파일 주소 버전 …' 한 줄, 종료 코드 0(--check에서 다르면 1). 화면 시험(page_fail.js)도 같은 검사를 함
const fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '..', '..'), read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const ver = () => Math.max(...JSON.parse(/const PRIOR_EXPO=(\[[^\]]*\])/.exec(read('js/prior.js'))[1])) + '-' + /const APP_REV='(\d{4})'/.exec(read('js/ui.js'))[1];
const stamp = (html, v) => html.replace(/( (?:src|href)=")(js\/[\w-]+\.js|style\.css)(?:\?[^"]*)?"/g, (_, at, f) => at + f + '?v=' + v + '"');
module.exports = { ver, stamp };
if (require.main === module) {
  const html = read('index.html'), v = ver(), want = stamp(html, v), n = want.split('?v=' + v + '"').length - 1;
  if (html !== want && process.argv.includes('--check')) { console.log('index.html의 파일 주소가 지금 버전(' + v + ')과 다름 → node tools/page/ver.js'); process.exit(1); }
  if (html !== want) fs.writeFileSync(path.join(ROOT, 'index.html'), want);
  console.log('파일 주소 버전 ' + v + ' · ' + n + '개' + (html === want ? '' : ' (고침)'));
}
