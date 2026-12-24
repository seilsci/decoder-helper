// 화면 시험(verify/README 3번): 실제 화면(index.html)에서 모의 판(simx.js C, 씨앗 0부터)을 추천대로 눌러, 클릭 수가 시뮬레이션과 같은지·화면 오류가 없는지 봄. 화면 코드(js/·index.html)를 고친 뒤 매번(훅이 저절로)
// 언제: 화면이나 추천을 고친 뒤(훅이 저절로) · 쓰는 법: 아래 · 통과 기준: matchSim 25·errs []
// 사용: node tools/table/verify/ui_plain.js [판 수=25] → 끝 줄 matchSim 25, errs [] 이고 종료 코드 0이면 통과. 모의 판은 여기서 simx.js를 불러 만듦
//   판끼리 이어지지 않아 화면 3개를 띄워 나눠 누름. 폰에서 기다리는 시간(firstMoveWaitMs·maxWaitMs)을 재려면 JOBS=1 RATE=4(화면 하나, CPU 4배 느리게)
// 누르기는 화면 안에서 함(25판 25초 → 3초). 진짜 마우스로 누르는 것·판 기록 보내기는 tools/page/page_fail.js. 바깥으로는 아무것도 안 나감(2026-12-22 시험 23판이 진짜 기록 시트에 들어간 뒤로)
const path = require('path'), { execFile } = require('child_process'), { openPage, web, end } = require('../../test/page'), play = require('../../page/play'), ROOT = path.join(__dirname, '../../..');
const games = +process.argv[2] || 25, JOBS = Math.min(games, +process.env.JOBS || 3), RATE = +process.env.RATE || 1;
const sim = (from, n) => new Promise((z, bad) => execFile(process.execPath, [path.join(__dirname, 'simx.js'), 'C', from, n], { env: Object.assign({}, process.env, { PLAY: 1 }), maxBuffer: 1e8 }, (e, out) => e ? bad(e) : z(JSON.parse(out))));   // {res 클릭 수, play [✕ 칸들, 당첨 칸들]}
(async () => {
  const W = await web(ROOT), half = games >> 1, pages = Array.from({ length: JOBS }, () => openPage({}, { url: W.url, store: { dh_lang: 'ko' } })), S = await Promise.all([sim(0, half), sim(half, games - half)]);
  const want = S.flatMap(s => s.res), list = S.flatMap(s => s.play), ui = [], errs = []; let next = 0, first = 0, most = 0;
  await Promise.all(pages.map(async P => {
    P = await P; if (RATE > 1) await (await P.c.newCDPSession(P.p)).send('Emulation.setCPUThrottlingRate', { rate: RATE });
    for (let g; (g = next++) < games;) try { const r = await P.p.evaluate(play, list[g]); ui[g] = r[0]; first = Math.max(first, r[1]); most = Math.max(most, r[2]); } catch (e) { errs.push(g + '번째 판: ' + e.message.split('\n')[0]); }
    errs.push(...P.errs, ...P.said.filter(t => !/net::ERR_|Failed to load resource/.test(t)));
  }));
  const match = want.filter((n, g) => n === ui[g]).length;
  console.log(JSON.stringify({ games, matchSim: match, ui: ui.join(), sim: want.join(), firstMoveWaitMs: Math.round(first), maxWaitMs: Math.round(most), errs: errs.slice(0, 5) })); await end(match === games && !errs.length ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
