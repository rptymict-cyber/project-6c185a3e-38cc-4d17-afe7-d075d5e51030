# AI 시세 예측 · 농업 뉴스 — 구현용 Route 대응표

screen-catalog.ts 파일은 프로젝트에 없어 이 표에 기록한다. DS Screen ID는 새로 부여·재번호하지 않았다
(새 화면은 "DS ID 미배정"). Confluence DS는 수정하지 않았다.

| 화면명 | 경로 | 전체 URL | 코드 data-screen-id |
|---|---|---|---|
| AI 시세 예측 | /prediction | https://green-market-watch.lovable.app/prediction | PRED-001_AI시세예측 (기존) |
| 조건 변경 시트 (기간·품목·도매시장·수량 통합, 아래 3개 경로도 이 시트를 연다) | /prediction/sheet/conditions | https://green-market-watch.lovable.app/prediction/sheet/conditions | 부모 화면 위 시트 |
| 예측 품목 선택 시트 | /prediction/sheet/crop | https://green-market-watch.lovable.app/prediction/sheet/crop | 부모 화면 위 시트 |
| 출하량·매입량 입력 시트 | /prediction/sheet/quantity | https://green-market-watch.lovable.app/prediction/sheet/quantity | 부모 화면 위 시트 |
| 예측 도매시장 선택 시트 | /prediction/sheet/market | https://green-market-watch.lovable.app/prediction/sheet/market | 부모 화면 위 시트 |
| 50% 예측 범위 시트 | /prediction/sheet/range?date=YYYY-MM-DD | https://green-market-watch.lovable.app/prediction/sheet/range?date=2026-11-16 | 부모 화면 위 시트 |
| 비교 도매시장 선택 시트 | /prediction/sheet/compare-markets | https://green-market-watch.lovable.app/prediction/sheet/compare-markets | 부모 화면 위 시트 |
| 비교 날짜 선택 시트 | /prediction/sheet/compare-dates | https://green-market-watch.lovable.app/prediction/sheet/compare-dates | 부모 화면 위 시트 (DatePickerSheet 재사용) |
| AI 추천 근거 시트 | /prediction/sheet/recommendation | https://green-market-watch.lovable.app/prediction/sheet/recommendation | 부모 화면 위 시트 |
| AI 예측 최근 시세 (틸다 실제 거래가격) | /prediction/recent-price?cropId=&marketId= | https://green-market-watch.lovable.app/prediction/recent-price?cropId=01a193c3-1c80-769e-b507-f615f9356671&marketId=01a193c3-1c80-7662-b7ea-05e57adc9df4 | AI예측_최근시세(DS ID 미배정) |
| '예측 준비 중' 칩 시연 (사과·강서·7일, 화면용 fixture) | /prediction/preview/preparing | https://green-market-watch.lovable.app/prediction/preview/preparing | 부모 화면 + 시연 상태 (DS ID 미배정) |
| 상세 예측 리포트 | /prediction/report/$reportId | https://green-market-watch.lovable.app/prediction/report/01a1dbee-7400-7a0e-82d1-27303cc5a133 | 상세예측리포트(DS ID 미배정) |
| 농업 뉴스(공공 보고서) | /news | https://green-market-watch.lovable.app/news | NEWS-001_농업뉴스 (기존) |
| 공공 보고서 상세 | /news/$id | https://green-market-watch.lovable.app/news/01a1a336-3080-7208-98fa-8ab0a818a095 | NEWS-002_뉴스상세 (기존) |

- 시트 Route는 `?return=/prediction...` 내부 경로만 허용한다. 닫기: 부모에서 열었으면 뒤로, 직접 진입이면 return 또는 /prediction.
- /prediction 직접 진입 파라미터: `crop`(crop_id 또는 이전 키), `market`, `days`(7·14·30, 10→7), `view`(farmer·wholesaler).
- 제거: 등급 선택 시트(Route 없음), 관점 선택 시트(탭으로 대체).
