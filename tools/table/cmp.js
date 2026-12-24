// node cmp.js x — 기준선(baseline.json = 지금 main의 표) vs 이번 계산 표. 둘 다 지금 prior.js 가중치의 롤아웃과 함께
// 언제: 표 쓰기 뒤 쌍마다 옛 표와 견줄 때 · 쓰는 법: 손으로 돌리지 않음(master.sh가 부름) · 통과 기준: gain이 든 JSON 한 줄
// 판 전체 정확 기대 클릭을 [균등, pf, 실제 당첨률] 세 가지로 계산. BASE=<다른 기준선 파일> ROOT=<다른 작업 폴더>
const fs=require('fs'),path=require('path'),x=+process.argv[2],P=require('./pol.js')(x),build=require('./ovmap.js'),W3=[P.TW.map(()=>1),P.TW,P.RTW];
const ev=OV=>W3.map(W=>P.value(OV,W)),a=ev(new Map(JSON.parse(fs.readFileSync(process.env.BASE||path.join(__dirname,'baseline.json'),'utf8'))[x])),b=ev(build(process.env.ROOT||__dirname,x));
console.log(JSON.stringify({x,old:a,new:b,gain:{uniform:a[0]-b[0],pf:a[1]-b[1],real:a[2]-b[2]}}));
