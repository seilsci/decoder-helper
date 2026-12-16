// node segcmp.js [옵션] — 판 구간 하나(예: 가장 최근 판들)가 나머지 판과 "모양이 다른지" 비교
//   평균 클릭이 구간마다 오르내릴 때 원인이 ✕ 쌍 구성인지, 칸별 당첨률인지, 칸 번호 구역·줄 비중인지 가려 냄(2026-12-16 시간 순 4등분에서 쓴 방법)
//   --records 파일   판 기록, 기본 ../records.txt
//   --clicks 파일    판별 클릭 수(replay.js --out). 없으면 클릭이 필요한 항목(평균·쌍 구성·클릭 분포)은 건너뜀
//   --last N         비교할 구간 = 끝 N판 (기본 전체의 25%)
//   --from A --to B  구간을 판 번호(1부터)로 직접 지정(--last보다 우선)
// 읽는 법: 칸별 당첨률 χ²가 칸 수(≈42)±9 안이면 같은 분포. ✕ 쌍 구성 효과가 실제 차이보다 훨씬 작으면 쌍 구성은 원인이 아님.
const fs=require('fs'),path=require('path');
const arg=(k,d)=>{const i=process.argv.indexOf('--'+k);return i<0?d:process.argv[i+1]};
const recFile=arg('records',path.join(__dirname,'..','records.txt')),clkFile=arg('clicks',null);
const R=[8,9,8,9,8],idx=s=>{const[r,c]=s.split('-').map(Number);return R.slice(0,r-1).reduce((a,b)=>a+b,0)+c-1},rc=i=>{let r=0,k=i;while(k>=R[r]){k-=R[r];r++}return[r,k]};
const lines=fs.readFileSync(recFile,'utf8').split('\n').map(l=>l.trim()).filter(Boolean);
const D=clkFile?fs.readFileSync(clkFile,'utf8').split('\n').filter(Boolean).map(Number):null;
if(D&&D.length!==lines.length){console.error('클릭 수 '+D.length+'개 ≠ 판 '+lines.length+'개 (같은 범위로 replay.js를 돌렸는지 확인)');process.exit(1)}
const G=lines.map((l,i)=>{const m=l.match(/x : (\S+) (\S+) y : (\S+) (\S+) (\S+)/);return{i,x:m[1]+' '+m[2],xs:[m[1],m[2]].map(idx),ys:[m[3],m[4],m[5]].map(idx),D:D?D[i]:NaN}});
const n=G.length,a=arg('from')?+arg('from')-1:n-(+arg('last')||Math.round(n*.25)),b=arg('to')?+arg('to'):n;
const Q=G.filter(g=>g.i>=a&&g.i<b),O=G.filter(g=>g.i<a||g.i>=b);
const mean=v=>v.reduce((s,x)=>s+x,0)/v.length,se=v=>{const m=mean(v);return Math.sqrt(v.reduce((s,x)=>s+(x-m)**2,0)/v.length/v.length)};
console.log('구간 '+(a+1)+'~'+b+'번째 '+Q.length+'판 vs 나머지 '+O.length+'판');
if(D){const dq=Q.map(g=>g.D),dO=O.map(g=>g.D),d=mean(dq)-mean(dO),sd=Math.hypot(se(dq),se(dO));
 console.log('\n[평균 클릭] 구간 '+mean(dq).toFixed(3)+' ±'+se(dq).toFixed(3)+' | 나머지 '+mean(dO).toFixed(3)+' ±'+se(dO).toFixed(3)+' | 차이 '+(d>=0?'+':'')+d.toFixed(3)+' (오차 ±'+sd.toFixed(3)+', '+(Math.abs(d)/sd).toFixed(1)+'배)');
 // ✕ 쌍 구성: 쌍마다 전체 평균 클릭을 구간·나머지의 쌍 비중으로 가중 → 구성만으로 생기는 평균 차이
 const pm={};for(const p of new Set(G.map(g=>g.x))){const v=G.filter(g=>g.x===p).map(g=>g.D);pm[p]=mean(v)}
 const eq=mean(Q.map(g=>pm[g.x])),eo=mean(O.map(g=>pm[g.x]));
 console.log('[✕ 쌍 구성] 구성만으로 기대한 평균 구간 '+eq.toFixed(3)+' / 나머지 '+eo.toFixed(3)+' → 구성 효과 '+(eq-eo>=0?'+':'')+(eq-eo).toFixed(3)+' (실제 차이 '+(d>=0?'+':'')+d.toFixed(3)+' 중)')}
// 칸별 당첨률(x가 아닌 판 기준) 두 표본 비교
let chi=0,df=0;const big=[];
for(let c=0;c<42;c++){const f=g=>{const e=g.filter(t=>!t.xs.includes(c));return[e.filter(t=>t.ys.includes(c)).length,e.length]};
 const[a1,n1]=f(Q),[a0,n0]=f(O);if(!n1||!n0)continue;const p=(a1+a0)/(n1+n0),s=Math.sqrt(p*(1-p)*(1/n1+1/n0)),z=(a1/n1-a0/n0)/s;chi+=z*z;df++;
 if(Math.abs(z)>1.96)big.push((rc(c)[0]+1)+'-'+(rc(c)[1]+1)+' z='+z.toFixed(2)+' ('+(a1/n1*100).toFixed(1)+'% vs '+(a0/n0*100).toFixed(1)+'%)')}
console.log('\n[칸별 당첨률] χ²='+chi.toFixed(1)+' (칸 '+df+', 같은 분포면 '+df+'±'+Math.sqrt(2*df).toFixed(1)+') | |z|>1.96 칸: '+(big.join(', ')||'없음'));
// 정답 세 칸의 모양: 줄 비중, 칸 번호 구역(줄마다 칸 번호×3÷칸 수 내림) 비중, 세 줄이 모두 다른 판
const feat=v=>{let diff3=0;const zone=[0,0,0],rows=[0,0,0,0,0];for(const g of v){if(new Set(g.ys.map(y=>rc(y)[0])).size===3)diff3++;for(const y of g.ys){const[r,c]=rc(y);rows[r]++;zone[Math.floor(c*3/R[r])]++}}
 const t=3*v.length;return{diff3:diff3/v.length,zone:zone.map(x=>x/t),rows:rows.map(x=>x/t)}};
const fq=feat(Q),fo=feat(O),pc=v=>v.map(x=>(x*100).toFixed(1)+'%').join(' ');
console.log('[세 줄이 모두 다른 판] 구간 '+(fq.diff3*100).toFixed(1)+'% | 나머지 '+(fo.diff3*100).toFixed(1)+'%');
console.log('[칸 번호 구역 0/1/2 비중] 구간 '+pc(fq.zone)+' | 나머지 '+pc(fo.zone));
console.log('[줄 1~5 비중] 구간 '+pc(fq.rows)+' | 나머지 '+pc(fo.rows));
if(D){const h=v=>{const m={};v.forEach(g=>m[g.D]=(m[g.D]||0)+1);return m},hq=h(Q),ho=h(O),lo=Math.min(...G.map(g=>g.D)),hi=Math.max(...G.map(g=>g.D));
 console.log('\n[클릭 수 분포] 클릭 | 구간 | 나머지');for(let k=lo;k<=hi;k++)console.log('  '+k+' | '+((hq[k]||0)/Q.length*100).toFixed(1)+'% | '+((ho[k]||0)/O.length*100).toFixed(1)+'%');
 const fr=(v,f)=>(v.filter(f).length/v.length*100).toFixed(1)+'%';console.log('  6번 이하 '+fr(Q,g=>g.D<=6)+' vs '+fr(O,g=>g.D<=6)+' | 12번 이상 '+fr(Q,g=>g.D>=12)+' vs '+fr(O,g=>g.D>=12))}
