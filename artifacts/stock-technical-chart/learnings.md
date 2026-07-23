---
triggers: [finance.naver.com, sise_day.naver, naverStockService, "User-Agent", StockNotFoundError, "종목을 찾을 수 없습니다", bot block, cheerio scraping]
status: verified
scope: this-repo (finance.naver.com sise_day endpoint)
date: 2026-07-23
---
## finance.naver.com blocks requests without a browser User-Agent

**지시문**: `finance.naver.com`(또는 유사한 네이버 서비스)을 서버사이드에서 `fetch`로 스크레이핑할 때는 반드시 브라우저형 `User-Agent` 헤더를 붙여라. 없으면 200 응답이지만 실제로는 짧은 bot-block 에러 페이지(EUC-KR, `table.type2` 없음)가 온다.

**에피소드**: Task 1의 fixture 기반 유닛테스트는 모두 통과했지만, Task 5에서 Browser MCP로 실제 `/stock` 페이지를 열어 진짜 삼성전자(005930)를 조회하자 정상 종목인데도 "종목을 찾을 수 없습니다"가 떴다. `curl -A "Mozilla/5.0" ...`로는 10,652바이트의 정상 페이지가 오는데, Node의 기본 `fetch()`(UA 헤더 없음)로는 2,691바이트짜리 차단 페이지가 왔다. fixture 테스트는 미리 저장된 정상 HTML을 mock하고 있어서 이 문제를 잡지 못했다 — mock 기반 테스트가 "실제 네트워크 요청 형태"까지는 검증하지 않는다는 한계를 보여준 사례.

**증거**: `services/naverStockService.ts`의 `REQUEST_HEADERS`(User-Agent 추가) 커밋, Browser MCP로 실제 005930 조회 후 캔들차트·이동평균·거래량·RSI 정상 렌더링 확인.

---
triggers: [lightweight-charts, addPane, paneIndex, RSI, "별도 pane", multi-pane, time scale sync]
status: verified
scope: this-repo (lightweight-charts v5)
date: 2026-07-23
---
## lightweight-charts: 가격/지표를 여러 개의 별도 chart 인스턴스로 나누지 말고 하나의 chart에 pane으로 나눠라

**지시문**: 캔들+지표를 한 화면에서 같이 스크롤/줌해야 하면 `createChart()`를 화면마다 여러 번 부르지 말고, 하나의 `chart.addSeries(SeriesType, options, paneIndex)`로 pane을 나눠라. `chart.panes()[n].setHeight(px)`로 pane 높이 조절 가능.

**에피소드**: Task 4에서 RSI를 별도 컴포넌트(`rsi-panel.tsx`)로 만들며 독립된 `createChart()`를 또 호출했다. 기능은 동작했지만(e2e 통과), 독립 리뷰에서 "두 차트가 서로 다른 time scale을 가져 확대/스크롤이 안 맞는다"는 지적을 받고서야 문제를 인지했다. `chart.addSeries(LineSeries, {...}, 1)`처럼 두 번째 인자 뒤에 pane index를 넘기면 같은 chart 안에서 서로 다른 pane에 시리즈를 추가할 수 있어, 이 방식으로 하나의 컴포넌트(`stock-chart.tsx`)로 합쳤다.

**증거**: commit(components/stock-chart/stock-chart.tsx 신설, candlestick-chart.tsx·rsi-panel.tsx 삭제), Browser MCP로 실제 005930 조회 시 캔들+거래량+이동평균 pane과 RSI pane이 하나의 컨테이너 안에서 함께 렌더링됨을 확인.

---
triggers: [Playwright, canvas count, toHaveCount, lightweight-charts, DOM assertion visual]
status: verified
scope: this-repo (lightweight-charts v5, Playwright)
date: 2026-07-23
---
## lightweight-charts의 canvas 개수는 "pane 개수"의 안정적인 대리 지표가 아니다

**지시문**: Playwright에서 lightweight-charts 렌더링을 검증할 때 `locator("canvas")`의 정확한 개수(`toHaveCount(N)`)로 "pane이 N개다"를 단언하지 마라. 라이브러리가 pane마다 content/crosshair/axis용으로 여러 개의 내부 canvas를 만들어(실측 11개), 정확한 개수는 라이브러리 버전에 종속적이고 기대와도 안 맞는다. `canvas.first()`가 보이는지만 확인하고, pane 분리처럼 픽셀 수준 판단이 필요한 부분은 Browser MCP로 육안 확인해라.

**에피소드**: RSI를 별도 pane으로 합친 뒤 "canvas 2개(pane당 1개)"를 기대하고 `toHaveCount(2)`를 썼다가 실제로는 11개가 나와 3개 테스트가 깨졌다. `canvas.first()` 가시성 체크로 낮춰서 해결했다.

**증거**: `e2e/stock-chart.spec.ts`의 `[S1-3]`, `[S3]`(RSI), `[S4-1][S4-2]`(RSI) 테스트, 실패 로그("Received: 11").

---
triggers: [naverStockService, historyTruncated, "상장 이후 데이터만", page number out of range, pagination assumption, "data must be asc ordered by time", 0193W0, 클램프, clamp, duplicate page]
status: verified
scope: this-repo (finance.naver.com sise_day 페이지네이션)
date: 2026-07-23
---
## 네이버 일별시세는 범위를 넘는 page 번호에 빈 테이블이 아니라 마지막 페이지를 무한 반복한다

**지시문**: `fetchDailyCandles`의 페이지네이션 종료 조건을 "빈 페이지가 오면 끝"으로만 두지 마라. 거래 이력이 짧은 종목(특히 유동성 낮은 레버리지 ETF/ETN)은 실제 이력이 끝난 뒤에도 `page` 파라미터를 계속 올리면 마지막 유효 페이지의 내용을 그대로 반복해서 돌려준다. 새로 받은 페이지를 병합하기 전에 "이미 모은 것보다 더 오래된 날짜가 실제로 있는가"를 확인하고, 없거나 일부만 있으면 그 지점에서 `historyTruncated=true`로 멈춰라.

**에피소드**: idea-refine·write-spec 단계에서 이미 "네이버가 범위 밖 page에 빈 테이블을 줄 것"이라는 가정을 세웠고(→ 이전엔 hypothesis로만 기록), 코드 리뷰에서도 같은 우려가 나왔었다. 새로 추가한 종목명 검색 기능으로 "KODEX 삼성전자단일종목레버리지(0193W0)"를 실제 조회하다가 lightweight-charts가 `Assertion failed: data must be asc ordered by time`로 즉시 크래시하는 걸 실사로 발견했다. 원인을 표준 fetch 스크립트로 재현해보니, 이 종목은 page 4까지만 진짜 데이터(40일치)가 있고 page 5부터는 page 4와 완전히 동일한 10개 행을 그대로 반복하고 있었다 — 내 코드는 이걸 "새 데이터"로 착각해 오름차순이 깨진 채로 앞에 붙였다. 병합 전에 날짜 겹침을 확인하는 필터를 추가해 해결했고, 같은 실제 종목코드로 재검증해 정상 렌더링과 "상장 이후 데이터만 있습니다" 안내를 확인했다.

**증거**: `services/naverStockService.ts`의 `newCandles` 겹침 필터링 로직 커밋, `services/naverStockService.test.ts`의 두 테스트("Naver clamps and re-serves the last page", "partial-overlap"), Browser MCP로 실제 0193W0 조회 시 크래시 없이 차트+"상장 이후 데이터만 있습니다" 렌더링 확인.

---
triggers: [Combobox, "@base-ui/react", base-ui, autocomplete, "click submit button", popup blocking click, "Runtime timeout"]
status: hypothesis
scope: this-repo (@base-ui/react Combobox, shadcn 래퍼 components/ui/combobox.tsx)
date: 2026-07-23
---
## shadcn/Base UI Combobox 팝업이 열려 있으면 근처의 다른 버튼 클릭이 씹힐 수 있다

**지시문**: `components/ui/combobox.tsx`(Base UI 기반)를 폼 안에서 별도 submit 버튼과 같이 쓸 계획이면, 먼저 "결과 없음" 상태에서 옆의 버튼을 클릭하는 흐름을 직접 손으로 테스트해봐라. Playwright에서 버튼 클릭이 30초 타임아웃으로 멈추고, Browser MCP로 재현했을 때도 첫 클릭은 아무 반응이 없고 두 번째 클릭에서야 입력값이 초기화되는 현상이 있었다 — 원인은 특정하지 못했다(Base UI의 outside-click/backdrop 처리로 추정). 재현되면 별도 submit 버튼 대신 입력 자체의 Enter 제출이나, Combobox를 쓰지 않는 직접 구현(`useState` + 수동 dropdown + `document` mousedown 리스너)으로 우회해라.

**에피소드**: 종목명 검색 기능에 `Combobox`+`ComboboxInput`+별도 "조회" 버튼 조합을 썼다가, 결과가 없는 검색어 뒤 "조회" 버튼 클릭이 실제 브라우저(Browser MCP)와 Playwright 양쪽에서 먹통이 됐다. 근본 원인을 깊이 파기보다, 자체 구현한 단순 autocomplete(`components/stock-chart/stock-code-form.tsx`)로 바꿔 문제를 완전히 회피했다. Base UI Combobox 자체가 나쁘다는 결론은 아니다 — 별도 submit 버튼과의 조합에서만 문제를 봤고, `autoComplete="off"`를 안 걸었을 때의 브라우저 네이티브 자동완성과 뒤섞여 원인이 명확하지 않았다.

**증거**: 관련 커밋에서 `combobox.tsx` 기반 구현이 자체 구현으로 교체됨. 재현 조건: `Combobox` 결과 0개 상태에서 인접 버튼 클릭 → Playwright 타임아웃 또는 Browser MCP에서 클릭 무반응.
