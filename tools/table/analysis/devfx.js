// node devfx.js --log log.csv [--clicks 클릭파일] [--records 파일] [--last N] — 기기(사용자)별 차이가 있는지, 최근 구간이 몇몇 기기에 쏠렸는지 확인
// 언제: 사용자마다 차이가 있어 보일 때 · 통과 기준: 표가 나옴(순열 검정 p가 0.05보다 작을 때만 차이로 봄)
//   --log 파일      log 탭 CSV(node ../fetch.js --log 파일로 받음). 기기 ID·IP 해시가 들어 있으니 저장소 밖에 두고 쓴 뒤 지울 것
//   --clicks 파일   판별 클릭 수(replay.js --out, --records 전체 판). 있으면 "끝 N판의 기기 구성"도 계산(log의 ok 행을 records 끝에 맞춰 대조)
//   --records 파일  기본 ../records.txt   --last N  끝 N판(기본 276)
// 기기 ID는 출력하지 않고 판 수 순위(기기1, 기기2 …)로만 보임. 2026-12-16 결과: 기기 간 D 차이 ICC 0.04·순열 p=0.34 → 사용자 효과 거의 없음(notes/02).
const fs=require('fs'),path=require('path');
const arg=(k,d)=>{const i=process.argv.indexOf('--'+k);return i<0?d:process.argv[i+1]};
const logFile=arg('log',null);if(!logFile){console.error('사용법: node devfx.js --log log.csv [--clicks 클릭파일]');process.exit(1)}
const t=fs.readFileSync(logFile,'utf8'),rows=[];let row=[],f='',q=false;
for(let i=0;i<t.length;i++){const c=t[i];if(q){if(c=='"'){if(t[i+1]=='"'){f+='"';i++}else q=false}else f+=c}else if(c=='"')q=true;else if(c==','){row.push(f);f=''}else if(c=='\n'||c=='\r'){if(c=='\r'&&t[i+1]=='\n')i++;row.push(f);rows.push(row);row=[];f=''}else f+=c}
if(f!==''||row.length){row.push(f);rows.push(row)}
// log 열: A 날짜 B 기보 C 실제 클릭 D 추천대로면 E 국가 F 초 G 기기ID H IP해시 I 버전 J 시간대 K 언어 L 상태
const ok=rows.filter(r=>r[11]==='ok'&&/^x : /.test(r[1]||'')).map(r=>({kibo:r[1].trim(),dev:(r[6]||'').replace(/^'/,''),D:r[3]===''?NaN:+r[3]}));
let seed=12345;const rnd=()=>{seed=(seed+0x6D2B79F5)|0;let x=Math.imul(seed^seed>>>15,1|seed);x=x+Math.imul(x^x>>>7,61|x)^x;return((x^x>>>14)>>>0)/4294967296};
const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const mean=a=>a.reduce((s,v)=>s+v,0)/a.length;
console.log('log ok 행 '+ok.length+' | 기기 ID 있음 '+ok.filter(g=>g.dev).length+' | 그중 D 있음 '+ok.filter(g=>g.dev&&!isNaN(g.D)).length);
// A. 기기 간 차이(log의 D 열 = 그때 엔진으로 푼 값) — 분산분석 F, ICC, 순열 검정, 같은 기기 정답 되풀이
const W=ok.filter(g=>g.dev&&!isNaN(g.D)),by={};W.forEach(g=>(by[g.dev]=by[g.dev]||[]).push(g));
const devs=Object.values(by).sort((a,b)=>b.length-a.length),N=W.length,k=devs.length,mu=mean(W.map(g=>g.D));
console.log('\n[A. 기기 간 차이] 기기 '+k+'개 | 1판만 '+devs.filter(a=>a.length==1).length+' | 10판 이상 '+devs.filter(a=>a.length>=10).length+' | 상위 5기기 판 비중 '+(devs.slice(0,5).reduce((s,a)=>s+a.length,0)/N*100).toFixed(1)+'% | 전체 D 평균 '+mu.toFixed(3));
if(k>2){let ssb=0,ssw=0;for(const a of devs){const m=mean(a.map(g=>g.D));ssb+=a.length*(m-mu)**2;a.forEach(g=>ssw+=(g.D-m)**2)}
 const msb=ssb/(k-1),msw=ssw/(N-k),n0=(N-devs.reduce((s,a)=>s+a.length**2,0)/N)/(k-1);
 console.log('  분산분석 F='+(msb/msw).toFixed(2)+' (자유도 '+(k-1)+', '+(N-k)+') | ICC='+((msb-msw)/(msb+(n0-1)*msw)).toFixed(3)+'  (ICC가 0에 가까우면 사용자 효과 없음)');
 const stat=lab=>{const m={};W.forEach((g,i)=>(m[lab[i]]=m[lab[i]]||[]).push(g.D));let s=0;for(const key in m){const a=m[key];if(a.length>=5)s+=a.length*(mean(a)-mu)**2}return s};
 const lab=W.map(g=>g.dev),obs=stat(lab);let ge=0;for(let it=0;it<2000;it++)if(stat(shuffle(lab.slice()))>=obs)ge++;
 console.log('  순열 검정(5판 이상 기기, 2000번): p='+(ge/2000).toFixed(3)+'  (0.05보다 작으면 기기마다 다름)');
 const rep=(by2)=>{let hit=0,tot=0;for(const a of Object.values(by2)){if(a.length<5)continue;const seen=new Set();for(const g of a.slice().sort((x,y)=>x.ord-y.ord)){for(const y of g.ys){tot++;if(seen.has(y))hit++}g.ys.forEach(y=>seen.add(y))}}return hit/tot};
 const R=[8,9,8,9,8],idx=s=>{const[r,c]=s.split('-').map(Number);return R.slice(0,r-1).reduce((a,b)=>a+b,0)+c-1};
 W.forEach((g,i)=>{const m=g.kibo.match(/y : (\S+) (\S+) (\S+)/);g.ys=[m[1],m[2],m[3]].map(idx);g.ord=i});
 const obsR=rep(by),sh=[];for(let it=0;it<300;it++){const l2=shuffle(W.map(g=>g.dev)),m={};W.forEach((g,i)=>(m[l2[i]]=m[l2[i]]||[]).push(g));sh.push(rep(m))}sh.sort((a,b)=>a-b);
 console.log('  같은 기기에서 앞선 판의 정답 칸이 다시 정답: '+obsR.toFixed(3)+' | 기기 라벨을 섞은 기대 '+mean(sh).toFixed(3)+' (95% '+sh[8].toFixed(3)+'~'+sh[291].toFixed(3)+')');
 for(const m of [1,3,5,10]){const ex=new Set(devs.slice(0,m).map(a=>a[0].dev)),w2=W.filter(g=>!ex.has(g.dev));console.log('  상위 '+m+'기기 빼면 D 평균 '+mean(w2.map(g=>g.D)).toFixed(3)+' ('+w2.length+'판)')}}
// B. 끝 N판의 기기 구성(replay.js 클릭 수 필요)
const clkFile=arg('clicks',null);
if(clkFile){const recFile=arg('records',path.join(__dirname,'..','records.txt')),last=+arg('last',276);
 const rec=fs.readFileSync(recFile,'utf8').split('\n').map(l=>l.trim()).filter(Boolean),D=fs.readFileSync(clkFile,'utf8').split('\n').filter(Boolean).map(Number);
 if(D.length!==rec.length){console.error('\n클릭 수 '+D.length+'개 ≠ 판 '+rec.length+'개');process.exit(1)}
 let bad=0;for(let j=1;j<=last;j++)if(ok[ok.length-j].kibo!==rec[rec.length-j])bad++;
 console.log('\n[B. 끝 '+last+'판의 기기 구성] log ok 행과 records 끝 '+last+'판 대조: 불일치 '+bad+(bad?' → 맞지 않아 건너뜀(log와 records가 같은 시점인지 확인)':' (일치)'));
 if(!bad){const Q=ok.slice(-last).map((g,i)=>({dev:g.dev||'(없음)',D:D[rec.length-last+i]})),m={};Q.forEach(g=>(m[g.dev]=m[g.dev]||[]).push(g.D));
  const arr=Object.entries(m).sort((a,b)=>b[1].length-a[1].length);console.log('  기기 '+arr.length+'개, 끝 '+last+'판 평균 '+mean(Q.map(g=>g.D)).toFixed(3)+' (기기 ID는 숨기고 판 수 순위로 표시)');
  arr.slice(0,6).forEach(([,a],i)=>console.log('  기기'+(i+1)+': '+a.length+'판 ('+(a.length/Q.length*100).toFixed(0)+'%) D 평균 '+mean(a).toFixed(2)));
  const top=new Set(arr.slice(0,3).map(a=>a[0])),rest=Q.filter(g=>!top.has(g.dev));console.log('  상위 3기기를 빼면 D 평균 '+mean(rest.map(g=>g.D)).toFixed(3)+' ('+rest.length+'판)')}}
