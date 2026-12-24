// 판 기록(한 줄에 "x : 2-4 4-6 y : 3-2 3-3 5-8")으로 당첨 모델(js/prior.js, 놓는 방법은 그 파일 머리·notes/01)의 숫자를 셈하고, 그 방법이 지금 기록에도 맞는지 봄
// 통과 기준: nats가 want에서 표준오차의 3배 안이고 broke가 100판에 2판 아래
// 언제: 표·모델 갱신(master.sh가 --write로 부름) · 새 판이 쌓였을 때(시즌이 바뀌었을 때 꼭) 규칙이 그대로인지 확인
// 쓰는 법: node tools/table/fitmodel.js [기록 파일, 기본 records.txt] [--write] [--holdout <이전 prior.js>]
//   그냥 → {games, broke 세 규칙을 어긴 판 수(규칙마다·모두), out 새 PRIOR_OUT, nats 고르게 대비 판당 로그우도, want 이 모델이 맞을 때의 nats와 표준오차}
//     읽는 법: broke가 100판에 2판을 넘거나 nats가 want보다 표준오차의 3배 넘게 낮으면 게임이 놓는 방법을 바꾼 것 → 스킬 decoder-update 가설 시험(analysis/hyp.js)부터
//   --write → js/prior.js의 PRIOR_CNT·PRIOR_EXPO·PRIOR_OUT과 판 수를 새 값으로 바꿈
//   --holdout → 머지 판정 4c: 이전 버전이 학습하지 않은 최근 판(H = min(새로 생긴 판, max(30, 15%)))을 이전 모델과 새 모델(나머지 판으로 셈)이 얼마나 잘 맞히는지 판마다 견줌
// PRIOR_OUT(어긴 배치의 무게, 지킨 배치 평균의 몇 배): 모델이 기대하는 어긴 판 수 = 실제로 어긴 판 수가 되는 값(한 판도 없을 때 0이 되지 않게 반 판을 더함). 한 자리 수로 줄임 — 판이 조금 늘어도 값이 그대로라 표를 다시 만들 일이 드묾
const fs=require('fs'),path=require('path'),{load,records}=require('./app.js'),A=load(),T=A.run('T'),RULE=A.run('RULE_OF');
const args=process.argv.slice(2),opt=k=>args.includes('--'+k)?args[args.indexOf('--'+k)+1]||'':null,file=args[0]&&!args[0].startsWith('--')?args[0]:path.join(__dirname,'records.txt');
const NO=new Map(T.map((t,k)=>[t.join(),k])),G=records(fs.readFileSync(file,'utf8')).map(({x,y})=>({x:x.slice().sort((a,b)=>a-b),y:NO.get(y.join())})),N=G.length;
const keep=T.map(t=>(RULE[t[0]]|RULE[t[1]]|RULE[t[2]])===7),W1=A.run('PRIOR_OUT');
/* ✕ 자리마다 한 번만: 놓을 수 있는 배치 L · 어긴 배치 수 ÷ 지킨 배치 수 r */
const BOX=new Map(),box=x=>{const key=x.join();if(!BOX.has(key)){const L=T.flatMap((t,k)=>t.some(i=>x.includes(i))?[]:[k]),g=L.filter(k=>keep[k]).length;BOX.set(key,{L,r:(L.length-g)/g})}return BOX.get(key)};
function fitOut(G){const goal=(G.filter(g=>!keep[g.y]).length+.5)/(G.length+1)*G.length;let a=0,b=1;
 for(let i=0;i<60;i++){const m=(a+b)/2;if(G.reduce((s,g)=>{const v=m*box(g.x).r;return s+v/(1+v)},0)<goal)a=m;else b=m}return+a.toPrecision(1)}
/* 배치 무게 목록 → 그 판 당첨 세 칸의 로그우도(고르게 놓을 때 대비). out을 주면 어긴 배치의 무게만 바꿔 셈 */
const LL=(w,out)=>{const of=new Map(),v=out==null?k=>w[k]:k=>keep[k]?w[k]:w[k]*out/W1;return g=>{const key=g.x.join(),{L}=box(g.x);if(!of.has(key))of.set(key,L.reduce((s,k)=>s+v(k),0));return Math.log(v(g.y)/of.get(key)*L.length)}};
const byX=(M,out)=>{const of=new Map();return g=>{const key=g.x.join();if(!of.has(key))of.set(key,LL(M.weights(g.x),out));return of.get(key)(g)}},avg=a=>a.reduce((p,q)=>p+q)/a.length;
if(opt('holdout')!==null){const op=opt('holdout'),done=o=>{console.log(JSON.stringify(o));process.exit(0)},m=/const PRIOR_EXPO=(\[[^\]]*\])/.exec(fs.readFileSync(op,'utf8'));if(!m)throw new Error('이전 prior.js: PRIOR_EXPO');
 const Nold=Math.max(...JSON.parse(m[1]));if(N-Nold<30)done({ok:false,N,Nold,msg:'이전 버전 뒤 새 판 '+(N-Nold)+'판 (30판 이상 필요)'});
 const H=Math.min(N-Nold,Math.max(30,Math.round(N*.15))),tr=G.slice(0,N-H),te=G.slice(N-H),a=te.map(byX(load(path.dirname(path.resolve(op))))),b=te.map(byX(A,fitOut(tr)));
 const d=b.map((v,i)=>v-a[i]),mean=avg(d),se=Math.sqrt(d.reduce((s,v)=>s+(v-mean)**2,0)/(H-1)/H);
 done({ok:true,N,Nold,H,train:N-H,old:+avg(a).toFixed(4),new:+avg(b).toFixed(4),diff:+mean.toFixed(4),se:+se.toFixed(4),z:se?+(mean/se).toFixed(2):0})}
const out=fitOut(G),got=G.map(byX(A,out)),miss=bit=>G.filter(g=>!T[g.y].some(i=>RULE[i]&bit)).length;
/* 이 모델이 맞다면 나올 nats: ✕ 자리마다 기대값·분산 */
let e=0,v=0;for(const g of G){const b=box(g.x);if(!b.e){const f=LL(A.weights(g.x),out),p=b.L.map(k=>f({x:g.x,y:k})),q=p.map(u=>Math.exp(u)/b.L.length);b.e=q.reduce((s,u,i)=>s+u*p[i],0);b.v=q.reduce((s,u,i)=>s+u*(p[i]-b.e)**2,0)}e+=b.e;v+=b.v}
console.log(JSON.stringify({games:N,broke:{all:G.filter(g=>!keep[g.y]).length,left:miss(1),right:miss(2),inner:miss(4)},out,nats:+avg(got).toFixed(4),want:[+(e/N).toFixed(4),+(Math.sqrt(v)/N).toFixed(4)]}));
if(args.includes('--write')){const pf=path.join(__dirname,'../../js/prior.js');let s=fs.readFileSync(pf,'utf8');
 const cnt=Array(42).fill(0),ex=Array(42).fill(0);for(const{x,y}of G){for(let i=0;i<42;i++)if(!x.includes(i))ex[i]++;for(const i of T[y])cnt[i]++}
 const rep=(re,to)=>{if(!re.test(s))throw new Error('prior.js: '+re);s=s.replace(re,()=>to)};
 rep(/const PRIOR_CNT=\[[^\]]*\];/,'const PRIOR_CNT='+JSON.stringify(cnt)+';');rep(/const PRIOR_EXPO=\[[^\]]*\];/,'const PRIOR_EXPO='+JSON.stringify(ex)+';');rep(/const PRIOR_OUT=[^;]*;/,'const PRIOR_OUT='+out+';');rep(/\(현재 \d+판\)/,'(현재 '+N+'판)');
 fs.writeFileSync(pf,s);console.log('prior.js 갱신: '+N+'판')}
