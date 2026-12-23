// 화면 안에서 추천대로 한 판을 누름(일반 화면 25판 tools/table/verify/ui_plain.js · 장애 시험 page_fail.js가 같이 씀). 진짜 마우스보다 여러 배 빠름 — 진짜 마우스는 page_fail.js 첫 판이 봄
// 쓰는 법: await p.evaluate(play, [✕ 칸들(null이면 하던 판을 이어서), 당첨 칸 셋, 몇 수까지(빼면 끝까지)]) → [클릭 수, 첫 수를 기다린 ms, 가장 오래 기다린 ms]
/* global NB, S, found, pend, clicks */   // 화면의 이름(파일 점검 filecheck용)
module.exports = async ([xs, t, most]) => {
  const hit = q => { const e = document.querySelector(q); if (!e) throw new Error('누를 것이 없음 ' + q); e.dispatchEvent(new MouseEvent('click', { bubbles: true })); }, near = i => NB[i].some(j => t.includes(j) && !found().includes(j));
  const calm = async () => { const t0 = performance.now(); while (S.busy) await new Promise(z => setTimeout(z)); return performance.now() - t0; }; let first = 0, slow = 0;
  if (xs) { hit('[data-a="reset"]'); xs.forEach(x => hit('polygon[data-i="' + x + '"]')); hit('[data-a="hint"]'); }
  for (let n = 0; ; n++) {
    const w = await calm(); slow = Math.max(slow, w); if (!n) first = w; if (found().length >= 3 || n === most) break; if (n > 60) throw new Error('60수 안에 안 끝남');
    const q = pend()[0]; if (q !== undefined) { hit(near(q) ? '[data-a="Q:h"]' : '[data-a="Q:b"]'); continue; }
    if (S.rec == null || S.rec < 0) throw new Error('추천이 없음'); const k = t.includes(S.rec) ? 'f' : near(S.rec) ? 'h' : 'b'; hit('polygon[data-i="' + S.rec + '"]'); if (S.sel != null) hit('#msg button[data-a="' + k + '"]');
  }
  return [clicks(), first, slow];
};
