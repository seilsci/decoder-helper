function doGet(e){
  /* ?a=prior : prior 시트의 칸별 당첨횟수(D)·판수(E)와 판 수(I3)를 JSON으로 돌려줌 (예전 prior.js 자동 갱신용. 지금 prior.js는 fitmodel.js가 만들어 저장소 안에서는 부르는 곳 없음) */
  if(e&&e.parameter&&e.parameter.a==='prior'){
    const sh=SpreadsheetApp.getActiveSpreadsheet().getSheetByName('prior');
    if(!sh) return ContentService.createTextOutput(JSON.stringify({error:'no prior tab'})).setMimeType(ContentService.MimeType.JSON);
    const v=sh.getRange('D2:E43').getValues(); /* 42칸: D=당첨횟수, E=판수 */
    const out={
      cnt:v.map(r=>r[0]),
      ex:v.map(r=>r[1]),
      n:sh.getRange('I3').getValue()
    };
    return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
  }
  return ContentService.createTextOutput('ok');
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
function json_(o){return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);}

function doPost(e){
  const raw=(e&&e.postData&&e.postData.contents)||'';
  if(raw.charAt(0)==='{'){let q=null;try{q=JSON.parse(raw)}catch(x){}return readApi_(q);}   /* 읽기 요청(기록 본문은 'x : …'로 시작해 겹치지 않음) */
  /* 본문 형식(사이트가 보내는 순서): 기보줄 [탭] 몇번만에 [탭] 몇초 [탭] 언어이름 [탭] 추천대로였다면 몇번 [탭] 사용 버전 [탭] 기기 ID [탭] IP 코드 [탭] 국가 [탭] 시간대 (옛 ui.js는 앞부분만 보내도 정상 처리) */
  const parts=raw.split('\t');
  const s=parts[0].trim();
  const clicks=/^\d{1,4}$/.test((parts[1]||'').trim())?Number(parts[1]):'';
  const secs=/^\d{1,6}$/.test((parts[2]||'').trim())?Number(parts[2]):'';
  const lang=(parts[3]||'').replace(/[\r\n]/g,' ').trim().replace(/^[=+\-@]+/,'').slice(0,30);
  const rc=/^\d{1,3}$/.test((parts[4]||'').trim())?Number(parts[4]):'';
  /* 새 칸: 형식이 맞을 때만 적음 (아니면 빈 칸) */
  const ver=/^\d{1,5}-\d{4}$/.test((parts[5]||'').trim())?(parts[5]||'').trim():'';
  const dev=/^[a-z0-9]{1,8}$/.test((parts[6]||'').trim())?(parts[6]||'').trim():'';
  const iph=/^[0-9a-f]{6}$/.test((parts[7]||'').trim())?(parts[7]||'').trim():'';
  const cc=/^[A-Z]{2}$/.test((parts[8]||'').trim())?(parts[8]||'').trim():'';
  const tz=/^[A-Za-z][A-Za-z0-9_\/+\-]{0,39}$/.test((parts[9]||'').trim())?(parts[9]||'').trim():'';
  const ss=SpreadsheetApp.getActiveSpreadsheet();
  /* 기기 ID·IP 코드는 앞에 '를 붙여 글자로 저장 (304e85 같은 값이 지수 숫자로 바뀌지 않게) */
  const txt=v=>v?"'"+v:'';
  /* log 열 순서: A 날짜, B 기보, C 유저판수, D 추천판수, E 국가, F 시간(초), G 기기 ID, H IP 코드, I 버전, J 시간대, K 언어, L 상태 */
  const logTo=(res)=>{
    let lg=ss.getSheetByName('log');
    if(!lg) lg=ss.insertSheet('log');
    lg.appendRow([new Date(),s,clicks,rc,cc,secs,txt(dev),txt(iph),ver,tz,lang,res]);
    lg.getRange(lg.getLastRow(),1).setNumberFormat('mm/dd(ddd) hh:mm:ss'); /* 새 행 날짜 서식 */
  };
  const bad=(why)=>{logTo('bad:'+why);return ContentService.createTextOutput('bad');};

  /* 칸 표기는 행 1~5, 열 1~9 (앞에 0을 붙인 3-04 같은 표기는 시트 집계에서 빠지므로 정규식 단계에서 거절) */
  const m=/^x : ([1-5]-[1-9]) ([1-5]-[1-9]) y : ([1-5]-[1-9]) ([1-5]-[1-9]) ([1-5]-[1-9])$/.exec(s);
  if(!m) return bad('regex');
  const R=[8,9,8,9,8], v=m.slice(1);
  if(new Set(v).size!==5) return bad('dup');
  if(!v.every(t=>{const [r,c]=t.split('-').map(Number);return r>=1&&r<=5&&c>=1&&c<=R[r-1];})) return bad('range');

  const DUP_MS=60*1000; /* 같은 기보줄이 1분 안에 다시 오면 같은 판의 중복 전송(탭 두 개 등)으로 보고 data에 넣지 않음 */
  const lock=LockService.getScriptLock(); lock.waitLock(10000);
  try{
    const sh=ss.getSheetByName('data');
    if(!sh) return bad('no data tab');
    const lg=ss.getSheetByName('log');
    if(lg&&lg.getLastRow()>0){
      /* 최근 30행의 A 날짜, B 기보, L 상태를 봄 */
      const n=Math.min(30,lg.getLastRow()), rows=lg.getRange(lg.getLastRow()-n+1,1,n,12).getValues();
      const now=Date.now();
      if(rows.some(r=>r[11]==='ok'&&r[1]===s&&r[0] instanceof Date&&now-r[0].getTime()<DUP_MS)){
        logTo('dup');
        return ContentService.createTextOutput('ok');
      }
    }
    sh.appendRow([s]);
    logTo('ok');
  } finally { lock.releaseLock(); }
  return ContentService.createTextOutput('ok');
}