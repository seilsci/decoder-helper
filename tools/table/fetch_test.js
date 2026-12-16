// node tools/table/fetch_test.js — fetch.js(웹 앱+키로 받기)와 apps-script/Code.gs(읽기·기록)를 가짜 시트·가짜 웹 앱으로 시험. 진짜 시트·키는 안 씀(약 2초)
// 언제: 2026-12-17 시트 공유를 '나만'으로 바꾸고 fetch.js를 시트 주소 대신 웹 앱+키로 옮길 때 만듦(사용자 "시트 공유를 '나만'으로 바꾸고 키 방식으로").
//   fetch.js나 Code.gs의 readApi_·doPost를 고치면 돌림. 진짜 확인은 키가 환경에 있을 때 `node tools/table/fetch.js`.
// 통과: 끝 줄 "모두 통과 (n)", 종료 코드 0. 하나라도 틀리면 "틀림 …" 줄과 종료 코드 1.
// 하는 일: Code.gs를 vm에 올려 SpreadsheetApp·PropertiesService·ContentService·LockService를 흉내 → 127.0.0.1 웹 앱(POST는 302로 넘긴 뒤 GET으로 결과, Apps Script와 같게)
//   → 임시 폴더에 fetch.js와 REC_URL만 바꾼 js/ui.js를 두고 실제로 돌려 종료 코드·출력·만든 파일을 확인. 기록 본문(탭 구분)이 예전처럼 되는지도 확인.
const fs=require('fs'),path=require('path'),os=require('os'),http=require('http'),vm=require('vm'),{execFile}=require('child_process');
const ROOT=path.join(__dirname,'..','..'),KEY='k'.repeat(24);
// ── 가짜 시트 ──
const disp=v=>v instanceof Date?'12/17(Wed) 06:00:00':String(v);
function sheet(rows){const s={rows,fmt:{}};
 const rng=(r,c,nr,nc)=>({getValues:()=>{const o=[];for(let i=0;i<nr;i++){const row=s.rows[r-1+i]||[];o.push(Array.from({length:nc},(_,j)=>row[c-1+j]===undefined?'':row[c-1+j]))}return o},
  getDisplayValues(){return this.getValues().map(x=>x.map(disp))},getValue(){return this.getValues()[0][0]},getDisplayValue(){return disp(this.getValue())},setNumberFormat(f){s.fmt[r]=f;return this}});
 const a1=t=>{const m=/^([A-Z])(\d+)(?::([A-Z])(\d+))?$/.exec(t),c=x=>x.charCodeAt(0)-64;return m[3]?rng(+m[2],c(m[1]),m[4]-m[2]+1,c(m[3])-c(m[1])+1):rng(+m[2],c(m[1]),1,1)};
 s.getLastRow=()=>s.rows.length;s.getRange=(a,b,c,d)=>typeof a==='string'?a1(a):rng(a,b,c||1,d||1);
 s.getDataRange=()=>rng(1,1,s.rows.length,Math.max(0,...s.rows.map(r=>r.length)));
 s.appendRow=row=>{s.rows.push(row.map(v=>typeof v==='string'&&v[0]==="'"?v.slice(1):v))};return s}
function app(tabs,props){
 const ss={getSheetByName:n=>tabs[n]||null,insertSheet:n=>(tabs[n]=sheet([]))};
 const out=s=>({s,mime:'text/plain',setMimeType(m){this.mime=m;return this}});
 const ctx={SpreadsheetApp:{getActiveSpreadsheet:()=>ss},PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]===undefined?null:props[k]})},
  ContentService:{createTextOutput:out,MimeType:{JSON:'application/json'}},LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})},Date,JSON,Math,Set};
 vm.createContext(ctx);vm.runInContext(fs.readFileSync(path.join(ROOT,'apps-script','Code.gs'),'utf8'),ctx);return ctx}
// ── 가짜 웹 앱(POST → 302 → GET 결과) ──
let cur=null;const done=new Map();let seq=0;
const srv=http.createServer((q,r)=>{const u=new URL(q.url,'http://x');
 if(q.method==='POST'&&u.pathname==='/exec'){let b='';q.on('data',d=>b+=d);q.on('end',()=>{const o=cur.doPost({postData:{contents:b}});const id=++seq;done.set(id,o);r.writeHead(302,{Location:'/echo?id='+id});r.end()});return}
 if(q.method==='GET'&&u.pathname==='/echo'){const o=done.get(+u.searchParams.get('id'));r.writeHead(200,{'Content-Type':o.mime});r.end(o.s);return}
 r.writeHead(404);r.end()});
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'fetch_test-')),T=path.join(tmp,'tools','table');
let ok=0,bad=0;const check=(name,c,info)=>{if(c)ok++;else{bad++;console.log('틀림 '+name+(info?' — '+info:''))}};
const run=(args,env)=>new Promise(res=>{const t0=Date.now();execFile(process.execPath,[path.join(T,'fetch.js'),...args],{env:{...process.env,DECODER_READ_KEY:'',...env},cwd:tmp},(e,so,se)=>res({code:e?e.code:0,out:so+se,ms:Date.now()-t0}))});
srv.listen(0,'127.0.0.1',async()=>{try{
 const port=srv.address().port;
 fs.mkdirSync(T,{recursive:true});fs.mkdirSync(path.join(tmp,'js'));fs.mkdirSync(path.join(tmp,'home'));
 fs.copyFileSync(path.join(ROOT,'tools','table','fetch.js'),path.join(T,'fetch.js'));
 fs.writeFileSync(path.join(tmp,'js','ui.js'),"const REC_URL='http://127.0.0.1:"+port+"/exec';\n");
 const rec=fs.readFileSync(path.join(ROOT,'tools','table','records.txt'),'utf8').split('\n').map(l=>l.trim()).filter(Boolean).slice(0,30);
 fs.writeFileSync(path.join(T,'records.txt'),rec.join('\n')+'\n');
 const extra=['x : 1-1 2-2 y : 3-3 4-4 5-5','x : 1-8 2-9 y : 3-8 4-9 5-8'];
 const logRows=[['날짜','기보','클릭','추천','국가','초','기기ID','IP','버전','시간대','언어','상태'],
  [new Date(),rec[0],12,9,'KR',40,'ab12cd','304e85','1107-0004','Asia/Seoul','한국어, "기본"','ok'],
  [new Date(),'x : 9','',  '', 'US',3,'zz99','','','','en','bad:regex']];
 const tabs=(a,i3)=>({data:sheet(a.map(l=>[l])),prior:sheet([[],[],['','','','','','','','',i3]]),log:sheet(logRows.map(r=>r.slice()))});
 const H={HOME:path.join(tmp,'home'),USERPROFILE:path.join(tmp,'home')};
 let r;
 cur=app(tabs(rec,30),{READ_KEY:KEY});
 r=await run([],H);check('키 없음 → 1',r.code===1&&/키 없음/.test(r.out),r.out);
 cur=app(tabs(rec,30),{});
 r=await run([],{...H,DECODER_READ_KEY:KEY});check('속성 READ_KEY 없음 → 1, 다시 시도 안 함',r.code===1&&/키가 맞지 않음/.test(r.out)&&r.ms<1500,r.code+' '+r.ms+'ms '+r.out);
 cur=app(tabs(rec,30),{READ_KEY:KEY});
 r=await run([],{...H,DECODER_READ_KEY:'x'.repeat(24)});check('틀린 키 → 1',r.code===1&&/키가 맞지 않음/.test(r.out),r.out);
 const logLen=cur.SpreadsheetApp.getActiveSpreadsheet().getSheetByName('log').rows.length;
 r=await run([],{...H,DECODER_READ_KEY:KEY});check('같음 → 0',r.code===0&&/A열 30줄, prior!I3 = 30/.test(r.out)&&/지금 records.txt와 같음 \(30판\)/.test(r.out),r.out);
 check('읽기는 log 탭에 안 남김',cur.SpreadsheetApp.getActiveSpreadsheet().getSheetByName('log').rows.length===logLen);
 cur=app(tabs(rec.concat(extra),32),{READ_KEY:KEY});
 r=await run([],{...H,DECODER_READ_KEY:KEY});const nw=fs.readFileSync(path.join(T,'records.new.txt'),'utf8').trim().split('\n');
 check('2판 추가 → 0, records.new.txt 32줄',r.code===0&&/30판 → 32판 \(뒤에 2판 추가\)/.test(r.out)&&nw.length===32&&nw[31]===extra[1],r.out);
 cur=app(tabs(rec.concat(extra),31),{READ_KEY:KEY});
 r=await run([],{...H,DECODER_READ_KEY:KEY});check('I3 다름 → 2',r.code===2&&/판 수가 다릅니다/.test(r.out),r.out);
 cur=app(tabs(rec.concat(['x : 1-1']),31),{READ_KEY:KEY});
 r=await run([],{...H,DECODER_READ_KEY:KEY});check('형식 틀림 → 3',r.code===3&&/형식이 틀린 줄: 31행/.test(r.out),r.out);
 fs.writeFileSync(path.join(tmp,'home','decoder-read-key.txt'),KEY+'\n');cur=app(tabs(rec,30),{READ_KEY:KEY});
 r=await run([],H);check('PC 키 파일(~/decoder-read-key.txt) → 0',r.code===0&&/같음/.test(r.out),r.out);
 const lf=path.join(tmp,'log.csv');r=await run(['--log',lf],H);
 const back=require('child_process').execFileSync(process.execPath,['-e',"const t=require('fs').readFileSync(process.argv[1],'utf8'),rows=[];let row=[],f='',q=false;for(let i=0;i<t.length;i++){const ch=t[i];if(q){if(ch=='\"'){if(t[i+1]=='\"'){f+='\"';i++}else q=false}else f+=ch}else if(ch=='\"')q=true;else if(ch==','){row.push(f);f=''}else if(ch=='\\n'){row.push(f);rows.push(row);row=[];f=''}else f+=ch}console.log(JSON.stringify(rows))",lf]).toString();
 check('--log → CSV 3행, 쉼표·따옴표·기기ID 그대로',r.code===0&&/log 탭 3행/.test(r.out)&&back.trim()===JSON.stringify(logRows.map(x=>x.map(disp))),r.out+' '+back.slice(0,200));
 const dv=await new Promise(res=>execFile(process.execPath,[path.join(ROOT,'tools','table','analysis','devfx.js'),'--log',lf],(e,so,se)=>res({code:e?e.code:0,out:so+se})));
 check('devfx.js가 받은 CSV를 읽음',dv.code===0&&/log ok 행 1 \| 기기 ID 있음 1/.test(dv.out),dv.out.slice(0,200));
 // 기록(사이트가 보내는 탭 구분 본문)은 예전처럼
 cur=app(tabs(rec,30),{READ_KEY:KEY});const S=cur.SpreadsheetApp.getActiveSpreadsheet();
 const post=b=>cur.doPost({postData:{contents:b}}).s,body=extra[0]+'\t7\t35\t한국어\t6\t1107-0004\tab12cd\t304e85\tKR\tAsia/Seoul';
 check('기록 → ok, data 1줄·log ok',post(body)==='ok'&&S.getSheetByName('data').rows.length===31&&S.getSheetByName('log').rows.slice(-1)[0][11]==='ok');
 check('1분 안 같은 기록 → dup, data 그대로',post(body)==='ok'&&S.getSheetByName('data').rows.length===31&&S.getSheetByName('log').rows.slice(-1)[0][11]==='dup');
 check('틀린 기록 → bad:regex',post('x : 1-1\t3')==='bad'&&S.getSheetByName('log').rows.slice(-1)[0][11]==='bad:regex');
 const n0=S.getSheetByName('log').rows.length;
 check('깨진 JSON → key 거절, log 안 남김',JSON.parse(post('{abc')).error==='key'&&S.getSheetByName('log').rows.length===n0);
 check('키가 log에 안 남음',!JSON.stringify(S.getSheetByName('log').rows).includes(KEY));
}catch(e){bad++;console.log('틀림 (예외) '+e.stack)}
 srv.close();fs.rmSync(tmp,{recursive:true,force:true});
 console.log(bad?'틀림 '+bad+' / 통과 '+ok:'모두 통과 ('+ok+')');process.exit(bad?1:0)});
