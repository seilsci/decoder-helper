// 표 일관성: 화면이 표(js/tables.js OPENX4~13)를 제대로 읽는지. 표·모델을 갱신한 뒤 verify/checkall.js가 부름(verify/README.md 2)
//   1) OPENX4~13의 열쇠마다 그 상태를 되살려 openRec()이 표 값을 주는지(keys)   2) 넷째·다섯째 수에서 만날 수 있는 모든 상태가 표에 있는지(moves)
// 쓰는 법: node tools/table/chktab.js → bad 0이면 통과(종료 코드 0)
const{load,PAIRS}=require('./app.js'),A=load(),{on,obs,board,rec}=A,TABS=A.run('OPENXD'),bad=[];let keys=0,moves=0;
TABS.forEach((T,d)=>{for(const key in T){
 const p=key.split('|');board(p[0].split(',').map(Number));let j=0,why='';
 for(let i=1;i<p.length&&!why;j++){const ask=p[i][0]==='r',a=ask?[p[i][1]==='1']:[+p[i],p[i+1]];i+=ask?1:2;
  if(obs().length>j){const o=obs()[j];if(!(ask?o.k==='r'&&!!o.h===a[0]:o.i===a[0]&&o.k===a[1]))why='저절로 처리한 것과 다름 '+j;continue}
  if(ask){if(on.pend().length)on.answer(a[0]);else why='물을 것이 없음 '+j}else if(on.state(a[0])!=='c')why='닫힌 칸이 아님 '+j;else on.addObs(a[0],a[1])}
 if(!why&&obs().length!==j)why='수가 다름 '+obs().length+'/'+j;
 const r=why?null:on.openRec();if(!why&&r===T[key])keys++;else bad.push(d+4+' '+key+' '+(why||'나온 칸 '+r+' 표 '+T[key]))}});
/* 화면이 권하는 대로 누르며 나올 수 있는 결과를 모두 따라감 */
function walk(xk){
 if(on.found().length>=3||!on.cands().length)return;const m=obs().length,each=(list,go)=>{for(const v of list){go(v);walk(xk);obs().length=m}};
 if(on.pend().length)return each([true,false],on.answer);
 const c=on.clicks(),r=on.openRec();
 if(c>2){const key=[xk,...obs().map(o=>o.k==='r'?'r'+(o.h?1:0):o.i+'|'+o.k)].join('|');if(r!=null&&r===TABS[c-3][key])moves++;else bad.push(c+1+' '+key+' '+(r==null?'표에 없음':'나온 칸 '+r));if(c===4)return}
 const go=r!=null?r:rec();each([...on.outcomes(go)||[]],o=>on.addObs(go,o))}
for(const xs of PAIRS){board(xs);walk(xs.join())}
console.log(JSON.stringify({keys,moves,bad:bad.length,sample:bad.slice(0,5)}));process.exit(bad.length||!keys||!moves?1:0);
