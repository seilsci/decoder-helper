// 화면 코드(js/ui.js)를 크게 고친 뒤 옛 코드와 새 코드를 무작위 판으로 견줌: 누를 때마다 화면 글·판 상태·저장본·보낸 기록이 글자까지 같은지(브라우저 없이, 바깥으로 아무것도 안 보냄)
// 언제: 2026-12-27 그리기·이어하기·누르기 나누기. 늘 도는 시험(page_fail·ui_plain)은 정해 둔 길만 지나므로, 아무렇게나 누른 판과 깨진 저장본까지 보려고(훅은 안 돌림)
// 쓰는 법: node tools/page/ui_rand.js <옛 폴더> [판 수=2000] [첫 씨앗=0]   통과 기준: 끝 줄 '모두 같음', 종료 코드 0
//   옛 폴더: mkdir -p /tmp/old && git archive origin/main | tar x -C /tmp/old · 일부러 바꾼 글자는 CUT='정규식'(양쪽 글에서 빼고 견줌) · 다르면 씨앗과 걸음이 찍힘 → 그 판만 다시: … <옛 폴더> 1 <씨앗>
// 하는 일: 씨앗 하나 = 판 하나(언어·하던 판·가끔 깨뜨린 저장본으로 열고 → 규칙대로 또는 아무렇게나 누름, 시간도 흘림). 추천 계산(rollout.js)은 가벼운 것으로 바꿔 끼움 — 그쪽은 eng_same.js가 봄
const fs = require('fs'), path = require('path'), vm = require('vm'), { fork } = require('child_process'), { dice } = require('../test/page');
const NEW = path.join(__dirname, '..', '..'), [OLD, COUNT = '2000', FIRST = '0'] = process.argv.slice(2), CUT = process.env.CUT && new RegExp(process.env.CUT, 'g'), JOBS = 4;
if (!OLD) { console.error('node tools/page/ui_rand.js <옛 폴더> [판 수] [첫 씨앗]'); process.exit(2); }
const tick = () => new Promise(z => setImmediate(z));

// ---------- 가짜 화면 한쪽(글을 받아 두기만 함) ----------
function side(dir) {
  const js = f => fs.readFileSync(path.join(dir, 'js', f), 'utf8'), clock = { t: 1.8e12 }, timers = [], sent = [], late = [], errs = [], on = {}, made = {};
  const store = () => { const m = {}; return { m, getItem: k => k in m ? m[k] : null, setItem: (k, v) => { m[k] = String(v); }, removeItem: k => { delete m[k]; } }; };
  const cell = id => made[id] || (made[id] = { id, innerHTML: '', textContent: '', hidden: false, dir: '', get firstChild() { return this.innerHTML || null; } });
  const doc = { documentElement: { lang: '' }, visibilityState: 'visible', activeElement: null, currentScript: { src: 'js/ui.js' }, createElement: () => ({}), head: { appendChild: s => late.push(s) }, addEventListener: (k, f) => { on[k] = f; }, getElementById: id => cell('ov').innerHTML.includes('id="' + id + '"') ? cell(id) : null };
  const ctx = vm.createContext({ console: { error: e => errs.push(String(e && e.message || e)), log() { } }, document: doc, navigator: { languages: ['ko-KR'] }, location: { search: '', reload() { } }, localStorage: store(), sessionStorage: store(), URLSearchParams, AbortController,
    Date: class extends Date { static now() { return clock.t; } }, setTimeout: (f, ms) => timers.push({ at: clock.t + (ms || 0), f }), clearTimeout() { }, setInterval: () => 0, fetch: (u, o) => { if (o && o.method === 'POST') sent.push(String(o.body)); return new Promise(() => { }); } });
  ['ti', 'lg', 'bd', 'tl', 'bh', 'bu', 'br', 'msg', 'cn', 'ov'].forEach(id => { ctx[id] = cell(id); });
  Object.assign(ctx.localStorage.m, { dh_lang: 'ko', dh_dev: 'ab12cd' }); Object.assign(ctx.sessionStorage.m, { dh_cc: 'KR', dh_ip: '0a1b2c' });
  const run = code => vm.runInContext(code, ctx); for (const f of ['lang.js', 'tables.js', 'algorithm.js', 'rollout.js', 'prior.js', 'ui.js']) vm.runInContext(js(f), ctx, { filename: f });
  // 추천 계산은 남은 배치에 가장 자주 나오는 닫힌 칸으로(가볍고 늘 같은 답)
  run(`rollRec=()=>{const n=Array(42).fill(0);for(const t of cands())for(const i of t)n[i]++;let r=-1;for(let i=0;i<42;i++)if(state(i)=='c'&&(r<0||n[i]>n[r]))r=i;return r};rollRecAsync=()=>Promise.resolve(rollRec())`);
  const ver = run('APP_VER'), snap = vm.runInContext(`(()=>{const ix=new Map(S.obs.map((o,k)=>[o,k])),no=v=>v&&typeof v=='object'?ix.has(v)?ix.get(v):'없음':v;
    return JSON.stringify([S.lang,S.mode,S.tool,S.ov,S.q,S.pg,S.sh,[...S.xs],[...S.hs],[...S.bs],[...S.os],[...S.fs],S.obs.map(o=>({...o,fo:no(o.fo),r:no(o.r)})),S.n0,S.cl,S.rec,S.sel,S.fb,S.fbp,S.sure,S.imp,S.busy,S.t0,S.t1,S.sent,load(),needL2()])})`, ctx);
  return {
    run, ctx, late, errs, store: ctx.localStorage.m,
    // 추가 언어 파일이 이제야 옴
    arrive() { if (late.length) { run(js('lang2.js')); late.splice(0).forEach(s => s.onload()); } },
    // 화면을 새로 엶(보관한 저장본으로)
    reopen(langs) { ctx.navigator.languages = langs; ctx.ov.innerHTML = ''; run('S=undefined;init();boot()'); },
    // 시간을 ms 흘리고 때가 된 일을 함
    async pass(ms) { clock.t += ms; for (let i = 0; i < timers.length;) if (timers[i].at <= clock.t) { timers.splice(i, 1)[0].f(); await tick(); i = 0; } else i++; },
    // 누르기: data-a 또는 칸 번호 · 언어 찾기에 글 치기
    tap(a) { const el = typeof a === 'number' ? { dataset: { i: String(a) } } : { id: a === 'ovx' ? 'ov' : '', dataset: { a } }; el.closest = () => el; doc.onclick({ target: el }); },
    type(q) { if (doc.getElementById('lq')) on.input({ target: { id: 'lq', value: q } }); },
    look() { const html = Object.keys(made).sort().map(k => { const e = made[k]; return k + '=' + [e.innerHTML, e.textContent, e.hidden, e.dir].join('¦'); }).join('\n'); return [CUT ? html.replace(CUT, '') : html, doc.documentElement.lang, snap(), JSON.stringify(ctx.localStorage.m), sent.join('\n').split(ver).join('판번호'), errs.join('\n')]; }
  };
}

// ---------- 판 하나: 무엇을 누를지는 옛쪽 상태를 보고 정함(양쪽이 같아야 다음도 같음) ----------
const PART = ['화면 글', '언어', '판 상태', '저장본', '보낸 기록', '오류'];
async function game(seed, A, B) {
  const rnd = dice(seed * 7919 + 17), pick = a => a[Math.floor(rnd() * a.length)], odds = p => rnd() < p, num = n => Math.floor(rnd() * n), get = code => A.run(code), both = f => { f(A); f(B); };
  let steps = 0; const same = async what => { await tick(); steps++; const a = A.look(), b = B.look(), k = a.findIndex((v, i) => v !== b[i]); if (k < 0) return ''; let i = 0; while (a[k][i] === b[k][i]) i++; return `씨앗 ${seed} · ${steps}걸음 ${what} → ${PART[k]}\n   옛: …${a[k].slice(Math.max(0, i - 50), i + 110)}\n   새: …${b[k].slice(Math.max(0, i - 50), i + 110)}`; };
  const langs = pick([['ko-KR'], ['zh-TW'], ['zh-HK'], ['uk-UA'], ['ca'], ['xx-YY'], [], ['en-US']]), known = Object.keys(get('L')), saved = odds(.7) ? pick(known) : pick([null, 'ca', 'zz', '']);
  both(s => { if (saved === null) delete s.store.dh_lang; else s.store.dh_lang = saved; if (odds(0)) return; delete s.store.dh_game; s.ctx.location.search = ''; s.reopen(langs); });
  let bad = await same('열기 ' + saved + ' ' + langs); if (bad) return { steps, bad };
  const fair = odds(.6), X = fair ? pick([[9, 32], [10, 31], [13, 28], [20, 21], [num(20), 22 + num(20)]]) : [], Y = new Set(); while (Y.size < 3) { const i = num(42); if (!X.includes(i)) Y.add(i); }
  const truth = i => Y.has(i) ? 'f' : near(i) ? 'h' : 'b', near = i => get(`NB[${i}].some(j=>[${[...Y]}].includes(j)&&!found().includes(j))`);
  const act = async (what, f) => { both(f); const ms = pick([0, 200, 900, 3000, 6000]); await A.pass(ms); await B.pass(ms); return same(what); }, tap = a => act('누르기 ' + a, s => s.tap(a));
  // 규칙대로 다음 한 수: 질문이면 맞게 답하고, 고른 칸이 있으면 결과를, 아니면 추천 칸(가끔 다른 칸)을 누름
  const fairMove = () => { const q = get('pend()[0]'), sel = get('S.sel'), rec = get('S.rec'); if (q !== undefined) return near(q) ? 'Q:h' : 'Q:b'; if (sel != null) return truth(sel); return rec >= 0 && rec !== null && odds(.8) ? rec : num(42); };
  const anyMove = () => pick([() => num(42), () => num(42), () => get('S.rec') >= 0 && get('S.rec') !== null ? get('S.rec') : num(42), () => pick(['b', 'h', 'f', 'cancel']), () => pick(['b', 'h', 'f']), () => pick(['Q:b', 'Q:h']), () => pick(['T:x', 'T:h', 'T:b', 'T:f']), () => 'hint', () => 'undo', () => pick(['lang', 'ovx', 'pg:1', 'pg:-1', 'L:' + pick(known), 'reset', 'undo'])])();
  // 저장본을 한 군데 깨뜨림(모르는 값·빠진 칸·다른 번호)
  const spoil = text => { let d; try { d = JSON.parse(text); } catch (e) { return text; } let o = d; for (;;) { const ks = o && typeof o === 'object' ? Object.keys(o) : []; if (!ks.length) break; const k = pick(ks); if (o[k] && typeof o[k] === 'object' && odds(.8)) { o = o[k]; continue; } const v = pick([null, -1, 0, 1, 2, 41, 42, 1.5, '글', 'r', 't', 'f', [], {}, [5], [99], undefined]); if (v === undefined) delete o[k]; else o[k] = v; break; } return odds(.05) ? text.slice(0, num(text.length)) : JSON.stringify(d); };
  if (fair) { for (const x of X) if ((bad = await tap(x))) return { steps, bad }; if (odds(.2)) for (const a of ['T:h', num(42), 'T:f', num(42)]) if ((bad = await tap(a))) return { steps, bad }; if ((bad = await tap('hint'))) return { steps, bad }; }
  for (let n = 10 + num(35); n > 0 && !bad; n--) {
    if (odds(.05)) { const cut = odds(.5) && A.store.dh_game ? spoil(A.store.dh_game) : null; bad = await act('다시 열기' + (cut === null ? '' : '(깨진 저장본 ' + cut.slice(0, 200) + ')'), s => { if (cut !== null) s.store.dh_game = cut; s.reopen(langs); }); }
    else if (odds(.03)) { const q = pick(['kr', 'KOR', 'u', 'zz', ' 한', 'de', '']); bad = await act('언어 찾기 ' + q, s => s.type(q)); }
    else bad = await tap(fair && odds(.85) ? fairMove() : anyMove());
  }
  return { steps, bad, done: get('found().length>=3') ? 1 : 0 };
}

// ---------- 나눠 돌리기 ----------
async function part(from, n) {
  const A = side(OLD), B = side(NEW), sum = { steps: 0, done: 0, bad: [] };
  for (let k = 0; k < n && sum.bad.length < 3; k++) { if (k === n >> 2) { await A.pass(2000); await B.pass(2000); A.arrive(); B.arrive(); } const r = await game(from + k, A, B); sum.steps += r.steps; sum.done += r.done || 0; if (r.bad) sum.bad.push(r.bad); }   // 앞 1/4은 추가 언어 파일이 아직 안 온 채로
  return sum;
}
if (process.send) part(+process.env.FROM, +process.env.N).then(r => process.send(r, () => process.exit(0)));
else (async () => {
  const n = +COUNT, jobs = Math.min(JOBS, n), t0 = Date.now(), R = await Promise.all(Array.from({ length: jobs }, (_, j) => { const from = Math.floor(n * j / jobs), to = Math.floor(n * (j + 1) / jobs); return new Promise((z, no) => { const c = fork(__filename, process.argv.slice(2), { env: Object.assign({}, process.env, { FROM: +FIRST + from, N: to - from }) }); let got; c.on('message', m => { got = m; }); c.on('exit', () => got ? z(got) : no(new Error('나눠 돌린 것이 멈춤'))); }); }));
  const add = k => R.reduce((a, r) => a + r[k], 0), bad = R.flatMap(r => r.bad); bad.slice(0, 5).forEach(b => console.log('✖ 다름 ' + b));
  console.log(`판 ${n}개(끝까지 찾은 판 ${add('done')}) · 견준 걸음 ${add('steps')} · ${((Date.now() - t0) / 1000).toFixed(1)}초`); console.log(bad.length ? '다른 판이 있음' : '모두 같음'); process.exit(bad.length ? 1 : 0);
})();
