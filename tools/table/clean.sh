#!/bin/bash
# 새로 계산하기 전에 지난 계산 결과를 지움 (baseline.json, steptimes.json은 남김)
# 언제: 처음부터 다시 셈할 때 · 통과 기준: 'cleaned'
# 쓰는 법: bash tools/table/clean.sh → 'cleaned' 출력이면 끝. master.sh는 모델·계산 코드가 바뀌면 스스로 지우므로 손으로 처음부터 다시 할 때만(notes/08)
cd "$(dirname "$0")" && rm -rf out2 out4 out5 out6 out7 out8 out9 out10 out11 out12 out13 fx cmp prog drops.json run.stamp baseline.next.json verify/out
[ -f master.pid ] || rm -f master.log   # master.sh 실행 중(master.pid 있음)에는 로그를 지우지 않음
echo cleaned
