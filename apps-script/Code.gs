// 디코더 기록 서버: 화면이 끝난 판을 보내면 data·log 탭에 한 줄 적고, 키가 맞으면 기록을 돌려줌(fetch.js). 파일 하나짜리 서버
// 기록 한 판의 차례: doPost → 본문 풀기 readGame_ → 검사 badWhy_ → 쓰기 saveGame_(잠금 안에서 겹친 판인지 보고 data·log에) — 틀린 본문은 refuse_가 log에만
function doGet(e){
  /* 읽기는 doPost의 readApi_(키 필요)만. 옛 ?a=prior(키 없이 prior 표를 주던 것)는 2026-12-18에 지움(부르는 곳 없음) */
  return text_('ok');
}

/* 읽기(저장소 도구 tools/table/fetch.js 전용): 본문 JSON {read:'records'|'log', key}
   2026-12-17부터 시트 공유는 '제한됨'이고 시트 주소는 저장소에 없음(사용자 "시트 공유를 '나만'으로 바꾸고 키 방식으로") → 이 웹 앱(소유자 권한으로 실행)이 대신 읽어 줌.
   키 = 스크립트 속성 READ_KEY(사용자가 넣음, 16자 이상, 값은 저장소·채팅에 없음). 키가 없거나 틀리면 {ok:false,error:'key'}만 돌려주고 log 탭엔 안 남김.
   records = data 탭 A열 전체 + prior!I3(판 수), log = log 탭 전체(보이는 글자 그대로). 탭마다 범위 한 번에 읽음. */
function readApi_(q){
  const want=PropertiesService.getScriptProperties().getProperty('READ_KEY')||'';
  if(want.length<16||!q||q.key!==want) return json_({ok:false,error:'key'});
  const ss=SpreadsheetApp.getActiveSpreadsheet();
  if(q.read==='records'){
    const sh=ss.getSheetByName('data'),pr=ss.getSheetByName('prior');
    if(!sh||!pr) return json_({ok:false,error:'no data/prior tab'});
    const n=sh.getLastRow();
    return json_({ok:true,a:n?sh.getRange(1,1,n,1).getDisplayValues().map(r=>r[0]):[],i3:pr.getRange('I3').getDisplayValue()});
  }
  if(q.read==='log'){
    const lg=ss.getSheetByName('log');
    return json_({ok:true,rows:lg&&lg.getLastRow()?lg.getDataRange().getDisplayValues():[]});
  }
  return json_({ok:false,error:'read'});
}
/* 답 두 가지: 글(화면에 — ok·bad)과 JSON(저장소 도구에) */
function text_(t){return ContentService.createTextOutput(t);}
function json_(o){return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);}

/* 화면이 보낸 것 하나: '{'로 시작하면 읽기 요청, 아니면 끝난 판 하나(기록 본문은 'x : …'로 시작해 겹치지 않음) */
function doPost(e){
  const raw=(e&&e.postData&&e.postData.contents)||'';
  if(raw.charAt(0)==='{'){let q=null;try{q=JSON.parse(raw)}catch(x){}return readApi_(q);}
  const g=readGame_(raw),why=badWhy_(g.line),ss=SpreadsheetApp.getActiveSpreadsheet();
  return why?refuse_(ss,g,why):saveGame_(ss,g);
}

/* 본문 풀기. 사이트가 보내는 순서: 기보줄 [탭] 몇번만에 [탭] 몇초 [탭] 언어이름 [탭] 추천대로였다면 몇번 [탭] 사용 버전 [탭] 기기 ID [탭] IP 코드 [탭] 국가 [탭] 시간대
   (옛 ui.js는 앞부분만 보내도 정상 처리). 꼴이 맞을 때만 적고 아니면 빈 칸 */
function readGame_(raw){
  const parts=raw.split('\t');
  const col=(k,re)=>{const v=(parts[k]||'').trim();return re.test(v)?v:'';};
  const num=(k,re)=>{const v=col(k,re);return v===''?'':Number(v);};
  return {
    line:parts[0].trim(),clicks:num(1,/^\d{1,4}$/),secs:num(2,/^\d{1,6}$/),
    lang:(parts[3]||'').replace(/[\r\n]/g,' ').trim().replace(/^[=+\-@]+/,'').slice(0,30),
    rc:num(4,/^\d{1,3}$/),ver:col(5,/^\d{1,5}-\d{4}$/),dev:col(6,/^[a-z0-9]{1,8}$/),iph:col(7,/^[0-9a-f]{6}$/),
    cc:col(8,/^[A-Z]{2}$/),tz:col(9,/^[A-Za-z][A-Za-z0-9_\/+\-]{0,39}$/)
  };
}

/* 기보줄 검사 → 틀린 까닭(''이면 맞음). 칸 표기는 행 1~5, 열 1~9(앞에 0을 붙인 3-04 같은 표기는 시트 집계에서 빠지므로 거절), 다섯 칸이 모두 다르고 그 줄에 있는 칸 */
function badWhy_(line){
  const m=/^x : ([1-5]-[1-9]) ([1-5]-[1-9]) y : ([1-5]-[1-9]) ([1-5]-[1-9]) ([1-5]-[1-9])$/.exec(line);
  if(!m) return 'regex';
  const cells=m.slice(1),widths=[8,9,8,9,8];   /* 줄마다 칸 수 */
  if(new Set(cells).size!==5) return 'dup';
  return cells.every(t=>Number(t[2])<=widths[t[0]-1])?'':'range';
}

/* 앞에 '를 붙여 글자로 저장: 304e85 같은 기기 ID·IP 코드가 지수 숫자로 바뀌지 않게, =로 시작하는 글을 시트가 수식으로 실행하지 않게 */
function asText_(v){return v?"'"+v:'';}

/* log 탭(lg, 없으면 만듦) 맨 아래에 한 줄. 열 순서: A 날짜, B 기보, C 유저판수, D 추천판수, E 국가, F 시간(초), G 기기 ID, H IP 코드, I 버전, J 시간대, K 언어, L 상태 */
function addLog_(ss,lg,g,res){
  if(!lg) lg=ss.insertSheet('log');
  lg.appendRow([new Date(),g.line,g.clicks,g.rc,g.cc,g.secs,asText_(g.dev),asText_(g.iph),g.ver,g.tz,g.lang,res]);
  lg.getRange(lg.getLastRow(),1).setNumberFormat('mm/dd(ddd) hh:mm:ss'); /* 새 행 날짜 서식 */
}

/* 받지 않은 본문: 누가 무엇을 보냈는지 모르니 글자로만, 앞 100자까지 log에 남김 */
function refuse_(ss,g,why){
  addLog_(ss,ss.getSheetByName('log'),Object.assign({},g,{line:asText_(g.line.slice(0,100))}),'bad:'+why);
  return text_('bad');
}

/* 같은 기보줄이 1분 안에 다시 왔나(탭 두 개 등에서 같은 판을 두 번 보낸 것). log의 마지막 30줄에서 봄 */
function isRepeat_(lg,line){
  const last=lg?lg.getLastRow():0,n=Math.min(30,last),now=Date.now();
  if(!n) return false;
  return lg.getRange(last-n+1,1,n,12).getValues().some(r=>r[11]==='ok'&&r[1]===line&&r[0] instanceof Date&&now-r[0].getTime()<60*1000);   /* A 날짜, B 기보, L 상태 */
}

/* 맞는 판을 적음: 잠금 안에서 겹친 판인지 보고, 새 판이면 data에 기보 한 줄 + log에 한 줄(겹친 판은 log에 dup만) */
function saveGame_(ss,g){
  const lock=LockService.getScriptLock(); lock.waitLock(10000);
  try{
    const sh=ss.getSheetByName('data');
    if(!sh) return refuse_(ss,g,'no data tab');
    const lg=ss.getSheetByName('log'),again=isRepeat_(lg,g.line);
    if(!again) sh.appendRow([g.line]);
    addLog_(ss,lg,g,again?'dup':'ok');
  } finally {   /* 반영(flush)한 뒤에 풂: 먼저 풀면 바로 뒤에 온 같은 기보(탭 두 개)가 방금 적은 줄을 못 보고 두 번 적힘 */
    try{ SpreadsheetApp.flush(); } finally { lock.releaseLock(); }
  }
  return text_('ok');
}
