// 디코더 화면 시험: 끝난 판이 기록 서버에 제대로 한 번 들어가는지, 끊김·이상한 저장본·새 판·못 받은 파일에도 멀쩡한지, 언어 시작·언어 창(추가 언어 lang2.js는 뒤에서 받음)
// 언제 썼나: 2026-12-22 사용자 "빈 값, 잘못된 날짜·금액 … 중간에 끊김, 구글이나 외부 사이트가 응답하지 않을 때". js/·index.html·apps-script/Code.gs를 고친 뒤(훅이 저절로)
// 쓰는 법: node tools/page/page_fail.js        통과 기준: 끝 줄 '모두 통과', 종료 코드 0 (추천·계산이 시뮬레이션과 같은지는 tools/table/verify/ui_plain.js). 언어 글은 L에서 읽어 견주므로 번역을 고쳐도 안 깨짐
// 기록 서버 = 가짜 시트에 붙인 진짜 Code.gs(tools/test/mock.js). 국가·IP를 알려 주는 곳과 글꼴·통계는 막아 둠. 실제 시트에는 아무것도 안 감
const path = require('path'), fs = require('fs'), { openPage, servers, web, wait, eq, stepOf, runAll, nap } = require('../test/page'), play = require('./play'), { ver, stamp } = require('./ver');
const ROOT = path.join(__dirname, '..', '..'), UI = fs.readFileSync(path.join(ROOT, 'js', 'ui.js'), 'utf8'), HTML = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8'), VER = ver();   // VER = 지금 버전(1107-0008 꼴)
const at = r => VER.replace(/\d+$/, r), html = r => stamp(HTML, at(r)), ui = r => UI.replace("APP_REV='" + VER.slice(-4) + "'", "APP_REV='" + r + "'"), newer = (W, r) => { W.bad['index.html'] = html(r); W.bad['js/ui.js'] = ui(r); };   // 서버에 r번 버전이 올라온 것처럼
const known = () => { sessionStorage.setItem('dh_cc', 'KR'); sessionStorage.setItem('dh_ip', '0a1b2c'); if (localStorage.getItem('dh_dev') === null) localStorage.setItem('dh_dev', 'ab12cd'); if (localStorage.getItem('dh_lang') === null) localStorage.setItem('dh_lang', 'ko'); };
const open = async (W, o) => { const srv = servers({ dc: { data: [], log: [], prior: [] } }), P = await openPage(srv, Object.assign({ url: W.url, init: known, now: Date.now(), flow: true }, o)); P.srv = srv.dc; P.rows = n => srv.dc.__sheets[n].filter(r => r && r.length); return P; };
const X = [10, 31], T = [2, 15, 33];   // ✕ 두 칸 · 당첨 세 칸
const calm = p => p.waitForFunction(() => !S.busy);
// 추천대로 한 수. 다 찾았으면 true
async function move(p, t) {
  await calm(p); const st = await p.evaluate(() => ({ done: found().length >= 3, q: pend()[0], rec: S.rec })); if (st.done) return true;
  if (st.q !== undefined) { const on = await p.evaluate(a => NB[a.q].some(j => a.t.includes(j) && !found().includes(j)), { q: st.q, t }); await p.click(on ? '[data-a="Q:h"]' : '[data-a="Q:b"]'); return false; }
  if (st.rec === null || st.rec < 0) throw new Error('추천이 없음'); await tapAs(p, st.rec, t); return false;
}
async function tapAs(p, i, t) { const k = await p.evaluate(a => a.t.includes(a.i) ? 'f' : NB[a.i].some(j => a.t.includes(j) && !found().includes(j)) ? 'h' : 'b', { i, t }); await p.click(`polygon[data-i="${i}"]`); if (await p.evaluate(() => S.sel != null)) await p.click(`#msg button[data-a="${k}"]`); }
const begin = async p => { for (const i of X) await p.click(`polygon[data-i="${i}"]`); await p.click('[data-a="hint"]'); };
const LATE = new Map(), older = (p, sec) => { LATE.set(p, (LATE.get(p) || 0) + sec); return p.clock.setSystemTime(new Date(Date.now() + LATE.get(p) * 1000)); };   // 화면 시계를 sec초 앞으로
const start = (p, n) => p.evaluate(play, [X, T, n]), rest = (p, t) => p.evaluate(play, [null, t || T]);   // 새 판을 n수까지 · 하던 판을 끝까지
async function game(p, o) { o = Object.assign({ sec: 40, t: T }, o); await p.evaluate(play, [X, o.t, 0]); await older(p, o.sec); await rest(p, o.t); }   // 새 판을 sec초 동안 추천대로
const line = (x, t) => { const lab = i => { const w = [8, 9, 8, 9, 8]; let r = 0; while (i >= w[r]) i -= w[r++]; return (r + 1) + '-' + (i + 1); }, s = a => a.slice().sort((p, q) => p - q).map(lab).join(' '); return 'x : ' + s(x) + ' y : ' + s(t); };
const until = async f => { for (let i = 0; i < 160 && !f(); i++) await nap(25); return f(); }, sent = async (P, n) => { const ok = await until(() => P.by.dc.length >= n); await P.idle(); return ok; };   // n번째 기록을 보내고 서버가 다 적을 때까지

runAll([
  async log => {   // 기록
    const W = await web(ROOT), P = await open(W), { p } = P, step = stepOf(log, P);
    await step('기록: 추천대로 끝낸 판이 한 줄로 들어감(칸 차례·값)', async () => {
      await begin(p); await calm(p); await older(p, 40); while (!await move(p, T)); if (!await sent(P, 1)) return '안 보냄'; eq(P.rows('data').map(r => r[0]), [line(X, T)], '판 탭');
      const r = P.rows('log')[0], ui = await p.evaluate(() => ({ n: clicks(), foot: cn.textContent, ver: APP_VER, tz: tzOf() })); eq(P.rows('log').length, 1, 'log 줄 수');
      eq([r[1], r[2], r[3], r[4], r[6], r[7], r[8], r[9], r[10], r[11]], [line(X, T), ui.n, ui.n, 'KR', 'ab12cd', '0a1b2c', ui.ver, ui.tz, '한국어', 'ok'], '기보·몇 번·추천대로·국가·기기·IP·버전·시간대·언어·상태'); if (!(r[5] >= 40 && r[5] < 60)) return '초 ' + r[5]; if (!ui.foot.includes(String(ui.n))) return '아래 글 ' + ui.foot;
    });
    await step('기록: 끝난 뒤 눌러도 다시 안 보냄', async () => { await p.click('polygon[data-i="0"]'); await p.click('[data-a="lang"]'); await p.click('#ov', { position: { x: 5, y: 5 } }); await P.idle(); eq(P.by.dc.length, 1, '보낸 수'); });
    await step('기록: 추천과 다르게 누른 판은 누른 수와 추천대로 수가 따로', async () => {
      await p.click('[data-a="reset"]'); await begin(p); await calm(p); await older(p, 40); for (const i of [0, 41, 20, 5, 36]) { if (await p.evaluate(a => state(a) === 'c', i)) await tapAs(p, i, T); await calm(p); while (await p.evaluate(() => pend().length)) await move(p, T); await calm(p); } await rest(p);
      if (!await sent(P, 2)) return '안 보냄'; const r = P.rows('log')[1], n = await p.evaluate(() => clicks()); eq([r[2], r[3], r[11]], [n, P.rows('log')[0][3], 'dup'], '누른 수·추천대로 수·상태(같은 기보 1분 안)'); if (!(n > r[3])) return '누른 수 ' + n + ' 추천대로 ' + r[3];
    });
    await step('기록: 10초 안에 끝낸 판은 나중에 눌러도 안 보냄', async () => { await game(p, { sec: 0, t: [1, 14, 35] }); await P.idle(); eq(P.by.dc.length, 2, '끝난 때 보낸 수'); await older(p, 30); await p.click('polygon[data-i="5"]'); await P.idle(); eq(P.by.dc.length, 2, '나중에 눌렀을 때'); });
    await P.close(); W.close();
  },
  async log => {   // 기록이 끊김 · 국가를 못 받음
    const cut = { '*': 'cut' }, W = await web(ROOT), P = await open(W, { cut, init: () => { localStorage.setItem('dh_lang', 'en'); } }), { p } = P, step = stepOf(log, P);
    await step('끊김: 기록을 못 보내도 화면은 그대로, 국가를 못 받으면 빈 칸으로', async () => { await game(p); if (!await sent(P, 1)) return '안 보냄'; await P.idle(); eq(await p.evaluate(() => [S.busy, found().length]), [false, 3], '화면'); });
    await step('끊김: 통신이 돌아오면 다음 판은 기록됨', async () => { delete cut['*']; await game(p, { t: [1, 14, 35] }); if (!await sent(P, 2)) return '안 보냄'; eq(P.rows('log').map(r => [r[1], r[4], r[7], r[11]]), [[line(X, [1, 14, 35]), '', '', 'ok']], '기보·국가·IP·상태'); });
    await P.close(); W.close();
  },
  async log => {   // 이어하기(저장본)
    const W = await web(ROOT), P = await open(W), { p } = P, step = stepOf(log, P), snap = () => p.evaluate(() => JSON.stringify([S.mode, [...S.xs], S.obs.map(o => [o.i, o.k, o.h, o.F]), S.n0, clicks(), found()]));
    await step('이어하기: 중간에 새로고침해도 그대로, 되돌리기도 됨', async () => {
      await start(p, 4); const a = await snap(), n = await p.evaluate(() => S.obs.length); await p.reload(); await calm(p); eq(await snap(), a, '새로고침 뒤');
      while (await p.evaluate(() => S.obs.length > S.n0)) { await p.click('[data-a="undo"]'); await calm(p); } if (!(n > 0)) return '둔 수가 없음'; eq(await p.evaluate(() => S.mode), 'play', '되돌린 뒤');
    });
    await step('이어하기: 깨진 저장본이면 새로 시작(멈추거나 오류 없이)', async () => {
      while (!(await p.evaluate(() => S.obs.length > 4))) await p.evaluate(play, [null, T, 1]); const good = JSON.parse(await p.evaluate(() => { saveGame(); return localStorage.getItem('dh_game'); })), bad = [];
      const bend = (o, path) => { for (const k of Object.keys(o)) { for (const v of [null, -1, 42, 1.5, '글', [], {}, [99], undefined]) { const c = JSON.parse(JSON.stringify(good)); let q = c; path.forEach(z => { q = q[z]; }); if (v === undefined) delete q[k]; else q[k] = v; bad.push(JSON.stringify(c)); } if (o[k] && typeof o[k] === 'object' && path.length < 3) bend(o[k], path.concat(k)); } };
      bend(good, []); bad.push('', '{', 'null', '[]', '1', '"x"', '{"v":2}', '{"v":1,"m":"setup"}', JSON.stringify({ v: 1, m: 'setup', x: [1, 2, 3, 4], h: [], b: [], f: [1, 2, 3, 4] }));
      const r = await p.evaluate(async list => { const out = [], E = console.error; console.error = () => { }; for (const s of list) { try { localStorage.setItem('dh_game', s); const l = S.lang; init(); S.lang = l; boot(); for (let i = 0; i < 400 && S.busy; i++) await new Promise(z => setTimeout(z, 10)); const at = i => Number.isInteger(i) && i >= 0 && i < 42; if (S.busy) out.push('멈춤 ' + s); else if (![...S.xs, ...S.hs, ...S.bs, ...S.fs, ...S.obs.map(o => o.i)].every(at) || S.fs.size > 3 || S.obs.some(o => o.fo && !S.obs.includes(o.fo) || o.k === 't' && !S.obs.includes(o.r) || o.k !== 't' && !(o.F && o.F.every(at)))) out.push('틀린 판을 이어 감 ← ' + s.slice(0, 300)); else { S.cl = S.cl || []; render(); analyze(); if (S.mode === 'play' && S.obs.length > S.n0) undoObs(); render(); } } catch (e) { out.push(String(e).slice(0, 80) + ' ← ' + s.slice(0, 300)); } if (out.length > 3) break; } console.error = E; return out; }, bad);
      if (r.length) return r.length + '가지(전체 ' + bad.length + '): ' + r.slice(0, 3).join(' | ');
      eq(await p.evaluate(s => { localStorage.setItem('dh_game', s); init(); boot(); return [S.mode, S.obs.length]; }, JSON.stringify(Object.assign({}, good, { v: 1 }))), ['setup', 0], '옛 꼴(v 1)의 판 저장본');
    });
    await P.close(); W.close();
  },
  async log => {   // 기기 저장이 막힌 브라우저
    const W = await web(ROOT), P = await open(W, { init: () => { ['localStorage', 'sessionStorage'].forEach(k => Object.defineProperty(window, k, { get() { throw new DOMException('막힘', 'SecurityError'); } })); } }), { p } = P, step = stepOf(log, P);
    await step('저장이 막힌 브라우저: 한 판을 끝내고 기록까지', async () => { await game(p); if (!await sent(P, 1)) return '안 보냄'; const r = P.rows('log')[0]; eq([r[1], r[6], r[11]], [line(X, T), '', 'ok'], '기보·기기·상태'); });
    await P.close(); W.close();
  },
  async log => {   // 새 판
    const W = await web(ROOT), P = await open(W, { quick: { 1500: 20, 2500: 50 }, init: () => { sessionStorage.setItem('dh_cc', 'KR'); sessionStorage.setItem('dh_ip', '0a1b2c'); window.__born = Math.random(); } }), { p } = P, step = stepOf(log, P), born = () => p.evaluate(() => window.__born), vers = () => p.evaluate(() => [PAGE_VER, APP_VER]);
    await step('새 판: 판 도중에는 안 바꾸고, 끝나면 기록을 보낸 뒤 바꿈(한 번만)', async () => {
      await start(p, 1); const a = await born(); W.bad['index.html'] = '<html>구글 오류'; await p.evaluate(() => updCheck()); eq(await p.evaluate(() => updTarget), null, '오류 쪽이면'); newer(W, '9999'); await p.evaluate(() => updCheck()); await nap(150); eq([await born(), await p.evaluate(() => !!updW)], [a, true], '판 도중 [그대로, 끝나기를 기다리는 중]');
      await older(p, 40); await rest(p); if (!await wait(p, b => window.__born !== b, a, 8000)) return '끝나도 안 바뀜'; eq(P.by.dc.length, 1, '바뀌기 전에 보낸 수'); await P.idle(); eq(P.rows('data').map(r => r[0]), [line(X, T)], '바뀌기 전에 보낸 기록'); await p.waitForFunction(() => typeof S !== 'undefined' && S); eq([await p.evaluate(() => S.mode), await vers()], ['setup', [at('9999'), at('9999')]], '바뀐 뒤 [상태, 연 번호·받은 버전]');
      const c = await born(); await P.idle(); await p.route(/\/\?t=/, r => r.fulfill({ contentType: 'text/html', body: html('7777') }));   // 서버에는 새 판인데 받은 파일은 아직 옛것일 때(반영이 늦음)
      await p.evaluate(() => { updCheck(); }); if (!await wait(p, x => window.__born !== x && typeof updCheck === 'function', c, 5000)) return '두 번째 새 판에 안 바뀜'; const d = await born(); await P.idle(); await p.evaluate(() => updCheck()); await nap(150); await P.idle(); eq(await born(), d, '같은 판으로 또 새로고침');
    });
    await P.close(); W.close();
  },
  async log => {   // 새 판 + 국가를 늦게 받을 때도 기록이 먼저
    const W = await web(ROOT), P = await open(W, { quick: true, init: () => { window.__born = Math.random(); } }), { p } = P, step = stepOf(log, P); await p.route(/country\.is|ipwho|1\.1\.1\.1|ipify/, () => { });   // 답이 끝내 안 옴
    await step('새 판: 국가를 기다리는 동안에도 기록을 보낸 뒤에 새로고침', async () => {
      await start(p, 1); const a = await p.evaluate(() => window.__born); newer(W, '9999'); await p.evaluate(() => updCheck()); await older(p, 40); await rest(p); if (!await wait(p, b => window.__born !== b, a, 9000)) return '안 바뀜'; eq(P.by.dc.length, 1, '바뀌기 전에 보낸 수'); await until(() => P.rows('data').length); eq(P.rows('data').map(r => r[0]), [line(X, T)], '바뀌기 전에 보낸 기록');
    });
    await P.close(); W.close();
  },
  async log => {   // 파일 주소의 버전 번호(tools/page/ver.js): 브라우저가 저장해 둔 옛 파일과 새 파일이 섞여도 열자마자 모두 새것으로, 하던 판은 그대로
    const W = await web(ROOT), P = await open(W, { quick: { 1500: 20, 3000: 20 } }), { p } = P, step = stepOf(log, P), bare = [], game3 = () => p.evaluate(() => [S.mode, S.obs.length, [...S.xs]]);
    p.on('request', r => { const u = new URL(r.url()); if (r.url().startsWith(W.url) && /\.(js|css)$/.test(u.pathname) && u.searchParams.get('v') !== VER) bare.push(u.pathname + u.search); });
    await step('여는 모습: 쪽 끝까지 읽은 뒤에 칠하고, 파일이 5초 늦어도 3초 뒤에는 보이게 풂', async () => { const b = p.context().browser(), x = await b.newContext(), q = await x.newPage(), W2 = await web(ROOT); W2.bad['js/ui.js'] = async () => { await nap(5000); return 404; }; await q.goto(W2.url, { waitUntil: 'commit' }); await q.waitForSelector('#hold', { state: 'attached', timeout: 2500 }); const a = await q.evaluate(() => [!!document.getElementById('hold'), !!document.getElementById('page-end')]); await nap(3400); const c = await q.evaluate(() => !!document.getElementById('hold')); await x.close(); W2.close(); eq([a, c, /<script src="js\/ui[^>]*><\/script>\s*<i id="page-end" hidden><\/i>/.test(HTML)], [[true, false], false, true], '[막음과 쪽 끝, 3초 뒤, 화면 코드 바로 뒤]'); });
    await step('추가 언어로 열면 lang2.js를 그 자리에서 받아, 쪽 끝을 읽기 전에 판이 그려짐. 못 받아도 시작함', async () => { const b = p.context().browser(), W2 = await web(ROOT), out = []; for (const bad of [false, true]) { if (bad) W2.bad['js/lang2.js'] = 404; const x = await b.newContext(), q = await x.newPage(); await q.addInitScript(() => { localStorage.setItem('dh_lang', 'sw'); new MutationObserver((r, o) => { if (document.getElementById('page-end')) { window.__n = document.querySelectorAll('#bd polygon').length; o.disconnect(); } }).observe(document, { childList: true, subtree: true }); }); await q.goto(W2.url, { waitUntil: 'load' }); await nap(200); out.push(await q.evaluate(() => [window.__n > 0, document.querySelectorAll('#bd polygon').length > 0, document.querySelectorAll('script[src*="lang2"]').length])); await x.close(); } W2.close(); eq(out, [[true, true, 1], [true, true, 1]], '[쪽 끝을 읽을 때 판이 있음, 다 열린 뒤 판이 있음, 받은 수][받음, 못 받음]'); });
    await step('파일 하나를 못 받아도 하던 판은 안 지워지고 다시 열면 이어짐', async () => { const b = p.context().browser(), W2 = await web(ROOT), x = await b.newContext(), q = await x.newPage(), out = []; await q.addInitScript(() => localStorage.setItem('dh_lang', 'ko')); await q.goto(W2.url, { waitUntil: 'load' }); await q.evaluate(play, [X, T, 5]); await calm(q); const n = () => q.evaluate(() => typeof S === 'undefined' ? -1 : S.obs.length), was = await n(); await q.evaluate(() => saveGame()); for (const f of ['js/rollout.js', 'js/algorithm.js']) { W2.bad[f] = 404; await q.reload({ waitUntil: 'load' }); await nap(150); delete W2.bad[f]; await q.reload({ waitUntil: 'load' }); await nap(200); out.push(await n()); } await x.close(); W2.close(); eq(was > 0 && out.every(v => v === was), true, '둔 수 ' + was + ' → ' + out); });
    await step('파일 주소: 모든 js·css에 지금 버전 번호가 붙음', async () => { if (HTML !== stamp(HTML, VER)) return 'index.html이 지금 버전이 아님 → node tools/page/ver.js'; await p.reload(); if (!await wait(p, () => typeof LC2 !== 'undefined')) return '추가 언어를 안 받음'; eq(bare, [], '번호가 없거나 다른 주소'); });
    for (const [name, f, old] of [['저장돼 있던 옛 index.html이 새 파일을 부르면', 'index.html', html('0001')], ['새 index.html인데 ui.js만 옛것이면', 'js/ui.js', ui('0001')]]) await step('섞임: ' + name + ' 열자마자 새것으로(하던 판은 그대로)', async () => {
      await p.evaluate(() => sessionStorage.removeItem('dh_upd')); await start(p, 3); const a = await game3(); let n = 0; W.bad[f] = () => n++ ? undefined : old; await p.reload(); if (!await wait(p, v => typeof PAGE_VER !== 'undefined' && PAGE_VER === v && APP_VER === v && !S.busy, VER)) return '안 바뀜 ' + await p.evaluate(() => PAGE_VER + ' ' + APP_VER); eq([await game3(), n > 1], [a, true], '[하던 판, 다시 받음]'); delete W.bad[f];
    });
    await step('새 판: 추가 언어를 받는 동안 찾아도 하던 판이 안 지워짐', async () => {
      await start(p, 3); const a = await game3(), once = [0, 0]; let go = () => { }; const late = new Promise(z => { go = z; });   // 처음 여는 것만 지금 버전, 그 뒤로는 서버에 새 버전. 추가 언어는 go()를 부를 때까지 안 옴
      W.bad['index.html'] = (n, u) => !/\?t=/.test(u) && !once[0]++ ? undefined : html('9999'); W.bad['js/ui.js'] = () => once[1]++ ? ui('9999') : undefined; W.bad['js/lang2.js'] = () => late.then(() => undefined);
      await p.evaluate(() => { localStorage.setItem('dh_lang', 'ca'); sessionStorage.removeItem('dh_upd'); }); p.reload().catch(() => { }); await nap(700); go();
      if (!await wait(p, () => typeof updW !== 'undefined' && updW && S && document.getElementById('bh').textContent === (L.ca || {}).hint, null, 9000)) return '새 버전을 못 찾음 ' + JSON.stringify(await game3()); eq(await game3(), a, '하던 판(끝날 때까지 기다림)');
    });
    await P.close(); W.close();
  },
  // 화면 파일을 못 받음 → 빈 화면·까닭 모를 먹통 대신 무엇을 못 받았는지
  log => Promise.all([['js/lang.js', 404], ['js/tables.js', 0], ['js/algorithm.js', 404], ['js/rollout.js', 404], ['js/prior.js', 0], ['js/ui.js', 0], ['js/lang2.js', 404]].map(async ([f, how]) => {
    const W = await web(ROOT, { [f]: how }), P = await open(W, { quick: true }), { p } = P, more = f === 'js/lang2.js'; if (more) await P.idle(); else await wait(p, () => document.getElementById('scrErr')); P.errs.length = 0;
    await stepOf(log, P)('파일 못 받음: ' + f + (more ? '(추가 언어 — 없어도 됨)이면 상자 없이 그대로' : ' → 상자에 까닭'), async () => {   // 못 받은 파일이 있으면 화면이 새 판을 확인하고 한 번 스스로 다시 열기도 함 → 그 틈에 물으면 끊기므로 글이 맞을 때까지 기다린 뒤 읽음(2026-12-24)
      if (!more) await wait(p, x => ((document.getElementById('scrErr') || {}).textContent || '').startsWith('화면 파일을 못 받았어요: ' + x + '새로고침'), f.slice(3));
      const read = () => p.evaluate(() => (document.getElementById('scrErr') || {}).textContent || ''), t = await read().catch(async () => { await p.waitForLoadState(); await wait(p, () => document.getElementById('scrErr')); return read(); }); if (more ? t : !t.startsWith('화면 파일을 못 받았어요: ' + f.slice(3) + '새로고침')) return '상자: ' + t; });
    await P.close(); W.close();
  })),
  // 언어: lang2 = 추가 언어 파일을 어떻게 줄지(0 못 받음 · 'late' go()를 부를 때까지 늦음: 뒤에서 받기를 1.5초 그대로 둠 — 당기면 쪽이 다 열리기 전에 걸려 여는 것이 안 끝남)
  ...[
    { name: '시작: 영어로 바로 시작하고 추가 언어는 뒤에서', want: 'en', lang2: 'late', more: async (p, go) => { eq(await p.evaluate(() => [typeof L.ca, document.querySelectorAll('#bd [data-i]').length]), ['undefined', 42], '[추가 언어, 판의 칸]'); go(); if (!await wait(p, () => typeof L.ca !== 'undefined')) return '추가 언어를 안 받음'; } },
    { name: '시작: 저장된 추가 언어(ca)면 그 파일을 먼저 받고 시작', saved: 'ca', want: 'ca' },
    { name: '시작: 브라우저가 추가 언어(uk-UA)', locale: 'uk-UA', want: 'uk' },
    { name: '시작: 추가 언어로 옮긴 태국어(th-TH)는 폰 언어대로 열림', locale: 'th-TH', want: 'th' },
    { name: '시작: 저장해 둔 폴란드어는 그대로 이어짐', saved: 'pl', want: 'pl' },
    { name: '시작: 1쪽으로 온 루마니아어(ro-RO)는 추가 언어를 안 기다림', locale: 'ro-RO', want: 'ro', lang2: 'late' },
    { name: '시작: 브라우저가 기본 언어(fr-CA)면 추가 언어를 안 기다림', locale: 'fr-CA', want: 'fr', lang2: 'late' },
    { name: '시작: 저장된 추가 언어인데 파일을 못 받으면 영어로라도 시작', saved: 'ca', want: 'en', lang2: 0 },
    { name: '창: 추가 언어가 늦게 와도 목록이 채워지고, 국가 코드로 찾아 고르면 바뀌고 저장됨', want: 'en', lang2: 'late', more: async (p, go) => {
      const page = () => p.$eval('#lpi', e => e.textContent); await p.click('#lg'); await p.waitForSelector('#lgb button'); eq(await page(), '1 / 1', '처음 쪽수(기본 언어뿐)'); go(); if (!await wait(p, () => /^1 \/ [2-9]/.test(document.getElementById('lpi').textContent))) return '목록이 안 채워짐: ' + await page();
      await p.fill('#lq', 'UA'); const n = await p.evaluate(() => L.uk.lang); if (!(await p.$$eval('#lgb button', a => a.map(b => b.textContent))).includes(n)) return 'UA로 못 찾음'; await p.click('#lgb button:has-text("' + n + '")'); eq(await p.evaluate(() => [document.getElementById('bh').textContent === L.uk.hint, localStorage.getItem('dh_lang')]), [true, 'uk'], '[바뀐 글, 저장]'); } },
    { name: '창: 지금 언어가 있는 쪽이 열림(다른 쪽을 보다 닫아도, 화면을 새로 열어도)', want: 'en', more: async p => {
      const at = async () => { await p.click('#lg'); if (!await wait(p, () => / \/ [3-9]/.test(document.getElementById('lpi').textContent))) return '추가 언어를 안 받음'; return p.evaluate(() => [document.getElementById('lpi').textContent.split(' / ')[0], (document.querySelector('#lgb .p') || {}).textContent]); };
      eq(await at(), ['1', 'English'], '처음 [쪽, 표시된 언어]'); await p.click('#lpn'); await p.click('#lpn'); const n = await p.$eval('#lgb button:nth-child(8)', b => b.textContent); await p.click('#lgb button:nth-child(8)');
      eq(await at(), ['3', n], '3쪽에서 고른 뒤'); await p.click('#lpn'); await p.click('#ov', { position: { x: 5, y: 5 } }); eq(await at(), ['3', n], '4쪽을 보다 닫은 뒤'); await p.reload(); await p.waitForSelector('#bh:not(:empty)'); eq(await at(), ['3', n], '화면을 새로 연 뒤'); } },
    { name: '단추: 모든 언어에서 폭 320~412, 글자 1·1.3배에 단추 글이 안 넘치고 화면이 옆으로 안 밀림(처음 설정·훈수·결과 고르기)', want: 'en', more: async p => {
      if (!await wait(p, () => typeof L.ca !== 'undefined')) return '추가 언어를 안 받음'; const out = [];
      for (const width of [320, 360, 412]) { await p.setViewportSize({ width, height: 800 }); out.push(...await p.evaluate(() => { const bad = []; for (const z of [15, 19.5]) for (const k of Object.keys(L)) for (const m of ['setup', 'play', 'pick']) { document.body.style.fontSize = z + 'px'; S.lang = k; S.mode = m === 'setup' ? m : 'play'; S.sel = m === 'pick' ? 20 : null; render(); if (m === 'pick' && !msg.querySelector('.row [data-a=cancel]')) bad.push('고르기 줄 없음'); if (document.documentElement.scrollWidth > innerWidth || [...(m === 'setup' ? tl.children : []), ...bh.parentNode.children, ...msg.querySelectorAll('.row button'), lg].some(b => b.scrollWidth > b.clientWidth + 1)) bad.push([innerWidth, z, k, m].join('·')); } return Object.keys(L).length > 100 ? bad : ['언어가 적음']; })); }
      eq(out, [], '넘친 [폭, 언어, 화면]'); } },
    { name: '창: 추가 언어를 못 받으면 기본 18개로 고를 수 있음', want: 'en', lang2: 0, more: async p => { await p.click('#lg'); await p.waitForSelector('#lgb button'); await p.click('#lgb button:has-text("Deutsch")', { trial: true }); eq(await p.$$eval('#lgb button', a => a.length), 18, '언어 수'); await p.click('#lgb button:has-text("Deutsch")'); eq(await p.evaluate(() => document.getElementById('bh').textContent === L.de.hint), true, '바뀐 글'); } }
  ].map(o => async log => {
    let go = () => { }; const late = new Promise(z => { go = z; }), W = await web(ROOT, o.lang2 === undefined ? {} : { 'js/lang2.js': o.lang2 === 'late' ? () => late.then(() => undefined) : o.lang2 }), P = await openPage({}, { url: W.url, quick: o.lang2 !== 'late', height: 800, ctx: { locale: o.locale || 'en-US' }, store: o.saved ? { dh_lang: o.saved } : {} }), { p } = P;
    await stepOf(log, P)('언어 ' + o.name, async () => { await p.waitForSelector('#bh:not(:empty)'); eq(await p.evaluate(k => document.getElementById('bh').textContent === L[k].hint, o.want), true, '시작 언어 ' + o.want); return o.more && o.more(p, go); });
    go(); await P.close(); W.close();
  })
]);
