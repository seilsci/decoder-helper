// 화면 계산기(js/rollout.js rollEngine)가 기준 계산기(eng.js, 느리지만 풀어 쓴 것)와 같은 답인지: 칸마다 기대 클릭 수까지 한 비트도 안 다른지 견줌
// 언제: rollout.js·eng.js·prior.js를 고쳤을 때(2026-12-23 rollEngine을 비트 계산으로 바꿔 6배 빠르게 하며 만듦). push 때 훅이 저절로
// 쓰는 법: node tools/table/eng_same.js [판 수 = 50] [씨앗 = 5]   통과 기준: '모두 같음', 종료 코드 0. 큰 판까지는 MAXL=4000(남은 배치 수, 기본 100)
const fs=require('fs'),vm=require('vm'),path=require('path'),E=require('./eng.js');const[GAMES=50,SEED=5]=process.argv.slice(2).map(Number),MAXL=+process.env.MAXL||100;
const ctx={console,Math,Date,Set,Map,Array,Uint8Array,Uint16Array,Int32Array,Float64Array,JSON,Error,Infinity,Promise,setTimeout,location:{search:''},makeEngine:E.makeEngine,GAMES,SEED,MAXL};vm.createContext(ctx);
for(const f of['tables.js','algorithm.js','rollout.js','prior.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,'../../js',f),'utf8'),ctx,{filename:f});
const r=vm.runInContext(`var S;(()=>{let seed=SEED,n=0,warn=0,bad=[];const rnd=()=>(seed=(seed*1103515245+12345)%2147483648)/2147483648,pick=a=>a[Math.floor(rnd()*a.length)],EN=new Map();
 const eng=pw=>{const k=rollKey(pw);if(!EN.has(k))EN.set(k,[rollEngine(NB,T,pw&&Array.from(pw),rollSP(pw)),makeEngine({PW:pw&&Array.from(pw),SP:rollSP(pw)})]);return EN.get(k)};
 for(let g=0;g<GAMES;g++){ /* 셋 중 하나는 아무 ✕ 쌍·아무 칸, 넷 중 하나는 가중치 없이 */
  const x=pick([9,10,11,12,13,15,18,19,20]),X=g%3===2?[Math.floor(rnd()*21),21+Math.floor(rnd()*21)]:[x,41-x],Y=[];while(Y.length<3){const i=Math.floor(rnd()*42);if(!X.includes(i)&&!Y.includes(i))Y.push(i)}
  S={lang:'ko',mode:'play',tool:'x',xs:new Set(X),hs:new Set(),bs:new Set(),os:new Set(),fs:new Set(),obs:[],n0:0,cl:[],rec:null,sel:null,t0:0,sent:''};
  const near=i=>NB[i].some(j=>Y.includes(j)&&!found().includes(j));
  for(let k=0;k<40&&found().length<3;k++){let q;while((q=pend()).length)answer(near(q[0]));const a=rollInput();if(!a)break;const[st,L]=a;
   if(L.length<=MAXL){const[A,B]=eng(g%4===3?null:rollPW(PF,st)),v=A(st,L,1),w=B.values(st,L);n++;if(st.includes('warn'))warn++;
    if(v.length!==w.length||v.some((x,i)=>x[0]!==w[i][0]||!Object.is(x[1],w[i][1]))||A(st,L)!==B.decide(st,L))bad.push([g,k,L.length,A(st,L),B.decide(st,L)])}
   let c=rnd()<.5?openRec():null;if(c==null||c<0)c=pick(st.map((s,i)=>s==='hidden'?i:-1).filter(i=>i>=0));addObs(c,Y.includes(c)?'f':near(c)?'h':'b')}}
 return{n,warn,bad}})()`,ctx);
if(r.n<GAMES*3||r.warn<GAMES)r.bad.push('견준 상태가 너무 적음');
console.log((r.bad.length?'✖ 다름 '+r.bad.length+' '+JSON.stringify(r.bad.slice(0,5))+' [판, 수, 배치 수, 화면, 기준] — ':'모두 같음 — ')+'견준 상태 '+r.n+'(! 있는 것 '+r.warn+')');process.exit(r.bad.length?1:0);
