// 화면 계산기(js/rollout.js rollEngine)가 기준 계산기(eng.js, 느리지만 풀어 쓴 것)와 같은 답인지: 칸마다 기대 클릭 수까지 한 비트도 안 다른지, 배치 가중치(js/prior.js priorW)도 따로 셈한 것과 같은지(1e-12 안) 견줌
// 언제: rollout.js·eng.js·prior.js·algorithm.js를 고쳤을 때 — push 때 훅이 저절로. 표 만들기(pol.js·gen.js)도 화면 계산기를 그대로 쓰므로 이것이 그 바탕
// 쓰는 법: node tools/table/eng_same.js [판 수 = 50] [씨앗 = 5]   통과 기준: '모두 같음', 종료 코드 0. 큰 판까지는 MAXL=4000(남은 배치 수, 기본 100)
const E=require('./eng.js'),{load,PAIRS}=require('./app.js'),A=load(),{on,run}=A,[GAMES=50,SEED=5]=process.argv.slice(2).map(Number),MAXL=+process.env.MAXL||100;
let seed=SEED,n=0,warn=0;const bad=[],EN=new Map(),OUT=run('PRIOR_OUT'),make=run('w=>rollEngine(NB,T,w)');
const rnd=()=>(seed=(seed*1103515245+12345)%2147483648)/2147483648,pick=a=>a[Math.floor(rnd()*a.length)];
const pair=xs=>{const k=String(xs);if(!EN.has(k)){const w=xs&&A.weights(xs),v=xs&&E.weights(xs,OUT);if(xs&&!v.every((x,i)=>Math.abs(x-w[i])<1e-12))bad.push(['가중치',k]);EN.set(k,[make(w),E.makeEngine({TW:w})])}return EN.get(k)};
for(let g=0;g<GAMES;g++){   // 셋 중 하나는 아무 ✕ 쌍·아무 칸, 넷 중 하나는 가중치 없이
 const xs=g%3===2?[Math.floor(rnd()*21),21+Math.floor(rnd()*21)]:pick(PAIRS),Y=[];while(Y.length<3){const i=Math.floor(rnd()*42);if(!xs.includes(i)&&!Y.includes(i))Y.push(i)}
 A.board(xs);const near=i=>E.NB[i].some(j=>Y.includes(j)&&!on.found().includes(j));
 for(let k=0;k<40&&on.found().length<3;k++){
  let q;while((q=on.pend()).length)on.answer(near(q[0]));const a=on.rollInput();if(!a)break;const[st,L]=a;
  if(L.length<=MAXL){const[app,ref]=pair(g%4===3?null:xs),v=app(st,L,1),w=ref.values(st,L);n++;if(st.includes('warn'))warn++;
   if(v.length!==w.length||v.some((x,i)=>x[0]!==w[i][0]||!Object.is(x[1],w[i][1]))||app(st,L)!==ref.decide(st,L))bad.push([g,k,L.length,app(st,L),ref.decide(st,L)])}
  let c=rnd()<.5?on.openRec():null;if(c==null||c<0)c=pick(st.map((s,i)=>s==='hidden'?i:-1).filter(i=>i>=0));on.addObs(c,Y.includes(c)?'f':near(c)?'h':'b')}}
if(n<GAMES*3||warn<GAMES)bad.push('견준 상태가 너무 적음');
console.log((bad.length?'✖ 다름 '+bad.length+' '+JSON.stringify(bad.slice(0,5))+' [판, 수, 배치 수, 화면, 기준] — ':'모두 같음 — ')+'견준 상태 '+n+'(! 있는 것 '+warn+')');process.exit(bad.length?1:0);
