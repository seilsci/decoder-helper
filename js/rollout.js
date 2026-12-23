/* rollout.js — 롤아웃 추천 (prior.js 가중치 PF와 간격 계수 PRIOR_SP를 넣어 계산)
   후보 칸마다 "그 칸을 누른 뒤 기본 정책으로 끝까지 풀 때의 디코더 기대값"을 끝까지 정확히 계산해서 가장 작은 칸을 고름.
   배치가 2,500개 이하이면 상위 6칸은 "누른 뒤 한 수 더 롤아웃"으로 다시 평가.
   예전 방식(깊이 제한 + 어림식 잎 값, 2026-12-23에 지움)보다 4,800판 시뮬레이션에서 평균 약 0.08클릭 적음(균등).
   실제 기록 분포로 만든 4,800판에서도 기존 휴리스틱보다 약 0.05클릭 적음.
   선물을 찾으면 옆 '!' 가 남는지/꺼지는지도 결과로 구분해서 계산함(! 재질문 정보 반영).
   algorithm.js 다음, ui.js 앞에서 불러옴.
   밖으로 내보내는 것: rollRec(pw) 지금 화면 상태로 바로 계산(동기) / rollRecAsync(pw) 같은 계산을 웹 워커에서(화면이 멈추지 않음, 실패하면 동기 계산으로 대체)
   pw = 칸별 당첨 가중치(prior.js의 PF). 없으면 균등
   rollEngine()은 계산 본체: 전역을 쓰지 않으므로 그대로 문자열로 바꿔 워커에 넣음 */
function rollEngine(NBR,TT,PW,SP,MB=19){ /* NBR = 이웃 칸 목록(NB), TT = 트리플 표(T), PW = 칸별 당첨 가중치(42개, 없으면 균등), SP = [당첨 칸 사이 거리 1·2·3의 간격 계수, 좌우 한쪽 계수, 세 구역 계수, 거리 4·5의 간격 계수, 칸 번호 세 구역 계수, 세 줄 다름 계수, 기억 계수 κ, 기억한 당첨 세 칸 번호...](없으면 1), MB = 기억 칸 수(2의 몇 제곱) → (상태 배열, 배치 번호 배열) => 추천 칸 */
 const N=42,GIFTS=3,imul=Math.imul,clz=Math.clz32;
 const bitLo=i=>(i<32?(1<<i)>>>0:0),bitHi=i=>(i>=32?1<<(i-32):0);
 /* 트리플 표: algorithm.js의 T와 같은 순서(a<b<c) → 번호 k가 T[k]와 같음 */
 const NT=TT.length,T_LO=new Int32Array(NT),T_HI=new Int32Array(NT);
 const TW=new Float64Array(NT); /* 배치 가중치 = 세 칸 가중치의 곱 × 세 쌍의 간격 계수 (균등이면 모두 1) */
 const DST=NBR.map((_,s)=>{const d=new Array(N).fill(99);d[s]=0;const q=[s];while(q.length){const u=q.shift();for(const v of NBR[u])if(d[v]>d[u]+1){d[v]=d[u]+1;q.push(v)}}return d});
 const spf=(a,b)=>{const d=DST[a][b];return SP&&d>=1&&d<=3?SP[d-1]:SP&&(d===4||d===5)?SP[d+1]:1}; /* 거리 4·5는 SP[5]·SP[6] */
 /* 좌우 한쪽 계수: 세 칸이 중앙선 왼쪽·오른쪽에 나뉘지 않으면 SP[3] (판 모양은 8,9,8,9,8 고정) */
 const SIDE=[8,9,8,9,8].flatMap((n,r)=>Array.from({length:n},(_,c)=>{const x=r%2?c:c+.5;return x<4?-1:x>4?1:0}));
 const sdf=(a,b,c)=>SP&&SP.length>3&&!((SIDE[a]<0||SIDE[b]<0||SIDE[c]<0)&&(SIDE[a]>0||SIDE[b]>0||SIDE[c]>0))?SP[3]:1;
 /* 세 구역 계수: 세 칸이 세로 세 구역(x ≤ 2.5 / 3~5 / ≥ 5.5)에 한 칸씩이면 SP[4] */
 const ZONE=[8,9,8,9,8].flatMap((n,r)=>Array.from({length:n},(_,c)=>{const x=r%2?c:c+.5;return x<=2.5?0:x<5.5?1:2}));
 const zdf=(a,b,c)=>SP&&SP.length>4&&ZONE[a]!==ZONE[b]&&ZONE[a]!==ZONE[c]&&ZONE[b]!==ZONE[c]?SP[4]:1;
 /* 칸 번호 세 구역 계수 SP[7]: 세 칸이 칸 번호 세 구역(칸 번호 × 3 ÷ 줄 칸 수 내림: 8칸 줄 000 111 22, 9칸 줄 000 111 222)에 한 칸씩이면 */
 const ZI=[8,9,8,9,8].flatMap(n=>Array.from({length:n},(_,c)=>Math.floor(c*3/n)));
 const zif=(a,b,c)=>SP&&SP.length>7&&ZI[a]!==ZI[b]&&ZI[a]!==ZI[c]&&ZI[b]!==ZI[c]?SP[7]:1;
 /* 세 줄 다름 계수 SP[8]: 칸 번호 세 구역에 한 칸씩이면서 줄도 모두 다르면 */
 const RW=[8,9,8,9,8].flatMap((n,r)=>Array(n).fill(r));
 const zrf=(a,b,c)=>SP&&SP.length>8&&ZI[a]!==ZI[b]&&ZI[a]!==ZI[c]&&ZI[b]!==ZI[c]&&RW[a]!==RW[b]&&RW[a]!==RW[c]&&RW[b]!==RW[c]?SP[8]:1;
 for(let k=0;k<NT;k++){const[a,b,c]=TT[k];T_LO[k]=(bitLo(a)|bitLo(b)|bitLo(c))>>>0;T_HI[k]=bitHi(a)|bitHi(b)|bitHi(c);TW[k]=(PW?PW[a]*PW[b]*PW[c]:1)*spf(a,b)*spf(a,c)*spf(b,c)*sdf(a,b,c)*zdf(a,b,c)*zif(a,b,c)*zrf(a,b,c)}
 /* 이전 판 기억: 앞에서 나온 당첨 세 칸(SP[10]~)에 SP[9] × (배치 평균 가중치)를 더함 */
 if(SP&&SP.length>10){let M=0;for(let k=0;k<NT;k++)M+=TW[k];M/=NT;for(let i=10;i<SP.length;i++)TW[SP[i]]+=SP[9]*M}
 /* ── 계산 본체 ──
    판 = 칸 비트(앞 32칸 0·뒤 10칸 1): h 닫힌 칸 · w 켜진 '!' · f 찾은 당첨, k = 남은 당첨 수, 남은 배치 번호 = A의 p번째부터 n개.
    한 수 내려갈 때 결과별 배치 번호를 A의 빈 자리(e번째부터)에 이어 쌓고, 돌아오면 그 자리를 다시 씀(배열을 새로 만들지 않아 빠름).
    결과 코드: 0 = '!', 1 = 빈칸, 2+mask = 당첨 (mask: 옆 '!' 중 여전히 켜진 것). d = 깊이: 결과별 수·무게는 깊이마다 따로(CN·CW의 q = d×66번째부터) */
 const EPS=1e-12,B0=new Int32Array(N),B1=new Int32Array(N),N0=new Int32Array(N),N1=new Int32Array(N);
 for(let i=0;i<N;i++){B0[i]=bitLo(i);B1[i]=bitHi(i);for(const j of NBR[i]){N0[i]|=bitLo(j);N1[i]|=bitHi(j)}}
 const A=new Uint16Array(NT*(N+2)),G=new Uint8Array(NT),TC=Uint8Array.from(TT.flat()),NL=Int8Array.from({length:N*6},(_,i)=>NBR[i/6|0][i%6]??-1);
 const CN=new Int32Array((N+2)*66),CW=new Float64Array((N+2)*66),AT=new Int32Array(66),WN=new Uint8Array(6);
 const GS=new Float64Array(N),NS=new Float64Array(N),GM=new Float64Array(N*64),WM=new Uint8Array(N),W0=new Int32Array(N*6),W1=new Int32Array(N*6);
 /* 칸 t 옆의 켜진 '!' → WN(번호 순), 돌려줌 = 수 */
 function warnNb(t,w0,w1){let m=0;if(w0&N0[t]|w1&N1[t])for(let q=t*6,z=q+6;q<z;q++){const i=NL[q];if(i<0)break;if(w0&B0[i]|w1&B1[i])WN[m++]=i}return m}
 /* 100% 당첨 칸(c = 남은 배치 모두에 든 닫힌 칸) 중 옆 '!' 가 가장 많은 칸 */
 function sureOf(c0,c1,w0,w1){let best=-1,bn=-1;for(let t=0;t<N;t++)if(c0&B0[t]|c1&B1[t]){const m=warnNb(t,w0,w1);if(m>bn){bn=m;best=t}}return best}
 /* 기본 정책: 100% 칸, 없으면 당첨 확률 + 정보량(결과별로 나뉜 뒤 남는 비율의 기대 감소)이 가장 큰 칸. only = 1이면 100% 칸만 찾음(없으면 -1)
    배치마다 그 배치가 닿는 칸(당첨 칸과 그 이웃)에만 무게를 더해 모음: GS 당첨 · NS '!' · 나머지는 빈칸, GM = 옆에 '!'(WM개, 그 이웃 비트 W0·W1)가 있는 칸이 당첨일 때 결과별 */
 function pick(p,n,h0,h1,w0,w1,f0,f1,only){
  let c0=h0,c1=h1,W=0;
  for(let i=p,z=p+n;i<z&&(c0|c1);i++){const v=A[i];c0&=T_LO[v];c1&=T_HI[v]}
  if(c0|c1)return sureOf(c0,c1,w0,w1);if(only)return -1;
  const warn=w0|w1;let r0=0,r1=0; /* 닿은 칸: 나머지 칸은 결과가 늘 빈칸이라 볼 것이 없음 */
  for(let i=p,z=p+n;i<z;i++){const v=A[i],w=TW[v],lo=T_LO[v]&~f0,hi=T_HI[v]&~f1;let x=0,y=0;W+=w;
   for(let q=v*3,r=q+3;q<r;q++){const t=TC[q];if(f0&B0[t]|f1&B1[t])continue;
    x|=N0[t];y|=N1[t];
    if(warn){if(GS[t]===0){const m=WM[t]=warnNb(t,w0,w1);for(let j=0;j<m;j++){W0[t*6+j]=N0[WN[j]]&~B0[t];W1[t*6+j]=N1[WN[j]]&~B1[t]}if(m)for(let c=t*64,l=c+(1<<m);c<l;c++)GM[c]=0}
     const m=WM[t];if(m){let c=t*64;for(let j=0,u=t*6;j<m;j++,u++)if(lo&W0[u]|hi&W1[u])c+=1<<j;GM[c]+=w}}
    GS[t]+=w}
   x&=h0&~lo;y&=h1&~hi;r0|=x|lo;r1|=y|hi;
   while(x){const b=31-clz(x);x^=1<<b;NS[b]+=w}while(y){const b=31-clz(y);y^=1<<b;NS[32+b]+=w}}
  let best=-1,bs=-Infinity;
  for(;r0|r1;){const b=r0?r0&-r0:r1&-r1,t=r0?31-clz(b):63-clz(b);if(r0)r0^=b;else r1^=b; /* 번호가 작은 칸부터 */
   const g=GS[t],x=NS[t],y=W-g-x;let ss=x*x+y*y;GS[t]=NS[t]=0;
   if(warn&&g&&WM[t])for(let c=t*64,z=c+(1<<WM[t]);c<z;c++)ss+=GM[c]*GM[c];else ss+=g*g;
   const v=g/W+(1-ss/(W*W));if(v>bs+EPS){bs=v;best=t}}
  return best}
 /* 칸 t를 눌렀을 때 배치를 결과별로 나눔: 수 CN·무게 CW, 배치 번호는 A의 e번째부터 코드 순. 돌려줌 = 코드 수 */
 function cut(p,n,t,w0,w1,f0,f1,e,q){
  const b0=B0[t],b1=B1[t],s0=N0[t]&~f0,s1=N1[t]&~f1,g0=~(f0|b0),g1=~(f1|b1),m=warnNb(t,w0,w1),z=2+(1<<m);
  for(let c=0;c<z;c++)CN[q+c]=CW[q+c]=0;
  for(let i=0;i<n;i++){const v=A[p+i],lo=T_LO[v],hi=T_HI[v];let c;
   if(lo&b0|hi&b1){c=2;for(let j=0;j<m;j++)if(lo&g0&N0[WN[j]]|hi&g1&N1[WN[j]])c+=1<<j}else c=lo&s0|hi&s1?0:1;
   G[i]=c;CN[q+c]++;CW[q+c]+=TW[v]}
  for(let c=0,o=e;c<z;c++){AT[c]=o;o+=CN[q+c]}
  for(let i=0;i<n;i++)A[AT[G[i]]++]=A[p+i];
  return z}
 /* t를 눌러 결과 c가 나온 뒤의 기대 클릭 수(그 결과의 배치 = A의 p번째부터 n개). f = 그 뒤를 셈하는 함수: base 기본 정책 · rollout 한 수 더 롤아웃 */
 function next(p,n,t,c,h0,h1,w0,w1,f0,f1,k,e,d,f){
  if(c>1&&!--k)return 0;if(n===1)return k;
  const b0=B0[t],b1=B1[t];h0&=~b0;h1&=~b1;
  if(c===0){w0|=b0;w1|=b1}else if(c===1){h0&=~N0[t];h1&=~N1[t]}
  else{const m=warnNb(t,w0,w1);for(let j=0;j<m;j++)if(!(c-2&1<<j)){w0&=~B0[WN[j]];w1&=~B1[WN[j]]}f0|=b0;f1|=b1}
  return f(p,n,h0,h1,w0,w1,f0,f1,k,e,d)}
 /* 기본 정책 값 기억: 판을 두 번 섞은 수(MK 앞 두 칸) → 값(MV 둘째 칸, 0 = 빈 자리). 한 자리 16바이트에 모아 한 번에 읽음. 값은 정확값이라 지워져도 결과는 같고 속도만 달라짐(휴대폰 메모리 고려해 보통 30만 개까지) */
 const MS=1<<MB,MV=new Float64Array(MS*2),MK=new Int32Array(MV.buffer);let used=0;
 /* 기본 정책으로 끝까지 진행할 때의 기대 클릭 수(정확값). 셈에 상관없는 것은 빼고 기억함(다른 차례로 와도 같은 판이 되게):
    상관없는 칸(U0·U1 밖)은 고르지 않고, 하나 남았으면 '!'가 꺼지든 말든 끝 */
 function base(p,n,h0,h1,w0,w1,f0,f1,k,e,d){
  let x=0x811c9dc5|0,y=0x9747b28c|0,r0=0,r1=0; /* 낱말마다 곱셈을 한 번씩 거쳐야 함: 두 낱말이 곱셈 없이 이어지면 다른 판이 같은 열쇠가 됨 */
  const mix=v=>{x=imul(x^x>>>16^v,0x01000193);y=imul(y^y>>>15^v,0x5bd1e995)};
  for(let i=p,z=p+n;i<z;i++){const v=A[i];r0|=T_LO[v];r1|=T_HI[v];mix(v)}
  touch(r0&~f0,r1&~f1);h0&=U0;h1&=U1;if(k===1)w0=w1=0;
  mix(h0);mix(h1);mix(w0);mix(w1);mix(f0);mix(f1);mix(n);
  let s=(y^y>>>13)&MS-1;while(MV[2*s+1]!==0){if(MK[4*s]===x&&MK[4*s+1]===y)return MV[2*s+1];s=s+1&MS-1}
  const t=pick(p,n,h0,h1,w0,w1,f0,f1,0),q=d*66,z=cut(p,n,t,w0,w1,f0,f1,e,q);
  let W=0,sum=0;for(let c=0,o=e;c<z;c++){const m=CN[q+c];if(!m)continue;const w=CW[q+c];W+=w;sum+=w*next(o,m,t,c,h0,h1,w0,w1,f0,f1,k,e+n,d+1,base);o+=m}
  const v=1+sum/W;if(used>MS*.57){MV.fill(0);used=0}
  s=(y^y>>>13)&MS-1;while(MV[2*s+1]!==0)s=s+1&MS-1;MK[4*s]=x;MK[4*s+1]=y;MV[2*s+1]=v;used++;return v}
 /* 칸 t를 누른 뒤의 기대 클릭 수. 무거운 결과부터 더하다가 bound를 넘으면 그만둠(남은 결과도 적어도 남은 당첨 수만큼은 듦 = rest. 끝자리 차이로 동점이 갈리지 않게 여유 1e-9) */
 function after(p,n,t,h0,h1,w0,w1,f0,f1,k,e,d,f,bound){
  const q=d*66,z=cut(p,n,t,w0,w1,f0,f1,e,q),o=[];for(let c=0,a=e;c<z;c++)if(CN[q+c]){o.push([CW[q+c],c,a,CN[q+c]]);a+=CN[q+c]}
  o.sort((a,b)=>b[0]-a[0]);const least=g=>g[0]*(g[1]>1?k-1:k);let W=0,sum=0,rest=0;for(const g of o){W+=g[0];rest+=least(g)}
  for(const g of o){rest-=least(g);sum+=g[0]*next(g[2],g[3],t,g[1],h0,h1,w0,w1,f0,f1,k,e+n,d+1,f);if(1+sum/W>bound||1+(sum+rest)/W>bound+1e-9)return Infinity}
  return 1+sum/W}
 /* 상관있는 칸(남은 당첨 후보와 그 이웃) → U0·U1. 나머지 닫힌 칸은 결과가 늘 빈칸이라, 눌러도 한 번 버릴 뿐 남은 판은 그대로 */
 let U0=0,U1=0;
 function touch(r0,r1){U0=r0;U1=r1;while(r0){const b=31-clz(r0);r0^=1<<b;U0|=N0[b];U1|=N1[b]}while(r1){const b=63-clz(r1);r1^=1<<b-32;U0|=N0[b];U1|=N1[b]}}
 function reach(p,n,f0,f1){let r0=0,r1=0;for(let i=p,z=p+n;i<z;i++){const v=A[i];r0|=T_LO[v];r1|=T_HI[v]}touch(r0&~f0,r1&~f1)}
 /* 한 수 롤아웃: 모든 후보를 "누른 뒤 기본 정책"으로 평가한 최솟값 */
 function rollout(p,n,h0,h1,w0,w1,f0,f1,k,e,d){
  const s=pick(p,n,h0,h1,w0,w1,f0,f1,1);if(s>=0)return after(p,n,s,h0,h1,w0,w1,f0,f1,k,e,d,rollout,Infinity);
  reach(p,n,f0,f1);const g0=h0&U0,g1=h1&U1;
  let best=Infinity;for(let t=0;t<N;t++)if(g0&B0[t]|g1&B1[t]){const v=after(p,n,t,h0,h1,w0,w1,f0,f1,k,e,d,base,best);if(v<best)best=v}
  return best}
 const TOPK=6,DEEP=2500;
 /* 추천 칸. all = 1이면 칸마다 [칸, 기대 클릭 수](100% 칸이 있으면 그 칸만), 2이면 그중 한 수 더 롤아웃하기 전 값 */
 function decide(p,n,h0,h1,w0,w1,f0,f1,k,e,d,all){
  const s=pick(p,n,h0,h1,w0,w1,f0,f1,1);if(s>=0)return all?[[s]]:s;
  const cost=(t,f,bound)=>after(p,n,t,h0,h1,w0,w1,f0,f1,k,e,d,f,bound),ex=[];
  reach(p,n,f0,f1);const g0=h0&U0,g1=h1&U1,near=t=>g0&B0[t]|g1&B1[t];let idle=0; /* 상관없는 칸은 값이 모두 같아 한 번만 셈함 */
  for(let t=0;t<N;t++)if(h0&B0[t]|h1&B1[t])ex.push([t,near(t)?cost(t,base,Infinity):idle||=cost(t,base,Infinity)]);
  if(n<=DEEP&&all!==2){let bound=Infinity;for(const x of ex.slice().sort((a,c)=>a[1]-c[1]).slice(0,TOPK))if(near(x[0])){const v=cost(x[0],rollout,bound);if(v<bound)bound=v;if(v<Infinity)x[1]=v}}
  if(all)return ex;
  let min=Infinity;for(const x of ex)if(x[1]<min)min=x[1];
  for(const x of ex)if(x[1]-min<1e-9)return x[0]; /* 동점이면 번호가 작은 칸 */
  return -1}
 /* 판을 비트로 바꿔 f에 넘김. st = 칸 상태('hidden' 닫힘 / 'x' / 'gift' 당첨 / 'warn' ! / 'open' 열림), L = 남은 배치 번호 */
 const from=(st,L,f,all)=>{
  let h0=0,h1=0,w0=0,w1=0,f0=0,f1=0,k=GIFTS;const n=L.length;
  st.forEach((s,i)=>{if(s==='hidden'){h0|=B0[i];h1|=B1[i]}else if(s==='warn'){w0|=B0[i];w1|=B1[i]}else if(s==='gift'){f0|=B0[i];f1|=B1[i];k--}});
  if(k<=0||!n)return -1;
  for(let i=0;i<n;i++)A[i]=L[i];
  return f(0,n,h0,h1,w0,w1,f0,f1,k,n,0,all)};
 const run=(st,L,all)=>from(st,L,decide,all);
 run.on={A,B0,B1,CN,CW,TW,cut,next,base,decide,from}; /* 표 만들기 도구(tools/table/pol.js)가 같은 계산을 끝까지 이어 가는 데 씀 */
 return run}

/* 가중치(pw)별 계산기: pw가 없으면 균등. 보통 prior.js의 PF를 넘김. 가중치가 바뀌면(✕ 쌍별 PF 등) 새 계산기·새 워커를 만들고 옛 것은 버림 */
const rollEng=new Map();
/* 간격 계수(prior.js의 PRIOR_SP)는 가중치(pw)를 넘길 때만 함께 씀: pw 없음 = 균등(간격 없음) */
/* 계수 9개(모자라면 1로 채움: 예전 5·7·8개짜리 prior.js도 그대로 동작) + 기억 [κ, 기억한 당첨 세 칸...] */
const rollSP=pw=>{if(!pw||typeof PRIOR_SP==='undefined')return null;const h=Array.from(PRIOR_SP).slice(0,9);while(h.length<9)h.push(1);
 return h.concat(typeof PRIOR_SEEN!=='undefined'&&PRIOR_SEEN.length&&PRIOR_SP.length>4?[PRIOR_MEM,...PRIOR_SEEN]:[])};
const rollKey=pw=>pw?Array.prototype.join.call(pw,',')+'|'+(rollSP(pw)||[]).join(','):'u';
function rollDecideFor(pw){const k=rollKey(pw);let d=rollEng.get(k);
 if(!d){if(pw)for(const key of[...rollEng.keys()])if(key!=='u')rollEng.delete(key); /* 옛 가중치 계산기는 버림(메모리) */
  d=rollEngine(NB,T,pw?Array.from(pw):null,rollSP(pw));rollEng.set(k,d)}
 return d}
const rollTIX=new Map();T.forEach((t,k)=>rollTIX.set(t,k)); /* cands()의 트리플 → 번호 */
const ROLL_MAP={c:'hidden',x:'x',f:'gift',h:'warn',o:'open'};
/* 지금 화면 상태(S) → [상태 배열, 남은 배치 번호]. 후보가 없거나 다 찾았으면 null */
function rollInput(){
 const cf=cands();if(!cf.length||found().length>=3)return null;
 return[C.map((_,i)=>ROLL_MAP[state(i)]),cf.map(t=>rollTIX.get(t))]}
/* ✕ 쌍별 칸 가중치: prior.js의 PF를 넘기면 지금 판의 ✕ 쌍에 맞춘 PF × PRIOR_XW로 바꿈 */
function rollPW(pw,st){if(!pw||typeof pfFor!=='function'||typeof PF==='undefined'||pw!==PF)return pw;const xs=[];st.forEach((s,i)=>{if(s==='x')xs.push(i)});return pfFor(xs)}
function rollRec(pw){const a=rollInput();if(!a)return -1;pw=rollPW(pw,a[0]);return rollDecideFor(pw)(a[0],a[1])}
/* 워커는 가중치별로 하나씩 계속 씀(계산 메모가 수를 넘어 이어져서 빨라짐) */
const rollWs=new Map();let rollSeq=0;
function rollRecAsync(pw){
 const a=rollInput();if(!a)return Promise.resolve(-1);pw=rollPW(pw,a[0]);
 const k=rollKey(pw),sync=()=>rollDecideFor(pw)(a[0],a[1]);
 let w=rollWs.get(k);
 try{
  if(!w){
   if(pw)for(const[key,ow]of[...rollWs])if(key!=='u'){try{ow.terminate()}catch(_){}rollWs.delete(key)} /* 옛 가중치 워커는 끝냄 */
   const src='const decide=('+rollEngine.toString()+')('+JSON.stringify(NB)+','+JSON.stringify(T)+','+(pw?JSON.stringify(Array.from(pw)):'null')+','+JSON.stringify(rollSP(pw))+');onmessage=e=>postMessage({id:e.data.id,r:decide(e.data.st,e.data.ls)});';
   w=new Worker(URL.createObjectURL(new Blob([src],{type:'text/javascript'})));rollWs.set(k,w)}
 }catch(e){console.error(e);return Promise.resolve(sync())} /* 워커를 못 쓰면 바로 계산 */
 const id=++rollSeq;
 return new Promise(res=>{
  w.onmessage=e=>{if(e.data.id===id)res(e.data.r)};
  w.onerror=e=>{console.error(e);try{w.terminate()}catch(_){}if(rollWs.get(k)===w)rollWs.delete(k);res(sync())}; /* 워커 오류 → 바로 계산 */
  w.postMessage({id,st:a[0],ls:a[1]})})}
