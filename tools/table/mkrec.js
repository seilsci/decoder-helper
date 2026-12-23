// node mkrec.js — records.txt로 검증용 파일을 다시 만듦
//   verify/records.json : R(판별 ✕·당첨 칸), cnt(칸별 당첨 횟수), ex(칸별 노출 판 수), xw(9쌍별 판 수, simx·ui_plain의 ✕ 뽑기 비율)
//   verify/kibo.txt     : records.txt 각 줄 끝에 "\t0"(사용자 클릭 수 자리)을 붙인 것 (kiboV.js 기본 입력)
const fs=require('fs'),path=require('path'),{records,PAIRS}=require('./app.js'),G=records(fs.readFileSync(path.join(__dirname,'records.txt'),'utf8'));
const out={R:[],cnt:Array(42).fill(0),ex:Array(42).fill(0),xw:PAIRS.map(()=>0)};
G.forEach(({x,y},n)=>{const p=[...x].sort((a,b)=>a-b),k=PAIRS.findIndex(q=>q[0]===p[0]);if(k<0)throw new Error(n+1+'번째 줄: ✕ 쌍 '+p);
 out.R.push({x:p,y});out.xw[k]++;for(let i=0;i<42;i++)if(!p.includes(i))out.ex[i]++;for(const i of y)out.cnt[i]++});
const V=path.join(__dirname,'verify');
fs.writeFileSync(path.join(V,'records.json'),JSON.stringify(out));
fs.writeFileSync(path.join(V,'kibo.txt'),G.map(g=>g.line+'\t0').join('\n')+'\n');
console.log('verify/records.json, verify/kibo.txt: '+G.length+'판, 쌍별 '+out.xw.join(','));
