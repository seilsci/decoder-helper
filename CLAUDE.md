# 디코더 헬퍼
Asphalt Legends 디코더 이벤트 비공식 도구. https://seilsci.github.io/decoder-helper (main push → 1~2분 뒤 배포).
목표: 정답 세 칸까지 평균 클릭 수 줄이기. 판단 기준은 log 탭 D열(추천대로였다면 몇 번).

## 방식
- 한국어로 짧게, 숫자는 표, 시각 KST. 남에게 설명할 글은 수치 뺀 불릿.
- 폰 작업이 많음: 코드는 복붙용 풀코드(특히 Apps Script), 파일로 주지 않음.
- 디자인 변경은 미리보기 그림 먼저.
- 긴 작업은 단계마다 "단계 끝 / 전체 n/N / 지금(KST) / 100% 예상"(일이 늘면 N을 늘려 이어 감).
- 실험은 끝까지: 시험할 수 있는 건 다 하고 수치가 가장 좋은 쪽으로, 코드는 다 끝낸 뒤 한꺼번에. 같은 데이터로 비교하고 새 기록이 오면 편향 방향을 자주 확인.
- 확인(문법·시험)한 변경은 묻지 않고 main(작업 브랜치 → 빨리감기, 강제 push 금지). 표·모델 갱신은 master.sh 검증 기준 그대로.
- 시트 스크린샷의 특이 행(예전 버전·장난판·중복판)을 짚어 줌.

## 꼭 지킬 것
- 일반 화면의 칸 확률은 항상 균등(js/ui.js shownP). 가중치는 `?w=1`일 때만.
- Apps Script 배포: 배포 → 배포 관리 → 연필 → 새 버전(REC_URL 유지). "새 배포"는 기록이 끊김.
- 개인정보는 저장소·외부 요청에 넣지 않음.

## 파일
- index.html·style.css, js/: algorithm(판·후보) rollout(추천 엔진) prior(모델 값, fitmodel이 씀) tables(시작 표 OPENX1~13, master.sh가 씀) ui(화면·기록 전송·이어하기·새 버전 적용) lang·lang2
- tools/table/: master.sh(전체 갱신) fitmodel.js(학습) eng·pol(도구용 엔진) gen*·fixpair·cmp, verify/checkall.js(검증 5가지), PC 사용법 README-PC.md

## 기록(구글 시트 decoder)
- 탭: data(학습 기보), log(판별 기록), prior(칸별·✕쌍별 통계)
- log 열(appendRow 순서도 같음): A 날짜 B 기보 C 실제 클릭 D 추천대로면 E 국가 F 초 G 기기ID H IP해시 앞6 I 버전 J 시간대 K 언어 L 상태(ok/dup/bad:…)
- I = 학습 판 수-APP_REV(네 자리. 갱신 때 0001, 화면·기록 코드를 고칠 때마다 +1). 비면 예전 페이지. 새 버전 평균 `=AVERAGE(FILTER(D2:D,IFERROR(VALUE(REGEXEXTRACT(I2:I,"^\d+"))>=481,FALSE)))`. A 형식 `mm/dd(ddd) hh:mm:ss`.
- 10초 미만 판은 화면(ui.js REC_MIN_MS)이 안 보냄, doPost는 같은 기보 1분 안 중복 제외. doGet `?a=prior` = prior 시트 값.

## 지금
- 1107판 학습 모델(11/25), 지금 버전 1107-0002(12/13 화면 고침으로 +1). 실제 기대값(D) 약 9.3, 백테스트 값은 상대 비교만. 모델 식은 notes/01.
- 탈락 시험은 notes/02 확인 뒤 다시 하지 않음(다음 시즌 예외). 갱신은 master.sh(notes/03). 새 페이지엔 화면 오류 상자.

## 기록 보관
여기엔 규칙·현재 상태만. 한 일·결과·이유는 notes/ 주제 파일 끝에 날짜와 함께(새 주제는 다음 번호로 만들고 아래에 추가, 규칙이 바뀌면 이 파일도).
notes: 01-당첨모델(학습 설정·모델 식·버전별 기대값) 02-탈락시험 03-갱신방법(PC·클라우드, 머지 기준, revert.js) 04-다음할것(지켜볼 지표·다음 시즌) 05-자료위치기준 06-옛CLAUDE원문(12/14 줄이기 전 원문)
