// 가설 검사: 지금 모델(js/prior.js가 당첨 세 칸을 놓는 방법, notes/01)에 특징을 하나씩 더하면 처음 보는 판을 더 잘 맞히는지 — 계수(배치 무게에 곱하는 값)를 맞춰 3겹 교차검증(판 번호 % 3)
// 통과 기준: 처음 보는 판 예측이 5 nats 넘게 좋아지는 것만 의미 있음
// 언제: 새 시즌 판이 쌓였을 때 방법이 그대로인지, 새 특징이 도움 되는지(먼저 notes/02에서 이미 탈락했나 봄). 새 특징은 F에 한 줄
// 쓰는 법: node tools/table/analysis/hyp.js [기록 파일, 기본 ../records.txt] → 표: 실제 판 평균 · 모델이 기대한 평균 · z · 맞춘 계수 · 교차검증 개선(nats). 5 nats 미만은 의미 없음
//   특징이 모두 의미 없으면 방법 그대로(1,107판이 그럼). 여럿이 크게 나오면 게임이 바뀐 것 → 어긴 규칙부터(fitmodel.js의 broke)
const path=require('path'),fs=require('fs'),{C,DST:D,T}=require('../eng.js'),APP=require('../app.js'),A=APP.load(),RULE=A.run('RULE_OF');
const REC=process.argv[2]&&!process.argv[2].startsWith('-')?process.argv[2]:path.join(__dirname,'../records.txt'),TK=new Map(T.map((t,k)=>[t.join(','),k])),PAIRS=APP.PAIRS.map(p=>p[0]);
const G=APP.records(fs.readFileSync(REC,'utf8')).map(({x,y},n)=>({n,p:PAIRS.indexOf(Math.min(...x)),y:TK.get(y.join(','))})),N=G.length;
/* ✕ 쌍마다: 놓을 수 있는 배치 번호 LP · 배치 번호 → 자리 POS · 지금 모델의 무게 W */
const LP=PAIRS.map(x=>T.flatMap((t,k)=>t.includes(x)||t.includes(41-x)?[]:[k])),POS=LP.map(L=>{const m=new Int32Array(T.length).fill(-1);L.forEach((k,i)=>m[k]=i);return m}),W=PAIRS.map((x,p)=>{const w=A.weights([x,41-x]);return Float64Array.from(LP[p],k=>w[k])});
const two=t=>[[t[0],t[1]],[t[0],t[2]],[t[1],t[2]]],far=d=>t=>two(t).filter(([a,b])=>D[a][b]===d).length,kinds=(t,f)=>new Set(t.map(f)).size,count=f=>t=>t.filter(f).length;
const side=i=>Math.sign(C[i].x-4),vert=i=>Math.sign(C[i].r-2),quad=i=>side(i)&&vert(i)?side(i)*2+vert(i):0;
/* 특징: (세 칸, ✕ 쌍의 앞 칸) → 수 */
const F={
 '거리 1인 쌍':far(1),'거리 2인 쌍':far(2),'거리 3인 쌍':far(3),'거리 4인 쌍':far(4),'거리 5인 쌍':far(5),
 '가운데 줄 기준 좌우 한쪽':t=>t.some(i=>side(i)<0)&&t.some(i=>side(i)>0)?0:1,'위아래 한쪽':t=>t.some(i=>vert(i)<0)&&t.some(i=>vert(i)>0)?0:1,
 '왼·가운데·오른쪽 구역에 하나씩':t=>kinds(t,i=>RULE[i]&3)===3?1:0,'왼쪽 구역 칸 수':count(i=>RULE[i]&1),'오른쪽 구역 칸 수':count(i=>RULE[i]&2),'안쪽 칸 수':count(i=>RULE[i]&4),
 '세 줄이 모두 다름':t=>kinds(t,i=>C[i].r)===3?1:0,'맨 윗줄·아랫줄 칸 수':count(i=>C[i].r%4===0),'서로 다른 4분면 세 곳':t=>kinds(t.filter(quad),quad)===3?1:0,
 '점대칭 두 칸':t=>two(t).filter(([a,b])=>a+b===41).length,'좌우 거울 두 칸':t=>two(t).filter(([a,b])=>C[a].r===C[b].r&&C[a].x+C[b].x===8).length,'✕ 바로 옆 칸 수':(t,x)=>t.filter(i=>D[i][x]===1||D[i][41-x]===1).length};
/* m = {f 특징 이름들, cells 칸 가중치의 벌점(없으면 안 씀), pair ✕ 쌍별 칸 가중치의 벌점}. 배치마다 [쓰는 값의 번호, 수] */
const shape=m=>{const nf=(m.f||[]).length,nc=m.cells?42:0,n=nf+nc+(m.pair?42*PAIRS.length:0);
 return{n,pen:i=>i<nf?.01:i<nf+nc?m.cells:m.pair,row:PAIRS.map((x,p)=>LP[p].map(k=>{const t=T[k],r=[];(m.f||[]).forEach((f,j)=>{const v=F[f](t,x);if(v)r.push([j,v])});for(const i of t){if(nc)r.push([nf+i,1]);if(m.pair)r.push([nf+nc+p*42+i,1])}return r}))}};
/* 배치 무게(모델 × 맞춘 계수들) */
const weigh=(S,th,p)=>W[p].map((w,q)=>{let e=0;for(const[i,v]of S.row[p][q])e+=v*th[i];return w*Math.exp(e)});
const LL=(games,S,th)=>{const Z=new Map();let s=0;for(const g of games){if(!Z.has(g.p)){const w=weigh(S,th,g.p);Z.set(g.p,[w,w.reduce((a,b)=>a+b)])}const[w,z]=Z.get(g.p);s+=Math.log(w[POS[g.p][g.y]]/z)}return s};
function solve(H,g){const n=g.length;for(let i=0;i<n;i++){let b=i;for(let r=i+1;r<n;r++)if(Math.abs(H[r][i])>Math.abs(H[b][i]))b=r;[H[i],H[b]]=[H[b],H[i]];[g[i],g[b]]=[g[b],g[i]];for(let r=i+1;r<n;r++){const f=H[r][i]/H[i][i];if(f){for(let c=i;c<n;c++)H[r][c]-=f*H[i][c];g[r]-=f*g[i]}}}
 for(let i=n-1;i>=0;i--){for(let c=i+1;c<n;c++)g[i]-=H[i][c]*g[c];g[i]/=H[i][i]}return g}
/* 뉴턴 방법: 벌점 넣은 로그우도가 가장 큰 계수들(로그) */
function fit(games,S){let th=new Float64Array(S.n);const goal=t=>LL(games,S,t)-t.reduce((s,v,i)=>s+S.pen(i)*v*v/2,0);let now=goal(th);
 for(let it=0;it<50&&S.n;it++){const g=th.map((v,i)=>-S.pen(i)*v),H=Array.from({length:S.n},(_,i)=>{const r=new Float64Array(S.n);r[i]=S.pen(i);return r});
  PAIRS.forEach((_,p)=>{const mine=games.filter(q=>q.p===p);if(!mine.length)return;const w=weigh(S,th,p),e=new Float64Array(S.n),z=w.reduce((a,b)=>a+b),c=mine.length/z;
   S.row[p].forEach((r,q)=>{for(const[i,v]of r){e[i]+=w[q]*v;for(const[j,u]of r)H[i][j]+=c*w[q]*v*u}});for(const q of mine)for(const[i,v]of S.row[p][POS[p][q.y]])g[i]+=v;
   for(let i=0;i<S.n;i++)if(e[i]){g[i]-=c*e[i];for(let j=0;j<S.n;j++)H[i][j]-=c*e[i]*e[j]/z}});
  const d=solve(H,g.slice());let h=1,t,v;do{t=th.map((x,i)=>x+h*d[i]);v=goal(t);h/=2}while(!(v>=now)&&h>1e-9);if(!(v>=now))break;const up=v-now;th=t;now=v;if(up<1e-9)break}
 return th}
const none=shape({}),cv=(m,K=3)=>{const S=shape(m);let s=0;for(let f=0;f<K;f++){const te=G.filter(g=>g.n%K===f);s+=LL(te,S,fit(G.filter(g=>g.n%K!==f),S))-LL(te,none,[])}return s};
module.exports={G,N,T,TK,LP,POS,W,PAIRS,F,C,D,shape,fit,cv,LL};
if(require.main===module){
 console.log(N+'판 · 특징 | 실제 | 모델 | z | 계수 | 교차검증(nats)');
 for(const f in F){let e=0,v=0;PAIRS.forEach((x,p)=>{const n=G.filter(g=>g.p===p).length,z=W[p].reduce((a,b)=>a+b);let a=0,b=0;LP[p].forEach((k,q)=>{const u=F[f](T[k],x);a+=W[p][q]*u/z;b+=W[p][q]*u*u/z});e+=n*a;v+=n*(b-a*a)});
  const got=G.reduce((s,g)=>s+F[f](T[g.y],PAIRS[g.p]),0),S=shape({f:[f]});console.log([f,(got/N).toFixed(3),(e/N).toFixed(3),((got-e)/Math.sqrt(v)).toFixed(1),Math.exp(fit(G,S)[0]).toFixed(3),cv({f:[f]}).toFixed(1)].join(' | '))}
 for(const l of[3,10,30,100])console.log('칸 가중치(벌점 '+l+') | | | | | '+cv({cells:l}).toFixed(1));
 for(const l of[10,30])console.log('✕ 쌍별 칸 가중치(벌점 '+l+') | | | | | '+cv({pair:l}).toFixed(1))}
