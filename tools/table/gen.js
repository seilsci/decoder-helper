// 시작 추천 표 한 단계를 ✕ 쌍 하나만 계산: 지금까지의 표대로 누른 뒤 만나는 모든 상태에서 2단 롤아웃으로 고른 칸(pol.js best)
//   node gen.js 2 <쌍>      OPENX1~3 (첫 수부터 셋째 수까지 한 번에)
//   node gen.js <n> <쌍>    OPENX n (n = 4~13: n−1번 누른 뒤의 수). 앞 단계 결과 out2/g2.<쌍>.json … out<n−1>/g<n−1>.<쌍>.json이 있어야 함
// 결과 JSON은 표준 출력(master.sh가 runpar.js로 쌍마다 불러 out<n>/g<n>.<쌍>.json에 저장):
//   {n, x, sec, states 표 칸 수, changed 롤아웃과 다르게 고른 수, pf·real {without, with, gain} 이 단계 표를 넣기 전·후 평균 클릭 수(모델·실제 당첨률), T {수: {열쇠: 칸}}, log 상태마다}
const fs=require('fs'),path=require('path'),E=require('./eng.js'),{PAIRS}=require('./app.js'),prog=require('./prog.js');
const n=+process.argv[2],x=+process.argv[3];
if(process.argv.length!==4||!(n===2||n>=4&&n<=13)||!PAIRS.some(p=>p[0]===x)){console.error('쓰는 법: node gen.js <단계 2(OPENX1~3)·4~13> <쌍 '+PAIRS.map(p=>p[0]).join('·')+'>');process.exit(1)}
const P=require('./pol.js')(x),{run,on,obs}=P.app,t0=Date.now(),FROM=n===2?0:n-1,TO=n===2?2:n-1;   // 이 단계에서 고르는 수(그 전에 누른 횟수)
if(run('JSON.stringify(NB)')!==JSON.stringify(E.NB))throw new Error('판 이웃 칸이 기준 계산기와 다름');
const before=k=>JSON.parse(fs.readFileSync(path.join(__dirname,'out'+k,'g'+k+'.'+x+'.json'),'utf8')),prev=[2,4,5,6,7,8,9,10,11,12].filter(k=>k<n).map(before);
const OV=new Map(prev.flatMap(d=>d.log.map(l=>[l.hk,l.best]))),later=Object.assign({},...prev.filter(d=>d.n>5).map(d=>d.T[d.n]));   // later = 아직 js/tables.js에 안 넣은 6단계부터의 표
const ref=E.makeEngine({PW:Array.from(on.pfFor([x,41-x])),SP:Array.from(run('rollSP(PF)'))}),rec=run('()=>rollRec(PF)');
const T={},LOG=[];for(let k=FROM;k<=TO;k++)T[k+1]={};
/* 앱 상태에서 이 단계의 칸을 고름. 화면이 하는 추천은 기준 계산기(eng.js)로 한 번 더 확인 */
function choose(){
 const s=on.sureRec();if(s>=0)return s;
 const[st,L]=on.rollInput(),cur=rec(),dec=ref.decide(st,L);if(cur!==dec)throw new Error('추천이 기준과 다름 '+cur+' '+dec);
 const b=P.best(st,L,cur);LOG.push({hk:E.hashKey(st,L),obs:obs().map(o=>o.i+o.k+(o.k=='r'?(o.h?1:0):'')).join(','),L:L.length,cur,vcur:b.vnow,best:b.best,vbest:b.vbest,gain:b.vnow-b.vbest});
 return b.best}
const clicks=()=>obs().filter(o=>'bhf'.includes(o.k)).length,key=()=>[x+','+(41-x),...obs().map(o=>o.k=='r'?'r'+(o.h?1:0):o.i+'|'+o.k)].join('|');
/* 지금까지의 표대로 누르며 나올 수 있는 결과를 모두 따라감. lo~hi = 이 가지가 맡은 진행률 구간 */
function walk(lo,hi){
 if(on.found().length>=3||!on.cands().length)return prog(hi);
 const m=obs().length,each=(list,go)=>{list.forEach((v,j)=>{go(v);walk(lo+(hi-lo)*j/list.length,lo+(hi-lo)*(j+1)/list.length);obs().length=m});prog(hi)};
 if(on.pend().length)return each([true,false],on.answer);
 const c=clicks(),k=key();let r;
 if(c>=FROM){r=T[c+1][k]=choose();prog(lo);if(c===TO)return prog(hi)}
 else{r=on.openRec();if(r==null)r=later[k];if(r==null){const s=on.sureRec();r=s>=0?s:rec()}}
 each([...on.outcomes(r)||[]],o=>on.addObs(r,o))}
P.app.board([x,41-x]);walk(0,.95);
const NEW=new Map([...OV,...LOG.map(l=>[l.hk,l.best])]),gain=W=>{const a=P.value(OV,W),b=P.value(NEW,W);return{without:a,with:b,gain:a-b}};
console.log(JSON.stringify({n,x,sec:Math.round((Date.now()-t0)/1000),states:Object.values(T).reduce((s,t)=>s+Object.keys(t).length,0),changed:LOG.filter(l=>l.gain>1e-9).length,pf:gain(P.TW),real:gain(P.RTW),T,log:LOG}));
