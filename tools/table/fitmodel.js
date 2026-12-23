// node fitmodel.js [기록 파일, 기본 records.txt] [--write] [--cv [K]] [--holdout <이전 prior.js>]
// 판 기록(한 줄에 "x : 2-4 4-6 y : 3-2 3-3 5-8")으로 당첨 모델을 맞춤:
//   P(당첨 세 칸 a,b,c | ✕) ∝ w[a]·w[b]·w[c] · s[d(a,b)]·s[d(a,c)]·s[d(b,c)] · (세 칸이 한쪽이면 q) · (칸 번호 세 구역에 한 칸씩이면 zi) · (그러면서 줄도 다르면 zr)
//   w = 칸별 가중치(exp(u)), s[d] = 두 당첨 칸 사이 거리 d(1~5)의 간격 계수(6 이상은 1)
//   q = 좌우 한쪽 계수: 세 칸이 세로 중앙선(가운데 칸 x=4) 기준으로 왼쪽(x<4)과 오른쪽(x>4)에 나뉘지 않을 때 곱하는 값
//   z = 세 구역 계수: 세 칸이 세로 세 구역(x ≤ 2.5 / 3~5 / ≥ 5.5)에 한 칸씩 있을 때 곱하는 값
//   s4, s5 = 두 당첨 칸 사이 거리 4·5의 간격 계수(6 이상은 1). 393판 대칭 학습 5겹 교차검증 +0.013 nats/판, 최근 58·28판 시험도 모두 나음
//   zi = 칸 번호 세 구역 계수: 세 칸이 칸 번호 세 구역(칸 번호 × 3 ÷ 줄 칸 수 내림: 8칸 줄 000 111 22, 9칸 줄 000 111 222)에 한 칸씩이면 곱함.
//        좌우 비대칭이라 학습 때 좌우 뒤집기를 쓰지 않음(위아래 뒤집기만). 419판 5겹 교차검증 +0.10 nats/판, 최근 58·28판 시험도 모두 나음
//   zr = 세 칸이 칸 번호 세 구역에 한 칸씩이면서 줄도 모두 다르면 곱함(419판 3시험 모두 나음)
//   → prior.js의 PRIOR_SP = [s1, s2, s3, q, z, s4, s5, zi, zr] (끈 계수는 1, 지금은 z를 끔: 칸 번호 세 구역과 겹쳐 동점)
// ✕ 같은 줄·구역 계수 xr(지금은 끔): 칸이 ✕ 칸과 같은 줄이면서 같은 칸 번호 구역이면 그 칸 가중치에 곱함(✕ 위치에 따라 다름)
//   켜면 prior.js의 PRIOR_XW[쌍][칸] = ✕ 쌍(PX 순서)별 칸 가중치 곱셈표. 앱·표 계산 모두 PF × PRIOR_XW[쌍]을 칸 가중치로 씀(표 도구 pol.js는 화면의 pfFor를 그대로 부름)
//   419판에서는 3시험 모두 나았지만 479판에서는 최근 58·28판 시험이 나빠져 끔 → PRIOR_XW = [] (모두 1)
// 시험했지만 넣지 않은 것: ✕ 쌍별 칸 보정(과적합), 혼합 모델(구역 규칙 판 비율 π≈0.54, 조금 나쁨), ✕ 쌍별 구역 계수, 칸 번호 여섯·네 구역, 같은 줄 이웃 간격, 행 구역, 좌우 3종 대칭 늘리기
// 이전 판 기억: 앞에서 나온 당첨 세 칸(PRIOR_SEEN, 트리플 번호)에 κ × (전체 배치 평균 가중치)를 더함 → PRIOR_MEM = κ
//   κ는 시간 순 우도(각 판은 그 앞의 판들만 기억)로 맞춤. 판 목록이 정해져 있다는 가설(같은 당첨 세 칸 반복이 무작위의 2.5배).
// u에는 0쪽으로 당기는 벌점(LAM)과, 같은 줄·같은 칸 번호 구역 칸끼리 그 평균 쪽으로 당기는 묶음 벌점(LAMG)을 둠.
//   419판 시험(5겹 교차검증·최근 58판·최근 28판 합)에서 LAM 0.75 + LAMG 10이 가장 좋았음
// --write: js/prior.js의 PRIOR_CNT / PRIOR_EXPO / PRIOR_U / PRIOR_SP / PRIOR_XW / PRIOR_SEEN / PRIOR_MEM 줄을 새 값으로 바꿈
// --nosym: 대칭 늘리기 끄기(아래 설명)
// --cv [K]: K겹 교차검증(기본 3, 판 번호 % K로 나눔). 처음 보는 판의 당첨 세 칸 로그우도를 모델별로 비교
const fs=require('fs'),path=require('path'),{records}=require('./app.js');
const LAM=0.75,LAMG=10,ITER=3000,TOL=1e-9;
const R=[8,9,8,9,8],C=[];R.forEach((n,r)=>{for(let c=0;c<n;c++)C.push({r,x:r%2?c:c+.5})});
const NB=C.map((a,i)=>C.map((_,j)=>j).filter(j=>{const b=C[j],dr=Math.abs(a.r-b.r),dx=Math.abs(a.x-b.x);return j!=i&&((dr==0&&dx==1)||(dr==1&&dx==.5))}));
const D=NB.map((_,s)=>{const d=Array(42).fill(99);d[s]=0;const q=[s];while(q.length){const u=q.shift();for(const v of NB[u])if(d[v]>d[u]+1){d[v]=d[u]+1;q.push(v)}}return d});
const T=[];for(let a=0;a<42;a++)for(let b=a+1;b<42;b++)for(let c=b+1;c<42;c++)T.push([a,b,c]);
// 특징 9개: 거리 1·2·3인 쌍의 수, 좌우 한쪽(나뉘지 않음)이면 1, 세로 세 구역에 한 칸씩이면 1, 거리 4·5인 쌍의 수, 칸 번호 세 구역에 한 칸씩이면 1, 그러면서 줄도 모두 다르면 1
const NF=9,oneSide=t=>!(t.some(i=>C[i].x<4)&&t.some(i=>C[i].x>4));
const ZONE=C.map(c=>c.x<=2.5?0:c.x<5.5?1:2),zone3=t=>new Set(t.map(i=>ZONE[i])).size===3;
// 칸 번호 세 구역(줄마다 칸 번호 × 3 ÷ 칸 수 내림)
const ZI=R.flatMap(n=>Array.from({length:n},(_,c)=>Math.floor(c*3/n))),dif3=(Z,t)=>new Set(t.map(i=>Z[i])).size===3;
const NT=T.length,TF=new Int8Array(NT*NF);T.forEach((t,k)=>{const[a,b,c]=t;for(const d of[D[a][b],D[a][c],D[b][c]]){if(d<=3)TF[k*NF+d-1]++;else if(d<=5)TF[k*NF+d+1]++}TF[k*NF+3]=oneSide(t)?1:0;TF[k*NF+4]=zone3(t)?1:0;TF[k*NF+7]=dif3(ZI,t)?1:0;TF[k*NF+8]=dif3(ZI,t)&&new Set(t.map(i=>C[i].r)).size===3?1:0});
// 묶음 벌점의 무리: 줄 × 칸 번호 구역
const GK=C.map((c,i)=>c.r*3+ZI[i]);
// ✕ 같은 줄·구역 칸(판마다): 그 판의 ✕ 칸과 같은 줄이면서 같은 칸 번호 구역
const xrzOf=xs=>Int8Array.from(C.map((c,i)=>xs.some(x=>C[x].r===c.r&&ZI[x]===ZI[i])?1:0));
const PX=[9,10,11,12,13,15,18,19,20]; // ✕ 쌍(작은 쪽 칸 번호) 순서 = PRIOR_XW 순서
const args=process.argv.slice(2);
const file=args[0]&&!args[0].startsWith('--')?args[0]:path.join(__dirname,'records.txt');
// 대칭 늘리기(기본 켜짐, --nosym으로 끔): 판마다 뒤집은 판을 더해 칸 가중치·계수(u, SP)를 맞춤.
//   391판 기준 5겹 교차검증 +0.052 nats/판, 최근 58판·28판 시험에서도 모두 나음(늘리지 않은 원자료가 가장 나빴음). 기억(κ, PRIOR_SEEN)은 원래 판으로만
// ✕ 자리가 같은 판은 남은 배치 L·✕ 계수 xc가 같음 → 한 묶음(box)을 함께 씀
const BOX=new Map(),boxOf=xs=>{const k=Math.min(...xs)*42+Math.max(...xs);if(!BOX.has(k))BOX.set(k,{L:Int32Array.from(T.keys()).filter(k=>!T[k].some(i=>xs.includes(i))),xc:xrzOf(xs)});return BOX.get(k)};
const NO=new Map(T.map((t,k)=>[t.join(),k])),mkG=(xs,ys)=>{ys=ys.slice().sort((a,b)=>a-b);const box=boxOf(xs);return{box,L:box.L,y:NO.get(ys.join()),xs,ys,xc:box.xc}},G=records(fs.readFileSync(file,'utf8')).map(g=>mkG(g.x,g.y));
const cellAt=(r,x)=>C.findIndex(c=>c.r===r&&c.x===x),FL=[i=>cellAt(4-C[i].r,C[i].x),i=>cellAt(C[i].r,8-C[i].x)];FL.push(i=>FL[0](FL[1](i)));
// 칸 번호 세 구역이 좌우 비대칭이라 기본은 위아래 뒤집기만 씀(419판: 위아래만 0.711 vs 3종 0.663). --sym3이면 예전처럼 3종 모두
// 최종 모델 5겹 교차검증(판당 균등 대비 nats): 419판 0.736, 479판 0.758 (이전 방식 3종 대칭·벌점 3은 419판 0.607, 479판 0.629)
const SYM=!args.includes('--nosym'),FLS=args.includes('--sym3')?FL:[FL[0]],GF=SYM?G.concat(...FLS.map(f=>G.map(g=>mkG(g.xs.map(f),g.ys.map(f))))):G;
// on = 쓰는 특징(0/1 4개). 꺼진 특징의 계수는 0(곱하는 값 1)으로 고정
// lt = 특징 계수 NF개 + [✕ 같은 줄·구역 계수(로그)]. on = 쓰는 것(0/1). 꺼진 것은 0(곱하는 값 1)으로 고정
// 배치를 모두 더하는 것은 ✕ 자리마다 한 번만(판마다 하던 것을 2026-12-23에 바꿈: 1,107판 학습 4코어 23분 → 10초 안쪽, 답은 끝자리까지 같음)
function pass(G,u,lt,on){let s=0;const gu=new Float64Array(42),gt=new Float64Array(NF+1),lx=lt[NF]||0,sums=new Map();
 const sumOf=({L,xc})=>{let Z=0;const eu=new Float64Array(42),et=new Float64Array(NF+1);
  for(let i=0;i<L.length;i++){const k=L[i],[a,b,c]=T[k],o=k*NF,nx=xc[a]+xc[b]+xc[c];let e=u[a]+u[b]+u[c]+lx*nx;for(let j=0;j<NF;j++)e+=TF[o+j]*lt[j];
   const w=Math.exp(e);Z+=w;eu[a]+=w;eu[b]+=w;eu[c]+=w;for(let j=0;j<NF;j++)et[j]+=w*TF[o+j];et[NF]+=w*nx}
  return{Z,eu,et}};
 for(const{box,y,xc}of G){if(!sums.has(box))sums.set(box,sumOf(box));const{Z,eu,et}=sums.get(box);
  const[a,b,c]=T[y],ny=xc[a]+xc[b]+xc[c];let e=u[a]+u[b]+u[c]+lx*ny;for(let j=0;j<NF;j++)e+=TF[y*NF+j]*lt[j];s+=e-Math.log(Z);
  gu[a]++;gu[b]++;gu[c]++;for(let i=0;i<42;i++)gu[i]-=eu[i]/Z;for(let j=0;j<NF;j++)gt[j]+=TF[y*NF+j]-et[j]/Z;gt[NF]+=ny-et[NF]/Z}
 for(let j=0;j<=NF;j++)if(!on[j])gt[j]=0;
 let pen=0;for(let i=0;i<42;i++){pen+=u[i]*u[i];gu[i]-=LAM*u[i]}
 // 묶음 벌점: 같은 무리(줄 × 칸 번호 구역) 평균 쪽으로
 const gs=new Float64Array(15),gn=new Float64Array(15);for(let i=0;i<42;i++){gs[GK[i]]+=u[i];gn[GK[i]]++}
 let pg=0;for(let i=0;i<42;i++){const d=u[i]-gs[GK[i]]/gn[GK[i]];pg+=d*d;gu[i]-=LAMG*d}
 return{s:s-LAM*pen/2-LAMG*pg/2,ll:s,gu,gt}}
// 경사 상승(되돌림 있는 보폭 조절)
function fit(G,on){let u=new Float64Array(42),lt=new Float64Array(NF+1),cur=pass(G,u,lt,on),step=4/G.length,it=0;
 for(;it<ITER;it++){const u2=u.map((v,i)=>v+step*cur.gu[i]),l2=lt.map((v,j)=>v+step*cur.gt[j]),nx=pass(G,u2,l2,on);
  if(nx.s>=cur.s){const d=nx.s-cur.s;u=u2;lt=l2;cur=nx;step*=1.2;if(d<TOL)break}else step/=2}
 return{u,lt,it,obj:cur.s}}
// 모델이 보는 "세 칸이 좌우로 나뉘는" 확률의 판 평균
function splitRate(G,u,lt){let s=0;const of=new Map();for(const{L}of G){if(of.has(L)){s+=of.get(L);continue}let Z=0,Zs=0;for(let i=0;i<L.length;i++){const k=L[i],[a,b,c]=T[k];let e=u[a]+u[b]+u[c];for(let j=0;j<NF;j++)e+=TF[k*NF+j]*lt[j];const w=Math.exp(e);Z+=w;if(!TF[k*NF+3])Zs+=w}of.set(L,Zs/Z);s+=Zs/Z}return s/G.length}
// 이전 판 기억: 판 i의 기억 = 그 앞 판들의 당첨 세 칸(중복 제거). 가중치 = 기본 가중치 + κ·M (M = 전체 배치 평균 기본 가중치)
const baseW=(u,lt)=>{const w=new Float64Array(NT);for(let k=0;k<NT;k++){const[a,b,c]=T[k];let e=u[a]+u[b]+u[c];for(let j=0;j<NF;j++)e+=TF[k*NF+j]*lt[j];w[k]=Math.exp(e)}return w};
const PREV=G.map((_,i)=>[...new Set(G.slice(0,i).map(g=>g.y))]);
// 판마다: 기본 가중치 × ✕ 계수(앱의 PF × PRIOR_XW와 같음). M = 그 판 ✕ 쌍으로 계산한 전체 배치 평균 가중치(앱 rollEngine과 같은 계산)
function memPre(u,lt){const w=baseW(u,lt),lx=lt[NF]||0,of=new Map();return G.map((g,i)=>{const f=Float64Array.from(g.xc,v=>Math.exp(lx*v)),wk=k=>{const[a,b,c]=T[k];return w[k]*f[a]*f[b]*f[c]};
 if(!of.has(g.box)){let M=0;for(let k=0;k<NT;k++)M+=wk(k);M/=NT;let Z=0;for(let j=0;j<g.L.length;j++)Z+=wk(g.L[j]);of.set(g.box,{M,Z})}
 const seen=PREV[i].filter(k=>!T[k].some(c=>g.xs.includes(c)));return{...of.get(g.box),wy:wk(g.y),n:seen.length,hit:seen.includes(g.y)}})}
const memLL=(p,kp)=>Math.log(p.wy+(p.hit?kp*p.M:0))-Math.log(p.Z+kp*p.M*p.n);
function fitKappa(u,lt){const P=memPre(u,lt);let best=0,bv=-Infinity;for(let e=-3;e<=4.01;e+=0.05){const kp=Math.pow(2,e);let s=0;for(const p of P)s+=memLL(p,kp);if(s>bv){bv=s;best=kp}}
 let s0=0;for(const p of P)s0+=memLL(p,0);return{kappa:+best.toFixed(4),gain:+(bv-s0).toFixed(2)}}
const realSplit=G.filter(g=>!TF[g.y*NF+3]).length/G.length;
const MODELS={'균등':[0,0,0,0,0],'칸만':null,'칸+간격':[1,1,1,0,0],'칸+간격+좌우':[1,1,1,1,0],'+세구역':[1,1,1,1,1,0,0],'+거리4·5':[1,1,1,1,1,1,1],'+칸번호세구역':[1,1,1,1,1,1,1,1],'칸번호세구역(세구역뺌)':[1,1,1,1,0,1,1,1],'+✕같은줄구역':[1,1,1,1,0,1,1,1,1,1],'최종(세줄다름)':[1,1,1,1,0,1,1,1,1,0]};
// ✕ 같은 줄·구역 계수는 419판에서는 3시험 모두 나았지만 479판에서는 최근 58·28판이 나빠져(합 2.474 vs 2.423) 끔 → PRIOR_XW는 빈 표
const ON=MODELS[process.env.ZMODEL||'최종(세줄다름)']; // 실제로 쓰는 모델
if(args.includes('--cv')){const K=+args[args.indexOf('--cv')+1]||3;
 console.log(`${G.length}판 ${K}겹 교차검증 — 처음 보는 판의 로그우도 합(클수록 좋음), 균등 대비 nats / 좌우 나뉨 확률(실제 ${(realSplit*100).toFixed(1)}%)`);
 const res={};for(const[name,on]of Object.entries(MODELS)){let ll=0;
  for(let f=0;f<K;f++){const tr=G.filter((_,i)=>i%K!==f),te=G.filter((_,i)=>i%K===f);
   if(name==='균등'){ll+=pass(te,new Float64Array(42),new Float64Array(NF),on).ll;continue}
   const m=fit(tr,on||[0,0,0,0,0]);ll+=pass(te,m.u,m.lt,on||[0,0,0,0,0]).ll}
  res[name]=ll;const m=name==='균등'?{u:new Float64Array(42),lt:new Float64Array(NF)}:fit(G,on||[0,0,0,0,0]);
  console.log(`  ${name.padEnd(8)} ${(ll-res['균등']).toFixed(2).padStart(8)} nats   좌우 나뉨 ${(splitRate(G,m.u,m.lt)*100).toFixed(1)}%`+(on&&on[3]?`   q=${Math.exp(m.lt[3]).toFixed(4)}`:'')+(on&&on[4]?`   z=${Math.exp(m.lt[4]).toFixed(4)}`:''))}
 // 기억 계수: 접기마다 학습 판으로 u·계수를 맞추고, 시험 판은 "그 판보다 앞선 모든 판"을 기억으로 씀
 for(const kp of[0.5,1,2,4,8]){let d=0;for(let f=0;f<K;f++){const tr=G.filter((_,i)=>i%K!==f),m=fit(tr,ON);const P=memPre(m.u,m.lt);G.forEach((g,i)=>{if(i%K===f)d+=memLL(P[i],kp)-memLL(P[i],0)})}
  console.log(`  +기억 κ=${kp}`.padEnd(12)+` ${(d+res['+거리4·5']-res['균등']).toFixed(2).padStart(8)} nats  (거리4·5 대비 ${d>=0?'+':''}${d.toFixed(2)})`)}
 process.exit(0)}
// --holdout <이전 prior.js>: 머지 판정 4c. 이전 버전이 학습하지 않은 최근 판(H판)을 떼어 두고, 나머지로 새로 학습한 모델과 이전 모델이
//   그 판들의 당첨 세 칸을 얼마나 잘 맞히는지(로그우도) 판별로 비교. 기억은 두 모델 모두 자기 학습 판만. H = min(새로 생긴 판, max(30, 15%))
if(args.includes('--holdout')){const op=args[args.indexOf('--holdout')+1],os=fs.readFileSync(op,'utf8');
 const arr=n=>{const m=os.match(new RegExp('const '+n+'=(\\[[^\\]]*\\])'));if(!m)throw new Error('이전 prior.js: '+n);return JSON.parse(m[1])};
 const N=G.length,Nold=Math.max(...arr('PRIOR_EXPO')),out=o=>{console.log(JSON.stringify(o));process.exit(0)};
 if(N-Nold<30)out({ok:false,N,Nold,msg:'이전 버전 뒤 새 판 '+(N-Nold)+'판 (30판 이상 필요)'});
 const H=Math.min(N-Nold,Math.max(30,Math.round(N*.15))),NT0=N-H,tr=G.slice(0,NT0),te=G.slice(NT0);
 const trF=SYM?tr.concat(...FLS.map(f=>tr.map(g=>mkG(g.xs.map(f),g.ys.map(f))))):tr,mn=fit(trF,ON);
 const Pn=memPre(mn.u,mn.lt).slice(0,NT0);let kn=0,bv=-Infinity;for(let e=-3;e<=4.01;e+=0.05){const kp=Math.pow(2,e);let s=0;for(const p of Pn)s+=memLL(p,kp);if(s>bv){bv=s;kn=kp}}
 const ll=(w,seen,kp)=>{let M=0;for(let k=0;k<NT;k++)M+=w[k];M/=NT;const S=new Set(seen);
  return te.map(g=>{let Z=0;for(let j=0;j<g.L.length;j++)Z+=w[g.L[j]];const n=[...S].filter(k=>!T[k].some(c=>g.xs.includes(c))).length;
   return Math.log(w[g.y]+(S.has(g.y)?kp*M:0))-Math.log(Z+kp*M*n)+Math.log(g.L.length)})};
 const spo=arr('PRIOR_SP'),lto=new Float64Array(NF+1);for(let j=0;j<NF;j++)lto[j]=j<spo.length?Math.log(spo[j]):0;
 const mo=os.match(/const PRIOR_MEM=([^;]*);/),ko=mo?+mo[1]:0;
 const a=ll(baseW(Float64Array.from(arr('PRIOR_U')),lto),arr('PRIOR_SEEN'),ko),b=ll(baseW(mn.u,mn.lt),[...new Set(tr.map(g=>g.y))],kn);
 const d=b.map((v,i)=>v-a[i]),m=d.reduce((x,y)=>x+y)/H,se=Math.sqrt(d.reduce((x,v)=>x+(v-m)**2,0)/(H-1)/H),avg=x=>x.reduce((p,q)=>p+q)/H;
 out({ok:true,N,Nold,H,train:NT0,old:+avg(a).toFixed(4),new:+avg(b).toFixed(4),diff:+m.toFixed(4),se:+se.toFixed(4),z:+(m/se).toFixed(2),kappa:{old:ko,new:+kn.toFixed(4)}})}
const m=fit(GF,ON);
const U=Array.from(m.u,v=>+v.toFixed(5)),SP=Array.from(m.lt.slice(0,NF),v=>+Math.exp(v).toFixed(5)),XR=+Math.exp(m.lt[NF]).toFixed(5);
const XW=ON[NF]?PX.map(p=>Array.from(xrzOf([p,41-p]),v=>v?XR:1)):[]; // 계수를 끄면 빈 표(앱·표 도구 모두 PF 그대로)
const MK=fitKappa(m.u,m.lt),SEEN=[...new Set(G.map(g=>g.y))].sort((a,b)=>a-b);
const cnt=Array(42).fill(0),ex=Array(42).fill(0);for(const{xs,ys}of G){for(let i=0;i<42;i++)if(!xs.includes(i))ex[i]++;for(const y of ys)cnt[y]++}
console.log(JSON.stringify({games:G.length,sym:SYM,iter:m.it,obj:+m.obj.toFixed(4),mem:{kappa:MK.kappa,gainNats:MK.gain,seen:SEEN.length},xr:XR,split:{real:+realSplit.toFixed(4),model:+splitRate(G,m.u,m.lt).toFixed(4)},SP,U}));
if(args.includes('--write')){const pf=path.join(__dirname,'../../js/prior.js');let s=fs.readFileSync(pf,'utf8');
 const rep=(name,val)=>{const re=new RegExp('const '+name+'=\\[[^\\]]*\\];');if(!re.test(s))throw new Error('prior.js: '+name);s=s.replace(re,'const '+name+'='+JSON.stringify(val)+';')};
 rep('PRIOR_CNT',cnt);rep('PRIOR_EXPO',ex);rep('PRIOR_U',U);rep('PRIOR_SP',SP);if(!/const PRIOR_XW=/.test(s))s=s.replace(/(const PRIOR_SP=\[[^\]]*\];)/,'$1\nconst PRIOR_XW=[];');s=s.replace(/const PRIOR_XW=\[[^;]*\];/,()=>'const PRIOR_XW='+JSON.stringify(XW)+';');rep('PRIOR_SEEN',SEEN);
 s=s.replace(/const PRIOR_MEM=[^;]*;/,()=>'const PRIOR_MEM='+MK.kappa+';');if(!/const PRIOR_MEM=/.test(s))throw new Error('prior.js: PRIOR_MEM');
 s=s.replace(/\(현재 \d+판\)/,'(현재 '+G.length+'판)');fs.writeFileSync(pf,s);console.log('prior.js 갱신: '+G.length+'판')}
