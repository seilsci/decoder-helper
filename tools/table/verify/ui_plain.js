// 화면 시험(verify/README 3번): 실제 화면(index.html)에서 simx.js가 만든 판(out/<SIMF>.0·1.json)을 차례로 눌러, 클릭 수가 시뮬레이션과 같은지·화면 오류가 없는지 봄. 화면 코드를 고친 뒤 매번
// 사용: simx.js C 0 25 > out/tNC.0.json, simx.js C 25 5 > out/tNC.1.json 뒤 SIMF=tNC node tools/table/verify/ui_plain.js 25 → matchSim 25/25, errs [] (뒤에 off를 붙이면 끝판 전수 탐색을 끔). 바깥 요청은 모두 막음(sent = 막은 기록 보내기 수)
// 판끼리 이어지지 않아 화면 3개를 띄워 나눠 누름(2026-12-22, 96초 → 약 35초). 기다린 시간(firstMoveWaitMs·maxWaitMs)을 재려면 JOBS=1로 하나씩.
const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();
const errs=[],EXOFF=process.argv[3]=='off';let sent=0;
const open=async()=>{const p=await b.newPage();await p.route(/^https?:/,r=>{if(r.request().method()=='POST')sent++;return r.abort()}); /* 바깥(기록 서버·방문 집계·국가 확인)으로 아무것도 안 보냄: 2026-12-22 컴퓨터가 바빠 한 판이 10초를 넘자 시험 23판이 진짜 기록 시트에 들어간 일 때문 */
p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()=='error'&&!/ERR_TUNNEL|Failed to load resource|URL scheme "file" is not supported/.test(m.text()))errs.push(m.text())});
await p.goto(require('url').pathToFileURL(require('path').resolve(__dirname,'../../../index.html')).href);await p.waitForTimeout(800);
await p.evaluate(()=>{S.lang='ko';render()});
const cdp=await p.context().newCDPSession(p);await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
if(EXOFF)await p.evaluate(()=>{EX_MAXN=0});return p};
const REC=JSON.parse(require('fs').readFileSync(__dirname+'/records.json'));
const sim=(process.env.SIMF?[0,1]:[0,1,2,3]).flatMap(i=>JSON.parse(require('fs').readFileSync(__dirname+'/out/'+(process.env.SIMF||'x6C')+'.'+i+'.json')).res);
const PAIRS=[[9,32],[10,31],[11,30],[12,29],[13,28],[15,26],[18,23],[19,22],[20,21]],XW=REC.xw,XN=XW.reduce((a,b)=>a+b);
const RATE=REC.cnt.map((c,i)=>c/REC.ex[i]);const T=[];for(let a=0;a<42;a++)for(let b=a+1;b<42;b++)for(let c=b+1;c<42;c++)T.push([a,b,c]);
const games=+process.argv[2],JOBS=Math.min(games,+process.env.JOBS||3);let match=0,firstWait=0,maxWait=0,next=0;const rows=[],dbgs=new Set();
await Promise.all(Array.from({length:JOBS},async()=>{const p=await open();for(let g;(g=next++)<games;){
 let s=(g*2654435761+12345)>>>0;const rnd=n=>{s=(Math.imul(s,1103515245)+12345)>>>0;return (s>>>8)%n};
 let r=rnd(XN),k=0;while(r>=XW[k]){r-=XW[k];k++}const xs=PAIRS[k];
 const ls=[],cum=[];let sum=0;for(const t of T){if(t.some(i=>xs.includes(i)))continue;sum+=RATE[t[0]]*RATE[t[1]]*RATE[t[2]];ls.push(t);cum.push(sum)}
 const u=(rnd(1<<23)+rnd(1<<23)/(1<<23))/(1<<23)*sum;let lo=0,hi=cum.length-1;while(lo<hi){const m=(lo+hi)>>1;if(cum[m]<u)lo=m+1;else hi=m}const t=ls[lo];
 await p.click('[data-a="reset"]');
 for(const x of xs)await p.click(`polygon[data-i="${x}"]`);
 await p.click('[data-a="hint"]');
 for(let step=0;step<60;step++){
  const t0=Date.now();await p.waitForFunction(()=>!S.busy,null,{timeout:300000});const w=Date.now()-t0;maxWait=Math.max(maxWait,w);if(step==0)firstWait=Math.max(firstWait,w);
  
  const st=await p.evaluate(()=>({done:found().length>=3,q:pend()[0],rec:S.rec}));
  if(st.done)break;
  if(st.q!==undefined){const on=await p.evaluate(({q,t})=>NB[q].some(j=>t.includes(j)&&!found().includes(j)),{q:st.q,t});await p.click(on?'[data-a="Q:h"]':'[data-a="Q:b"]');continue}
  if(st.rec==null||st.rec<0)throw new Error('no rec g='+g);
  const truth=await p.evaluate(({i,t})=>t.includes(i)?'f':NB[i].some(j=>t.includes(j)&&!found().includes(j))?'h':'b',{i:st.rec,t});
  await p.click(`polygon[data-i="${st.rec}"]`);
  if(await p.evaluate(()=>S.sel!=null)){const m=await p.$(`#msg button[data-a="${truth}"]`);if(!m)throw new Error('truth button missing');await m.click()}}
 const c=await p.evaluate(()=>clicks());rows[g]=c;if(c===sim[g])match++}}));
console.log(JSON.stringify({exhaustive:!EXOFF,games,matchSim:match,ui:rows.join(','),sim:sim.slice(0,games).join(','),firstMoveWaitMs:firstWait,maxWaitMs:maxWait,dbg:[...dbgs],sent,errs:errs.slice(0,5)}));await b.close()})();
