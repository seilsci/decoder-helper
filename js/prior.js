/* prior.js — 당첨 모델: 게임이 당첨 세 칸을 놓는 방법. priorW는 롤아웃 추천(rollout.js)과 시작 표(OPENX1~13, tools/table/이 만듦)에, triW는 칸 확률(algorithm.js analyze)에 쓰임.
   index.html에서 rollout.js 다음, ui.js 앞에 불러옴(tables.js·algorithm.js 뒤여야 함).
   놓는 방법(2026-12-24, 1107판에서 찾음 — 견준 방법과 수치는 notes/02 맨 아래): ✕ 두 칸을 뺀 칸에서
     ① 첫 칸은 아무 데나 고르게 ② 둘째 칸은 아래 세 규칙을 끝까지 지킬 수 있는 칸 가운데 고르게 ③ 셋째 칸은 세 규칙에 맞는 칸 가운데 고르게
   세 규칙: 왼쪽 구역(줄마다 앞 3칸)에 하나 이상 · 오른쪽 구역(8칸 줄은 뒤 2칸, 9칸 줄은 뒤 3칸)에 하나 이상 · 안쪽 칸(이웃이 6개인 칸)에 하나 이상
   칸마다 다른 가중치·당첨 칸 사이 거리·지난 당첨 기억은 이 위에 더해도 나아지지 않아 쓰지 않음(다시 넣지 말 것, notes/02) */

/* 칸별 당첨 횟수 / 그 칸이 ✕가 아니었던 판 수 (칸 번호 0~41, 행 우선. 참고·평가용이고 PRIOR_EXPO의 가장 큰 수 = 학습 판 수가 버전 이름) (현재 1107판) */
const PRIOR_CNT=[85,73,81,49,40,58,93,95,63,91,97,43,53,40,105,104,96,86,127,84,35,55,47,121,99,87,117,107,40,51,43,129,117,84,80,80,82,56,59,53,109,107];
const PRIOR_EXPO=[1107,1107,1107,1107,1107,1107,1107,1107,1107,973,1010,990,997,993,1107,996,1107,1107,995,1003,899,899,1003,995,1107,1107,996,1107,993,997,990,1010,973,1107,1107,1107,1107,1107,1107,1107,1107,1107];
/* 세 규칙을 어긴 배치의 무게(지킨 배치 평균의 몇 배): tools/table/fitmodel.js가 실제로 어긴 판 수로 셈함 */
const PRIOR_OUT=0.006;
/* 칸이 채워 주는 규칙: 1 왼쪽 구역 · 2 오른쪽 구역 · 4 안쪽 칸. 세 칸을 합쳐 7이면 세 규칙을 모두 지킴 */
const RULE_OF=[8,9,8,9,8].flatMap(n=>Array.from({length:n},(_,c)=>c<3?1:c>5?2:0)).map((z,i)=>z|(NB[i].length===6?4:0));
/* ✕ 칸들(번호 순) → 배치 가중치 목록(T 순서, ✕ 칸이 든 배치는 0). ✕ 자리마다 한 번만 셈함 */
const PRIOR_W=new Map();
function priorW(xs){
 const key=xs.join();if(PRIOR_W.has(key))return PRIOR_W.get(key);
 const F=NB.map((_,i)=>i).filter(i=>!xs.includes(i)),p=new Float64Array(1764); /* p[첫째 × 42 + 둘째] = 그 두 칸을 차례로 고르고, 이어서 맞는 셋째 칸 하나를 고를 확률 */
 for(const i of F){const n=F.map(j=>j===i?0:F.filter(c=>c!==i&&c!==j&&(RULE_OF[i]|RULE_OF[j]|RULE_OF[c])===7).length),m=n.filter(v=>v).length;F.forEach((j,q)=>{if(n[q])p[i*42+j]=1/m/n[q]})}
 const W=new Float64Array(T.length),out=[];let sum=0,good=0;
 T.forEach(([a,b,c],k)=>{if(xs.includes(a)||xs.includes(b)||xs.includes(c))return;if((RULE_OF[a]|RULE_OF[b]|RULE_OF[c])!==7)return out.push(k);
  sum+=W[k]=p[a*42+b]+p[b*42+a]+p[a*42+c]+p[c*42+a]+p[b*42+c]+p[c*42+b];good++});
 for(const k of out)W[k]=PRIOR_OUT*sum/good;
 PRIOR_W.set(key,W);return W}
/* 지금 판의 ✕ 자리에서 배치 → 가중치(algorithm.js의 analyze()가 칸 확률 표시에 씀) */
function triW(){const W=priorW([...S.xs].sort((a,b)=>a-b));return t=>W[rollTIX.get(t)]}

/* ── openRec 덮어쓰기: 가중치로 계산한 시작 표(OPENX1~3 + OPENXD = OPENX4~13, tables.js)를 씀. 균등 표(OPEN1~3)는 prior.js가 없을 때만 ── */
(function(){
 const _openRec=openRec;
 openRec=function(){return typeof OPENX1!=='undefined'?_openRec(OPENX1,OPENX2,OPENX3,...(typeof OPENXD!=='undefined'?OPENXD:[typeof OPENX4!=='undefined'?OPENX4:null,typeof OPENX5!=='undefined'?OPENX5:null])):_openRec()};
})();
