---
name: decoder-update
description: 디코더 헬퍼(decoder-helper)에서 새 판 기록을 받아 ① 추천을 더 좋게 할 가설·엔진 변경을 시험하고 ② 표·모델을 갱신(master.sh)하고 ③ 화면 코드를 고친 뒤 확인하는 절차. 사용자가 "판이 많이 쌓였어", "갱신해줘", "모델 다시 학습", "평균 클릭 줄일 방법", "이 패턴 있는 거 아냐?", "구간마다 평균이 왜 달라?", "추천이 이상해", "log 탭 D열", "시즌 바뀌었어", "화면 고쳐줘"라고 하면 꼭 이 스킬을 씀. 순위 컷·주식·가계부에는 쓰지 않음.
---

# 디코더: 기록 받기 → 시험 → 갱신 → 화면 확인

## 언제
새 판 기록으로 추천을 더 좋게 할 때, 표·모델을 갱신할 때, 화면·기록 코드를 고칠 때. 좋아졌는지는 log 탭 D열(추천대로였다면 몇 번)과 학습하지 않은 판으로만 판단.

## 확인할 것
- 하려는 생각이 이미 탈락했나: `grep -n "<낱말>" notes/02*.md` → 있으면 그 수치를 짚고 하지 않음(다음 시즌 예외).
- 새 판이 얼마나 있나: `node tools/table/fetch.js` → "지금 records.txt와 같음/뒤에 N판 추가". 안 받아지면 notes/08 4번 표. 시트 주소·기기 ID는 찍지 않음.
- 판만 늘었나: 모델에서 셈하는 숫자는 하나뿐이라(notes/01) 표를 다시 만들지 않음. `node tools/table/fitmodel.js <새 기록>`으로 놓는 방법이 그대로인지만 보고, 바뀌었거나 추천 계산을 고쳤을 때만 갱신(notes/03 맨 위).
- 이전 버전 뒤 새 판이 30판 미만이면 갱신해도 머지되지 않음(master.sh 4c) → 기다림.

## 순서
**표·모델 갱신**
1. PC면 사용자에게 "PC Git Bash에서 `tools/table/master.sh`"만 안내. 클라우드면 받은 기록을 넣고(`mv tools/table/records.new.txt tools/table/records.txt`, 빠뜨리면 옛 기록으로 계산) `tools/table/master.sh --no-fetch`를 `run_in_background`로(4코어 1시간 안팎, 진행률·끝날 시각은 저절로 찍힘). 멈췄다 다시 켜면 끝난 단계는 건너뜀.
2. 검증 결과를 그대로 받아들임(기준은 notes/03, 손으로 바꾸지 않음. 이득 없는 ✕ 쌍은 revert.js가 이전 표로 되돌림).
3. 통과했으면 사용자 확인 뒤 `tools/table/master.sh --merge --yes`. APP_REV(js/ui.js)는 0001부터 다시 → `node tools/page/ver.js`.

**가설·엔진 시험**(갱신보다 먼저, 필요할 때만) → 같은 폴더의 `detail.md`.

**화면·기록 코드**
1. 고치고 `js/ui.js`의 APP_REV +1(I칸 버전) → `node tools/page/ver.js`(index.html의 파일 주소 번호 ?v=).
2. 추천 계산(js/rollout.js·algorithm.js·prior.js)을 건드렸으면 `node tools/table/eng_same.js`(기준 계산기와 칸마다 같은지)와 `node tools/table/chktab.js`(표 열쇠가 화면에서 쓰이는지).
3. 속도를 고쳤으면 `node tools/test/lighthouse.js index.html --old=origin/main`(notes/08 3번).

## 끝난 뒤 검사
- `node tools/page/page_fail.js` → "모두 통과", `node tools/table/verify/ui_plain.js 25` → matchSim 25/25·errs [](push 때 훅도 돌림).
- 서버(apps-script/)를 고쳤으면 배포 결과: `gh api 'repos/seilsci/decoder-helper/actions/runs?per_page=1' --jq '.workflow_runs[0]|.status+" "+(.conclusion//"")'`.
- 사용자에게 무엇을 했는지·기대값 변화를 표로. 백테스트 값은 새 표 vs 이전 표 상대 비교로만 말함. 탈락한 것도 notes/02 맨 아래에.
