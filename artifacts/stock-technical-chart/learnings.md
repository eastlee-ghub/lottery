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
triggers: [naverStockService, historyTruncated, "상장 이후 데이터만", page number out of range, pagination assumption]
status: hypothesis
scope: this-repo (finance.naver.com sise_day 페이지네이션)
date: 2026-07-23
---
## 네이버 일별시세의 "범위를 넘는 page 번호" 실제 동작이 미검증 상태

**지시문**: `historyTruncated` 로직은 "요청 범위를 넘는 page 번호를 요청하면 빈 테이블이 온다"는 가정에 의존한다. 실제로 최근 상장된 종목(상장 후 3개월 미만)의 실제 코드로 라이브 검증을 한 번 해봐야 이 가정이 맞는지 확인된다 — 만약 네이버가 마지막 페이지를 반복 반환한다면 `historyTruncated`가 `false`로 잘못 나오고 중복 캔들이 섞일 수 있다.

**에피소드**: 코드 리뷰에서 지적됨. `services/__fixtures__/sise-day-empty.html` fixture 자체가 "빈 테이블이 온다"는 가정을 그대로 인코딩하고 있어서, 유닛테스트로는 이 가정 자체를 검증할 수 없다. 세션 시점에 확인 가능한 최근 상장 종목 코드를 확보하지 못해 라이브 검증은 보류했다.

**증거**: 없음 (재현 조건: 상장 3개월 미만 실제 KRX 종목코드로 `/stock` 조회 후 `historyTruncated` 및 캔들 개수/중복 여부 확인).
