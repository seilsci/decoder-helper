// node lang.test.js <주소> — 언어 시작·언어 창이 안 깨졌는지 Playwright로 시험(21항목). 언어 파일·ui.js의 언어 코드를 고친 뒤 main 전에 돌림
//   예) node tools/page/serve.js . 8771 &  →  node tools/page/lang.test.js http://localhost:8771   (끝 줄 "모두 통과", 종료 코드 0)
//   시험: 영어 시작(lang2는 뒤에서) · 저장된 추가 언어(ca) · 브라우저 uk-UA(추가 언어) · fr-CA(기본 언어) · 언어 창 지연/검색/선택 · lang2 못 받을 때 · 판 그리기
//   문구는 L에서 읽어 비교하므로 번역 문구가 바뀌어도 깨지지 않음. Playwright는 클라우드에 이미 있음(require('playwright')).
const {chromium}=require('playwright');
const URL=process.argv[2];if(!URL){console.error('사용법: node lang.test.js http://localhost:8771');process.exit(1)}
let fails=0;const ok=(c,m)=>{console.log((c?'통과 ':'실패 ')+m);if(!c)fails++};
(async()=>{const br=await chromium.launch();
 const mk=async(o={})=>{const ctx=await br.newContext({locale:o.locale||'en-US',viewport:{width:390,height:800}});
  if(o.saved)await ctx.addInitScript(v=>{try{localStorage.setItem('dh_lang',v)}catch(e){}},o.saved);
  const pg=await ctx.newPage(),errs=[];pg.on('pageerror',e=>errs.push(String(e)));
  pg.on('console',m=>{if(m.type()==='error'&&!/ERR_|Failed to load resource/.test(m.text()))errs.push(m.text())});
  await pg.route(u=>/^http/.test(u.protocol)&&u.origin!==new globalThis.URL(URL).origin,r=>r.abort()); // 바깥(기록 서버·방문 집계)으로는 안 보냄
  if(o.route)await pg.route('**/js/lang2.js',o.route);
  return{ctx,pg,errs}};
 const hint=pg=>pg.evaluate(()=>document.getElementById('bh').textContent);
 const L_=(pg,k)=>pg.evaluate(k=>L[k].hint,k);
 const start=async(t)=>{await t.pg.goto(URL+'/index.html');await t.pg.waitForSelector('#bh:not(:empty)')};
 // 1. 영어 기본: lang2는 첫 화면 뒤에 받음
 {const t=await mk();await start(t);
  ok((await hint(t.pg))===await L_(t.pg,'en'),'영어 시작: 첫 화면이 뜸');
  ok(await t.pg.evaluate(()=>typeof L.ca==='undefined'),'영어 시작: 첫 화면 직후에는 lang2(카탈루냐어)가 아직 없음');
  await t.pg.waitForFunction(()=>typeof L.ca!=='undefined',null,{timeout:8000});ok(true,'영어 시작: 잠시 뒤 lang2를 뒤에서 받음');
  ok(t.errs.length===0,'영어 시작: 화면 오류 0 '+t.errs.join('|'));await t.ctx.close()}
 // 2. 저장된 언어가 추가 언어(ca): lang2를 먼저 받고 시작
 {const t=await mk({saved:'ca'});await start(t);ok((await hint(t.pg))===await L_(t.pg,'ca'),'저장된 추가 언어(ca): 카탈루냐어로 시작');ok(t.errs.length===0,'저장 ca: 화면 오류 0 '+t.errs.join('|'));await t.ctx.close()}
 // 3. 브라우저 언어가 추가 언어(uk-UA), 저장 없음
 {const t=await mk({locale:'uk-UA'});await start(t);ok((await hint(t.pg))===await L_(t.pg,'uk'),'브라우저 uk-UA: 우크라이나어로 시작');ok(t.errs.length===0,'uk-UA: 화면 오류 0');await t.ctx.close()}
 // 4. 브라우저 fr-CA → lang.js의 fr, lang2를 기다리지 않음
 {const t=await mk({locale:'fr-CA'});await start(t);ok((await hint(t.pg))===await L_(t.pg,'fr'),'브라우저 fr-CA: 프랑스어로 시작');ok(await t.pg.evaluate(()=>typeof L.ca==='undefined'),'fr-CA: 첫 화면은 lang2를 기다리지 않음');await t.ctx.close()}
 // 5. 언어 창: lang2가 늦게 와도(2초 지연) 목록이 채워지고, 국가 코드 검색·추가 언어 선택이 됨
 {const t=await mk({route:async r=>{await new Promise(x=>setTimeout(x,2000));r.continue()}});await start(t);
  await t.pg.click('#lg');await t.pg.waitForSelector('#lgb button');
  const p1=await t.pg.evaluate(()=>document.getElementById('lpi').textContent);ok(/^1 \/ 1$/.test(p1),'언어 창을 일찍 열면 처음엔 기본 18개뿐(1 / 1): '+p1);
  await t.pg.waitForFunction(()=>/^1 \/ [2-9]/.test(document.getElementById('lpi').textContent),null,{timeout:8000});ok(true,'lang2가 오면 목록이 다시 채워짐');
  await t.pg.fill('#lq','UA');await t.pg.waitForTimeout(100);
  const name=await t.pg.evaluate(()=>L.uk.lang),names=await t.pg.evaluate(()=>[...document.querySelectorAll('#lgb button')].map(b=>b.textContent));
  ok(names.includes(name),'국가 코드 UA 검색에 우크라이나어가 나옴');
  await t.pg.click('#lgb button:has-text("'+name+'")');await t.pg.waitForTimeout(150);
  const sv=await t.pg.evaluate(()=>localStorage.getItem('dh_lang'));ok((await hint(t.pg))===await L_(t.pg,'uk')&&sv==='uk','추가 언어 선택: 화면이 바뀌고 저장됨(dh_lang='+sv+')');
  ok(t.errs.length===0,'언어 창: 화면 오류 0 '+t.errs.join('|'));await t.ctx.close()}
 // 6. lang2를 못 받을 때: 기본 언어만으로 동작
 {const t=await mk({route:r=>r.abort()});await start(t);
  await t.pg.click('#lg');await t.pg.waitForSelector('#lgb button');await t.pg.waitForTimeout(500);
  const n=await t.pg.evaluate(()=>document.querySelectorAll('#lgb button').length);ok(n===18,'lang2 실패: 언어 창은 기본 18개로 동작('+n+')');
  await t.pg.click('#lgb button:has-text("Deutsch")');await t.pg.waitForTimeout(150);ok((await hint(t.pg))===await L_(t.pg,'de'),'lang2 실패여도 기본 언어 선택은 됨');ok(t.errs.length===0,'lang2 실패: 화면 오류 0 '+t.errs.join('|'));await t.ctx.close()}
 // 7. 저장된 언어가 추가 언어인데 lang2 실패 → 영어로라도 시작
 {const t=await mk({saved:'ca',route:r=>r.abort()});await start(t);ok((await hint(t.pg))===await L_(t.pg,'en'),'저장 ca + lang2 실패: 영어로라도 시작');await t.ctx.close()}
 // 8. 판 그리기
 {const t=await mk();await start(t);ok(await t.pg.evaluate(()=>document.querySelectorAll('#bd [data-i]').length)===42,'판 그리기: 칸 42개');ok(t.errs.length===0,'판 그리기: 화면 오류 0');await t.ctx.close()}
 await br.close();console.log(fails?('실패 '+fails+'건'):'모두 통과');process.exit(fails?1:0)})().catch(e=>{console.error(e);process.exit(2)})
