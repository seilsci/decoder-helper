// 디코더 화면이 끊김·이상한 저장본·새 판에도 멀쩡한지, 끝난 판이 기록 서버에 제대로 한 번 들어가는지
// 언제 썼나: 2026-12-22 사용자 "빈 값, 잘못된 날짜·금액 … 중간에 끊김, 구글이나 외부 사이트가 응답하지 않을 때". js/ui.js·index.html·apps-script/Code.gs를 고친 뒤
// 쓰는 법: node tools/page/page_fail.js        통과 기준: 끝 줄 '모두 통과', 종료 코드 0 (추천·계산이 시뮬레이션과 같은지는 tools/table/verify/ui_plain.js, 언어는 lang.test.js)
// 기록 서버 = 가짜 시트에 붙인 진짜 Code.gs(tools/test/mock.js). 국가·IP를 알려 주는 곳과 글꼴·통계는 막아 둠. 실제 시트에는 아무것도 안 감
const path = require('path'), fs = require('fs'), { openPage, servers, web, wait, eq, stepOf, runAll } = require('../test/page');
const ROOT = path.join(__dirname, '..', '..'), UI = fs.readFileSync(path.join(ROOT, 'js', 'ui.js'), 'utf8'), REV = /const APP_REV='(\d+)'/.exec(UI)[1];
const known = () => { sessionStorage.setItem('dh_cc', 'KR'); sessionStorage.setItem('dh_ip', '0a1b2c'); if (localStorage.getItem('dh_dev') === null) localStorage.setItem('dh_dev', 'ab12cd'); if (localStorage.getItem('dh_lang') === null) localStorage.setItem('dh_lang', 'ko'); };
const open = async (W, o) => { const srv = servers({ dc: { data: [], log: [], prior: [] } }), P = await openPage(srv, Object.assign({ url: W.url, block: true, init: known, now: Date.now(), flow: true }, o)); P.srv = srv.dc; P.rows = n => srv.dc.__sheets[n].filter(r => r && r.length); return P; };
const X = [10, 31], T = [2, 15, 33];   // ✕ 두 칸 · 당첨 세 칸
const calm = p => p.waitForFunction(() => !S.busy);
// 추천대로 한 수. 다 찾았으면 true
async function move(p, t) {
  await calm(p); const st = await p.evaluate(() => ({ done: found().length >= 3, q: pend()[0], rec: S.rec })); if (st.done) return true;
  if (st.q !== undefined) { const on = await p.evaluate(a => NB[a.q].some(j => a.t.includes(j) && !found().includes(j)), { q: st.q, t }); await p.click(on ? '[data-a="Q:h"]' : '[data-a="Q:b"]'); return false; }
  if (st.rec === null || st.rec < 0) throw new Error('추천이 없음'); await tapAs(p, st.rec, t); return false;
}
async function tapAs(p, i, t) { const k = await p.evaluate(a => a.t.includes(a.i) ? 'f' : NB[a.i].some(j => a.t.includes(j) && !found().includes(j)) ? 'h' : 'b', { i, t }); await p.click(`polygon[data-i="${i}"]`); if (await p.evaluate(() => S.sel != null)) await p.click(`#msg button[data-a="${k}"]`); }
const begin = async (p, x) => { for (const i of x || X) await p.click(`polygon[data-i="${i}"]`); await p.click('[data-a="hint"]'); };
const LATE = new Map(), older = (p, sec) => { LATE.set(p, (LATE.get(p) || 0) + sec); return p.clock.setSystemTime(new Date(Date.now() + LATE.get(p) * 1000)); };   // 화면 시계를 sec초 앞으로
async function game(p, o) { o = Object.assign({ sec: 40, t: T }, o); await begin(p, o.x); await calm(p); await older(p, o.sec); while (!await move(p, o.t)); }
const line = (x, t) => { const lab = i => { const w = [8, 9, 8, 9, 8]; let r = 0; while (i >= w[r]) i -= w[r++]; return (r + 1) + '-' + (i + 1); }, s = a => a.slice().sort((p, q) => p - q).map(lab).join(' '); return 'x : ' + s(x) + ' y : ' + s(t); };
const sent = (P, n) => wait(P.p, () => true).then(async () => { for (let i = 0; i < 80 && P.by.dc.length < n; i++) await P.p.waitForTimeout(50); return P.by.dc.length >= n; });

runAll([
  async log => {   // 기록
    const W = await web(ROOT), P = await open(W), { p } = P, step = stepOf(log, P);
    await step('기록: 추천대로 끝낸 판이 한 줄로 들어감(칸 차례·값)', async () => {
      await game(p); if (!await sent(P, 1)) return '안 보냄'; eq(P.rows('data').map(r => r[0]), [line(X, T)], '판 탭');
      const r = P.rows('log')[0], ui = await p.evaluate(() => ({ n: clicks(), foot: cn.textContent, ver: APP_VER, tz: tzOf() })); eq(P.rows('log').length, 1, 'log 줄 수');
      eq([r[1], r[2], r[3], r[4], r[6], r[7], r[8], r[9], r[10], r[11]], [line(X, T), ui.n, ui.n, 'KR', 'ab12cd', '0a1b2c', ui.ver, ui.tz, '한국어', 'ok'], '기보·몇 번·추천대로·국가·기기·IP·버전·시간대·언어·상태'); if (!(r[5] >= 40 && r[5] < 60)) return '초 ' + r[5]; if (!ui.foot.includes(String(ui.n))) return '아래 글 ' + ui.foot;
    });
    await step('기록: 끝난 뒤 눌러도 다시 안 보냄', async () => { await p.click('polygon[data-i="0"]'); await p.click('[data-a="lang"]'); await p.click('#ov', { position: { x: 5, y: 5 } }); await p.waitForTimeout(300); eq(P.by.dc.length, 1, '보낸 수'); });
    await step('기록: 추천과 다르게 누른 판은 누른 수와 추천대로 수가 따로', async () => {
      await p.click('[data-a="reset"]'); await begin(p); await calm(p); await older(p, 40); for (const i of [0, 41, 20, 5, 36]) { if (await p.evaluate(a => state(a) === 'c', i)) await tapAs(p, i, T); await calm(p); while (await p.evaluate(() => pend().length)) await move(p, T); await calm(p); } while (!await move(p, T));
      if (!await sent(P, 2)) return '안 보냄'; const r = P.rows('log')[1], n = await p.evaluate(() => clicks()); eq([r[2], r[3], r[11]], [n, P.rows('log')[0][3], 'dup'], '누른 수·추천대로 수·상태(같은 기보 1분 안)'); if (!(n > r[3])) return '누른 수 ' + n + ' 추천대로 ' + r[3];
    });
    await step('기록: 10초 안에 끝낸 판은 나중에 눌러도 안 보냄', async () => { await p.click('[data-a="reset"]'); await game(p, { sec: 0, t: [1, 14, 35] }); await p.waitForTimeout(200); eq(P.by.dc.length, 2, '끝난 때 보낸 수'); await older(p, 30); await p.click('polygon[data-i="5"]'); await p.waitForTimeout(400); eq(P.by.dc.length, 2, '나중에 눌렀을 때'); });
    await P.b.close(); W.close();
  },
  async log => {   // 기록이 끊김 · 국가를 못 받음
    const cut = { '*': 'cut' }, W = await web(ROOT), P = await open(W, { cut, init: () => { localStorage.setItem('dh_lang', 'en'); } }), { p } = P, step = stepOf(log, P);
    await step('끊김: 기록을 못 보내도 화면은 그대로, 국가를 못 받으면 빈 칸으로', async () => { await game(p); if (!await sent(P, 1)) return '안 보냄'; await p.waitForTimeout(300); eq(await p.evaluate(() => [S.busy, found().length]), [false, 3], '화면'); });
    await step('끊김: 통신이 돌아오면 다음 판은 기록됨', async () => { delete cut['*']; await p.click('[data-a="reset"]'); await game(p, { t: [1, 14, 35] }); if (!await sent(P, 2)) return '안 보냄'; eq(P.rows('log').map(r => [r[1], r[4], r[7], r[11]]), [[line(X, [1, 14, 35]), '', '', 'ok']], '기보·국가·IP·상태'); });
    await P.b.close(); W.close();
  },
  async log => {   // 이어하기(저장본)
    const W = await web(ROOT), P = await open(W), { p } = P, step = stepOf(log, P), snap = () => p.evaluate(() => JSON.stringify([S.mode, [...S.xs], S.obs.map(o => [o.i, o.k, o.h, o.F]), S.n0, clicks(), found()]));
    await step('이어하기: 중간에 새로고침해도 그대로, 되돌리기도 됨', async () => {
      await begin(p); for (let i = 0; i < 4; i++) await move(p, T); await calm(p); const a = await snap(), n = await p.evaluate(() => S.obs.length); await p.reload(); await calm(p); eq(await snap(), a, '새로고침 뒤');
      while (await p.evaluate(() => S.obs.length > S.n0)) { await p.click('[data-a="undo"]'); await calm(p); } if (!(n > 0)) return '둔 수가 없음'; eq(await p.evaluate(() => S.mode), 'play', '되돌린 뒤');
    });
    await step('이어하기: 깨진 저장본이면 새로 시작(멈추거나 오류 없이)', async () => {
      while (!(await p.evaluate(() => S.obs.length > 4))) await move(p, T); await calm(p); const good = JSON.parse(await p.evaluate(() => { saveGame(); return localStorage.getItem('dh_game'); })), bad = [];
      const bend = (o, path) => { for (const k of Object.keys(o)) { for (const v of [null, -1, 42, 1.5, '글', [], {}, [99], undefined]) { const c = JSON.parse(JSON.stringify(good)); let q = c; path.forEach(z => { q = q[z]; }); if (v === undefined) delete q[k]; else q[k] = v; bad.push(JSON.stringify(c)); } if (o[k] && typeof o[k] === 'object' && path.length < 3) bend(o[k], path.concat(k)); } };
      bend(good, []); bad.push('', '{', 'null', '[]', '1', '"x"', '{"v":2}', '{"v":1,"m":"setup"}', JSON.stringify({ v: 1, m: 'setup', x: [1, 2, 3, 4], h: [], b: [], f: [1, 2, 3, 4] }));
      const r = await p.evaluate(async list => { const out = [], E = console.error; console.error = () => { }; for (const s of list) { try { localStorage.setItem('dh_game', s); const l = S.lang; init(); S.lang = l; boot(); for (let i = 0; i < 400 && S.busy; i++) await new Promise(z => setTimeout(z, 10)); const at = i => Number.isInteger(i) && i >= 0 && i < 42; if (S.busy) out.push('멈춤 ' + s); else if (![...S.xs, ...S.hs, ...S.bs, ...S.fs, ...S.obs.map(o => o.i)].every(at) || S.fs.size > 3 || S.obs.some(o => o.fo && !S.obs.includes(o.fo) || o.k === 't' && !S.obs.includes(o.r) || o.k !== 't' && !(o.F && o.F.every(at)))) out.push('틀린 판을 이어 감 ← ' + s.slice(0, 300)); else { S.cl = S.cl || []; render(); analyze(); if (S.mode === 'play' && S.obs.length > S.n0) undoObs(); render(); } } catch (e) { out.push(String(e).slice(0, 80) + ' ← ' + s.slice(0, 300)); } if (out.length > 3) break; } console.error = E; return out; }, bad);
      if (r.length) return r.length + '가지(전체 ' + bad.length + '): ' + r.slice(0, 3).join(' | ');
    });
    await P.b.close(); W.close();
  },
  async log => {   // 기기 저장이 막힌 브라우저
    const W = await web(ROOT), P = await open(W, { init: () => { ['localStorage', 'sessionStorage'].forEach(k => Object.defineProperty(window, k, { get() { throw new DOMException('막힘', 'SecurityError'); } })); } }), { p } = P, step = stepOf(log, P);
    await step('저장이 막힌 브라우저: 한 판을 끝내고 기록까지', async () => { await game(p); if (!await sent(P, 1)) return '안 보냄'; const r = P.rows('log')[0]; eq([r[1], r[6], r[11]], [line(X, T), '', 'ok'], '기보·기기·상태'); });
    await P.b.close(); W.close();
  },
  async log => {   // 새 판
    const W = await web(ROOT), P = await open(W, { init: () => { sessionStorage.setItem('dh_cc', 'KR'); sessionStorage.setItem('dh_ip', '0a1b2c'); window.__born = Math.random(); } }), { p } = P, step = stepOf(log, P), born = () => p.evaluate(() => window.__born), next = UI.replace("APP_REV='" + REV + "'", "APP_REV='9999'");
    await step('새 판: 판 도중에는 안 바꾸고, 끝나면 기록을 보낸 뒤 바꿈(한 번만)', async () => {
      await begin(p); await move(p, T); await calm(p); const a = await born(); W.bad['js/ui.js'] = '<html>구글 오류'; await p.evaluate(() => updCheck()); eq(await p.evaluate(() => updTarget), null, '오류 쪽이면'); W.bad['js/ui.js'] = next; await p.evaluate(() => updCheck()); await p.waitForTimeout(1800); eq(await born(), a, '판 도중');
      await older(p, 40); while (!await move(p, T)); if (!await wait(p, b => window.__born !== b, a, 8000)) return '끝나도 안 바뀜'; eq(P.rows('data').map(r => r[0]), [line(X, T)], '바뀌기 전에 보낸 기록'); await p.waitForFunction(() => typeof S !== 'undefined' && S); eq(await p.evaluate(() => S.mode), 'setup', '바뀐 뒤');
      const c = await born(); await p.waitForTimeout(300); await p.route(/js\/ui\.js\?t=/, r => r.fulfill({ contentType: 'text/javascript', body: UI.replace("APP_REV='" + REV + "'", "APP_REV='7777'") }));   // 서버에는 새 판인데 받은 파일은 아직 옛것일 때(반영이 늦음)
      await p.evaluate(() => { updCheck(); }); if (!await wait(p, x => window.__born !== x && typeof updCheck === 'function', c, 5000)) return '두 번째 새 판에 안 바뀜'; const d = await born(); await p.waitForTimeout(300); await p.evaluate(() => { updCheck(); }); await p.waitForTimeout(1500); eq(await born(), d, '같은 판으로 또 새로고침');
    });
    await P.b.close(); W.close();
  },
  async log => {   // 새 판 + 국가를 늦게 받을 때도 기록이 먼저
    const W = await web(ROOT), P = await open(W, { block: false, init: () => { window.__born = Math.random(); } }), { p } = P, step = stepOf(log, P); await p.route(/country\.is|ipwho|1\.1\.1\.1|ipify|umami|googleapis|gstatic/, () => { });
    await step('새 판: 국가를 기다리는 동안에도 기록을 보낸 뒤에 새로고침', async () => {
      await begin(p); await move(p, T); await calm(p); const a = await p.evaluate(() => window.__born); W.bad['js/ui.js'] = UI.replace("APP_REV='" + REV + "'", "APP_REV='9999'"); await p.evaluate(() => updCheck()); await older(p, 40); while (!await move(p, T)); if (!await wait(p, b => window.__born !== b, a, 9000)) return '안 바뀜'; eq(P.rows('data').map(r => r[0]), [line(X, T)], '바뀌기 전에 보낸 기록');
    });
    await P.b.close(); W.close();
  },
  async log => {   // 화면 파일을 못 받음 → 빈 화면·까닭 모를 먹통 대신 무엇을 못 받았는지
    for (const [f, how] of [['js/lang.js', 404], ['js/tables.js', 0], ['js/algorithm.js', 404], ['js/rollout.js', 404], ['js/prior.js', 0], ['js/ui.js', 0], ['js/lang2.js', 404]]) {
      const W = await web(ROOT, { [f]: how }), P = await open(W), { p } = P; await wait(p, () => document.getElementById('scrErr'), null, f === 'js/lang2.js' ? 2500 : 4000); P.errs.length = 0;
      await stepOf(log, P)('파일 못 받음: ' + f + (f === 'js/lang2.js' ? '(추가 언어 — 없어도 됨)이면 상자 없이 그대로' : ' → 상자에 까닭'), async () => { const t = await p.evaluate(() => (document.getElementById('scrErr') || {}).textContent || ''); if (f === 'js/lang2.js' ? t : !t.startsWith('화면 파일을 못 받았어요: ' + f.slice(3) + '새로고침')) return '상자: ' + t; });
      await P.b.close(); W.close();
    }
  }
]);
