// 화면의 계산 코드(js/의 표·판 규칙·추천 계산·모델)를 화면 없이 불러옴 — 표 만들기·검증·분석 도구가 모두 이 하나로(파일마다 같은 줄을 베끼지 않게)
// const A = load([js 폴더[, now]])   A.run('코드') = 그 안에서 돌린 값 · A.on = 판 규칙·추천 함수들(cands·pend·addObs…) · A.obs() 지금까지 누른 기록 · 옛 판과 견줄 땐 js 폴더를 줌(환경 변수 D도 같음), 그중 지금 것을 쓸 파일은 now에
//   A.board(✕ 칸들)            새 판(전역 S)을 놓음
//   A.play(✕ 칸들, 당첨 칸들, 추천)   추천대로 눌러 끝까지 → 누른 순서 [칸 + 결과('h'·'b'·'f'), 남은 칸이 다 정해져 저절로 찾은 칸은 번호만]. 클릭 수는 A.on.clicks()
//   A.rec() 화면이 하는 추천(표에 있으면 그 칸, 없으면 계산)
//   A.weights(✕ 칸들)         그 판의 배치 가중치 목록(T 순서, js/prior.js). 2026-12 전의 js 폴더(칸 가중치 모델)를 줘도 됨
const fs=require('fs'),vm=require('vm'),path=require('path'),JS=path.join(__dirname,'../../js');
const PAIRS=[9,10,11,12,13,15,18,19,20].map(x=>[x,41-x]),ROWS=[8,9,8,9,8];   // 게임에 나오는 ✕ 쌍 · 줄마다 칸 수
/* '줄-칸' ↔ 칸 번호 */
const cellNo=s=>{const m=/^([1-5])-([1-9])$/.exec(s);if(!m||+m[2]>ROWS[m[1]-1])throw new Error('칸 '+s);return ROWS.slice(0,m[1]-1).reduce((a,b)=>a+b,0)+ +m[2]-1};
const cellName=i=>{let r=0;while(i>=ROWS[r])i-=ROWS[r++];return r+1+'-'+(i+1)};
/* 판 기록 글(줄마다 "x : 2-4 4-6 y : 3-2 3-3 5-8", 뒤에 탭과 다른 값이 와도 됨) → [{x, y(번호 순), line}] */
const records=text=>text.split('\n').map(l=>l.trim()).filter(Boolean).map((line,n)=>{
 const m=line.match(/x\s*:\s*(\S+)\s+(\S+)\s+y\s*:\s*(\S+)\s+(\S+)\s+(\S+)/);if(!m)throw new Error(n+1+'번째 줄 형식: '+line);
 const c=m.slice(1).map(cellNo),x=c.slice(0,2),y=c.slice(2).sort((a,b)=>a-b);
 if(x[0]+x[1]!==41)throw new Error(n+1+'번째 줄: ✕ 두 칸이 점대칭이 아님');if(new Set(y).size<3||y.some(i=>x.includes(i)))throw new Error(n+1+'번째 줄: 당첨 칸 이상');
 return{x,y,line}});
function load(dir,now=[]){
 const ctx=vm.createContext(vm.constants&&vm.constants.DONT_CONTEXTIFY||{});   // 보통 전역이라야 빠름(노드 22.8부터, 그 전엔 예전 방식)
 Object.assign(ctx,{console,setTimeout,location:{search:''}});
 for(const f of['tables.js','algorithm.js','rollout.js','prior.js'])vm.runInContext(fs.readFileSync(path.join(now.includes(f)?JS:dir||process.env.D||JS,f),'utf8'),ctx,{filename:f});
 const run=code=>vm.runInContext(code,ctx);run('var S');
 return{run,on:run('({found,clicks,cands,pend,answer,addObs,outcomes,analyze,state,openRec,sureRec,deepRec,rollInput,rollEngine})'),...run(`({obs:()=>S.obs,board:xs=>{S={lang:'ko',mode:'play',xs:new Set(xs),hs:new Set(),bs:new Set(),fs:new Set(),os:new Set(),obs:[],n0:0,cl:[]}},
  rec:()=>{const r=openRec();return r==null?deepRec():r},
  weights(xs){if(typeof priorW==='function')return priorW(xs);this.board(xs);return T.map(t=>triW(t))},
  play(xs,t,rec){
   this.board(xs);const near=i=>NB[i].some(j=>t.includes(j)&&!found().includes(j)),seq=[];
   for(let g=0;found().length<3;g++){
    if(g>60)throw new Error('판이 끝나지 않음 '+xs+' '+t);let q;while((q=pend()).length)answer(near(q[0]));if(found().length>=3)break;
    const a=analyze(),sure=[];for(let i=0;i<42;i++)if(a.p[i]>=.999999)sure.push(i);
    if(a.N&&sure.length==3-found().length){addObs(sure[0],'f');seq.push(sure[0]);continue}
    const r=(rec||this.rec)();if(r<0||state(r)!='c')throw new Error('누를 수 없는 칸을 추천 '+r+' '+xs+' '+t);
    const o=t.includes(r)?'f':near(r)?'h':'b';addObs(r,o);seq.push(r+o)}
   return seq}})`)}}
module.exports={load,PAIRS,JS,cellNo,cellName,records};
