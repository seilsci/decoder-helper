// ✕ 쌍 하나에서 "추천대로 끝까지 할 때의 기대 클릭 수"를 정확히 셈함 — 표 만들기(gen.js)·손해 칸 찾기(fixpair.js)·새 표와 지금 표 견주기(cmp.js)·분석(analysis/opt.js)이 함께 씀
// const P = require('./pol.js')(x[, 옛 판 js 폴더])   x = ✕ 쌍의 작은 칸. 폴더를 주면 그 판의 모델(prior.js)을 지금 계산기로
//   P.follow(표[, 무게])  표(Map 상태 열쇠 → 칸)에 있으면 그 칸을, 없으면 추천 계산을 끝까지 따르는 정책 → f(st, L) = 그 상태에서 평균 클릭 수
//   P.value(표[, 무게])   그 정책의 판 시작부터의 평균 클릭 수
//   P.best(st, L, now)    칸마다 "누른 뒤 추천대로 끝까지"를 셈해 가장 적게 드는 칸(2단 롤아웃) → {best, vbest, vnow}. now = 지금 추천 칸(먼저 셈함)
//   P.TW 모델 무게(보통 값) · P.RTW 실제 당첨률에 맞춘 무게(평가용: 모델 무게 × 세 칸마다 실제 당첨 횟수 ÷ 모델이 기대한 횟수) · P.start [st, L] 판 시작 · P.dec 추천 계산기 · P.app 화면 코드(app.js)
// 가중치·계산기는 화면 것 그대로(js/prior.js·js/rollout.js) → fitmodel.js --write로 prior.js만 갱신하면 됨. 계산기가 기준(eng.js)과 같은지는 eng_same.js
const E=require('./eng.js'),{load,PAIRS}=require('./app.js');
/* 상태 번호표: 열쇠 둘(eng.js hashKey의 두 수) → 번호. 차면 두 배로 */
function numbers(){
 let S=1<<16,X=new Int32Array(S),Y=new Int32Array(S),I=new Int32Array(S),n=0;
 const at=(x,y)=>{let s=(y^y>>>13)&S-1;while(I[s]&&!(X[s]===x&&Y[s]===y))s=s+1&S-1;return s};
 return{size:()=>n,no(x,y){let s=at(x,y);if(I[s])return I[s];
  if(n>S*.6){const x0=X,y0=Y,i0=I;S*=2;X=new Int32Array(S);Y=new Int32Array(S);I=new Int32Array(S);for(let i=0;i<i0.length;i++)if(i0[i]){const q=at(x0[i],y0[i]);X[q]=x0[i];Y[q]=y0[i];I[q]=i0[i]}s=at(x,y)}
  X[s]=x;Y[s]=y;return I[s]=++n}}}
const more=(a,i)=>{if(i<a.length)return a;const b=new a.constructor(Math.max(i+1,a.length*2));b.set(a);return b};
module.exports=(x,js)=>{
 const app=load(js,['rollout.js']),dec=app.run('w=>rollEngine(NB,T,w,21)')(app.weights([x,41-x])),{A,B0,B1,CN,CW,TW,cut,next,base,decide,from}=dec.on,T=E.T;
 const ex=app.run('PRIOR_EXPO'),N=Math.max(...ex),want=new Float64Array(42);   // want = 모델이 기대한 칸별 당첨 횟수(✕ 쌍마다 판 수 × 그 쌍의 칸 확률)
 for(const p of PAIRS){const w=app.weights(p),ok=T.map(t=>!t.some(i=>p.includes(i))),s=w.reduce((a,v,k)=>ok[k]?a+v:a,0);T.forEach((t,k)=>{if(ok[k])for(const i of t)want[i]+=(N-ex[p[0]])*w[k]/s})}
 const rate=app.run('PRIOR_CNT').map((c,i)=>(c+1)/(want[i]+1)),RTW=TW.map((w,k)=>w*rate[T[k][0]]*rate[T[k][1]]*rate[T[k][2]]);
 const NO=numbers();let CELL=new Uint8Array(1<<16);   // 상태 번호 → 추천 칸 + 1 (표를 바꿔 가며 여러 번 셈해도 추천은 한 번만)
 /* 칸 t를 눌러 나뉜 결과들 [맨 앞 배치, 결과, 자리, 수, 무게]. 더하는 차례 = 배치 번호가 먼저 나오는 결과부터(끝자리까지 늘 같게) */
 function parts(p,n,t,w0,w1,f0,f1,e,d,W8){
  const q=d*66,z=cut(p,n,t,w0,w1,f0,f1,e,q),g=[];
  for(let c=0,o=e;c<z;c++){const m=CN[q+c];if(!m)continue;let w=CW[q+c];if(W8!==TW){w=0;for(let i=0;i<m;i++)w+=W8[A[o+i]]}g.push([A[o],c,o,m,w]);o+=m}
  return g.sort((a,b)=>a[0]-b[0])}
 function follow(ov,W8=TW){
  const H=new Set();if(ov)for(const k of ov.keys())H.add(parseInt(k,36));   // 표에 있는 상태인지 빨리 거르기
  let V=new Float64Array(1<<16);
  const f=(p,n,h0,h1,w0,w1,f0,f1,k,e,d)=>{
   let a=0x811c9dc5|0,b=0x9747b28c|0;   // eng.js hashKey와 같은 수(표 파일·baseline.json의 열쇠)
   for(let i=0;i<42;i++){const u=B0[i],v=B1[i],s=h0&u|h1&v?1:f0&u|f1&v?3:w0&u|w1&v?4:i===x||i===41-x?2:5;a=Math.imul(a^s,0x01000193);b=Math.imul(b^s,0x5bd1e995)}
   for(let i=0;i<n;i++){const v=A[p+i];a=Math.imul(a^v,0x01000193);b=Math.imul(b^v*2654435761,0x5bd1e995);b^=b>>>15}
   const no=NO.no(a,b);if(no<V.length&&V[no])return V[no];
   let t=H.has(a>>>0)?ov.get((a>>>0).toString(36)+':'+(b>>>0).toString(36)+':'+n):undefined;
   if(t===undefined){CELL=more(CELL,no);t=CELL[no]-1;if(t<0){t=decide(p,n,h0,h1,w0,w1,f0,f1,k,e,d);CELL[no]=t+1}}
   let W=0,S=0;for(const[,c,o,m,w]of parts(p,n,t,w0,w1,f0,f1,e,d,W8)){W+=w;S+=w*next(o,m,t,c,h0,h1,w0,w1,f0,f1,k,e+n,d+1,f)}
   V=more(V,no);return V[no]=1+S/W};
  return f}
 /* 하한: 남은 당첨 수 + (100% 칸이 없으면) 첫 클릭이 꽝일 확률. 어떤 정책의 기대 클릭도 이보다 작을 수 없음 */
 function low(p,n,h0,h1,w0,w1,f0,f1,k){
  const g=new Float64Array(42);let W=0,top=0;for(let i=0;i<n;i++){const v=A[p+i],w=TW[v],t=T[v];W+=w;g[t[0]]+=w;g[t[1]]+=w;g[t[2]]+=w}
  for(let t=0;t<42;t++)if((h0&B0[t]|h1&B1[t])&&g[t]>top)top=g[t];top/=W;return k+(top>=1-1e-12?0:1-top)}
 const pol=follow(null),st0=new Array(42).fill('hidden'),L0=[];st0[x]=st0[41-x]='x';T.forEach((t,i)=>{if(!t.includes(x)&&!t.includes(41-x))L0.push(i)});
 const best=(st,L,now)=>from(st,L,(p,n,h0,h1,w0,w1,f0,f1,k,e,d)=>{
  const go=(t,g,f)=>next(g[2],g[3],t,g[1],h0,h1,w0,w1,f0,f1,k,e+n,d+1,f),split=t=>parts(p,n,t,w0,w1,f0,f1,e,d,TW);
  const one=t=>{let W=0,S=0;for(const g of split(t)){W+=g[4];S+=g[4]*go(t,g,base)}return 1+S/W},ord=[];
  for(let t=0;t<42;t++)if(h0&B0[t]|h1&B1[t])ord.push([t,t===now?-1:one(t)]);
  let v=Infinity,bt=-1,vnow=NaN;
  for(const[t]of ord.sort((a,b)=>a[1]-b[1])){   // 지금 추천 먼저, 나머지는 한 수만 셈한 값 순. 하한이 지금까지의 가장 작은 값을 넘으면 그만
   const gs=split(t).sort((a,b)=>b[4]-a[4]);let W=0,lb=0,S=0,cutoff=false;for(const g of gs){W+=g[4];lb+=g[4]*go(t,g,low)}
   for(const g of gs){lb-=g[4]*go(t,g,low);S+=g[4]*go(t,g,pol);if(1+(S+lb)/W>=v-1e-9){cutoff=true;break}}
   if(cutoff)continue;const u=1+S/W;if(t===now)vnow=u;if(u<v-1e-9){v=u;bt=t}}
  return{best:bt,vbest:v,vnow}});
 const of=f=>(st,L)=>from(st,L,f);
 return{app,dec,TW,RTW,start:[st0,L0],best,follow:(ov,W8)=>of(follow(ov,W8)),value:(ov,W8)=>from(st0,L0,follow(ov,W8)),states:NO.size}};
