---
name: decoder-update
description: 디코더 헬퍼(decoder-helper)에서 새 판 기록을 받아 ① 추천을 더 좋게 할 가설·엔진 변경을 시험하고 ② 표·모델을 갱신(master.sh)하고 ③ 화면 코드를 고친 뒤 확인하는 절차. 사용자가 "판이 많이 쌓였어", "갱신해줘", "모델 다시 학습", "평균 클릭 줄일 방법", "이 패턴 있는 거 아냐?", "구간마다 평균이 왜 달라?", "추천이 이상해", "log 탭 D열", "시즌 바뀌었어", "화면 고쳐줘"라고 하면 꼭 이 스킬을 씀. 순위 컷·주식·가계부에는 쓰지 않음.
---

# 디코더: 기록 받기 → 시험 → 갱신 → 화면 확인

목표는 정답 세 칸까지 평균 클릭 수를 줄이는 것. 판단은 log 탭 D열(추천대로였다면 몇 번)과 학습하지 않은 판으로 함. 도구 자세히 notes/08, 모델 notes/01, 갱신 기준 notes/03.

## 1. 기록 받기
- `node tools/table/fetch.js` → 끝 줄 "지금 records.txt와 같음/뒤에 N판 추가".
- "키 없음"·"fetch failed"면 notes/08 4번 표 → notes/00 요청 카드 그대로(키 값은 묻지도 찍지도 않음). 시트 ID·주소를 채팅에 찍지 않음.
- 기기별 분석용 `--log`의 CSV는 저장소 밖(/tmp)에 두고 쓴 뒤 지움. 기기 ID는 순위로만.

## 2. 가설 시험 (갱신보다 먼저, 필요할 때만)
1. **이미 탈락했는지**: `grep -n "<낱말>" notes/02*.md`. 있으면 결과를 짚고 하지 않음(다음 시즌 예외).
2. 같은 데이터로 비교: 지금 성적 재현 `node tools/table/analysis/replay.js --nomem --parts 4 --out /tmp/c.txt`(기억을 꺼서 외운 효과 제거).
3. 원인 찾기: 구간 차이 `segcmp.js`, 기기 차이 `devfx.js`, ✕ 쌍 보정 필요성 `pairchk.js`(χ²가 칸 수 40을 크게 넘을 때만).
4. 새 모델 특징: `hyp.js`·`zones.js`·`rep.js`·`dup.js`(3겹 교차검증). **5 nats 미만은 의미 없음** → 탈락.
5. 엔진 변경은 `replay.js --engine <이전 커밋> --from <새 판 시작>`과 지금 엔진을 같은 범위로 돌려 평균 차이·표준오차 비교(학습 안 한 판만).
6. 실험은 끝까지(할 수 있는 건 다), 코드는 다 끝낸 뒤 가장 좋은 쪽만 한꺼번에. 탈락도 notes/02 맨 아래에 `- 날짜(KST): 무엇·수치 (사용자 "말")`.
7. 새 기록이 오면 편향 방향(새 판에서 기대보다 좋은지·나쁜지)을 다시 봄.

## 3. 표·모델 갱신 (master.sh)
- PC가 빠름(약 1시간 반): 사용자에게 "PC Git Bash에서 `tools/table/master.sh`"만 안내.
- 클라우드에서 할 땐 4~5시간: `tools/table/master.sh --no-fetch`(records.txt를 먼저 받아 둠)를 `run_in_background`로, 진행은 `progress.js`가 자동. 머지는 사용자 확인 뒤 `master.sh --merge --yes`.
- 머지 기준은 master.sh 검증 그대로(notes/03): 4c 새 판 예측 z > −2, 4b z < 2, 이전 버전 뒤 새 판 30판 미만이면 머지 안 함. 기준을 손으로 바꾸지 않음. 이득 없는 ✕ 쌍은 revert.js가 이전 표로 되돌림.
- 갱신하면 APP_REV를 0001부터 다시(js/ui.js) — 버전 = 학습 판 수-APP_REV.
- 백테스트 값(bt.js)은 새 표 vs 이전 표 상대 비교만, 절대값으로 말하지 않음.

## 4. 화면·기록 코드를 고쳤을 때
- `js/ui.js`의 `APP_REV` +1 (네 자리, I칸 버전).
- 일반 화면의 칸 확률은 항상 균등(`shownP`), 가중치는 `?w=1`일 때만 — 바꾸지 않음.
- 10초 미만 판은 보내지 않음(REC_MIN_MS) — 그대로.
- 확인(모두 통과해야 main):
  1. `node tools/table/verify/simx.js C 0 25 > tools/table/verify/out/tNC.0.json && node tools/table/verify/simx.js C 25 5 > tools/table/verify/out/tNC.1.json && SIMF=tNC node tools/table/verify/ui_plain.js 25 | tail -1` → matchSim 25/25, errs []
  2. 언어를 건드렸으면 `node tools/page/serve.js . 8771 &` → `node tools/page/lang.test.js http://localhost:8771` "모두 통과"
  3. 속도를 고쳤으면 notes/08 3번 순서(전·후 lh.sh, 반드시 serve.js로)
- apps-script/를 고쳤으면 main push로 Actions가 같은 배포를 새 버전으로(“새 배포” 금지). 결과 `gh api 'repos/seilsci/decoder-helper/actions/runs?per_page=1'`.

## 5. 올리기·기록
- 작업 브랜치 커밋·push → `git push origin HEAD:main`(거절되면 fetch·merge 뒤 다시, 강제 push 금지). 1~2분 뒤 Pages 배포.
- 한 일은 맞는 notes 맨 아래 한 줄, CLAUDE.md '지금'은 바꿔 씀(쌓지 않음).
- 사용자에게: 무엇을 했는지·기대값 변화를 표로. 시트 스크린샷이 오면 예전 버전·장난판·중복판 줄부터 짚음.
