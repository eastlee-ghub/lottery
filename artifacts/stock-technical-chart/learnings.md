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
