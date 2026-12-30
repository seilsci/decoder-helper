/* 화면 / 입력 — 차례: 추가 언어 받기 · 기록 보내기(track) · 언어 고르기 · 판 상태(S) · 이어하기(저장·복원) · 언어 창 · 그리기(셈 viewOf → 그림 render) · 누르기(tap·ACT) · 시작(boot) · 새 버전 적용. 맨 끝에서 저장된 판을 되살린 뒤 시작 */
/* global ti, lg, bd, tl, bh, bu, br, msg, cn, ov */ /* index.html의 id로 바로 부르는 칸(올리기 전 파일 점검이 '없는 이름'으로 안 보게) */
/* 언어 검색용 국가 코드: lang.js의 LC와 lang2.js의 LC2를 합쳐서 사용 (언어코드 -> [ISO alpha-2, alpha-3, 숫자]). 언어를 추가할 때는 lang.js / lang2.js 쪽에 넣음 */
const LCODES=(typeof LC!=='undefined')?LC:{}; /* 국가 코드는 lang.js의 LC를 그대로 사용 */
const mergeLC2=()=>{if(typeof LC2!=='undefined')for(const k in LC2)LCODES[k]=[...new Set((LCODES[k]||[]).concat(LC2[k]))]}; /* lang2.js가 이미 이어 붙였어도 중복 없이 */
mergeLC2();
/* 추가 언어(lang2.js, 약 240KB)는 첫 화면을 막지 않도록 화면이 뜬 뒤에 불러옴. 저장된 언어·브라우저 언어가 추가 언어일 수 있을 때만 먼저 받고 시작(needL2), 언어 선택 창은 받는 즉시 목록을 다시 채움 */
let L2=0; /* 0 안 받음 · 1 받는 중 · 2 받음 */
const L2cb=[];
function loadL2(cb){
 if(cb)L2cb.push(cb);
 if(L2===2){L2cb.splice(0).forEach(f=>f());return}
 if(L2===1)return;
 L2=1;const src='js/lang2.js?v='+APP_VER;
 if(document.readyState==='loading'&&document.currentScript){document.write('<script src="'+src+'" onload="l2End(2)" onerror="l2End(0)"><\/script>');return} /* 쪽을 읽는 중(추가 언어로 시작)이면 그 자리에서 받음: 나중에 붙이면 쪽 끝(#page-end)까지 읽어 빈 판이 먼저 칠해짐(2026-12-31 Duet) */
 const s=document.createElement('script');s.src=src;s.onload=()=>l2End(2);s.onerror=()=>l2End(0);document.head.appendChild(s)}
function l2End(ok){L2=ok;if(ok)mergeLC2();L2cb.splice(0).forEach(f=>{try{f()}catch(e){console.error(e)}})} /* 다 받음(2)·못 받음(0): 못 받아도 시작은 함(다음에 언어 창을 열 때 다시 시도) */
const LRTL=['ar','he','fa','prs','ps','ug','yi','ckb','sd','ur','dv']; /* 오른쪽→왼쪽 언어: 안내 메시지·하단 카운트 방향 */
const LBRK=s=>s.replace(/([。།។။])\s*(?=\S)|([.।։።۔])\s+(?=\S)/g,(m,a,b)=>(a||b)+'<br>'); /* 문장 끝 부호: . 。 । ։ ። ། ។ ။ ۔  (공백 없이 이어지는 3.5 같은 숫자는 끊지 않도록 . । ։ ። ۔ 는 뒤에 공백이 있을 때만) */
const LPG=18; /* 한 페이지 개수: 기존 언어 18개가 1페이지, 추가 언어는 2페이지부터 */

const REC_URL='https://script.google.com/macros/s/AKfycbw_6H2IjYti4RM224PFnpQDknAGaF9g0Rjkel9GvOr---5WEJZzPMIOpIhhqGJShp1QqA/exec';
const REC_MIN_MS=10000;
/* 기록에 함께 보내는 것: 사용 버전(학습 판 수-APP_REV), 기기 ID(이 브라우저에 저장한 무작위 6자), IP 코드(IP를 해시한 짧은 값, IP 원본은 보내지 않음) */
const APP_REV='0015'; /* 화면·기록 코드를 고칠 때마다 올리는 네 자리 번호(Apps Script가 숫자 네 자리만 받음. 새 시즌/갱신은 0001부터, 이후 0002…). 올린 뒤 node tools/page/ver.js(파일 주소의 번호). 바뀌면 열린 페이지가 자동으로 새 버전을 받음 */
const APP_VER=(typeof PRIOR_EXPO!=='undefined'?Math.max(...PRIOR_EXPO):0)+'-'+APP_REV; /* 예: 1107-0002 (master.sh가 모델을 다시 맞추면 앞 숫자가 자동으로 바뀜) */
const DEV_ID=(()=>{try{let v=localStorage.getItem('dh_dev');if(!v){v=Math.random().toString(36).slice(2,8);localStorage.setItem('dh_dev',v)}return v}catch(e){return ''}})();
let IP_CODE='',CC='';
const ipHash=async ip=>{const h=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('decoder-helper:'+ip));return Array.from(new Uint8Array(h).slice(0,3),b=>b.toString(16).padStart(2,'0')).join('')};
const setIP=c=>{if(!IP_CODE&&c){IP_CODE=c;try{sessionStorage.setItem('dh_ip',c)}catch(e){}}};
/* 시간대: 기기 설정 그대로(외부 요청 없음). 묻는 데 폰에서 56ms라 화면이 뜰 때가 아니라 기록을 보낼 때 물음 */
const tzOf=()=>{try{return String(Intl.DateTimeFormat().resolvedOptions().timeZone||'').replace(/[^A-Za-z0-9_\/+\-]/g,'').slice(0,40)}catch(e){return ''}};
/* 국가 코드: 여러 서비스를 차례로 시도(한 곳이 막힌 나라·광고 차단기 대비). 첫 시도가 실패하면 판이 끝날 때 한 번 더 */
const ccSet=c=>{c=String(c||'').toUpperCase();if(/^[A-Z]{2}$/.test(c)){CC=c;try{sessionStorage.setItem('dh_cc',c)}catch(e){}return true}return false};
async function ccFetch(){
 const tries=[
  async sig=>{const j=await(await fetch('https://api.country.is/',{signal:sig})).json();if(j.ip&&!IP_CODE)setIP(await ipHash(String(j.ip)));return j.country}, /* ipify가 막힌 곳(예: 중국)에서는 여기서 받은 IP로 IP 코드를 만듦 */
  async sig=>{const j=await(await fetch('https://ipwho.is/?fields=country_code,ip',{signal:sig})).json();if(j.ip&&!IP_CODE)setIP(await ipHash(String(j.ip)));return j.country_code},
  async sig=>{const t=await(await fetch('https://1.1.1.1/cdn-cgi/trace',{signal:sig})).text();const m=t.match(/^loc=([A-Z]{2})$/m);return m&&m[1]}];
 for(const f of tries){if(CC)return;try{const ac=new AbortController();const tm=setTimeout(()=>ac.abort(),4000);const c=await f(ac.signal);clearTimeout(tm);if(ccSet(c))return}catch(e){}}}
(async()=>{try{const c=sessionStorage.getItem('dh_cc');if(c){CC=c;return}}catch(e){}ccFetch()})();
(async()=>{try{const c=sessionStorage.getItem('dh_ip');if(c){IP_CODE=c;return}}catch(e){}
 try{const ac=new AbortController();setTimeout(()=>ac.abort(),3000);
  const r=await fetch('https://api.ipify.org?format=json',{signal:ac.signal});const ip=(await r.json()).ip;if(!ip)return;
  setIP(await ipHash(ip))}catch(e){}})();
const lab=i=>(C[i].r+1)+'-'+(C[i].c+1);
let recN=0; /* 아직 보내는 중인 판 기록 수: 0이 아니면 새 버전으로 새로고침하지 않음(updSafe) */
/* 끝난 판이면 기록을 한 번만 보냄(✕ 두 칸만 표시하고 처음부터 입력한 판, 10초 미만은 빼고) */
function track(){
 if(S.mode!=='play'||S.n0!==0||!S.t0||S.xs.size!==2)return;
 if(found().length<3){S.t1=0;return}
 if(!S.t1)S.t1=Date.now(); /* 다 찾은 때: 그 뒤에 화면을 눌러도 걸린 시간이 늘지 않음(10초 미만 판이 나중에 보내지지 않게) */
 const up=(a,b)=>a-b,X=[...S.xs].sort(up),Y=found().sort(up),line='x : '+X.map(lab).join(' ')+' y : '+Y.map(lab).join(' ');
 if(S.sent===line||S.t1-S.t0<REC_MIN_MS)return;
 S.sent=line;recN++;
 const lang=String((L[S.lang]&&L[S.lang].lang)||S.lang).replace(/[\t\r\n]/g,' '),head=[line,clicks(),Math.round((S.t1-S.t0)/1000),lang];
 setTimeout(()=>sendRec(head,X,Y),50)}
/* 기록 한 줄을 보냄. head = 기보·몇 번·몇 초·언어(칸 차례는 apps-script/Code.gs readGame_), 못 보내면 그 판 기록만 빠짐 */
async function sendRec(head,X,Y){
 let rc='';try{rc=recClicks(X,Y)}catch(e){console.error(e)} /* 추천대로만 눌렀다면 몇 번에 끝났는지(같은 x·당첨 칸으로 추천을 그대로 따라 다시 둠). 계산이 실패하면 빈 칸 */
 if(!CC)try{await Promise.race([ccFetch(),new Promise(r=>setTimeout(r,2500))])}catch(e){} /* 국가를 아직 못 받았으면 보내기 전에 한 번 더(최대 2.5초) */
 const body=[...head,rc,APP_VER,DEV_ID,IP_CODE,CC,tzOf()].join('\t');
 try{fetch(REC_URL,{method:'POST',mode:'no-cors',body,keepalive:true}).catch(()=>{})}catch(e){}
 recN--;
 if(updTarget)setTimeout(updApply,2500)}
/* 같은 x 두 칸과 당첨 세 칸으로, 처음부터 추천 칸만 눌렀을 때의 클릭 수 (화면 하단 카운트와 같은 셈). 지금 판 상태 S는 건드리지 않음 */
function recClicks(X,Y){
 const keep=S;
 try{
  S={lang:keep.lang,mode:'play',tool:'x',xs:new Set(X),hs:new Set(),bs:new Set(),os:new Set(),fs:new Set(),obs:[],n0:0,cl:[],rec:null,sel:null,t0:0,sent:''};
  const unf=()=>Y.filter(j=>!found().includes(j)),truth=i=>Y.includes(i)?'f':NB[i].some(j=>unf().includes(j))?'h':'b';
  for(let g=0;found().length<3&&g<60;g++){let q;while((q=pend()).length)answer(NB[q[0]].some(j=>unf().includes(j)));if(found().length>=3)break;
   const A=analyze(),sure=[];for(let i=0;i<42;i++)if(A.p[i]>=.999999)sure.push(i);
   if(A.N&&sure.length==3-found().length){addObs(sure[0],'f');continue}
   let r=openRec();if(r==null)r=deepRec();if(r<0||state(r)!='c')return '';addObs(r,truth(r))}
  return found().length>=3?clicks():''}
 finally{S=keep}}
 

/* 이 기기에서 쓸 언어 후보: own 저장해 둔 것 · nav 브라우저 언어(전체 태그 zh-tw → 앞부분 zh 차례) */
function langWants(){
 let own='';try{own=localStorage.getItem('dh_lang')||''}catch(e){}
 const tag=String((navigator.languages&&navigator.languages[0])||navigator.language||'').toLowerCase();
 return{own,nav:[tag,tag.split('-')[0]].filter(Boolean)}}
/* 시작 언어: 저장된 언어 → 브라우저 언어 → 영어 */
function load(){const w=langWants();return[w.own,...w.nav].find(k=>L[k])||(L.en?'en':'ko')}
function save(){try{localStorage.setItem('dh_lang',S.lang)}catch(e){}}
/* 시작 언어가 lang.js(기본 18개)에 없어 추가 언어일 수 있으면 true. lang2.js의 언어 코드는 모두 지역 없는 짧은 코드라서 load()와 같은 후보로 보면 됨 */
function needL2(){const w=langWants();return w.own?!L[w.own]:w.nav.length>0&&!w.nav.some(k=>L[k])}
/* 판 상태 S: mode 처음 설정('setup')·훈수('play') · tool 고른 도구 · xs ✕ hs ! bs ○ fs ★ 처음 표시한 칸 · sh 표시 되돌리기 · obs 누른 기록(앞 n0개는 처음 설정) · os 처음부터 빈칸 · cl 처음에 닫혀 있던 칸
   rec 추천 칸 · sel 결과를 고르는 칸 · fb 덜 어긋나는 칸을 대신 추천(확률 fbp, 확실하면 sure) · imp 안 맞는 까닭 · busy 계산 중 · t0 시작 · t1 끝 · sent 보낸 기보 · ov 언어 창 q 찾는 글 pg 쪽 */
let S;
function init(){S={lang:S?S.lang:load(),ov:false,q:'',pg:0,sh:[],mode:'setup',tool:'x',xs:new Set(),hs:new Set(),bs:new Set(),os:new Set(),fs:new Set(),obs:[],n0:0,rec:null,sel:null,t0:0,t1:0,sent:''}}
init();
/* 물어볼 ! 칸이 없으면 다음 추천을 냄 */
function go(){if(!pend().length)hint()}
/* 처음 설정에서 표시한 ★·!를 기록의 첫머리로 */
const firstObs=(fs,hs)=>{const F=[...fs];return F.map(i=>({i,k:'f',F:[]})).concat([...hs].map(i=>({i,k:'h',F})))};
/* 훈수 시작: 처음 설정(S의 ✕·!·○·★)을 판으로 바꿈. obs = 처음 설정 기록 n0개 + (이어하는 판이면) 그 뒤 기록, t0 = 시작한 때 */
function startPlay(obs,n0,t0){
 S.cl=C.map((_,i)=>i).filter(i=>state(i)=='c');S.os=new Set(S.bs);
 S.obs=obs;S.n0=n0;S.mode='play';S.t0=t0}

/* ===== 이어하기(저장·복원): 처음 설정(x·!·○·★)과 그 뒤의 착수·답변 기록을 저장하고, 복원하면 같은 순서로 다시 쌓음. 퍼센트는 복원 뒤에 다시 계산 ===== */
const SAVE_KEY='dh_game'; /* 저장 기한 없음: 끝난 판·처음부터 누른 판은 저장본이 자동으로 지워짐 */
const SAVE_V=2; /* 판 중간 저장 형식 버전: obs 구조를 바꾸는 수정을 하면 이 숫자를 올릴 것 (옛 저장본은 복원하지 않고 버려짐) */
function packObs(){ /* 처음 설정 이후의 착수 기록 저장용: obs끼리의 참조(fo, r)는 번호로 바꿔서 저장 */
 const ix=new Map(S.obs.map((o,k)=>[o,k]));
 return S.obs.slice(S.n0).map(o=>{const p={...o};
  if(o.fo)p.fo=ix.has(o.fo)?ix.get(o.fo):-1;
  if(o.k=='t'&&o.r)p.r=ix.has(o.r)?ix.get(o.r):-1;
  return p})}
/* 지금 판의 저장본. 표시한 것이 없거나 끝난 판이면 null(이어하지 않음). 처음 설정과 그 뒤의 착수·답변 기록을 그대로 담아, 복원하면 같은 순서로 다시 쌓여서 되돌리기도 됨 */
function packGame(){
 const play=S.mode=='play';
 if(play?found().length>=3:!(S.xs.size||S.hs.size||S.bs.size||S.fs.size))return null;
 const d={v:play?SAVE_V:1,t:Date.now(),m:S.mode,x:[...S.xs],h:[...S.hs],b:[...S.bs],f:[...S.fs]};
 return play?{...d,o:packObs(),e:Date.now()-S.t0}:d}
function saveGame(){
 try{const d=packGame();if(d)localStorage.setItem(SAVE_KEY,JSON.stringify(d));else localStorage.removeItem(SAVE_KEY)}catch(e){}}
/* 저장본 검사: 칸 번호 목록인가 */
const cellsOk=a=>Array.isArray(a)&&a.every(i=>Number.isInteger(i)&&i>=0&&i<42);
/* 저장본 검사: 기록 한 줄이 맞나. 참조(답 뒤집기 t의 r, 질문의 fo)는 기록 all 안의 번호 */
function obsOk(o,all){
 const at=n=>Number.isInteger(n)&&n>=0&&n<all.length;
 if(!['b','h','f','r','t'].includes(o.k)||!cellsOk([o.i]))return false;
 if(o.k=='t')return at(o.r)&&all[o.r].k==='r';
 return cellsOk(o.F)&&(o.fo==null||at(o.fo))&&(o.q===undefined||cellsOk(o.q))}
/* packObs의 반대: 저장된 기록을 검사하고 번호로 적어 둔 참조를 다시 객체로 이어 처음 설정 기록 뒤에 붙임. 하나라도 이상하면 null */
function unpackObs(d){
 if(!Array.isArray(d.o))return null;
 const more=d.o.map(p=>({...p})),all=firstObs(new Set(d.f),new Set(d.h)).concat(more);
 if(!more.every(o=>obsOk(o,all)))return null;
 for(const o of more)if(o.k=='t')o.r=all[o.r];else if(o.fo!=null)o.fo=all[o.fo];
 return all}
function restoreGame(){ /* 저장본이 있으면 S에 되살리고 true(이상한 저장본이면 S는 그대로) */
 try{
  const d=JSON.parse(localStorage.getItem(SAVE_KEY));
  if(!d||![d.x,d.h,d.b,d.f].every(cellsOk)||d.f.length>3)return false;
  const setup=d.v===1&&d.m=='setup',obs=!setup&&d.v===SAVE_V&&d.m==='play'?unpackObs(d):null;
  if(!setup&&!obs)return false;
  S.xs=new Set(d.x);S.hs=new Set(d.h);S.bs=new Set(d.b);S.fs=new Set(d.f);
  if(obs)startPlay(obs,obs.length-d.o.length,Date.now()-(Number.isFinite(d.e)&&d.e>0?d.e:0)); /* 닫혀 있던 시간은 빼고, 플레이한 시간만 이어서 셈 */
  return true
 }catch(e){return false}}
/* ===== /이어하기 ===== */


/* 언어 목록: 기본 순서(LG 묶음 순서 + 나머지). 검색어가 있으면 일치하는 언어를 맨 위로 */
function langList(){
 const used=new Set(LG.flat()),base=LG.flat().concat(Object.keys(L).filter(k=>!used.has(k))).filter(k=>L[k]);
 const q=S.q.trim().toUpperCase(),ql=S.q.trim().toLowerCase();
 if(!q)return base;
 const rk=k=>{const cs=(LCODES[k]||[]).map(c=>c.toUpperCase());
  if(cs.includes(q))return 0;
  if(q.length>=2&&cs.some(c=>c.startsWith(q)))return 1;
  if(L[k].lang.toLowerCase().includes(ql))return 2;
  return 9};
 return base.map((k,i)=>[rk(k),i,k]).filter(a=>a[0]<9).sort((a,b)=>a[0]-b[0]||a[1]-b[1]).map(a=>a[2])}
/* 지금 언어가 있는 쪽(언어 창을 열 때 그 쪽부터 보여 줌). 추가 언어는 늘 뒤에 붙으니 목록이 나중에 채워져도 자리가 그대로임 */
function langPage(){return Math.max(0,Math.floor(langList().indexOf(S.lang)/LPG))}
function buildLg(){
 ov.innerHTML='<div class="lgl"><div class="lgh">Enter your country code to find your language.<br>e.g. Korean: KR or KOR</div><input id="lq" type="text" placeholder="KR / KOR" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false"><div class="lgg" id="lgb"></div><div class="lpg"><button data-a="pg:-1" id="lpp">◀</button><span id="lpi"></span><button data-a="pg:1" id="lpn">▶</button></div></div>'}
function fillLg(){
 const a=langList(),P=Math.max(1,Math.ceil(a.length/LPG));
 S.pg=((S.pg%P)+P)%P; /* 순환: 1페이지에서 ◀ → 마지막, 마지막에서 ▶ → 1페이지 */
 document.getElementById('lgb').innerHTML=a.length?a.slice(S.pg*LPG,S.pg*LPG+LPG).map(k=>`<button data-a="L:${k}"${k==S.lang?' class="p"':''}>${L[k].lang}</button>`).join(''):'<div class="lgh" style="grid-column:1/-1">No match</div>';
 document.getElementById('lpi').textContent=(S.pg+1)+' / '+P}

/* 확률 → 표시 숫자: 진짜 확정일 때만 0·100, 나머지는 1~99로 표시 */
function pct(p){
 if(p>=.999999)return 100;
 if(p<=0)return 0;
 return Math.min(99,Math.max(1,Math.round(p*100)))}

/* 화면에 보이는 칸 확률: 일반 사용자에게는 균등(남은 후보 배치 수 비율)만 보여 줌. 추천 계산은 그대로 가중치(prior.js)를 씀.
   주소 끝에 ?w=1 로 한 번 들어오면 이 기기에서는 가중치 확률을 보여 줌(?w=0 으로 끔) */
const SHOW_W=(()=>{try{const q=new URLSearchParams(location.search).get('w');if(q==='1')localStorage.setItem('dh_w','1');else if(q==='0')localStorage.removeItem('dh_w');return localStorage.getItem('dh_w')==='1'}catch(e){return false}})();
function shownP(A){if(!A||SHOW_W)return A?A.p:null;const cf=cands(),N=cf.length,ni=Array(42).fill(0);for(const t of cf){ni[t[0]]++;ni[t[1]]++;ni[t[2]]++}
 const op=opened();return ni.map((v,x)=>op.has(x)||!N?0:v/N)}
/* 지금 판에서 화면에 보일 것을 한 번에 셈: t 문구 · play 훈수 중 · A 분석 · p 칸마다 보일 확률(top = 가장 높은 것, 칸 색의 기준) · ask 유지되는지 물어볼 ! 칸 · odd 서로 안 맞아 빨간 테두리로 보일 칸들 */
function viewOf(){
 const play=S.mode=='play',A=play?analyze():null,p=shownP(A);
 return{t:L[S.lang],play,A,p,top:A&&A.N?Math.max(...p,.01):1,ask:play?pend()[0]:undefined,odd:play&&S.imp?S.imp.cells:A&&!A.N&&!S.sure?conflict():[]}}

/* 칸 모양(상태마다): fill 채움 · line 테두리 · w 테두리 굵기 · tx 글자 · ink 글자 색 · size 글자 크기 · bold 글자 굵기(없으면 700). 게임 화면처럼 열린 빈칸·!·✕ = 어두운 칸, 당첨 = 밝은 금색 + 점무늬 + 검은 별, 아직 안 연 칸 = 금색(확률이 높을수록 진하게) */
const DARK={fill:'url(#gC)',line:'#4a4a52',w:1.2},CELL={
 c:{fill:'#ffb300',line:'#15120c',w:1.5},
 o:DARK,
 x:{...DARK,tx:'✕',ink:'#8a8a90',size:11},
 h:{...DARK,tx:'!',ink:'#f7c23a',size:21,bold:900},
 f:{fill:'url(#gF)',line:'#ffd25a',w:2.2,tx:'★',ink:'#1a1300',size:17}};
const NUM={ink:'#fff',size:10,more:' font-family="Rajdhani,system-ui,sans-serif" stroke="#000" stroke-width="2.2" stroke-linejoin="round" paint-order="stroke"'}; /* 확률 숫자: 흰 굵은 글씨 + 검은 외곽선 */
const BD_DEFS='<defs>'+
 '<radialGradient id="gC" cx=".5" cy=".55" r=".62"><stop offset="0" stop-color="#0f0f11"/><stop offset=".55" stop-color="#151518"/><stop offset=".85" stop-color="#1f1f23"/><stop offset="1" stop-color="#2a2a2f"/></radialGradient>'+
 '<radialGradient id="gF"><stop offset="0" stop-color="#fff0a8"/><stop offset=".55" stop-color="#ffc63a"/><stop offset="1" stop-color="#e0901a"/></radialGradient>'+
 '<pattern id="pD" width="2.4" height="2.4" patternUnits="userSpaceOnUse"><circle cx="1.2" cy="1.2" r=".45" fill="#5a3a08" fill-opacity=".28"/></pattern>'+
 '</defs>';
/* 가운데가 (x, y)인 육각형의 꼭짓점들. k = 크기 배율. 칸 사이에 틈이 있게 조금 작음(게임 화면처럼) */
const HEX=[[0,-21.4],[18.6,-10.7],[18.6,10.7],[0,21.4],[-18.6,10.7],[-18.6,-10.7]];
const hexAt=(x,y,k)=>HEX.map(p=>(x+p[0]*k).toFixed(1)+','+(y+p[1]*k).toFixed(1)).join(' ');
/* 칸 i의 그림: 육각형 → 당첨이면 점무늬 → 바깥 테두리(고른 칸·물어볼 칸 하늘색, 추천 칸 흰색) → 글자(안 연 칸은 확률) */
function cellSvg(i,v){
 const q=C[i],x=q.x*40+20,y=q.r*34.64+23,s=state(i),m=CELL[s],pts=hexAt(x,y,1),num=s=='c'&&v.A&&v.A.N;
 const ring=S.sel===i||v.ask===i?'#4fc3f7':S.rec===i?'#fff':'',w=num?NUM:m,tx=num?pct(v.p[i]):m.tx;
 return`<polygon data-i="${i}" points="${pts}" fill="${m.fill}" fill-opacity="${num?.18+.82*v.p[i]/v.top:1}" stroke="${m.line}" stroke-width="${m.w}"${v.odd.includes(i)?' style="stroke:#ef4444;stroke-width:3.5"':''}/>`
  +(s=='f'?`<polygon points="${pts}" fill="url(#pD)" pointer-events="none"/>`:'')
  +(ring?`<polygon points="${hexAt(x,y,1.07)}" fill="none" stroke="${ring}" stroke-width="2.4" pointer-events="none"/>`:'')
  +(tx===undefined?'':`<text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="central" font-size="${w.size}" font-weight="${w.bold||700}" fill="${w.ink}"${w.more||''} pointer-events="none">${tx}</text>`)}

const say=(t,k)=>t[k]||L.en[k]; /* 문구 하나(그 언어에 아직 없으면 영어) */
const names=(t,cells)=>cells.map(i=>LB(t,i)).join(' · '); /* 칸 이름들 */
const ansBtn=(a,label,on)=>`<button${on?' class="p"':''} data-a="${a}">${label}</button>`; /* 안내 칸의 답 단추. on = 금색 */
const STOP='.。।։።།។။۔',FIRST=new RegExp('^[^'+STOP+']*['+STOP+']\\s*'),STOP1=new RegExp('(['+STOP+'])\\s*'); /* 문장 끝 부호 · 첫 문장 · 첫 문장 끝 */
const IMP_SAY={many:'need4',noplace:'nopl',fin3:'fin3'}; /* 안 맞는 까닭(S.imp.k) → 문구 이름 */
/* 추천 안내: 칸과 확률 → (맞는 배치가 없어 덜 어긋나는 칸을 대신 추천했으면 그 말) → 되돌리기 안내 → 누르는 법 */
function recHtml(v){
 const t=v.t,odd=S.fb&&!S.sure?`<div class="nt">${say(t,'fbn')}${v.odd.length?': '+names(t,v.odd):''}</div>`:'';
 return F(t.rec,{c:LB(t,S.rec),p:pct(S.fb?S.fbp:v.p[S.rec])})+odd+oops(t)+`<div class="nt2">${LBRK(t.tip1.replace(FIRST,''))}</div>`}
/* 누른 칸의 결과 고르기. 남은 후보에서 나올 수 없는 결과(빈칸/느낌표/당첨) 단추는 숨김 */
function pickHtml(t){
 const oc=outcomes(S.sel);
 return`<b>${LB(t,S.sel)}</b> — ?<div class="row eq">${['b','h','f'].filter(k=>!oc||oc.has(k)).map(k=>ansBtn(k,t[k],k=='f')).join('')}${ansBtn('cancel','✕')}</div>`}
/* 안내 칸 글: 앞에서부터 처음 맞는 것 하나 */
function msgHtml(v){
 const t=v.t;
 if(!v.play)return LBRK(t.tip0)+`<div class="st">${say(t,'st').replace(STOP1,'$1<br>')}</div>`;
 if(S.busy)return t.calc;
 if(v.ask!==undefined)return`<b>${LB(t,v.ask)}</b> — ${say(t,'qn')}<div class="row eq">${ansBtn('Q:b',t.b)}${ansBtn('Q:h',t.h,1)}</div>`+oops(t);
 if(S.imp)return F(say(t,IMP_SAY[S.imp.k]),{n:S.imp.n})+(v.odd.length?`<div class="nt2">${names(t,v.odd)}</div>`:'');
 if(found().length==3)return t.done+oops(t);
 if(S.sel!=null)return pickHtml(t);
 if(v.A.N==0&&!S.fb)return LBRK(t.bad)+(v.odd.length?`<div class="nt2">${say(t,'badc')}: ${names(t,v.odd)}</div>`:'');
 return S.rec!=null&&S.rec>=0?recHtml(v):LBRK(t.tip1)}
/* 처음 설정의 도구 줄 */
const toolHtml=t=>Object.entries({x:'✕',h:'!',b:'○ '+t.b,f:'★ '+t.f}).map(([k,label])=>`<button data-a="T:${k}"${S.tool==k?' class="p"':''}>${label}</button>`).join('');

function render(){ /* 화면 그리기: 머리·단추 글 → 판 → 안내 → 누른 수 → 도구 줄 → 언어 창 */
 const v=viewOf(),t=v.t;
 document.documentElement.lang=S.lang;
 ti.textContent=t.t;lg.textContent='🌐 '+t.lang;bh.textContent=t.hint;bu.textContent=t.undo;br.textContent=t.reset;
 bd.innerHTML=BD_DEFS+C.map((_,i)=>cellSvg(i,v)).join('');
 msg.innerHTML=msgHtml(v);msg.dir=cn.dir=LRTL.includes(S.lang)?'rtl':'ltr';
 cn.textContent=v.play?F(t.n,{a:clicks(),b:found().length}):'';
 tl.hidden=v.play;if(!v.play)tl.innerHTML=toolHtml(t);
 ov.hidden=!S.ov;
 if(!S.ov)ov.innerHTML='';
 else{if(!ov.firstChild)buildLg();fillLg()}}
/* 판이 바뀐 뒤: 그리고 → 저장하고 → 끝난 판이면 기록을 보냄 */
function update(){render();saveGame();track()}

/* 처음 설정에서 칸을 누름: 고른 도구로 표시하고, 이미 그 표시면 지움(당첨은 셋까지) */
function markCell(i){
 const M={x:S.xs,h:S.hs,b:S.bs,f:S.fs},all=Object.values(M),has=M[S.tool].has(i);
 if(S.tool=='f'&&!has&&S.fs.size>=3)return;
 S.sh.push(all.map(s=>[...s])); /* 되돌리기용으로 앞 모습을 쌓아 둠 */
 all.forEach(s=>s.delete(i));
 if(!has)M[S.tool].add(i)}
/* 훈수 중에 칸을 누름: 닫힌 칸은 결과를 적고(하나로 정해져 있으면 묻지 않음), 열린 빈칸·!는 잘못 적은 것을 바꿈 */
function tapCell(i){
 if(pend().length)return;
 if(S.fb&&i===S.rec){S.sel=i;return}
 const s=state(i),r=lastR(i);
 if((s=='o'||s=='h')&&r){S.obs.push({i,k:'t',r});S.rec=null}
 else if(s=='o'&&!S.obs.some(o=>o.i==i)){S.obs.push({i,k:'h',F:found(),manual:true});S.rec=null}
 else if(s=='h'&&S.obs.some(o=>o.i==i&&o.manual)){
  S.obs=S.obs.filter(o=>!(o.i==i&&(o.manual||o.k=='r'))&&!(o.k=='t'&&o.r&&o.r.i==i));S.rec=null}
 else if(s=='c'&&found().length<3){ /* 당첨 3개를 다 찾은 뒤에는 빈 칸 탭을 무시 (클릭 수가 늘어나지 않게) */
  const oc=outcome(i); /* 남은 후보 전부에서 결과가 같으면(당첨 100% / 느낌표 확정 / 빈칸 확정) 묻지 않고 바로 입력 */
  if(oc){addObs(i,oc);S.rec=null;S.sel=null}
  else S.sel=i}}

function autoFinish(){ /* 남은 당첨이 전부 100% 확정이면 자동으로 당첨 처리하고 완료(클릭 수에도 반영) */
 if(S.mode!=='play')return;
 for(let g=0;g<3;g++){
  if(pend().length)return;
  const k=3-found().length;if(k<1)return;
  const A=analyze();if(!A.N)return;
  const sure=[];for(let x=0;x<42;x++)if(A.p[x]>=.999999)sure.push(x);
  if(sure.length!==k)return; /* 100% 칸 수 = 남은 당첨 수 일 때만 */
  addObs(sure[0],'f')}}

/* 추천 내기: 표에 있는 수·100% 칸은 바로(부른 쪽이 이어서 update), 표에 없는 수만 웹 워커가 계산하고 그동안 "계산 중" */
function hint(){S.sel=null;S.rec=null;S.fb=false;S.sure=false;S.imp=null;S.busy=false;
 try{autoFinish();S.rec=openRec();
  if(S.rec==null&&found().length<3&&cands().length&&sureRec()<0){S.busy=true;
   rollRecAsync(typeof priorW!=='undefined'?priorW:null).then(r=>{S.rec=r}).catch(e=>{console.error(e);S.rec=deepRec()})
    .then(()=>{S.busy=false;update()});return}
  if(S.rec==null)S.rec=deepRec();
  if(!cands().length&&(found().length>=3||S.rec<0))noFit()}
 catch(e){console.error(e);S.rec=-1;S.busy=false}} /* 계산 시작 중 예외가 나면 대기 상태를 풀어서 "계산 중"에서 멈추지 않게 함 */
/* 누른 기록에 맞는 배치가 하나도 없을 때: 안 맞는 까닭(imp)을 찾고, 까닭을 못 짚으면 가장 덜 어긋나는 칸을 대신 추천(fb) */
function noFit(){
 if(found().length>=3){S.imp={k:'fin3',cells:visH()};return}
 S.imp=impossible();const f=S.imp?null:fallback();
 if(f){S.rec=f.i;S.fb=true;S.fbp=f.p;S.sure=!!f.sure}}
/* 고른 칸(S.sel)의 결과를 적고 다음 추천 */
function setResult(k){if(S.sel!=null){addObs(S.sel,k);S.sel=null;S.rec=null;go()}}
/* 단추마다 하는 일(data-a="이름" 또는 "이름:값") */
const ACT={
 lang(){S.ov=true;S.q='';S.pg=langPage();ov.innerHTML='';loadL2(()=>{if(S.ov&&document.getElementById('lgb'))fillLg()})}, /* 언어 창을 지금 언어가 있는 쪽으로 열기. 추가 언어가 아직 안 왔으면 받는 대로 목록을 다시 채움 */
 ovx(){S.ov=false},
 pg(n){S.pg+=+n},
 L(k){S.lang=k;S.ov=false;save()},
 T(k){S.tool=k},
 hint(){
  if(S.mode=='play'&&pend().length)return;
  if(S.mode=='setup'){const o=firstObs(S.fs,S.hs);startPlay(o,o.length,Date.now())}
  hint()},
 undo(){
  let again=false; /* 첫 설정 이후(훈수 모드)에서 한 수를 되돌린 경우에만 훈수를 자동으로 다시 계산 */
  if(S.mode=='play'){if(S.obs.length>S.n0){undoObs();again=true}else{S.obs=[];S.mode='setup'}}
  else if(S.sh.length)[S.xs,S.hs,S.bs,S.fs]=S.sh.pop().map(a=>new Set(a));
  S.rec=null;S.sel=null;S.imp=null;
  if(again)go()}, /* 되돌린 뒤 ! 질문이 남아 있으면 go()가 훈수를 건너뛰고 질문을 먼저 보여줌 */
 reset(){init()},
 cancel(){S.sel=null},
 Q(k){answer(k=='h');go()}, /* !가 유지되는지 답 */
 b(){setResult('b')},h(){setResult('h')},f(){setResult('f')}};
document.onclick=e=>{const el=e.target.closest('[data-a],[data-i]');if(!el||S.busy)return; /* 계산 중에는 입력을 받지 않음 */
 if(el.id=='ov'&&e.target!==el)return; /* 오버레이 안쪽(입력창·빈 공간) 클릭은 닫지 않음, 어두운 배경만 닫기 */
 if(el.dataset.i===undefined){const[k,v]=el.dataset.a.split(':');ACT[k](v)}
 else if(S.mode=='setup')markCell(+el.dataset.i);
 else{const n=S.obs.length;tapCell(+el.dataset.i);if(S.obs.length!=n)go()}
 update()};
document.addEventListener('input',e=>{if(e.target.id=='lq'){S.q=e.target.value;S.pg=0;fillLg()}});
function boot(){ /* 저장된 판이 있으면 이어서 시작 (! 질문이 남아 있으면 질문부터). 저장본 때문에 시작이 실패하면 저장본을 버리고 새로 시작 */
 try{restoreGame();if(S.mode=='play')go();update()}
 catch(e){console.error(e);if(document.getElementById('scrErr'))return; /* 화면 파일을 못 받은 것(오류 상자가 떠 있음)이면 저장본 탓이 아니라 그대로 둠: 다시 열면 이어짐(2026-12-31 Duet) */
  try{localStorage.removeItem(SAVE_KEY)}catch(_){}init();render()}
 finally{updStart()}}
/* ── 새 버전 자동 적용: index.html이 부르는 파일 주소마다 버전 번호(?v=, tools/page/ver.js)가 있어 옛 파일과 새 파일이 섞이지 않음.
   서버의 index.html을 캐시 없이 읽어 그 번호가 이 화면을 연 번호(PAGE_VER)나 받은 파일의 버전(APP_VER)과 다르면 → 새 index.html과 거기 적힌 파일을 다시 받아 브라우저 저장본을 덮어쓴 뒤 새로고침.
   판 도중에는 하지 않음(판이 끝났거나 시작 전, 또는 화면이 가려졌을 때만. 끝난 판의 기록을 보내는 중이면 보낸 뒤). 판 도중에 찾으면 1.5초마다 보다가 판이 끝나자마자 바로(입력 칸에 치는 중이면 끝난 뒤)
   (2026-12-19 사용자 "디코더는 게임을 진행중에는 자동 새로고침을 하지 않는 형태로" — 예전엔 판이 끝나도 화면을 가리거나 10분 뒤 확인까지 기다림).
   연 번호와 받은 파일의 버전이 다르면(저장돼 있던 옛 index.html이 새 파일을 부름) 추천이 안 뜰 수 있어, 열자마자 바로 바꿈(하던 판은 저장했다가 이어서).
   같은 목표 버전으로는 한 번만 시도(서버 반영이 늦어도 무한 새로고침 없음) ── */
const PAGE_VER=(document.currentScript.src.match(/\?v=([\w-]+)/)||[])[1]||APP_VER;
let updTarget=null;
const updHtml=async(f,cache)=>{const r=await fetch(f,{cache});if(!r.ok)throw new Error(f);return r.text()};
const serverVer=async()=>((await updHtml('./?t='+Date.now(),'no-store')).match(/js\/ui\.js\?v=([\w-]+)/)||[])[1];
const updSafe=now=>!recN&&(now||document.visibilityState==='hidden'||!(S.mode==='play'&&S.obs.length>S.n0&&found().length<3)&&!(document.activeElement&&/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)));
let updW=0;
async function updApply(now){
 if(!updTarget)return;
 if(!updSafe(now)){if(!updW)updW=setInterval(()=>{if(updSafe()){clearInterval(updW);updW=0;updApply()}},1500);return}
 try{if(sessionStorage.getItem('dh_upd')===updTarget)return;sessionStorage.setItem('dh_upd',updTarget)}catch(e){if(now)return} /* 저장이 막힌 브라우저에서 열자마자 바꾸기를 되풀이하지 않게 */
 saveGame();
 try{const h=await updHtml('./','reload'),a=[...h.matchAll(/ (?:src|href)="((?:js\/|style\.css)[^"]*)"/g)].map(m=>m[1]);
  await Promise.all(['index.html','js/lang2.js?v='+updTarget,...a].map(f=>fetch(f,{cache:'reload'}).catch(()=>{})))}catch(e){}
 location.reload()}
async function updCheck(now){
 try{const v=await serverVer();if(v&&(v!==PAGE_VER||v!==APP_VER)){updTarget=v;updApply(now)}}catch(e){}}
function updStart(){ /* 저장된 판을 되살린 뒤에(boot 끝) 부름 — 그 전에 새로고침하면 saveGame이 빈 판으로 하던 판을 지움 */
 if(PAGE_VER===APP_VER)setTimeout(()=>updCheck(),3000);else updCheck(true);
 setInterval(()=>updCheck(),10*60*1000);
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')updCheck();else updApply()})}
if(needL2())loadL2(()=>{S.lang=load();boot()}); /* 시작 언어가 추가 언어일 수 있으면 lang2.js를 먼저 받고 시작 */
else{boot();setTimeout(()=>loadL2(),1500)} /* 아니면 바로 시작하고 추가 언어는 뒤에서 미리 받아 둠 */
