// 실제 기록 재생(verify/README 4a): 기록 파일(KF, 이 폴더 기준, 기본 kibo.txt)의 판마다 지금 js(또는 D=<이전 js 폴더>/)로 다시 풀어 판별 클릭 수를 탭 줄로, 끝에 합계·평균
// 사용: KF=kibo.txt node tools/table/verify/kiboV.js → 새 버전이 판별 짝 비교로 유의하게 나쁘지 않음(z < 2). 여러 묶음 병렬은 analysis/replay.js
const fs=require('fs'),path=require('path'),{load,records,cellName}=require('../app.js'),A=load(),G=records(fs.readFileSync(path.join(__dirname,process.env.KF||'kibo.txt'),'utf8'));
let su=0,sa=0;const out=G.map(({x,y,line})=>{const[kb,u]=line.split('\t'),seq=A.play(x,y),c=A.on.clicks();su+=+u;sa+=c;
 return[kb,+u,c,seq.map(s=>typeof s==='number'?cellName(s)+'f':cellName(parseInt(s))+s.slice(-1)).join(' ')].join('\t')});
console.log(out.join('\n'));console.log('sum user',su,'algo',sa,'n',G.length,'avg',(su/G.length).toFixed(3),(sa/G.length).toFixed(3));
