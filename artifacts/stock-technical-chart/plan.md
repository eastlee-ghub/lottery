# Stock Technical Chart 구현 계획

## 아키텍처 결정

| 결정 | 선택 | 이유 |
|---|---|---|
| 차트 라이브러리 | `lightweight-charts` (TradingView) | 캔들스틱, 거래량 히스토그램, 라인 오버레이, 별도 서브 pane(RSI)을 네이티브로 지원해 커스텀 렌더링이 필요 없음 (사용자 확정) |
| 데이터 소스 | 네이버 금융 일별시세 HTML (`finance.naver.com/item/sise_day.naver?code=&page=`) | 계정·API 키 없이 동작해야 한다는 제약 때문에 data.go.kr/KIS 등 공식 API를 제외. 일봉이라 분봉보다 스크레이핑 안정성이 높음 (idea.md 결정) |
| HTML 파싱 | `cheerio` | Node 서버 환경에서 표준적으로 쓰이는 HTML 파서 |
| 데이터 조회 경계 | Next.js Route Handler `app/api/stock/[code]/route.ts` | 네이버 페이지는 브라우저에서 직접 fetch 시 CORS로 막히므로 서버 경계가 필요 |
| 히스토리 조회량 | 종목당 한 번, 265거래일(표시 범위 65거래일 + 최대 허용 지표 기간 200일)을 페이지네이션으로 가져온다 | SMA(200)이 표시 구간 첫 캔들에서 non-null이려면 65+199=264일, RSI(200) Wilder 방식은 65+200=265일 필요 — 265면 두 경우 모두 커버. 이동평균/RSI 기간을 바꿀 때마다 재조회하지 않고 이미 가져온 데이터로 클라이언트에서 재계산하면 S1-5(지표 연속성)를 항상 만족하면서 재요청 없는 빠른 조작이 가능해짐 |
| 지표 계산 위치 | 클라이언트 (`lib/indicators.ts`, 순수 함수) | 기간 조절 시 네트워크 왕복 없이 즉시 재계산 (S3) |

## 인프라 리소스

None.

## 데이터 모델

### Candle
- date: string (`YYYY-MM-DD`)
- open, high, low, close: number
- volume: number

### StockQueryResult
- code: string
- candles: Candle[] (요청한 여유치만큼, 최신순 아님 — 오름차순)
- historyTruncated: boolean (상장일 등으로 요청한 거래일수보다 적게 반환된 경우 true → S6에서 사용)

## 필요 스킬

| 스킬 | 적용 Task | 용도 |
|---|---|---|
| shadcn | Task 2, 3, 4 | `Field`+`Input`+`Button` 조합, 스타일링 규칙(semantic color, `cn()`) 준수 |
| next-best-practices | Task 1, 2 | Route Handler 작성 규약, async `params`, 에러 처리 |
| vercel-react-best-practices | Task 2, 3, 4, 5 | 클라이언트 컴포넌트 렌더링/성능 패턴 |

## 영향 받는 파일

| 파일 경로 | 변경 유형 | 관련 Task |
|---|---|---|
| `package.json` / `bun.lock` | Modify | Task 1 (`cheerio`), Task 2 (`lightweight-charts`) |
| `types/stock.ts` | New | Task 1 |
| `services/naverStockService.ts` | New | Task 1, 6 |
| `services/naverStockService.test.ts` | New | Task 1, 6 |
| `services/__fixtures__/sise-day-*.html` | New | Task 1 |
| `app/api/stock/[code]/route.ts` | New | Task 2 |
| `app/api/stock/[code]/route.test.ts` | New | Task 2 |
| `hooks/useStockQuery.ts` | New | Task 2 |
| `components/stock-chart/stock-code-form.tsx` | New | Task 2 |
| `components/stock-chart/candlestick-chart.tsx` | New | Task 2, 3, 5 |
| `app/stock/page.tsx` | New | Task 2, 6 |
| `e2e/stock-chart.spec.ts` | New/Modify | Task 2, 3, 4, 5, 6 |
| `lib/indicators.ts` | New/Modify | Task 3, 4 |
| `lib/indicators.test.ts` | New/Modify | Task 3, 4 |
| `components/stock-chart/indicator-controls.tsx` | New/Modify | Task 3, 4 |
| `components/stock-chart/rsi-panel.tsx` | New | Task 4 |

## Tasks

### Task 1: 네이버 일별시세 스크레이핑 서비스 ✅ 완료 (commit 52b72bd)

- **담당 판정 기준**: None (기반 작업 — idea.md의 핵심 가정을 코드로 검증)
- **크기**: M (3 파일)
- **의존성**: None
- **참조**:
  - idea.md Key Assumptions (네이버 일별시세 페이지네이션 구조)
  - cheerio 공식 문서
- **구현 대상**:
  - `types/stock.ts` — `Candle`, `StockQueryResult`, `StockNotFoundError` 타입
  - `services/naverStockService.ts` — `fetchDailyCandles(code: string, minTradingDays: number): Promise<StockQueryResult>`. `sise_day.naver?code=&page=`를 순차 요청, cheerio로 테이블 파싱, 목표 거래일수에 도달하거나 페이지네이션이 끝나면 종료. 첫 페이지에 데이터가 없으면 `StockNotFoundError`
  - `services/naverStockService.test.ts` — 저장된 HTML fixture로 `global.fetch` mock, 정상 파싱/종목없음/페이지 소진(상장 이력 부족) 케이스
- **검증**:
  - `bun run test -- naverStockService` (fixture 기반 단위 테스트)
  - `bun run typecheck`

---

### Task 2: 조회 API + 기본 캔들차트 (walking skeleton) ✅ 완료

- **담당 판정 기준**: S1-1, S2, S5-1, S5-2, S7, INV-1
- **크기**: M (7 파일 — API 라우트/훅/폼/차트/페이지/e2e를 하나의 walking skeleton으로 묶음. 조각내면 각 조각이 end-to-end로 동작하지 않아 vertical slice 원칙상 그대로 유지)
- **의존성**: Task 1 (서비스 함수 사용)
- **참조**:
  - shadcn 키워드: Field, Input, Button 조합 규칙
  - next-best-practices 키워드: Route Handler, async params
  - lightweight-charts 공식 문서: candlestick series 생성 예제
- **구현 대상**:
  - `app/api/stock/[code]/route.ts` — GET, `naverStockService` 호출. 종목 없음 → 404, 조회 실패 → 500
  - `app/api/stock/[code]/route.test.ts`
  - `hooks/useStockQuery.ts` — 클라이언트 fetch 훅, loading/error/data 상태 관리, 재시도 함수 노출
  - `components/stock-chart/stock-code-form.tsx` — `Field` + `Input` + `Button`으로 종목코드 입력/제출
  - `components/stock-chart/candlestick-chart.tsx` — `"use client"`, lightweight-charts로 캔들스틱만 렌더 (최근 3개월 슬라이스)
  - `app/stock/page.tsx` — 위 컴포넌트 조립, INV-1 안내 배너 상시 표시, 로딩(S7)/에러(S2, S5 + 재시도 버튼) 상태 렌더
  - `e2e/stock-chart.spec.ts` — `page.route`로 `/api/stock/**` 응답을 fixture JSON으로 가로채 결정론적으로 테스트. S1-1(캔들차트 렌더), S2(없는 코드 에러), S5(응답 실패 + 재시도), S7(로딩 표시), INV-1(배너 상시 표시) 케이스
- **검증**:
  - `bun run test -- route` — 테스트명에 `[S2]`, `[S5]` 인용
  - `bun run test:e2e -- stock-chart` — 테스트명에 `[S1-1]`, `[S2]`, `[S5]`, `[S7]`, `[INV-1]` 인용

---

### Checkpoint: Tasks 1~2 이후
- [x] 모든 테스트 통과: `bun run test` (7 passed)
- [x] 빌드 성공: `bun run build`
- [x] 커버리지 검사 통과 (Task 2 담당분): S1-1, S2, S5-1, S5-2, S7, INV-1 모두 테스트 인용됨. 나머지(S1-2~S1-5, S3, S4-*, S6-*)는 Task 3~6에서 인용 예정 — `--tests` 전체 통과는 최종 체크포인트에서 확인
- [x] 유효한 종목코드를 입력하면 캔들차트가 뜨고, 존재하지 않는 코드나 조회 실패 시 에러가 뜨는 슬라이스가 end-to-end로 동작 (Playwright `e2e/stock-chart.spec.ts` 4개 테스트 통과)

---

### Task 3: 이동평균선 오버레이 + 기간 조절 ✅ 완료

- **담당 판정 기준**: S1-2, S1-5 (이동평균 부분), S3 (이동평균 부분), S4-1, S4-2 (이동평균 부분)
- **크기**: M (5 파일)
- **의존성**: Task 2
- **참조**: shadcn 키워드: Field 유효성(`data-invalid`, `aria-invalid`)
- **구현 대상**:
  - `lib/indicators.ts` — `calculateSMA(candles: Candle[], period: number): (number | null)[]`
  - `lib/indicators.test.ts`
  - `components/stock-chart/indicator-controls.tsx` — 단기/장기 이동평균 기간 입력 필드(`Field`+`Input`), 1~200 범위를 검증하는 재사용 가능한 검증 함수/훅으로 구현(Task 4의 RSI 필드가 그대로 재사용). 범위 밖 값은 적용하지 않고 기존 값 유지 + 안내 메시지(S4-1, S4-2)
  - `components/stock-chart/candlestick-chart.tsx` (Modify) — 이동평균 라인 시리즈 2개 추가. Task 1에서 가져온 전체 데이터셋(265거래일)을 사용해 표시 구간(3개월) 전체에 걸쳐 끊김없이 계산(S1-5). 기간=200 경계값에서도 첫 표시 캔들부터 끊김없이 그려지는지 확인하는 테스트 포함
  - `e2e/stock-chart.spec.ts` (Modify) — S1-2, S3(이동평균 기간 변경), S4-1/S4-2(이동평균 필드에 잘못된 기간 입력) 케이스 추가
- **검증**:
  - `bun run test -- indicators` — 테스트명에 `[S1-5]` 인용, 기간=200 경계값 케이스 포함
  - `bun run test:e2e -- stock-chart` — 테스트명에 `[S1-2]`, `[S3]`, `[S4-1]`, `[S4-2]` 인용

---

### Task 4: RSI 서브플롯 + 기간 조절 ✅ 완료

- **담당 판정 기준**: S1-3, S1-5 (RSI 부분), S3 (RSI 부분), S4-1, S4-2 (RSI 부분)
- **크기**: M (5 파일)
- **의존성**: Task 3
- **참조**: lightweight-charts 공식 문서: 별도 pane(서브차트) 생성 예제
- **구현 대상**:
  - `lib/indicators.ts` (Modify) — `calculateRSI(candles: Candle[], period: number): (number | null)[]`
  - `lib/indicators.test.ts` (Modify)
  - `components/stock-chart/rsi-panel.tsx` — 캔들차트 아래 별도 pane에 RSI 라인 렌더
  - `components/stock-chart/indicator-controls.tsx` (Modify) — RSI 기간 입력 필드 추가. Task 3에서 만든 검증 함수/훅을 그대로 재사용하되, RSI 필드에 실제로 연결(wiring)되는지는 이 Task에서 새로 검증한다 — 재사용되는 건 검증 로직이지 배선이 아니다
  - `e2e/stock-chart.spec.ts` (Modify) — S1-3, RSI 관련 S3, S4-1/S4-2(RSI 필드에 잘못된 기간 입력) 케이스 추가
- **검증**:
  - `bun run test -- indicators` — 테스트명에 `[S1-5]` 인용
  - `bun run test:e2e -- stock-chart` — 테스트명에 `[S1-3]`, `[S1-5]`, `[S3]`, `[S4-1]`, `[S4-2]` 인용

---

### Task 5: 거래량 표시 ✅ 완료

- **담당 판정 기준**: S1-4
- **크기**: S (2 파일)
- **의존성**: Task 3 (`candlestick-chart.tsx`를 가장 최근에 수정한 Task. Candle의 volume 필드 자체는 Task 1부터 존재)
- **구현 대상**:
  - `components/stock-chart/candlestick-chart.tsx` (Modify) — 거래량 히스토그램 시리즈 추가
  - `e2e/stock-chart.spec.ts` (Modify) — S1-4 케이스 추가
- **검증**:
  - `bun run test:e2e -- stock-chart` — 테스트명에 `[S1-4]` 인용

---

### Checkpoint: Tasks 3~5 이후
- [ ] 모든 테스트 통과: `bun run test`
- [ ] 빌드 성공: `bun run build`
- [ ] 커버리지 검사 통과: `scripts/spec-coverage.sh stock-technical-chart --tests`
- [ ] 이동평균/RSI 기간을 조절할 수 있고 거래량까지 표시되는 완전한 차트 슬라이스가 end-to-end로 동작

---

### Task 6: 상장 이력 부족 종목 안내 ✅ 완료 (historyTruncated 플래그는 Task 1에 이미 있었음 — page.tsx에 안내 문구만 추가)

- **담당 판정 기준**: S6-1, S6-2
- **크기**: M (4 파일)
- **의존성**: Task 1, Task 2
- **구현 대상**:
  - `services/naverStockService.ts` (Modify) — 페이지네이션이 목표 거래일수 도달 전에 소진되면 `historyTruncated: true` 반환
  - `services/naverStockService.test.ts` (Modify) — 상장 이력 부족 케이스
  - `app/stock/page.tsx` (Modify) — `historyTruncated`일 때 안내 메시지 표시
  - `e2e/stock-chart.spec.ts` (Modify) — S6-1, S6-2 케이스 추가
- **검증**:
  - `bun run test -- naverStockService` — 테스트명에 `[S6-1]`, `[S6-2]` 인용
  - `bun run test:e2e -- stock-chart` — 테스트명에 `[S6-1]`, `[S6-2]` 인용

---

### 최종 Checkpoint
- [ ] spec.md의 **End-to-end 검증** 절차를 실제 브라우저 + 실제 네이버 엔드포인트로 1회 수행하고, 통과한 판정 기준의 체크박스를 spec.md에서 켠다 (체크는 실행 증거로만 켠다)

## 미결정 항목

없음.
