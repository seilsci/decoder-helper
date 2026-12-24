// node tools/table/fetch_test.js — 판 기록 받기 fetch.js를 가짜 시트에 붙인 진짜 Code.gs(가짜 웹 앱)로 시험. 진짜 시트·키는 안 씀(약 4초)
// 쓰는 법: node tools/table/fetch_test.js · 통과 기준: 끝 줄 '모두 통과'
// 언제: 2026-12-17 시트 공유를 '나만'으로 바꾸고 fetch.js를 시트 주소 대신 웹 앱+키로 옮길 때 만듦(사용자 "시트 공유를 '나만'으로 바꾸고 키 방식으로"),
//   2026-12-22 끊김·오류 쪽·모양이 다른 답을 더함. fetch.js나 Code.gs의 readApi_를 고치면 돌림(Code.gs의 기록 쪽은 tools/test/cases/decoder.js). 진짜 확인은 키가 환경에 있을 때 `node tools/table/fetch.js`.
// 통과: 끝 줄 "모두 통과 (n)", 종료 코드 0. 하나라도 틀리면 "틀림 …" 줄과 종료 코드 1.
// 하는 일: 127.0.0.1 웹 앱(POST는 302로 넘긴 뒤 GET으로 결과, Apps Script와 같게) → 임시 폴더에 fetch.js(다시 받기까지 기다리는 시간만 줄임)와 REC_URL만 바꾼 js/ui.js를 두고 실제로 돌려 종료 코드·출력·만든 파일을 확인
const fs=require('fs'),path=require('path'),os=require('os'),http=require('http'),{execFile,execFileSync}=require('child_process'),M=require('../test/mock');
const ROOT=path.join(__dirname,'..','..'),KEY='k'.repeat(24);
// ── 가짜 웹 앱(POST → 302 → GET 결과). bad = 웹 앱이 이상할 때: {n: 처음 몇 번, how: 'cut' 끊김 | 'half' 답이 오다 끊김 | 500 | 글(그대로 줌)} ──
let cur=null,bad={n:0},asked=0;const done=new Map();
const srv=http.createServer((q,r)=>{const u=new URL(q.url,'http://x');
 if(q.method==='POST'&&u.pathname==='/exec'){let b='';q.on('data',d=>b+=d);q.on('end',()=>{done.set(++asked,cur.doPost({postData:{contents:b}}).getContent());r.writeHead(302,{Location:'/echo?id='+asked});r.end()});return}
 if(q.method==='GET'&&u.pathname==='/echo'){const s=done.get(+u.searchParams.get('id')),h=bad.n-->0?bad.how:'';
  if(h==='cut')return r.destroy();
  if(h==='half'){r.writeHead(200,{'Content-Length':Buffer.byteLength(s)});r.write(s.slice(0,20));return setTimeout(()=>r.destroy(),20)}
  r.writeHead(h===500?500:200,{'Content-Type':'application/json'});return r.end(typeof h==='string'&&h?h:s)}
 r.writeHead(404);r.end()});
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'fetch_test-')),T=path.join(tmp,'tools','table'),NEW=path.join(T,'records.new.txt');
let ok=0,no=0;const check=(name,c,info)=>{if(c)ok++;else{no++;console.log('틀림 '+name+(info?' — '+info:''))}};
const run=(args,env)=>new Promise(res=>{const t0=Date.now();execFile(process.execPath,[path.join(T,'fetch.js'),...args],{env:{...process.env,DECODER_READ_KEY:'',HOME:path.join(tmp,'home'),USERPROFILE:path.join(tmp,'home'),HTTPS_PROXY:'',https_proxy:'',...env},cwd:tmp},(e,so,se)=>{const out=so+se;if(out.includes(KEY))check('키가 화면에 안 나옴',false,out.slice(0,200));res({code:e?e.code:0,out,ms:Date.now()-t0})})});
srv.listen(0,'127.0.0.1',async()=>{try{
 fs.mkdirSync(T,{recursive:true});fs.mkdirSync(path.join(tmp,'js'));fs.mkdirSync(path.join(tmp,'home'));
 const src=fs.readFileSync(path.join(ROOT,'tools','table','fetch.js'),'utf8');check('기다리는 시간 자리',src.split('2000*a').length===2);
 fs.writeFileSync(path.join(T,'fetch.js'),src.replace('2000*a','20*a'));
 fs.writeFileSync(path.join(tmp,'js','ui.js'),"const REC_URL='http://127.0.0.1:"+srv.address().port+"/exec';\n");
 const rec=fs.readFileSync(path.join(ROOT,'tools','table','records.txt'),'utf8').split('\n').map(l=>l.trim()).filter(Boolean).slice(0,30);
 fs.writeFileSync(path.join(T,'records.txt'),rec.join('\n')+'\n');
 const extra=['x : 1-1 2-2 y : 3-3 4-4 5-5','x : 1-8 2-9 y : 3-8 4-9 5-8'];
 const logRows=[['날짜','기보','클릭','추천','국가','초','기기ID','IP','버전','시간대','언어','상태'],['12/17(Wed) 06:00:00',rec[0],12,9,'KR',40,'ab12cd','304e85','1107-0004','Asia/Seoul','한국어, "기본"','ok'],['12/17(Wed) 06:01:00','x : 9','','','US',3,'zz99','','','','en','bad:regex']];
 const app=(a,i3,props)=>{cur=M.server(path.join(ROOT,'apps-script'),{data:a.map(l=>[l]),prior:[[],[],['','','','','','','','',i3]],log:logRows.map(r=>r.slice())},props||{READ_KEY:KEY});bad={n:0};asked=0};
 const K={DECODER_READ_KEY:KEY};let r;
 app(rec,30);r=await run([]);check('키 없음 → 1, 묻지 않음',r.code===1&&/키 없음/.test(r.out)&&asked===0,r.out);
 app(rec,30,{});r=await run([],K);check('속성 READ_KEY 없음 → 1, 다시 시도 안 함',r.code===1&&/키가 맞지 않음/.test(r.out)&&asked===1,r.code+' '+asked+'번 '+r.out);
 app(rec,30);r=await run([],{DECODER_READ_KEY:'x'.repeat(24)});check('틀린 키 → 1',r.code===1&&/키가 맞지 않음/.test(r.out),r.out);
 r=await run([],K);check('같음 → 0',r.code===0&&/A열 30줄, prior!I3 = 30/.test(r.out)&&/지금 records.txt와 같음 \(30판\)/.test(r.out),r.out);
 check('읽기는 log 탭에 안 남김',cur.__sheets.log.length===3);
 app(rec.concat(extra),32);r=await run([],K);const nw=fs.readFileSync(NEW,'utf8').trim().split('\n');
 check('2판 추가 → 0, records.new.txt 32줄',r.code===0&&/30판 → 32판 \(뒤에 2판 추가\)/.test(r.out)&&nw.length===32&&nw[31]===extra[1],r.out);
 // 못 받았거나 이상하면 아무것도 안 씀(master.sh는 종료 코드로 멈춤)
 const keep=async(name,code,re,n)=>{fs.writeFileSync(NEW,'그대로');r=await run([],K);check(name,r.code===code&&re.test(r.out)&&fs.readFileSync(NEW,'utf8')==='그대로'&&(n===undefined||asked===n),r.code+' '+asked+'번 '+r.out)};
 app(rec.concat(extra),31);await keep('I3 다름 → 2',2,/판 수가 다릅니다/);
 app(rec,'');await keep('I3 비었음 → 2',2,/\(비어 있음\)/);
 app([],0);await keep('판이 하나도 없음 → 2',2,/판 기록이 비어/);
 app(rec.concat(['x : 1-1']),31);await keep('형식 틀림 → 3',3,/형식이 틀린 줄: 31행/);
 app(rec.slice(0,5).concat([''],rec.slice(5)),31);await keep('중간 빈 칸 → 3',3,/A열 중간에 빈 칸: 6행/);
 for(const [name,how,re] of [['끊김','cut',/받기 실패\(records\): /],['오다 끊김','half',/받기 실패\(records\): /],['500',500,/HTTP 500/],['구글 오류 쪽(200)','<!DOCTYPE html><html>Sorry, unable to open the file at this time.',/JSON 아님/],['빈 답',' ',/JSON 아님/]]){
  app(rec,30);bad={n:9,how};await keep(name+' → 세 번 묻고 1',1,re,3);
  app(rec,30);bad={n:2,how};r=await run([],K);check(name+' 두 번 뒤 됨 → 0',r.code===0&&/같음 \(30판\)/.test(r.out)&&asked===3,r.code+' '+asked+'번 '+r.out)}
 for(const t of ['{"ok":true}','{"ok":true,"a":"글"}','null','[]','{"ok":true,"a":null,"i3":"30"}']){app(rec,30);bad={n:9,how:t};await keep('모양이 다른 답 '+t+' → 1',1,/모양이 다른 답/)}
 app(rec,30);delete cur.__sheets.prior;await keep('시트에 탭 없음 → 1',1,/no data\/prior tab/,1);
 fs.writeFileSync(path.join(tmp,'home','decoder-read-key.txt'),KEY+'\n');app(rec,30);
 r=await run([]);check('PC 키 파일(~/decoder-read-key.txt) → 0',r.code===0&&/같음/.test(r.out),r.out);
 const lf=path.join(tmp,'log.csv');r=await run(['--log',lf]);
 const back=execFileSync(process.execPath,['-e',"const t=require('fs').readFileSync(process.argv[1],'utf8'),rows=[];let row=[],f='',q=false;for(let i=0;i<t.length;i++){const ch=t[i];if(q){if(ch=='\"'){if(t[i+1]=='\"'){f+='\"';i++}else q=false}else f+=ch}else if(ch=='\"')q=true;else if(ch==','){row.push(f);f=''}else if(ch=='\\n'){row.push(f);rows.push(row);row=[];f=''}else f+=ch}console.log(JSON.stringify(rows))",lf]).toString();
 check('--log → CSV 3행, 쉼표·따옴표·기기ID 그대로',r.code===0&&/log 탭 3행/.test(r.out)&&back.trim()===JSON.stringify(logRows.map(x=>x.map(String))),r.out+' '+back.slice(0,200));
 const dv=await new Promise(res=>execFile(process.execPath,[path.join(ROOT,'tools','table','analysis','devfx.js'),'--log',lf],(e,so,se)=>res({code:e?e.code:0,out:so+se})));
 check('devfx.js가 받은 CSV를 읽음',dv.code===0&&/log ok 행 1 \| 기기 ID 있음 1/.test(dv.out),dv.out.slice(0,200));
 fs.unlinkSync(lf);app(rec,30);bad={n:9,how:'<html>'};r=await run(['--log',lf]);check('--log 못 받으면 1, 파일 안 만듦',r.code===1&&!fs.existsSync(lf),r.out);
}catch(e){no++;console.log('틀림 (예외) '+e.stack)}
 srv.closeAllConnections();srv.close();fs.rmSync(tmp,{recursive:true,force:true});
 console.log(no?'틀림 '+no+' / 통과 '+ok:'모두 통과 ('+ok+')');process.exit(no?1:0)});
