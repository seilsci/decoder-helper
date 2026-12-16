// node serve.js <폴더> <포트> — 정적 파일 서버. GitHub Pages처럼 html·js·css·svg를 gzip으로 보내고 캐시 10분(max-age=600)을 붙임
//   화면 속도(Lighthouse)를 압축 없는 python http.server로 재면 점수가 부풀려 보임(2026-12-16: 성능 84 vs 압축 켠 97~98) → 반드시 이걸로 잼.
//   예) node tools/page/serve.js . 8771 &     (저장소 루트의 index.html을 http://localhost:8771/ 로)
const http=require('http'),fs=require('fs'),path=require('path'),zlib=require('zlib');
const root=path.resolve(process.argv[2]||'.'),port=+process.argv[3]||8771;
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.png':'image/png'};
http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p.endsWith('/'))p+='index.html';const f=path.join(root,p);
 if(!f.startsWith(root)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);r.end();return}
 const ext=path.extname(f),h={'Content-Type':mime[ext]||'application/octet-stream','Cache-Control':'max-age=600'};let b=fs.readFileSync(f);
 if(/^\.(html|js|css|svg)$/.test(ext)&&/gzip/.test(q.headers['accept-encoding']||'')){b=zlib.gzipSync(b);h['Content-Encoding']='gzip'}
 h['Content-Length']=b.length;r.writeHead(200,h);r.end(b)}).listen(port,()=>console.log(root+' → http://localhost:'+port+'/'));
