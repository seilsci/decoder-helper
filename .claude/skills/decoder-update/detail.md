# decoder-update 자세히 — 가설·엔진 시험

도구마다 쓰는 법은 notes/08 1·2, 모델 식은 notes/01.

1. 지금 성적 재현: `node tools/table/analysis/replay.js --parts 4 --out /tmp/c.txt`.
2. 원인 찾기: 구간 차이 `segcmp.js`, 기기 차이 `devfx.js`(기기별 자료 `fetch.js --log`는 저장소 밖에 두고 쓴 뒤 지움, 기기 ID는 순위로만), ✕ 쌍 보정이 필요한지 `node tools/table/pairchk.js`(χ²가 칸 수 40을 크게 넘을 때만).
3. 새 모델 특징: 먼저 `node tools/table/fitmodel.js`로 놓는 방법이 그대로인지(어긴 판 수·nats), 그다음 `analysis/hyp.js`(특징은 `F`에 한 줄)·`rep.js`(지난 정답 되풀이). 3겹 교차검증 **5 nats 미만은 의미 없음** → 탈락. 여럿이 크게 나오면 규칙(js/prior.js 머리)이 바뀐 것이라 계수를 더하지 말고 놓는 방법부터 다시 찾음(notes/02 맨 아래 방식).
4. 엔진 변경: `replay.js --engine <이전 커밋> --from <새 판 시작>`(이전이 1107-0006까지면 `--nomem`도)과 지금 엔진을 같은 범위로 돌려 평균 차이·표준오차를 견줌(학습하지 않은 판만).
5. 할 수 있는 건 끝까지 다 하고, 코드는 가장 좋은 쪽만 한꺼번에. 탈락도 notes/02 맨 아래에 `- 날짜(KST): 무엇·수치 (사용자 "말")`.
6. 새 기록이 오면 편향 방향(새 판에서 기대보다 좋은지·나쁜지)을 다시 봄. 시트 스크린샷은 예전 버전·장난판·중복판 줄부터 짚음.
