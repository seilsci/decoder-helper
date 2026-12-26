// 화면 코드(js/ui.js)를 크게 고친 뒤 옛 코드와 새 코드를 무작위 판으로 견줌: 누를 때마다 화면 글·판 상태·저장본·보낸 기록이 글자까지 같은지(브라우저 없이, 바깥으로 아무것도 안 보냄)
// 언제: 2026-12-27 그리기·이어하기·누르기 나누기. 늘 도는 시험(page_fail·ui_plain)은 정해 둔 길만 지나므로, 아무렇게나 누른 판과 깨진 저장본까지 보려고(훅은 안 돌림)
// 쓰는 법: node tools/page/ui_rand.js <옛 폴더> [판 수=1000] [첫 씨앗=0]   통과 기준: 끝 줄 '모두 같음', 종료 코드 0
//   옛 폴더 만들기: mkdir -p /tmp/old && git archive origin/main | tar x -C /tmp/old   · 일부러 바꾼 글자는 CUT='정규식'(양쪽 글에서 빼고 견줌)
//   다르면 씨앗·걸음·처음 다른 곳이 찍힘 → 그 판만 다시: node tools/page/ui_rand.js <옛 폴더> 1 <씨앗>
// 하는 일: 씨앗 하나 = 판 하나. 언어를 바꿔 열고 → 규칙대로(정답 세 칸을 정해 두고 답함) 또는 아무렇게나 누르며, 가끔 깨뜨린 저장본으로 다시 엶. 시간은 가짜로 흘림.
//   추천 계산(rollout.js)은 가벼운 것으로 바꿔 끼움 — 그쪽은 eng_same.js가 봄
const fs = require('fs'), path = require('path'), vm = require('vm'), { fork } = require('child_process'), { dice } = require('../test/page');
const NEW = path.join(__dirname, '..', '..'), [OLD, COUNT = '1000', FIRST = '0'] = process.argv.slice(2), JOBS = 4;
const CUT = process.env.CUT && new RegExp(process.env.CUT, 'g');
if (!OLD) { console.error('node tools/page/ui_rand.js <옛 폴더> [판 수] [첫 씨앗]'); process.exit(2); }
const tick = () => new Promise(z => setImmediate(z));   // 기다리던 약속(Promise)들이 이어지게 한 번 쉼

// ---------- 가짜 화면 한쪽 ----------
const FILES = ['lang.js', 'tables.js', 'algorithm.js', 'rollout.js', 'prior.js', 'ui.js'], IDS = ['ti', 'lg', 'bd', 'tl', 'bh', 'bu', 'br', 'msg', 'cn', 'ov'];
// 추천 계산 대신: 남은 배치에 가장 자주 나오는 닫힌 칸(늘 같은 답). rollBad면 계산이 실패함
const LIGHT = `var rollBad=false;rollRec=()=>{const n=Array(42).fill(0);for(const t of cands())for(const i of t)n[i]++;
  let r=-1;for(let i=0;i<42;i++)if(state(i)=='c'&&(r<0||n[i]>n[r]))r=i;return r};
  rollRecAsync=()=>rollBad?Promise.reject(new Error('계산 실패')):Promise.resolve(rollRec())`;
// 판 상태 S를 글로: 기록끼리의 참조(fo·r)는 번호로, 집합은 목록으로
const STATE = `(()=>{const ix=new Map(S.obs.map((o,k)=>[o,k])),no=v=>v&&typeof v=='object'?ix.has(v)?ix.get(v):'없음':v;
  return JSON.stringify([S.lang,S.mode,S.tool,S.ov,S.q,S.pg,S.sh,[...S.xs],[...S.hs],[...S.bs],[...S.os],[...S.fs],S.obs.map(o=>({...o,fo:no(o.fo),r:no(o.r)})),
   S.n0,S.cl,S.rec,S.sel,S.fb,S.fbp,S.sure,S.imp,S.busy,S.t0,S.t1,S.sent,load(),needL2()])})`;
const store = m => ({ m, getItem: k => k in m ? m[k] : null, setItem: (k, v) => { m[k] = String(v); }, removeItem: k => { delete m[k]; } });   // 브라우저 저장소

// 한 폴더의 화면 코드를 글만 받아 두는 가짜 화면에 띄움. o = { w: 가중치 화면(?w=1), noCC: 국가를 아직 못 받음 }
function side(dir, o) {
  const js = f => fs.readFileSync(path.join(dir, 'js', f), 'utf8'), clock = { t: 1.8e12 }, timers = [], sent = [], late = [], errs = [], on = {}, made = {};
  const cell = id => made[id] || (made[id] = { id, innerHTML: '', textContent: '', hidden: false, dir: '', get firstChild() { return this.innerHTML || null; } });
  const doc = {
    documentElement: { lang: '' }, visibilityState: 'visible', activeElement: null, currentScript: { src: 'js/ui.js' }, createElement: () => ({}),
    head: { appendChild: s => late.push(s) }, addEventListener: (k, f) => { on[k] = f; }, getElementById: id => cell('ov').innerHTML.includes(`id="${id}"`) ? cell(id) : null
  };
  const keep = store(Object.assign({ dh_dev: 'ab12cd' }, o.w && { dh_w: '1' })), once = store(o.noCC ? {} : { dh_cc: 'KR', dh_ip: '0a1b2c' });
  const ctx = vm.createContext({
    document: doc, navigator: { languages: ['ko-KR'] }, location: { search: '', reload() { } }, localStorage: keep, sessionStorage: once, URLSearchParams, AbortController,
    console: { error: e => errs.push(String(e && e.message || e)), log() { } }, Date: class extends Date { static now() { return clock.t; } },
    setTimeout: (f, ms) => timers.push({ at: clock.t + (ms || 0), f }), clearTimeout() { }, setInterval: () => 0,
    fetch: (u, q) => { if (q && q.method === 'POST') sent.push(String(q.body)); return new Promise(() => { }); }   // 보낸 것만 적고 답은 안 옴
  });
  IDS.forEach(id => { ctx[id] = cell(id); });
  const run = code => vm.runInContext(code, ctx); FILES.forEach(f => vm.runInContext(js(f), ctx, { filename: f })); run(LIGHT);
  const ver = run('APP_VER'), state = run(STATE), html = () => Object.keys(made).sort().map(k => k + '=' + [made[k].innerHTML, made[k].textContent, made[k].hidden, made[k].dir].join('¦')).join('\n');
  return {
    run, keep: keep.m,
    arrive() { if (late.length) { run(js('lang2.js')); late.splice(0).forEach(s => s.onload()); } },                       // 추가 언어 파일이 이제야 옴
    open(langs) { ctx.navigator = { languages: langs, language: 'ja-JP' }; ctx.ov.innerHTML = ''; run('S=undefined;init();boot()'); },             // 남아 있는 저장본으로 화면을 새로 엶
    async pass(ms) { clock.t += ms; for (let k; (k = timers.findIndex(t => t.at <= clock.t)) >= 0;) { timers.splice(k, 1)[0].f(); await tick(); } },   // 시간을 흘리고 때가 된 일을 함
    tap(a) { const el = { id: a === 'ovx' ? 'ov' : '', dataset: typeof a === 'number' ? { i: String(a) } : { a } }; el.closest = () => el; doc.onclick({ target: el }); },   // 칸 번호 또는 단추 이름(data-a)
    type(q) { if (doc.getElementById('lq')) on.input({ target: { id: 'lq', value: q } }); },                               // 언어 찾기에 글 치기
    look: () => ({ '화면 글': CUT ? html().replace(CUT, '') : html(), 언어: doc.documentElement.lang, '판 상태': state(), 저장본: JSON.stringify(keep.m), '보낸 기록': sent.join('\n').split(ver).join('판번호'), 오류: errs.join('\n') })
  };
}

// ---------- 무엇을 누를까 (R = 씨앗으로 만든 무작위, get = 옛쪽에서 값 읽기) ----------
function rolls(seed) { const rnd = dice(seed * 7919 + 17), num = n => Math.floor(rnd() * n); return { num, odds: p => rnd() < p, pick: a => a[num(a.length)] }; }
// 규칙대로 한 수: 질문이면 정답 Y에 맞게 답하고, 고른 칸이 있으면 그 결과를, 아니면 추천 칸(가끔 다른 칸)
function fairMove(R, get, Y) {
  const near = i => get(`NB[${i}].some(j=>[${Y}].includes(j)&&!found().includes(j))`), q = get('pend()[0]'), sel = get('S.sel'), rec = get('S.rec');
  if (q !== undefined) return near(q) ? 'Q:h' : 'Q:b';
  if (sel !== null) return Y.includes(sel) ? 'f' : near(sel) ? 'h' : 'b';
  return rec !== null && rec >= 0 && R.odds(.8) ? rec : R.num(42);
}
// 아무렇게나 한 수(칸·결과·답·도구·단추)
function anyMove(R, get) {
  const rec = get('S.rec'), kind = R.pick(['칸', '칸', '추천', '결과', '결과', '답', '도구', 'hint', 'undo', '그 밖']);
  if (kind === '칸' || kind === '추천') return kind === '추천' && rec >= 0 && rec !== null ? rec : R.num(42);
  const list = { 결과: ['b', 'h', 'f', 'cancel'], 답: ['Q:b', 'Q:h'], 도구: ['T:x', 'T:h', 'T:b', 'T:f'], '그 밖': ['lang', 'ovx', 'pg:1', 'pg:-1', 'L:' + R.pick(Object.keys(get('L'))), 'reset'] }[kind];
  return list ? R.pick(list) : kind;
}
// 저장본(JSON 글)을 한 군데 깨뜨림: 엉뚱한 값·없어진 칸·하나 더 붙은 목록, 가끔 중간에서 잘림. 절반은 누른 기록(o) 안에서
function spoil(R, text) {
  const d = JSON.parse(text); let o = d, k = d.o && d.o.length && R.odds(.5) ? 'o' : R.pick(Object.keys(o));
  while (o[k] && typeof o[k] === 'object' && Object.keys(o[k]).length && R.odds(.8)) { o = o[k]; k = R.pick(Object.keys(o)); }
  if (Array.isArray(o[k]) && R.odds(.5)) o[k] = o[k].concat(R.num(43), o[k].slice(0, 1));
  else if (R.odds(.1)) delete o[k];
  else o[k] = R.pick([null, -1, 0, 1, 2, 41, 42, 1.5, '글', 'r', 't', 'f', [], {}, [5], [99]]);
  return R.odds(.05) ? text.slice(0, R.num(text.length)) : JSON.stringify(d);
}

// ---------- 판 하나 ----------
// 양쪽이 다르면 처음 다른 곳 앞뒤를 글로, 같으면 ''
function differ(A, B, label) {
  const a = A.look(), b = B.look(), k = Object.keys(a).find(n => a[n] !== b[n]); if (!k) return '';
  let i = 0; while (a[k][i] === b[k][i]) i++;
  const near = s => '…' + s.slice(Math.max(0, i - 50), i + 110); return `${label} → ${k}\n   옛: ${near(a[k])}\n   새: ${near(b[k])}`;
}
// 양쪽에서 같은 것을 하고 시간을 흘린 뒤 견줌. 무엇을 누를지는 옛쪽을 보고 정함(앞 걸음까지 같았으니 새쪽도 같음)
async function game(seed, A, B) {
  const R = rolls(seed), get = A.run, langs = R.pick([['ko-KR'], ['zh-TW'], ['zh-HK'], ['uk-UA'], ['ca'], ['xx-YY'], [], undefined, ['en-US']]); let steps = 0, bad = '';
  const step = async (label, f) => { const ms = R.pick([0, 200, 900, 3000, 6000]); f(A); f(B); await tick(); await A.pass(ms); await B.pass(ms); bad = differ(A, B, `씨앗 ${seed} · ${++steps}걸음 ${label}`); };
  const tap = a => step('누르기 ' + a, s => s.tap(a)), own = R.odds(.7) ? R.pick(Object.keys(get('L'))) : R.pick([null, 'ca', 'zz', '']), slow = R.odds(.1);
  await step(`열기 ${own} ${langs}`, s => { delete s.keep.dh_game; if (own === null) delete s.keep.dh_lang; else s.keep.dh_lang = own; s.run('rollBad=' + slow); s.open(langs); });
  const fair = R.odds(.6), X = R.pick([[9, 32], [10, 31], [13, 28], [20, 21], [R.num(20), 22 + R.num(20)], [R.num(42)], [3, 17, 30]]), Y = []; while (Y.length < 3) { const i = R.num(42); if (!X.concat(Y).includes(i)) Y.push(i); }
  const first = fair ? [...X, ...(R.odds(.2) ? ['T:h', R.num(42), 'T:f', R.num(42)] : []), 'hint'] : []; while (first.length && !bad) await tap(first.shift());
  for (let n = fair ? 70 : 10 + R.num(35), end = 0; n > 0 && !bad; n--) {
    if (fair && !end && get('found().length>=3')) n = end = 1 + R.num(6);   // 다 찾은 판도 몇 번 더 눌러 봄
    if (R.odds(.08)) { const cut = A.keep.dh_game && R.odds(.7) ? spoil(R, A.keep.dh_game) : A.keep.dh_game; await step('다시 열기 ' + cut, s => { if (cut) s.keep.dh_game = cut; s.open(langs); }); }
    else if (R.odds(.03)) { const q = R.pick(['kr', 'KOR', 'u', 'zz', ' 한', 'de', '']); await step('언어 찾기 ' + q, s => s.type(q)); }
    else if (R.odds(.02)) await step('추가 언어 도착', s => s.arrive());
    else await tap(fair && R.odds(.96) ? fairMove(R, get, Y) : anyMove(R, get));
  }
  return { steps, bad, done: +get('found().length>=3') };
}

// ---------- 나눠 돌리기 ----------
// 씨앗 여덟에 하나는 새로 띄운 화면(추가 언어가 아직 안 옴, 가중치 화면, 국가를 모름)으로, 나머지는 띄워 둔 화면을 이어 씀
async function part(from, n) {
  const pair = o => [side(OLD, o), side(NEW, o)], main = pair({}), sum = { steps: 0, done: 0, bad: [] }; main.forEach(s => s.arrive());
  for (let seed = from; seed < from + n && sum.bad.length < 3; seed++) {
    const r = await game(seed, ...(seed % 8 ? main : pair({ w: seed % 16 === 0, noCC: seed % 24 === 0 })));
    sum.steps += r.steps; sum.done += r.done; if (r.bad) sum.bad.push(r.bad);
  }
  return sum;
}
// 이 파일을 한 번 더 띄워(컴퓨터 코어마다 하나) from번부터 n판을 맡기고, 그쪽이 보내 준 합계를 받음
const child = (from, n) => new Promise((ok, no) => {
  const c = fork(__filename, process.argv.slice(2), { env: Object.assign({}, process.env, { FROM: from, N: n }) }); let got;
  c.on('message', m => { got = m; }); c.on('exit', () => got ? ok(got) : no(new Error('나눠 돌린 것이 멈춤')));
});
// 판을 코어 수만큼 나눠 동시에 돌리고 더해서 끝 줄을 찍음
async function main() {
  const n = +COUNT, jobs = Math.min(JOBS, n), at = j => Math.floor(n * j / jobs), t0 = Date.now();
  const all = await Promise.all(Array.from({ length: jobs }, (_, j) => child(+FIRST + at(j), at(j + 1) - at(j)))), add = k => all.reduce((a, r) => a + r[k], 0), bad = all.flatMap(r => r.bad);
  bad.slice(0, 5).forEach(b => console.log('✖ 다름 ' + b));
  console.log(`판 ${n}개(끝까지 찾은 판 ${add('done')}) · 견준 걸음 ${add('steps')} · ${((Date.now() - t0) / 1000).toFixed(1)}초\n` + (bad.length ? '다른 판이 있음' : '모두 같음')); process.exit(bad.length ? 1 : 0);
}
if (process.send) part(+process.env.FROM, +process.env.N).then(r => process.send(r, () => process.exit(0))); else main();
