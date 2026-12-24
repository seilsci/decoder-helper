// node fixpair.js n x — n단계 표에서 x쌍의 바뀐 칸을 하나씩 넣어 실제 분포 효과를 재고, 손해인 칸 목록(obs)을 JSON으로 출력
// 언제: 표 한 단계가 손해인 쌍이 있을 때 · 쓰는 법: 손으로 돌리지 않음(master.sh가 부름) · 통과 기준: 뺄 칸 목록(JSON)
const fs=require('fs'),path=require('path'),n=+process.argv[2],x=+process.argv[3],P=require('./pol.js')(x);
const log=k=>JSON.parse(fs.readFileSync(path.join(__dirname,'out'+k,'g'+k+'.'+x+'.json'),'utf8')).log,real=ov=>P.value(ov,P.RTW);
const base=new Map([2,4,5,6,7,8,9,10,11,12].filter(k=>k<n).flatMap(k=>log(k).map(l=>[l.hk,l.best]))),v0=real(base),lg=log(n).filter(l=>l.best!==l.cur);
const drop=lg.filter(l=>v0-real(new Map(base).set(l.hk,l.best))<0).map(l=>l.obs);
const ov=new Map([...base,...lg.filter(l=>!drop.includes(l.obs)).map(l=>[l.hk,l.best])]);
console.log(JSON.stringify({n,x,changed:lg.length,drop,real:v0-real(ov),pf:P.value(base)-P.value(ov)}));
