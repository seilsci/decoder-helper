// 2. 이론상 최선과의 차이 추정: node opt.js <x> <판 수> [main|branch] [시드]
// 언제: 추천이 최선과 얼마나 먼지 볼 때(새 모델 표에서 branch 방식은 늘 0에 가까움, notes/02) · 쓰는 법: 위 줄 · 통과 기준: 끝에 평균 차이 한 줄
//  main 모드는 ../verify/out/old/js/(main의 js, verify/checkall.js가 풂)와 ../baseline.json(main의 표)을 씀. branch 모드는 ../out*/(master.sh 계산 결과)
//  환경 변수 OUT=파일 이면 판마다 중간 결과를 씀, VERB=1 이면 결정마다 시간 출력
//  정답 분포 = 현재 모델(저장소 prior.js) — pol.js의 TW
//  앱 정책 π = 표(OV, 상태 해시 → 칸) 있으면 그 칸, 없으면 롤아웃(main: main의 prior.js 가중치 / branch: 현재 가중치)
//  V^π: π를 끝까지 따를 때의 정확한 기대 클릭(메모). Q^π(s,t) = 1 + Σ 결과 확률 × V^π(다음 상태)
//  π' = 각 상태에서 Q^π가 가장 작은 칸(= 지금 앱 위에 한 단계 더 내다보는 탐색). 성능 차 보조정리로
//  V^π − V^π' = E_{π'를 따라간 판}[Σ (Q^π(s,π(s)) − min_t Q^π(s,t))]  → 같은 시드 판들에서 평균
const fs=require('fs');const TBL=require('path').resolve(__dirname,'..');
const E=require(TBL+'/eng.js'),pol=require(TBL+'/pol.js'),build=require(TBL+'/ovmap.js');
const x=+process.argv[2],NG=+process.argv[3],MODE=process.argv[4]||'main';let seed=(+process.argv[5]||1)*7919+x;
const old=MODE==='main',P=pol(x,old?TBL+'/verify/out/old/js':undefined),TW=old?pol(x).TW:P.TW,OV=old?new Map(JSON.parse(fs.readFileSync(TBL+'/baseline.json'))[x]):build(TBL,x);
const rule=(st,L)=>{const k=E.hashKey(st,L);return OV.has(k)?OV.get(k):P.dec(st,L)},V=P.follow(OV,TW);
const gl=st=>3-st.filter(v=>v==='gift').length;
/* 칸 t를 눌러 나뉜 결과들 {s 상태, ls 배치, w 무게} */
function split(st,L,t){const ctx=E.ctxOf(st),wn=E.warnNb(t,ctx),bk=new Map();for(const k of L){const c=E.outcome(k,t,ctx,wn);let g=bk.get(c);if(!g)bk.set(c,g={c,ls:[],w:0});g.ls.push(k);g.w+=TW[k]}
 return[...bk.values()].map(g=>{const s=st.slice();E.applyStates(s,t,g.c,wn);return{s,ls:g.ls,w:g.w}})}
const worth=(s,ls)=>gl(s)<=0?0:ls.length===1?gl(s):V(s,ls);
/* 하한(pol.js의 low와 같은 식): 남은 당첨 수 + (100% 칸이 없으면) 첫 클릭이 꽝일 확률 */
function low(st,L){const left=gl(st);if(left<=0)return 0;if(L.length===1)return left;const g=new Float64Array(42);let W=0,top=0;for(const k of L){W+=TW[k];for(const i of E.T[k])g[i]+=TW[k]}
 for(let t=0;t<42;t++)if(st[t]==='hidden'&&g[t]>top)top=g[t];top/=W;return left+(top>=1-1e-12?0:1-top)}
function Q(st,L,t,bound=Infinity){const gs=split(st,L,t).sort((a,b)=>b.w-a.w);let W=0,lb=0;for(const g of gs){W+=g.w;lb+=g.w*low(g.s,g.ls)}
 let S=0;for(const g of gs){lb-=g.w*low(g.s,g.ls);S+=g.w*worth(g.s,g.ls);if(1+(S+lb)/W>=bound-1e-12)return Infinity}return 1+S/W}
const S0=st=>st.filter(v=>v!=="hidden"&&v!=="x").length;
const DC=new Map();let msDec=0,nDec=0,msMax=0,cacheHit=0;
function decide(st,L){const k=E.hashKey(st,L);if(DC.has(k)){cacheHit++;return DC.get(k)}const t0=Date.now();
 const a=rule(st,L),qa=Q(st,L,a);let best=qa,bt=a;
 // 후보 순서: 한 수 앞 하한이 작은 칸부터 (가지치기 잘 되게)
 const cand=[];for(let i=0;i<42;i++)if(st[i]==='hidden'&&i!==a)cand.push(i);
 for(const t of cand){const q=Q(st,L,t,best);if(q<best-1e-12){best=q;bt=t}}
 const ms=Date.now()-t0;if(process.env.VERB)console.error("  dec",S0(st),L.length,"ms",ms,"A",(qa-best).toFixed(5));msDec+=ms;nDec++;msMax=Math.max(msMax,ms);const r={a,qa,bt,best};DC.set(k,r);return r}
const rnd=()=>{seed=(Math.imul(seed,1103515245)+12345)>>>0;const a=seed>>>8;seed=(Math.imul(seed,1103515245)+12345)>>>0;return(a*16777216+(seed>>>8))/2**48};
const[st0,L0]=P.start;
const cw=[];{let s=0;for(const k of L0){s+=TW[k];cw.push(s)}}
const t00=Date.now(),vRoot=V(st0,L0);const msRoot=Date.now()-t00;
const byIdx=[],cntIdx=[];let sumA=0,sumClicksAlt=0,changed=0;
for(let g=0;g<NG;g++){const u=rnd()*cw[cw.length-1];let lo=0,hi=cw.length-1;while(lo<hi){const m=(lo+hi)>>1;if(cw[m]<u)lo=m+1;else hi=m}const yk=L0[lo];
 let st=st0,L=L0,c=0;
 while(gl(st)>0&&L.length>1){c++;const r=decide(st,L),A=r.qa-r.best;sumA+=A;byIdx[c]=(byIdx[c]||0)+A;cntIdx[c]=(cntIdx[c]||0)+1;if(r.bt!==r.a)changed++;
  const grp=split(st,L,r.bt).find(q=>q.ls.includes(yk));st=grp.s;L=grp.ls}
 if(gl(st)>0)c+=gl(st);sumClicksAlt+=c;
 if(process.env.OUT)fs.writeFileSync(process.env.OUT,JSON.stringify({x,mode:MODE,done:g+1,games:NG,vRoot,meanA:sumA/(g+1),meanClicksAlt:sumClicksAlt/(g+1),changedPerGame:changed/(g+1),byIdx:byIdx.map(v=>v/(g+1)),decisions:nDec,cacheHit,msPerDec:msDec/Math.max(1,nDec),msMax,sec:(Date.now()-t00)/1000}));
 if(process.env.VERB)console.error(x,'game',g,'clicks',c,'meanA',(sumA/(g+1)).toFixed(4),'dec',nDec,'s',((Date.now()-t00)/1000|0))}
console.log(JSON.stringify({x,mode:MODE,games:NG,vRoot,msRoot,meanA:sumA/NG,meanClicksAlt:sumClicksAlt/NG,changedPerGame:changed/NG,byIdx:byIdx.map((v,i)=>v/NG),cntIdx,decisions:nDec,cacheHit,msPerDec:msDec/Math.max(1,nDec),msMax,secTotal:(Date.now()-t00)/1000}));
