# src/features/prediction

- 가격 글자는 `formatPrice`/`formatSignedPrice`(표시 단계 정수 반올림), 수량·거래량은 `formatKgPrice`/`formatKg` — 같은 포맷을 섞으면 거래량까지 반올림된다.
- 예측 범위는 원본 `price_90`만 `AxisRow.p90`/`DayState.p90`로 쓰고 없으면 띠·상하한을 그리지 않는다 — 50% 대체·임의 확대로 범위 의미가 바뀌지 않게 (원본 price_50은 contract에 보존).
- '예측 준비 중' 칩 시연은 `/prediction/preview/preparing`에서만, `data/preview/preparingFixture.ts`를 `setRepositoryOverlay`로 끼워 재현한다(`preparingPreview.ts`가 경로 이탈 시 해제·조건 복원, 시연 중 저장 차단) — 원본 JSON·기본 화면·저장 상태를 건드리지 않기 위해.
- 예측 차트의 확대/이동·툴팁 초기화는 `resetKey`(예측 ID·시장·기간) 변경에만 묶는다 — 날짜 선택·관점·수량 변경마다 축 배열이 새로 생겨 상태가 풀리던 문제 방지.
- AI 예측 "최근 시세 보기"는 `/prediction/recent-price`(crop_id×market_id → actual_price 원본, `data/recentPrice.ts`)로 연다 — 일반 시세(/market)의 생성형 데이터·시장 ID와 섞지 않고 강서·구리 등 모든 예측 시장을 같은 원본 경로로 보이기 위해.
- 흐름 변화(원본 전환점)는 `turningPoints()`가 만든 한 집합을 차트 점·목록이 함께 쓰고, 목록→차트 선택은 `PredictionChart`의 ref `focusDate(date)`로 연다 — 점·목록이 다른 집합을 쓰거나 선택 경로가 갈라지지 않게.
- 기간·품목·도매시장·수량은 `/prediction/sheet/conditions`의 `PredictionConditionsSheet` 한 시트에서 draft로 고르고 "적용"에서만 기존 setter·`applyCropSelection`으로 확정한다(이전 crop/market/quantity 경로도 같은 시트) — 조건별 시트가 갈라져 확정 시점이 달라지지 않게.
