#!/bin/bash
# tools/page/lh.sh <주소> [횟수=3] — Lighthouse(모바일 기본 설정)로 성능·접근성·권장사항·SEO 점수와 FCP·LCP·TBT·CLS를 횟수만큼 재서 평균을 냄
#   화면 속도를 고친 뒤 고치기 전/후를 같은 조건으로 비교할 때 씀. 반드시 압축·캐시를 흉내 내는 tools/page/serve.js로 서빙한 주소를 잴 것
#   예) 고치기 전 = git archive <커밋> | tar -x -C /tmp/dh-old → node tools/page/serve.js /tmp/dh-old 8772 &,  지금 = node tools/page/serve.js . 8771 &
#       tools/page/lh.sh http://localhost:8772/index.html   →   tools/page/lh.sh http://localhost:8771/index.html
#   처음 한 번 $LH_DIR(기본 /tmp/dh-lh)에 lighthouse@12.6.1을 npm으로 설치(약 10초). Chrome은 CHROME_PATH, 없으면 클라우드에 있는 Playwright의 chromium
#   클라우드에서 화면이 부르는 외부 주소(umami 등)가 막혀 "콘솔 오류"가 나오는 건 정상이라 점수 판단에서 뺌
set -e
URL=${1:?'사용법: tools/page/lh.sh <주소> [횟수=3]'}; N=${2:-3}; LH=${LH_DIR:-/tmp/dh-lh}
[ -x "$LH/node_modules/.bin/lighthouse" ] || { mkdir -p "$LH"; (cd "$LH" && npm init -y >/dev/null 2>&1 && npm install lighthouse@12.6.1 --no-audit --no-fund --loglevel=error); }
if [ -z "$CHROME_PATH" ]; then CHROME_PATH=$(ls -d /opt/pw-browsers/chromium-*/chrome-linux64/chrome 2>/dev/null | head -1); fi
export CHROME_PATH
for i in $(seq 1 "$N"); do
  "$LH/node_modules/.bin/lighthouse" "$URL" --only-categories=performance,accessibility,best-practices,seo --output=json --output-path="$LH/r$i.json" --chrome-flags="--headless=new --no-sandbox --disable-gpu" --quiet >/dev/null 2>&1 || true
done
node -e '
const fs=require("fs"),LH=process.argv[1],N=+process.argv[2],rs=[];
for(let i=1;i<=N;i++){try{rs.push(JSON.parse(fs.readFileSync(LH+"/r"+i+".json")))}catch(e){}}
if(!rs.length){console.log("Lighthouse 결과가 없음(Chrome 경로·주소 확인)");process.exit(1)}
const m=f=>rs.reduce((s,r)=>s+f(r),0)/rs.length,c=(r,k)=>Math.round(r.categories[k].score*100),a=(r,k)=>r.audits[k].numericValue;
console.log(rs.length+"회 평균 | 성능 "+rs.map(r=>c(r,"performance")).join("/")+" | 접근성 "+m(r=>c(r,"accessibility")).toFixed(0)+" | 권장 "+m(r=>c(r,"best-practices")).toFixed(0)+" | SEO "+m(r=>c(r,"seo")).toFixed(0)
 +" | FCP "+(m(r=>a(r,"first-contentful-paint"))/1000).toFixed(2)+"s LCP "+(m(r=>a(r,"largest-contentful-paint"))/1000).toFixed(2)+"s TBT "+m(r=>a(r,"total-blocking-time")).toFixed(0)+"ms CLS "+m(r=>a(r,"cumulative-layout-shift")).toFixed(3));
const bad={};for(const r of rs)for(const k of Object.keys(r.audits)){const x=r.audits[k];if(x.score!==null&&x.score<0.9&&!["notApplicable","manual","informative"].includes(x.scoreDisplayMode))bad[k]=x.title}
console.log("점수 0.9 미만 항목: "+(Object.entries(bad).map(([k,t])=>k+"("+t+")").join(", ")||"없음"))' "$LH" "$N"
