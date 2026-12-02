# src/features/prediction

- 가격 글자는 `formatPrice`/`formatSignedPrice`(표시 단계 정수 반올림), 수량·거래량은 `formatKgPrice`/`formatKg` — 같은 포맷을 섞으면 거래량까지 반올림된다.
- 예측 범위는 원본 `price_90`만 `AxisRow.p90`/`DayState.p90`로 쓰고 없으면 띠·상하한을 그리지 않는다 — 50% 대체·임의 확대로 범위 의미가 바뀌지 않게 (원본 price_50은 contract에 보존).
