// 모의 판 시뮬레이션: 가짜 판을 추천대로 끝까지 풀어 클릭 수를 냄(checkall.js 4b·ui_plain.js가 부름)
// 사용: node simx.js <C|A|B|U> <첫 씨앗> <판 수>   (D=<js 폴더>면 그 판의 js. 정답 분포는 늘 저장소의 js) → JSON 한 줄
//   C 지금 화면(시작 표, 없으면 계산) · A 시작 표 없이 계산만 · B 표도 ✕ 쌍별 보정도 없이 모델 가중치로 계산 · U 표 없이 균등으로 계산(참고)
//   YMODE = 정답 뽑기: rate(기본) 칸별 실제 당첨률의 곱 · u 균등 · pf 모델 칸 가중치 · m 모델 전체(간격·구역·기억까지)
//   PLAY=1이면 판마다 [✕ 칸, 당첨 칸]도(play)
const fs=require('fs'),path=require('path'),{load,PAIRS,JS}=require('../app.js'),A=load(),{run,on}=A;
const[variant,start,count]=[process.argv[2],+process.argv[3],+process.argv[4]],MODE=process.env.YMODE||'rate',REC=JSON.parse(fs.readFileSync(path.join(__dirname,'records.json'),'utf8')),XW=REC.xw,XN=XW.reduce((a,b)=>a+b);
if(!'CABU'.includes(variant||'-')||!(count>0)||!['rate','u','pf','m'].includes(MODE)){console.error('쓰는 법: node simx.js <C|A|B|U> <첫 씨앗> <판 수>  (YMODE=rate|u|pf|m)');process.exit(1)}
/* 정답 무게: 배치마다(✕ 쌍별 칸 가중치까지) */
const RATE=MODE==='u'?REC.cnt.map(()=>1):MODE==='pf'?Array.from(run('PF')):REC.cnt.map((c,i)=>c/REC.ex[i]),T=run('T'),truth=MODE==='m'&&load(JS),TW=truth&&truth.run('T.map(triW)');
const TRI=PAIRS.map(xs=>{const row=truth&&truth.run('PRIOR_XW')[truth.run('PRIOR_PX').indexOf(xs[0])],ls=[],cum=[];let s=0;
 T.forEach((t,q)=>{if(t.some(i=>xs.includes(i)))return;s+=truth?TW[q]*(row?row[t[0]]*row[t[1]]*row[t[2]]:1):RATE[t[0]]*RATE[t[1]]*RATE[t[2]];ls.push(t);cum.push(s)});return{ls,cum,s}});
const by=dec=>()=>{const s=on.sureRec();if(s>=0)return s;const a=on.rollInput();return a?dec(a[0],a[1]):-1},engine=pf=>run('rollEngine(NB,T,'+pf+')');
const how=variant==='C'?A.rec:variant==='A'?on.deepRec:by(engine(variant==='B'?'PF':'null')),seen=new Map(),MV=[];let now=0;
/* 같은 상태면 같은 추천 → 초반 수만 기억(빠르게) */
function rec(){const o=A.obs(),key=o.length<=2&&!o.some(v=>v.k=='r')?now+'|'+o.map(v=>v.i+v.k):null,t=Date.now();let r=key===null?undefined:seen.get(key);if(r===undefined){r=how();if(key!==null)seen.set(key,r)}MV.push(Date.now()-t);return r}
const res=[],ks=[],play=[],t0=Date.now();
for(let g=start;g<start+count;g++){
 let s=(g*2654435761+12345)>>>0;const rnd=n=>{s=(Math.imul(s,1103515245)+12345)>>>0;return(s>>>8)%n};let r=rnd(XN),k=0;while(r>=XW[k])r-=XW[k++];
 const tr=TRI[k],u=(rnd(1<<23)+rnd(1<<23)/(1<<23))/(1<<23)*tr.s;let lo=0,hi=tr.cum.length-1;while(lo<hi){const m=(lo+hi)>>1;if(tr.cum[m]<u)lo=m+1;else hi=m}
 now=k;A.play(PAIRS[k],tr.ls[lo],rec);res.push(on.clicks());ks.push(k);play.push([PAIRS[k],tr.ls[lo]])}
MV.sort((a,b)=>a-b);console.log(JSON.stringify({variant,start,count,mean:res.reduce((a,b)=>a+b)/count,ms:Date.now()-t0,p99:MV[Math.floor(MV.length*.99)],max:MV[MV.length-1],res,ks,play:process.env.PLAY?play:undefined}));
