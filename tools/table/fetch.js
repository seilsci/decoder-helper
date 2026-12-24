// node fetch.js — 판 기록을 받아 records.new.txt로 저장하고 지금 records.txt와 비교
// 언제: 갱신·분석 전에 새 기록을 받을 때 · 쓰는 법: node tools/table/fetch.js [--log 파일] · 통과 기준: '지금 records.txt와 같음/뒤에 N판 추가', 종료 코드 0
//   받는 곳: 기록 웹 앱(js/ui.js의 REC_URL)에 키를 붙여 POST {read:'records'} → data 탭 A열 전체(제목줄 없음) + prior!I3(판 수)
//   2026-12-17부터 시트 공유 '제한됨', 시트 주소는 저장소에 두지 않음(사용자 "시트 공유를 '나만'으로 바꾸고 키 방식으로") — 웹 앱이 소유자 권한으로 대신 읽음
//   키: 환경 변수 DECODER_READ_KEY(클라우드), 없으면 ~/decoder-read-key.txt(PC). Apps Script 스크립트 속성 READ_KEY와 같은 값(넣는 법 notes/00 5)
//   종료 코드: 받은 줄 수가 I3와 다르거나 0줄이면 2(아무것도 안 씀), 형식이 틀린 줄이 있으면 3, 키 없음·틀림·받기 실패는 1
// node fetch.js --log 파일 — log 탭 전체를 CSV로 그 파일에 저장(분석용, analysis/devfx.js). 기기 ID·IP 해시가 들어 있으니 저장소 밖에 두고 쓴 뒤 지울 것
// 허용 주소: script.google.com·script.googleusercontent.com(웹 앱이 결과를 googleusercontent로 넘김). 클라우드는 프록시 뒤라
//   node fetch가 프록시를 쓰도록 NODE_USE_ENV_PROXY=1로 자기 자신을 다시 실행. 통과: "시트 판 수: A열 n줄, prior!I3 = n" 뒤 비교 줄
const fs=require('fs'),path=require('path'),os=require('os');
if((process.env.HTTPS_PROXY||process.env.https_proxy)&&!process.env.NODE_USE_ENV_PROXY){
 const r=require('child_process').spawnSync(process.execPath,[__filename,...process.argv.slice(2)],{stdio:'inherit',env:{...process.env,NODE_USE_ENV_PROXY:'1',NODE_NO_WARNINGS:'1'}});
 process.exit(r.status===null?1:r.status)}
const OUT=path.join(__dirname,'records.new.txt'),CUR=path.join(__dirname,'records.txt');
const KEY=(process.env.DECODER_READ_KEY||(()=>{try{return fs.readFileSync(path.join(os.homedir(),'decoder-read-key.txt'),'utf8')}catch(e){return ''}})()).trim();
const REC=(/const REC_URL='([^']+)'/.exec(fs.readFileSync(path.join(__dirname,'..','..','js','ui.js'),'utf8'))||[])[1];
// 웹 앱 읽기 한 번(실패하면 2·4초 뒤 다시, 키가 틀리면 바로 멈춤)
async function read(what){for(let a=1;;a++){try{
  const r=await fetch(REC,{method:'POST',redirect:'follow',headers:{'Content-Type':'text/plain'},body:JSON.stringify({read:what,key:KEY})});
  if(!r.ok)throw new Error('HTTP '+r.status);
  const t=await r.text();let j;try{j=JSON.parse(t)}catch(e){throw new Error('JSON 아님: '+t.slice(0,80).replace(/\s+/g,' '))}
  if(!j||typeof j!=='object'||(j.ok?!Array.isArray(what==='log'?j.rows:j.a):!j.error))throw new Error('모양이 다른 답: '+t.slice(0,80));
  if(!j.ok){const e=new Error(j.error==='key'?'키가 맞지 않음(스크립트 속성 READ_KEY와 DECODER_READ_KEY가 같은지, 웹 앱이 새 버전인지)':'웹 앱: '+j.error);e.stop=true;throw e}
  return j}
 catch(e){if(e.stop||a>=3)throw new Error('받기 실패('+what+'): '+e.message);await new Promise(r=>setTimeout(r,2000*a))}}}
const csv=rows=>rows.map(r=>r.map(v=>{v=String(v);return /[",\n\r]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v}).join(',')).join('\n')+'\n';
(async()=>{
 if(KEY.length<16){console.error('키 없음: 환경 변수 DECODER_READ_KEY(클라우드) 또는 ~/decoder-read-key.txt(PC) — notes/00 5');process.exit(1)}
 if(!REC){console.error('js/ui.js에서 REC_URL을 못 찾음');process.exit(1)}
 const li=process.argv.indexOf('--log');
 if(li>0){const f=process.argv[li+1];if(!f){console.error('사용법: node fetch.js --log 저장할파일');process.exit(1)}
  const j=await read('log');fs.writeFileSync(f,csv(j.rows));console.log('log 탭 '+j.rows.length+'행 → '+f+' (기기 ID·IP 해시가 들어 있음: 저장소 밖에 두고 쓴 뒤 지울 것)');return}
 const j=await read('records');
 const A=j.a.map(l=>String(l).trim());while(A.length&&!A[A.length-1])A.pop();
 const empty=A.map((l,i)=>l?0:i+1).filter(Boolean);if(empty.length){console.error('A열 중간에 빈 칸: '+empty.slice(0,10).join(', ')+'행');process.exit(3)}
 const I3=+String(j.i3||'').trim();
 console.log('시트 판 수: A열 '+A.length+'줄, prior!I3 = '+(I3||'(비어 있음)'));
 if(!A.length){console.error('시트의 판 기록이 비어 있습니다(data 탭 A열). 시트를 확인하세요. records.txt는 그대로 둡니다.');process.exit(2)}
 if(A.length!==I3){console.error('판 수가 다릅니다 (A열 '+A.length+' ≠ I3 '+I3+'). 시트를 확인하세요. records.txt는 그대로 둡니다.');process.exit(2)}
 const RE=/^x\s*:\s*\d-\d\s+\d-\d\s+y\s*:\s*\d-\d\s+\d-\d\s+\d-\d$/,bad=A.map((l,i)=>RE.test(l)?0:i+1).filter(Boolean);
 if(bad.length){console.error('형식이 틀린 줄: '+bad.slice(0,10).map(i=>i+'행 "'+A[i-1]+'"').join(', '));process.exit(3)}
 fs.writeFileSync(OUT,A.join('\n')+'\n');
 const old=fs.existsSync(CUR)?fs.readFileSync(CUR,'utf8').split('\n').map(l=>l.trim()).filter(Boolean):[];
 let same=0;while(same<old.length&&same<A.length&&old[same]===A[same])same++;
 if(same===old.length&&same===A.length)console.log('지금 records.txt와 같음 ('+A.length+'판)');
 else if(same===old.length)console.log('지금 records.txt '+old.length+'판 → '+A.length+'판 (뒤에 '+(A.length-old.length)+'판 추가)\n'+A.slice(same).map(l=>'  + '+l).join('\n'));
 else console.log('주의: 기존 기록이 바뀜 — '+(same+1)+'번째 줄부터 다름 (지금 '+old.length+'판 → '+A.length+'판)\n  지금: '+(old[same]||'(없음)')+'\n  시트: '+(A[same]||'(없음)'));
})().catch(e=>{console.error(e.message);process.exit(1)});
