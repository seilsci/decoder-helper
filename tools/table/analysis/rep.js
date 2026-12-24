// 지난 당첨 세 칸이 모델(js/prior.js)이 기대하는 것보다 자주 다시 나오는지 — 자주 나오면 게임이 정해진 판 목록에서 뽑는 것이라 지난 판을 외우는 것이 도움이 됨
// 통과 기준: p가 0.05보다 작으면 모델에 없는 되풀이가 있는 것
// 언제: 새 시즌 판이 쌓였을 때 hyp.js와 함께
// 쓰는 법: node tools/table/analysis/rep.js [기록 파일, 기본 ../records.txt] [모의 되풀이 수, 기본 2000]
//   → 겹친 판 쌍 수마다 실제 | 모델 평균 ± 표준편차 | p(모델로 뽑아도 실제만큼 나온 비율, 0.05보다 작으면 모델보다 많이 겹침)
//     기억을 섞은 모델((1−λ) × 모델 + λ × 앞서 나온 당첨 세 칸)의 3겹 교차검증 개선(nats). 5 nats 미만은 의미 없음 → 기억을 넣지 않음(1,107판이 그럼)
const{G,N,T,TK,LP,POS,W,C}=require('./hyp.js'),R=+process.argv[3]||2000;
const at=new Map(C.map((c,i)=>[c.r+','+c.x,i])),mirror=f=>T.map(t=>TK.get(t.map(f).sort((a,b)=>a-b).join())),LR=mirror(i=>at.get(C[i].r+','+(8-C[i].x))),PT=mirror(i=>41-i);
const TWO=T.map(([a,b,c])=>[a*64+b,a*64+c,b*64+c]),same=ks=>{const m=new Map();let s=0;for(const k of ks){const n=m.get(k)||0;s+=n;m.set(k,n+1)}return s};   // 같은 열쇠끼리의 쌍 수
/* 판 목록 → 겹친 쌍 수들. 거울은 다른 배치끼리만 셈 */
function stats(gs){const n=new Map(),far=M=>{let s=0;for(const[y,c]of n)if(M[y]>y)s+=c*(n.get(M[y])||0);return s};for(const g of gs)n.set(g.y,(n.get(g.y)||0)+1);
 const y=same(gs.map(g=>g.y));return{'✕와 당첨 세 칸이 모두 같음':same(gs.map(g=>g.p*1e5+g.y)),'당첨 세 칸이 같음':y,'좌우 거울 자리':far(LR),'점대칭 자리':far(PT),'두 칸만 같음':same(gs.flatMap(g=>TWO[g.y]))-3*y,'앞에서 나온 세 칸이 다시 나온 판':N-n.size}}
let seed=777;const rnd=()=>{seed=(Math.imul(seed,1103515245)+12345)>>>0;const a=seed>>>8;seed=(Math.imul(seed,1103515245)+12345)>>>0;return(a*16777216+(seed>>>8))/2**48};
const SUM=W.map(w=>{let s=0;return w.map(v=>s+=v)}),pick=c=>{const u=rnd()*c[c.length-1];let lo=0,hi=c.length-1;while(lo<hi){const m=(lo+hi)>>1;if(c[m]<=u)lo=m+1;else hi=m}return lo};
const real=stats(G),got=Object.fromEntries(Object.keys(real).map(k=>[k,[]]));for(let r=0;r<R;r++){const s=stats(G.map(({p})=>({p,y:LP[p][pick(SUM[p])]})));for(const k in s)got[k].push(s[k])}
console.log(N+'판 · 겹친 판 쌍 | 실제 | 모델 | p');
for(const k in real){const a=got[k],m=a.reduce((x,y)=>x+y)/R,sd=Math.sqrt(a.reduce((x,y)=>x+(y-m)**2,0)/R);console.log([k,real[k],m.toFixed(1)+' ± '+sd.toFixed(1),(a.filter(v=>v>=real[k]).length/R).toFixed(3)].join(' | '))}
const Z=SUM.map(c=>c[c.length-1]),L=[.02,.05,.1,.15,.2,.3],out=L.map(()=>0);
for(const g of G){const old=G.filter(h=>h.n%3!==g.n%3&&POS[g.p][h.y]>=0),e=old.filter(h=>h.y===g.y).length/old.length,q=W[g.p][POS[g.p][g.y]]/Z[g.p];L.forEach((l,i)=>out[i]+=Math.log(1-l+l*e/q))}
console.log('기억 λ '+L.join(' · ')+' → 교차검증 '+out.map(v=>v.toFixed(1)).join(' · ')+' nats');
