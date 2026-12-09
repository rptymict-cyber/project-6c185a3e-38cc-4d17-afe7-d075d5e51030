<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## Date picker convention

날짜를 선택하는 어떤 신규 기능을 만들든, 새로운 캘린더나 날짜 그리드를 직접
구현하지 말고 반드시 `src/components/date-picker-sheet.tsx`
(`DatePickerSheet`)를 재사용한다. 필요한 옵션(퀵 버튼 유무, 데이터 유무
표시 함수 `hasDataFor` 등)은 props로 확장하고, 새 캘린더 구현을 만들지 않는다.

롤백 대비로 남겨둔 (사용하지 않는) 파일:
- `src/components/market-v2/DateSheet.tsx`
- `src/components/date-sheet-lite.tsx`

## 표/리스트 페이지네이션 공통 규칙 (앱 전역, 영구)

이 규칙은 이번 한 번이 아니라 앞으로 추가/수정하는 모든 화면에 자동 적용된다.

1. 앱의 모든 표(table)와 긴 목록(list)은 한 번에 최대 **50개**까지만 렌더링한다.
   - 항목이 50개를 초과하면 하단에 "더보기" 버튼을 노출하고,
     누르면 다음 50개를 이어서 로드/표시한다.
     (서버 페이지네이션이면 `offset += 50`, 클라이언트면 slice 확장.)
   - 더 이상 불러올 항목이 없으면 버튼을 숨긴다.
   - 데이터가 50개 이하이면 버튼을 표시하지 않는다.
2. 버튼 라벨은 항상 **"더보기"**로 통일한다.
   - 기존 "더 불러오기" 문구는 모두 "더보기"로 교체.
   - 부가 텍스트(예: "(N건 중 M건 표시)", "(1/3 페이지)")는 붙이지 않는다.
3. 버튼은 **텍스트 "더보기" + 우측 chevron-down** 형태로 통일하고,
   `src/components/common/LoadMoreButton.tsx`의 `LoadMoreButton` 공통
   컴포넌트만 사용한다. 개별 화면에서 별도 스타일의 더보기/더 불러오기
   버튼을 만들지 않는다. 페이지 크기는 `LIST_PAGE_SIZE`(=50)를 사용한다.
4. 서비스/조회 함수는 `limit`/`offset`(또는 page)을 받아 페이지 단위로
   응답하도록 감싼다. 프론트에서 전체를 받아 자르는 방식은 지양한다.

적용 대상 예시(이에 국한되지 않음): 경매내역, 시세 목록, 시장/법인/산지/
품종 비교 표, 통계 표, 검색 결과, 즐겨찾기 목록 등 행이 많아질 수 있는 모든 곳.

## 화면 Route 컨벤션 (앱 전역, 영구)

앞으로 사양서에서 별도 화면으로 관리하는 모든 화면은 Lovable 상단
'Find page or enter path'에서 검색·직접 접근 가능하도록 반드시 고유
TanStack Router Route로 만든다.

규칙:

1. 모든 독립 화면에 의미 있는 영문 kebab-case 경로를 부여한다.
   (예: `/price-alert`, `/watchlist/add`, `/market-compare`)
2. 경로는 화면명을 보고 예상할 수 있게 작성한다. 축약·암호화 금지.
3. 서로 다른 주요 화면을 같은 경로에서 컴포넌트만 교체해 보여주지 않는다.
   상태 토글로 상세 뷰를 대체하지 말고 별도 Route로 분리한다.
4. 상세 화면은 `/{상위기능}/{하위화면}` 계층 구조를 사용한다.
   (예: `/market/$crop`, `/notifications/settings/$ruleId`)
5. 사양서에서 독립 화면으로 관리하는 주요 바텀시트와 모달도 별도 Route로
   만들고, 해당 Route로 직접 접속하면 부모 화면 위에 시트/모달이 열린
   상태로 표시된다.
   - 권장 경로 형태: `/{parent}/sheet/{name}` 또는 `/{parent}/dialog/{name}`
   - 시트/모달 오픈 상태는 URL로 표현하고, `?return=` 등으로 복귀 경로를
     명시할 수 있다.
6. 바텀시트·모달을 닫으면 상위 화면 경로(부모 Route)로 돌아간다.
   (`router.history.back()` 또는 `navigate({ to: parent })`)
7. Tooltip, Toast, 단순 Popover/펼치기(아코디언)는 Route로 만들지 않는다.
8. 화면(또는 오버레이) Route를 추가할 때는 화면명 · 경로 · 전체 링크(URL)를
   `src/config/screen-catalog.ts`(존재 시)와 관련 사양서 표에 함께 기록한다.
9. 중복 경로를 만들지 않는다. 신규 Route 추가 전 `src/routes/` 및 카탈로그를
   먼저 확인한다.
10. 이 규칙은 앞으로 생성하는 모든 화면에 자동 적용한다. 위반하는 기존
    화면(상태 토글로만 존재하는 상세 뷰 등)은 발견 시 Route로 승격한다.

관련 파일 명명 규칙(TanStack file-based routing):
- Page: `src/routes/{path}.tsx`
- 하위 페이지: `src/routes/{parent}.{child}.tsx` 또는 폴더 중첩
- 시트/모달 Route: `src/routes/{parent}.sheet.{name}.tsx` 형태를 기본으로 하고,
  부모 Route에서 `<Outlet />`을 렌더하거나, 시트 Route 컴포넌트가 부모
  화면을 함께 렌더하도록 구성한다.

## 바텀시트 공통 규칙 (영구, 사용자 명시 요청 시에만 변경)

모든 바텀시트는 `src/components/common/BottomSheet.tsx`를 쓴다(vaul Drawer는 같은 클래스 상수·`focusSheetTitle`) — 시트별 규격 차이 방지. 추가·변경 시 검사: 첫 포커스는 제목(× 자동 강조·입력 자동포커스 금지, Tab focus-visible 유지) · 제목 패널 중앙 18px/700 최대 2줄 · × 우측 44×44 "닫기" · 안내는 제목 아래 좌측 14px/20px · 선택형은 하단 "적용" 하나(draft→적용 시 저장, 닫기=취소) · 읽기 전용은 "닫기"만 · 즉시 반영형은 외형만 · 최대 430px/90dvh/모서리 20px.

시트를 여는 선택 칸의 우측 아이콘은 `ChevronDown`, 다른 화면으로 이동하는 행만 `ChevronRight` — 열림 방식을 화살표로 구분하기 위해(`ConditionSelectCard`의 trigger 규칙과 동일).

## 개발자 DS 댓글 대응

사용자가 Confluence DS 사양서에 달린 개발자 댓글(앱-사양서 불일치 지적)을
붙여넣으면, 절차·판정 기준·사양서 수정/앱 수정 규칙·회신 작성 규칙·변경 이력
로그 형식을 반드시 `docs/ds/dev-comments/WORKFLOW.md`를 따른다. 이 문서가
Claude Code(CLAUDE.md)와 공유하는 단일 소스이므로 내용을 여기에 다시 옮겨
적지 않는다.


## AI 예측·공공 보고서 데이터 (틸다 계약)

- AI 예측·홈 AI 카드·농업 뉴스는 `src/features/prediction/data/source.ts`의 `repository`만 조회한다 — 원본 계약(SQL v3 → `public/data/tilda-v3.json`)과 화면 사이의 단일 조회 계층이라 운영 연동 시 load만 교체하면 된다.
- 원/kg·총액·등락·요약·비교 순위 계산은 `data/calc.ts` 함수만 쓴다 — 차트·추천·범위·비교가 같은 환산을 써야 숫자가 어긋나지 않는다 (총액은 원본가×kg÷trade_unit_kg, 화면 반올림값 재사용 금지).
- 공개 기준은 마지막 COMPLETED data_release이고, 화면의 "오늘"은 `data/clock.ts`의 `predictionToday()`(실제 한국 날짜)만 쓴다. 고정 시나리오 날짜는 테스트 주입(`globalThis.__AGDICT_TEST_TODAY__`)으로만 — 원본 날짜를 오늘로 밀지 않기 위해. 추천일·예측 기간이 오늘보다 이전이어도 경과 배지·대체 문구·카드 축소 없이 원본을 그대로 보여준다(2026-12-01 지시).
- 사용자 화면(시트·토스트·접근성 이름·head 포함)에 목데이터·샘플·데모·API 연동·개발 확인용 설명을 노출하지 않는다 — 서비스 화면이므로 내부 구현 사정은 코드 주석에만 둔다.
- 예측 화면의 독립 시트는 `/prediction/sheet/*` Route로 둔다 (대응표: `docs/ds/prediction-route-map.md`).
- 선택·설정형 바텀시트의 임시 선택은 `BottomSheet.tsx`의 `useSheetDraft(open, committed)` + `SheetApplyButton`만 쓴다 — 시트마다 draft 초기화·취소 처리가 달라지지 않게.
- 날씨·실시간 거래는 연결 플래그(`*_SOURCE_CONNECTED`)와 예시 모드(`*_EXAMPLE_MODE`)를 분리, 둘 다 false면 빈 상태 — 예시를 연동 완료로 보이지 않게.

## 즐겨찾기·통계 수치

- 즐겨찾기 가격·등락·거래량은 `src/features/favorites/favoriteQuote.ts`의 `resolveFavoriteQuote`만 쓴다 — 저장값·예시값이 최신 시세로 보이지 않게, ID 대응표를 한 곳에 두기 위해.
- 통계 수치는 `src/features/statistics/statsData.ts`의 `buildStatsView`만 쓴다 — 근거 없는 집계·비교를 한 곳에서 비우기 위해.
- 알림 현재가는 `notifications/ruleQuote.ts`만, 의견 전송은 `store/feedback.ts`의 `sendFeedback`만 쓰고 저장소를 예시 항목으로 초기화하지 않는다 — 예시가 실제 시세·이력·접수로 보이지 않게.
