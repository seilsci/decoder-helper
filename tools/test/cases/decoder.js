// 디코더 기록 서버(apps-script/Code.gs)로 돌려 볼 일들 — same_result.js(저장해 둔 결과와 견줌)·robust.js(이상한 값·없는 탭·끊김)·mutate.js(일부러 틀리게)가 씀. 시트·키는 모두 가짜
// 화면이 실제로 보내는 본문은 tools/page/page_fail.js, 받는 도구 fetch.js는 tools/table/fetch_test.js가 봄
const KEY = 'k'.repeat(24), NOW = Date.UTC(2026, 11, 22, 8, 10);
const LINE = 'x : 1-1 2-2 y : 3-3 4-4 5-5', L2 = 'x : 1-8 2-9 y : 3-8 4-9 5-8', F = [7, 35, '한국어', 6, '1107-0004', 'ab12cd', '304e85', 'KR', 'Asia/Seoul'];
const HEAD = ['날짜', '기보', '클릭', '추천', '국가', '초', '기기ID', 'IP', '버전', '시간대', '언어', '상태'];
const { SC } = require('../mock'), old = (line, min, res) => [new SC((NOW - min * 60000 + 9 * 36e5) / 864e5 + 25569), line, 9, 8, 'US', 50, 'zz99', '0a1b2c', '1107-0003', 'America/New_York', 'English', res || 'ok'];
const sheets = () => ({ data: [[L2]], prior: [[], [], ['', '', '', '', '', '', '', '', 1]], log: [HEAD, old(L2, 3000)] });
const K = {
  dir: 'apps-script', sheets, props: { READ_KEY: KEY }, now: NOW, codes: ['bad', 'key', 'read', 'no data/prior tab'], logs: ['log'],
  // rec(기보, 몇 번, 몇 초, 언어, 추천대로면, 버전, 기기, IP 코드, 국가, 시간대) = 화면이 보내는 탭 구분 본문 · read(무엇, 키) · body(글 그대로) · get
  ask(ctx, fn, ...a) {
    const post = b => ctx.doPost({ postData: { contents: b } }).getContent(), rec = t => t === 'bad' ? { ok: false, err: t } : { ok: true, v: t }, json = t => { const j = JSON.parse(t); return j.ok ? j : Object.assign(j, { err: j.error }); };
    if (fn === 'get') return { ok: true, v: ctx.doGet({ parameter: a[0] || {} }).getContent() };
    if (fn === 'read') return json(post(JSON.stringify({ read: a[0], key: a[1] })));
    if (fn === 'none') return rec(ctx.doPost(a[0]).getContent());
    const t = post(fn === 'body' ? a[0] : a.map(v => v === null || v === undefined ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v)).join('\t')); return t[0] === '{' ? json(t) : rec(t);
  },
  // 일이 끝날 때마다: 기록 탭·판 탭에 수식이 들어가지 않음(누구나 보낼 수 있는 주소라 =로 시작하는 글이 오면 시트가 실행함) · 키가 안 남음 · 판 탭에는 맞는 꼴만
  after(x) {
    const out = [], S = x.sheets; ['data', 'log'].forEach(n => (S[n] || []).forEach((r, i) => (r || []).forEach(v => { if (v instanceof x.M.FC) out.push(n + ' ' + (i + 1) + '행에 수식이 들어감: ' + String(v.f).slice(0, 40)); if (String(v).includes(KEY)) out.push(n + ' 탭에 읽기 키가 남음'); if (String(v).length > 200) out.push(n + ' ' + (i + 1) + '행에 너무 긴 글'); })));
    (S.data || []).forEach((r, i) => { if (r && r[0] !== undefined && r[0] !== '' && !/^x : [1-5]-[1-9] [1-5]-[1-9] y : [1-5]-[1-9] [1-5]-[1-9] [1-5]-[1-9]$/.test(r[0])) out.push('data ' + (i + 1) + '행이 판 꼴이 아님: ' + String(r[0]).slice(0, 40)); });
    return out;
  },
  okBad: [...['rec', 'body', 'none'].map(f => [f + ' ⇒ 잠금 없이 시트에 씀(ssFmt)', '받지 않은 기록은 log 탭 맨 아래에 붙이고 날짜 서식만 — 겹쳐도 서식 한 칸이라 잠그지 않음']),
    ['rec ⇒ 코드 오류가 그대로 나감: Lock timeout', '화면은 답을 안 봄(no-cors) → 사람에게 보이는 말이 아님, 판 탭도 그대로']],
  cases: {
    record: { run(x) { x.ask('기록', 'rec', LINE, ...F); x.later(1000); x.ask('다른 판', 'rec', 'x : 5-1 5-8 y : 1-1 1-2 1-3', ...F); } },
    // 같은 기보가 1분 안에 다시 오면 판 탭에 안 넣음(log에는 dup), 1분이 지나면 새 판
    again: { run(x) { x.ask('처음', 'rec', LINE, ...F); x.later(59999); x.ask('1분 안', 'rec', LINE, 9, 40); x.later(1); x.ask('첫 기록에서 딱 1분', 'rec', LINE, ...F); x.later(30000); x.ask('차례만 다른 기보는 다른 판', 'rec', 'x : 2-2 1-1 y : 3-3 4-4 5-5', ...F); } },
    // 앞 30줄만 봄: 틀린 기록이 많이 끼면 1분 안이라도 새 판으로 셈 · 'ok'가 아닌 줄은 겹침으로 안 봄
    far: { prep(s) { s.log = [HEAD, old(LINE, 0.5)].concat(Array.from({ length: 30 }, () => old('x', 0.2, 'bad:regex'))); }, run(x) { x.ask('31줄 앞', 'rec', LINE, ...F); } },
    near: { prep(s) { s.log = [HEAD, old(LINE, 0.5)].concat(Array.from({ length: 29 }, () => old(LINE, 0.2, 'bad:range'))); }, run(x) { x.ask('30줄 앞', 'rec', LINE, ...F); } },
    fields: { run(x) {
      [[], ['', ''], [7, 'x'], ['x', 35], [10000, 1000000], [-3, 3.5], ['=1', '+1'], [0, 0, '', 0], [7, 35, '=HYPERLINK("a")'], [7, 35, ' +-@한국어\r\n둘째 줄 ' + '가'.repeat(60)], [7, 35, 'en', 1000], [7, 35, 'en', 999, '1107-04'], [7, 35, 'en', 6, '123456-0001'], [7, 35, 'en', 6, '1107-0004', 'AB12'], [7, 35, 'en', 6, '1107-0004', '123456789'],
        [7, 35, 'en', 6, '1107-0004', 'ab', '304E85'], [7, 35, 'en', 6, '1107-0004', 'ab', '304e8'], [7, 35, 'en', 6, '1107-0004', 'ab', '304e85', 'kr'], [7, 35, 'en', 6, '1107-0004', 'ab', '304e85', 'KOR'], [7, 35, 'en', 6, '1107-0004', 'ab', '304e85', 'KR', '=Asia/Seoul'], [7, 35, 'en', 6, '1107-0004', 'ab', '304e85', 'KR', 'Etc/GMT+9'], [7, 35, 'en', 6, '1107-0004', 'ab', '304e85', 'KR', 'A'.repeat(41)], [...F, '덤', '=1+1']]
        .forEach((f, i) => { x.ask('칸 ' + i, 'rec', LINE, ...f); x.later(60000); });
    } },
    bad: { run(x) {
      ['', ' ', '\t\t', 'x', '1-1', '=IMPORTDATA("https://x/"&A1)', '+1', '-1', '@a', "'x", 'a'.repeat(60000), 'x : 1-1 2-2 y : 3-3 4-4', 'x : 1-1 2-2 y : 3-3 4-4 5-05', 'x : 0-1 2-2 y : 3-3 4-4 5-5', 'x : 6-1 2-2 y : 3-3 4-4 5-5', 'X : 1-1 2-2 y : 3-3 4-4 5-5', LINE + ' ', LINE + ' 1-2', 'x : 1-1 1-1 y : 3-3 4-4 5-5', 'x : 1-1 2-2 y : 3-3 4-4 1-1',
        'x : 1-9 2-2 y : 3-3 4-4 5-5', 'x : 1-1 2-2 y : 3-9 4-4 5-5', 'x : 1-1 2-2 y : 3-3 4-4 5-9', 'x : 1-1 2-9 y : 3-3 4-9 5-5'].forEach((b, i) => x.ask('본문 ' + i, 'body', b));
      x.ask('인자 없음', 'none'); x.ask('본문 없음', 'none', {}); x.ask('빈 본문', 'none', { postData: {} });
    } },
    notabs: { sheets: () => ({ prior: [] }), run(x) { x.ask('판 탭이 없음', 'rec', LINE, ...F); x.sheets.data = []; x.ctx.__grid.data = 50; x.ask('빈 판 탭에 첫 기록', 'rec', LINE, ...F); x.ask('읽기(prior 비었음)', 'read', 'records', KEY); } },
    nolog: { sheets: () => ({ data: [], prior: [[], [], ['', '', '', '', '', '', '', '', 0]] }), run(x) { x.ask('읽기(판 없음)', 'read', 'records', KEY); x.ask('log 탭 없음', 'read', 'log', KEY); x.ask('첫 기록', 'rec', LINE, ...F); x.ask('바로 또', 'rec', LINE, ...F); x.ask('log 읽기', 'read', 'log', KEY); } },
    emptylog: { sheets: () => ({ data: [], prior: [], log: [] }), run(x) { x.ask('빈 log 읽기', 'read', 'log', KEY); x.ask('첫 기록', 'rec', LINE, ...F); } },
    read: { run(x) {
      x.ask('판', 'read', 'records', KEY); x.ask('기록', 'read', 'log', KEY); x.ask('모르는 것', 'read', 'prior', KEY); x.ask('틀린 키', 'read', 'records', KEY + 'k'); x.ask('빈 키', 'read', 'records', ''); x.ask('키 없음', 'read', 'log');
      ['{', '{"read":"records"', '{abc', '{}', '{"read":"records","key":["' + KEY + '"]}'].forEach(b => x.ask('깨진 글', 'body', b)); x.ask('주소 열기', 'get'); x.ask('옛 주소', 'get', { a: 'prior' });
      delete x.sheets.prior; x.ask('prior 탭 없음', 'read', 'records', KEY);
    } },
    nokey: { props: { READ_KEY: '' }, run(x) { x.ask('서버에 키가 없을 때 빈 키', 'read', 'records', ''); x.ask('키 보냄', 'read', 'log', KEY); } },
    unset: { run(x) { delete x.props.READ_KEY; x.ask('속성이 아예 없음', 'read', 'records', KEY); x.ask('키도 안 보냄', 'read', 'records'); } },
    shortkey: { props: { READ_KEY: 'k'.repeat(15) }, run(x) { x.ask('짧은 키는 안 받음', 'read', 'records', 'k'.repeat(15)); } },
    key16: { props: { READ_KEY: 'k'.repeat(16) }, run(x) { x.ask('16자부터', 'read', 'records', 'k'.repeat(16)); } },
    // 두 사람이 같은 때: 한쪽이 잠금을 쥔 동안 온 기록은 기다렸다 들어감(못 기다리면 판 탭에 아무것도 안 씀)
    busy: { run(x) { x.o.lockBusy = true; x.ask('잠금을 못 잡음', 'rec', LINE, ...F); x.o.lockBusy = false; x.ask('풀린 뒤', 'rec', LINE, ...F); } },
    down: { run(x) { x.o.saveDown = true; x.ask('구글이 쓰기를 안 받음', 'rec', LINE, ...F); x.o.saveDown = false; x.ask('다시', 'rec', LINE, ...F); x.rec('잠금', () => x.ctx.__lock.on); } }
  }
};
module.exports = { ...K, KEY, LINE, sheets };
