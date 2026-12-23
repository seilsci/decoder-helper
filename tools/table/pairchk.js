// ✕ 쌍별 칸 보정이 필요한지: 쌍마다 칸별 당첨 횟수가 지금 모델의 예측과 표본 오차 수준으로 맞는지 봄
// 쓰는 법: node tools/table/pairchk.js → 모델 대비 χ²가 칸 수 40쯤이면 보정 필요 없음, 크게 넘는 쌍이 있을 때만 그 쌍 보정을 시험(notes/08)
const fs=require('fs'),path=require('path'),{load,records,cellName}=require('./app.js'),A=load(),pairs={};
for(const{x,y}of records(fs.readFileSync(path.join(__dirname,'records.txt'),'utf8')))(pairs[x.map(cellName).join(' ')]??={x,g:[]}).g.push(y);
const out=Object.entries(pairs).map(([k,{x,g}])=>{
 const n=g.length,cnt=Array(42).fill(0);g.flat().forEach(i=>cnt[i]++);A.board(x);const p=Array.from(A.on.analyze().p);let chi=0,df=0,sp=0,even=0;   // even = 균등 예상(3/40)과도 비교
 for(let i=0;i<42;i++)if(!x.includes(i)){const e=n*p[i],u=n*3/40;sp+=p[i];if(e>0){chi+=(cnt[i]-e)**2/e;df++}even+=(cnt[i]-u)**2/u}
 return[k,n,sp.toFixed(2),chi.toFixed(1),df,even.toFixed(1)]}).sort((a,b)=>b[1]-a[1]);
console.log('x 쌍 | 판 수 | p합 | 모델 대비 χ² | 칸 수 | 균등 대비 χ²');out.forEach(r=>console.log(r.join(' | ')));
