// node replay.js [옵션] — 기록된 판을 엔진으로 다시 풀어 "추천대로였다면 몇 번"(D)을 구함
// 언제: 추천이나 표를 바꿔 실제 판에서 나아졌는지 볼 때 · 쓰는 법: 아래 옵션 · 통과 기준: 끝에 판 수와 평균 한 줄(--out이면 판마다 한 줄)
//   verify/kiboV.js(한 판씩 풀기)를 묶음으로 나눠 병렬로 돌리는 껍데기. 풀이 로직은 kiboV.js 한 곳에만 있음.
//   --records 파일     판 기록(줄마다 "x : … y : …"), 기본 ../records.txt
//   --from N --to M    판 번호(1부터, 양끝 포함) 범위만
//   --engine 폴더|git참조   기본 저장소 js/. git 참조(origin/main~3, 커밋 해시)면 그 시점의 js를 풀어서 씀(이전 버전 비교)
//   --nomem            2026-12 전 판(칸 가중치 모델)은 기억(PRIOR_SEEN)을 비움 = 학습한 정답을 외운 효과를 없애 "처음 보는 판"처럼 풂. 지금 방법은 기억을 안 써서 그대로
//   --parts K          결과를 판 순서대로 K등분해 구간별 평균도 출력(기본 1)
//   --jobs J           동시에 돌릴 수(기본 CPU 수)
//   --out 파일         판별 클릭 수를 한 줄에 하나씩 저장(segcmp.js·devfx.js 입력)
// 임시 파일은 analysis/out/(커밋 안 됨)에 만들고 끝나면 지움. 1107판은 4코어에서 약 3분.
const fs=require('fs'),path=require('path'),cp=require('child_process');
const HERE=__dirname,TABLE=path.resolve(HERE,'..'),ROOT=path.resolve(TABLE,'../..');
const arg=(k,d)=>{const i=process.argv.indexOf('--'+k);return i<0?d:(process.argv[i+1]!==undefined&&!process.argv[i+1].startsWith('--')?process.argv[i+1]:true)};
const recFile=arg('records',path.join(TABLE,'records.txt')),parts=+arg('parts',1),jobs=+arg('jobs',require('os').cpus().length),outFile=arg('out',null),nomem=!!arg('nomem',false);
let G=fs.readFileSync(recFile,'utf8').split('\n').map(l=>l.trim()).filter(Boolean);
const from=+arg('from',1),to=+arg('to',G.length);G=G.slice(from-1,to);
if(!G.length){console.error('판이 없습니다(범위 '+from+'~'+to+')');process.exit(1)}
const tmp=path.join(HERE,'out','replay-'+process.pid);fs.mkdirSync(tmp,{recursive:true});
let engine=arg('engine',path.join(ROOT,'js')),label='저장소 js';
if(!fs.existsSync(engine)){ // git 참조 → 그 시점의 js를 풂
 engine=path.join(tmp,'engine');fs.mkdirSync(engine,{recursive:true});
 const ref=arg('engine');cp.execSync('git -C "'+ROOT+'" archive '+ref+' js | tar -x -C "'+engine+'" --strip-components=1',{shell:true});label='git '+ref}
if(nomem){ // 엔진 폴더를 복사해 기억 목록만 비움
 const d=path.join(tmp,'nomem');fs.mkdirSync(d,{recursive:true});
 for(const f of ['tables.js','algorithm.js','rollout.js','prior.js'])fs.copyFileSync(path.join(engine,f),path.join(d,f));
 const p=path.join(d,'prior.js'),s=fs.readFileSync(p,'utf8');
 fs.writeFileSync(p,s.replace(/const PRIOR_SEEN=\[[^\]]*\]/,'const PRIOR_SEEN=[]'));engine=d;label+=' (기억 '+(/const PRIOR_SEEN=/.test(s)?'끔)':'안 쓰는 방법)')}
// 묶음으로 나눠 kiboV.js 실행(KF는 verify/ 기준 상대 경로)
const size=Math.ceil(G.length/jobs),runs=[];
for(let j=0;j*size<G.length;j++){
 const f=path.join(tmp,'c'+j+'.txt');fs.writeFileSync(f,G.slice(j*size,(j+1)*size).map(l=>l+'\t0').join('\n')+'\n');
 runs.push(new Promise((ok,bad)=>{let so='';const c=cp.spawn(process.execPath,[path.join(TABLE,'verify','kiboV.js')],{env:{...process.env,D:engine+path.sep,KF:path.relative(path.join(TABLE,'verify'),f)}});
  c.stdout.on('data',d=>so+=d);c.stderr.on('data',d=>process.stderr.write(d));c.on('close',code=>code?bad(new Error('kiboV 종료 코드 '+code)):ok(so))}))}
Promise.all(runs).then(outs=>{
 const D=outs.flatMap(o=>o.split('\n').filter(l=>l.startsWith('x :')).map(l=>+l.split('\t')[2]));
 if(D.length!==G.length||D.some(isNaN))throw new Error('결과 판 수가 다름: '+D.length+' / '+G.length);
 const st=a=>{const n=a.length,m=a.reduce((s,v)=>s+v,0)/n,sd=Math.sqrt(a.reduce((s,v)=>s+(v-m)**2,0)/n);return{n,m,sd,se:sd/Math.sqrt(n)}};
 const f=s=>'n='+s.n+' 평균 '+s.m.toFixed(3)+' ±'+s.se.toFixed(3)+' (표준편차 '+s.sd.toFixed(2)+')';
 console.log('엔진: '+label+' | 판 '+from+'~'+(from+G.length-1));console.log('전체: '+f(st(D)));
 if(parts>1){const sz=Math.ceil(D.length/parts);for(let k=0;k<parts;k++){const a=D.slice(k*sz,(k+1)*sz);if(a.length)console.log('구간 '+(k+1)+'/'+parts+' ('+(from+k*sz)+'~'+(from+k*sz+a.length-1)+'): '+f(st(a)))}}
 if(outFile!==null&&outFile!==true){fs.writeFileSync(outFile,D.join('\n')+'\n');console.log('판별 클릭 수 → '+outFile)}
}).catch(e=>{console.error(e.message);process.exitCode=1}).finally(()=>fs.rmSync(tmp,{recursive:true,force:true}));
