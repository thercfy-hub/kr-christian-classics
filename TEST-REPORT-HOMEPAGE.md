# 테스트 보고서 — 홈페이지 개선 (2026-12-04)

대상: `~/workspace/kr-christian-classics/` · 라이브 기준: https://thercfy-hub.github.io/kr-christian-classics/
GitHub 푸시는 하지 않았음. 부모 에이전트가 검증 후 푸시.

## 0. 라이브 vs 로컬 차이 (작업 전 확인, 2026-12-04)

라이브 `data/books.json`을 직접 읽어 로컬과 비교했다.

| 항목 | 라이브 (배포됨) | 로컬 폴더 |
|---|---|---|
| 도서 수 | 6권 | 6권 (동일) |
| 『신국론』 | `reading`, languages `["en"]` | 동일 |
| 오웬 『신자 안에 있는 죄의 죽임』 | `status: "preparing"`, 소개 "존 오웬의 대표적 성화론 저술. 원문과 한국어 번역 모두 준비 중이다.", source/license/edition "준비 중", toc "전체/준비 중" 1개, languages `[]` | `status: "reading"`, languages `["en"]`, CCEL 출처, toc 15개(서문+1–14장) — **미승인 변경** |
| 그 외 4권 (강요·정서론·교의학·신학의 체계) | `preparing`, languages `[]` | 라이브와 동일 (status·소개·연도·저자 대조 완료) |
| 저자 19명 / 주제 16개 | — | 라이브와 동일 (개수·수정 시간 Dec 2 기준) |

미승인 오웬 관련 파일 (건드리지 않음): `data/books.json`, `data/chapters/mortification-of-sin-book01.json` (288,581바이트),
`assets/js/app.js` (검색 색인에 오웬 JSON 포함), `assets/js/reader.js` (오웬 책 제목·저자 동적 표시 수정).
홈페이지 렌더링은 전부 **라이브 값**으로 했다. 오웬은 "준비 중"으로만 나온다.

## 1. 바꾼 파일

| 파일 | 변경 내용 |
|---|---|
| `index.html` | 추천 도서·저자 19명·주제 16개를 정적 HTML로 사전 렌더링. 추천란을 "지금 읽을 수 있는 책"(신국론 강조 카드: 표지+뱃지+전문 소개+`서문부터 읽기 →` 버튼) + "준비 중인 도서"(5권) 로 분리. 히어로 장식 추가. JS 주입 스크립트 제거. canonical·OG·광고 자리·검색 폼 no-JS 대응 추가 |
| `books.html` | 도서 6권 + 저자/주제 필터 선택지를 정적 HTML로 사전 렌더링. 필터 스크립트를 `data-*` 속성 기반 DOM 필터로 교체 (`books.json`을 다시 불러오지 않음). canonical·OG·광고 자리·검색 폼 no-JS 대응 추가 |
| `assets/css/style.css` | 타이포그래피 다듬기 + 히어로 장식 + 강조 카드 + 광고 자리 스타일 추가 (아래 2·3절) |
| 나머지 HTML 13개 (`about/author/authors/bible/book/contact/copyright/privacy/reader/search/topic/topics/404`) | canonical을 실제 주소로 교체, `og:url`·`og:image`·`twitter:card` 추가, 광고 자리 삽입, 헤더 검색 폼에 `action="search.html" method="get"` 추가 (JS 없이도 검색 가능) |
| `sitemap.xml`, `robots.txt` | 예전 플레이스홀더 주소 → 실제 주소 (55개 URL + sitemap 1개) |
| `README.md` | canonical 관련 문단: "바꿔야 한다" → "이미 실제 주소로 되어 있다"로 수정 (문서만) |
| `assets/images/og-image.png` (신규) | 1200×630, 네이비·아이보리·골드, 사이트명+슬로건. Python PIL로 직접 그림. 저작권 이미지 없음 |
| `TEST-REPORT-HOMEPAGE.md` (이 파일) | 신규 |

바꾸지 않은 것: `data/books.json`, `data/chapters/*.json`, `assets/js/app.js`, `assets/js/reader.js`의 동작 부분,
`.pages.yml`, `ADMIN-GUIDE.md`, 기존 디자인·색상·URL 구조. `reader.html`은 canonical·OG·광고 자리·검색 폼 4가지만 건드렸고,
본문·각주·독서 로직은 그대로다. (reader.html 정적 내용은 신국론 기준이라 라이브와 동일하다.)

## 2. 폰트·타이포그래피 평가 및 개선 (외부 웹폰트 없음)

평가 (데스크톱 1280px + 모바일 390px 스크린샷 직접 확인):
- 제목 세리프(Georgia 계열)는 품위가 있고, 본문 산세리프 가독성은 양호했다. 모바일 17px 본문도 읽기 편했다.
- 문제: 히어로 제목이 모바일에서 어색하게 3줄로 나뉘었고, 본문 행간 1.7은 긴 문단에서 약간 답답했고, 제목 줄바꿈이 단어 단위로 끊겼다.
- 바꾼 것 (절제된 범위): `h1/h2/h3`에 `text-wrap: balance` 추가, 본문 `line-height` 1.7 → 1.75, 카드 본문도 1.75,
  모바일 히어로 제목 1.7rem → 1.85rem, `.section-head h2` 자간 0.01em, 히어로 제목 줄간격 1.4.
- 바꾸지 않은 것: 폰트 스택(시스템 세리프/산세리프, 외부 CDN 없음), 기본 크기 단계(hero 2.3rem / h2 1.45rem / h3 1.15rem / 본문 16px),
  독서 화면 행간 1.9. 오프라인 동작·무의존 원칙 유지.

## 3. 광고 자리 (실제 광고 없음)

- 모든 페이지: 본문과 푸터 사이에 아래쪽 예약 영역(`.ad-bottom`, "광고 영역 · 준비 중" 표시). 모바일에서는 작게 보인다.
- 모든 페이지: 왼쪽·오른쪽 레일(`.ad-rail`). 1200px 이상에서만 보인다. 너비는 화면 여백에 맞춰 48~160px로만 커진다
  (`clamp(48px, calc((100vw - 1140px)/2), 160px)`). 가운데 콘텐츠(최대 1080px)를 절대 덮지 않는다. 1200px에서는 48px,
  1280px에서는 70px, 1500px 이상에서는 160px. 좁을 때는 세로 글자, 넓을 때는 가로 글자.
- 독서 화면: 레일·아래쪽 영역 모두 본문 뒤·푸터 앞(흐름 내 배치)이라 본문과 각주 팝업을 가리지 않는다. 각주 팝업(z-index 300)이
  레일(z-index 40)보다 위에 있다. 어두운 독서 모드에서도 자리 표시가 어둡게 보인다.
- 태블릿·모바일(1200px 미만): 레일은 아예 안 보인다(`display: none`).

### 나중에 애드센스 코드를 붙이는 방법 (한 단락)
광고 승인을 받은 뒤에는 각 페이지의 `<div class="ad-rail ...">` 안의 `<span class="ad-label">광고 영역 · 준비 중</span>`과
`<div class="ad-bottom">` 안의 같은 표시를 지우고, 그 자리에 애드센스에서 받은 `<ins class="adsbygoogle">` 코드와
`(adsbygoogle = window.adsbygoogle || []).push({})` 스크립트를 넣으면 된다. 레일은 왼쪽·오른쪽 각각, 아래쪽은 푸터 바로 위
하나만 넣는다. 본문 안에 광고를 넣지 말고, `.ad-rail`·`.ad-bottom`의 `border: 1px dashed`와 배경색은 광고가 들어간 뒤에는
지우는 것이 좋다. `reader.html`의 각주 팝업과 겹치지 않도록 광고 코드를 `position: fixed`로 바꾸지 말 것.

## 4. 테스트 결과

로컬 서버(`python3 -m http.server`, 포트 8766) + Playwright(Chromium, `playwright-core` + 캐시된 Chromium 1255).

### 기준 측정 (변경 전)
- JS 켜짐: 추천 6권·저자 19명·주제 16개 표시, 콘솔 오류 0건.
- JS 꺼짐: 추천 0권·저자 0명·주제 0개 — 홈이 비어 보임 (이번 개선의 출발점).

### 1차 테스트 — 50/50 통과
- 홈 데스크톱(1280px): 강조 카드 1개, 준비 중 5권, 저자 19명, 주제 16개, "일부 열람 가능" 뱃지 정확히 1개, 오웬 뱃지 "준비 중",
  레일 보임(70px)·콘텐츠와 겹침 없음, 아래쪽 광고 영역 보임, canonical·og:image·twitter:card 확인, 히어로 장식 있음, 가로 넘침 없음,
  강조 카드 "서문부터 읽기" 클릭 → `reader.html?book=city-of-god&ch=preface` 이동, 콘솔·페이지 오류 0건.
- JS 꺼짐: 강조 1개·준비 중 5권·저자 19명·주제 16개 모두 보임, 가로 넘침 없음.
- 모바일(390px): 레일 안 보임, 가로 넘침 없음, 강조 카드 폭 350px, 아래쪽 광고 영역 작게(48px 높이), 햄버거 메뉴 열림, 오류 0건.
- 1600px: 레일 160px·겹침 없음. 1200px: 레일 48px·겹침 없음.
- 도서 목록: 초기 6권, 상태=열람 가능 → 1권, 저자=오웬 → 1권(뱃지 "준비 중"), 주제=신론 → 3권, 주제=종교개혁 → 0권+빈 메시지,
  초기화 → 6권, 오류 0건. JS 꺼짐: 6권 모두 보임.
- 독서 화면: 본문 4문단, 각주 버튼 3개, 각주 팝업 열림·ESC 닫힘, 오류 0건. 모바일: 레일 안 보임, 가로 넘침 없음, 각주 Bottom Sheet가
  화면 아래에 붙음, 오류 0건.
- 전 페이지·자산 200 응답: 18/18 (15개 HTML + sitemap + robots + og-image.png).

### 1차 스크린샷 평가에서 발견해 2차에서 고친 것
- 헤더 검색이 JS 없이 동작하지 않음 (폼에 `action`이 없었음) → 15개 페이지 전부 `action="search.html" method="get"` 추가.
  JS가 켜져 있을 때는 기존 동작 그대로(앱 스크립트가 가로챔).
- 그 외: 모바일 히어로 제목 줄바꿈·레일·광고 자리·각주 팝업은 문제없음을 눈으로 확인. 독서 화면 툴바가 모바일에서 3줄로 접히는 것은
  기존 동작이라 건드리지 않음.

### 2차 테스트 — 회귀 50/50 통과 + 신규 12/12 통과
- 신규: JS 꺼짐 상태에서 헤더 검색 제출 → `search.html?q=칼빈` 이동 확인. JS 켜짐 검색 제출 → `search.html?q=오웬` 이동, 오류 0건.
- 모바일 히어로: 제목 29.6px(1.85rem), 장식 있음, 가로 넘침 없음, 오류 0건. 데스크톱 히어로 제목 1줄.
- 도서 상세: 레일 보임·아래쪽 광고 영역 있음·오류 0건. 독서 화면 다크 모드: 광고 자리가 어둡게 표시됨.

### 정적 검사
- 예전 플레이스홀더 주소 잔재: 프로젝트 전체 **0건** (README 포함).
- `og:image`: 15개 HTML 전부 포함. `ad-rail-left`: 15개 HTML 전부 포함.
- `index.html`·`books.html`에 `getJSON` 없음 (정적 렌더링 확인).
- `data/books.json`, `assets/js/app.js`, `assets/js/reader.js`, `data/chapters/mortification-of-sin-book01.json` 수정 시간 변경 없음
  (각각 Dec 4 00:00 / 00:00 / 00:03 / Dec 3 23:59 그대로).

## 5. 남은 한계 / 부모에게 넘길 것

- **푸시 주의**: 이번에 바꾼 파일만 푸시할 것. `data/books.json`, `data/chapters/mortification-of-sin-book01.json`,
  `assets/js/app.js`, `assets/js/reader.js`는 미승인 오웬 변경이 들어 있으니 함께 푸시하면 안 된다.
  단, `book.html`·`author.html`·`search.html`·`reader.html`은 실행 시 `data/books.json`을 읽으므로, 라이브 `books.json`이
  오웬 "준비 중"인 한 라이브 동작은 올바르다. 로컬에서 이 페이지들을 열면 오웬이 "열람 가능"으로 보이는 것은 로컬 `books.json` 때문이며,
  이번 작업이 만든 문제가 아니다.
- **광고 자리**: 실제 광고 코드가 없어서 애드센스 동작은 테스트하지 못했다. 승인 후 코드를 넣고 다시 확인해야 한다.
- **실기기·스크린 리더 실측 미실시**: Chromium 에뮬레이션(390px·1280px·1600px)까지만 확인했다.
- **검색엔진 색인**: canonical·OG 수정이 실제 검색 결과에 반영되는지는 배포 후 확인해야 한다.
- **`.pages.yml` (CMS)**: 홈페이지 정적 렌더링과 충돌하지 않는다. 다만 CMS로 도서·저자를 고치면 홈 HTML은 자동으로 안 바뀌므로,
  CMS 편집 뒤에는 홈을 다시 렌더링(생성 스크립트 재실행)하는 절차가 필요하다. 생성 스크립트는 `/tmp/build_home.py`에 있으며,
  프로젝트에는 포함하지 않았다.

---

## 라운드 3 — 왼쪽 레일 메뉴+검색, 오른쪽 레일 광고 전용 (2026-12-04)

사용자 결정: 왼쪽 레일 = 도서관 메뉴 + 검색, 오른쪽 레일 = 광고만. 왼쪽 광고 자리는 폐지.

### 바꾼 것
- **15개 HTML 전부** (`index.html`, `authors.html`, `author.html`, `books.html`, `book.html`, `topics.html`,
  `topic.html`, `bible.html`, `search.html`, `reader.html`, `about.html`, `privacy.html`, `copyright.html`,
  `contact.html`, `404.html`): 왼쪽 광고 div를 `<aside class="side-rail">`로 교체. 내용: 도서관 메뉴 6개
  (홈·저자별 도서관·도서 목록·주제별 탐색·성경 구절 색인·소개), 검색 폼(`action="search.html" method="get"`,
  input `name="q"`, `<label for="railSearchQ">`), "지금 읽을 수 있는 책 →" 링크
  (`reader.html?book=city-of-god&ch=preface`, 라이브 기준 — 오웬은 준비 중). 현재 페이지는 메뉴에
  `aria-current="page"` 표시(10개 페이지; 상세·검색·안내·404는 해당 메뉴 없음 또는 부모 메뉴 표시:
  author→저자별 도서관, book/reader→도서 목록, topic→주제별 탐색).
- **`assets/css/style.css`**: `.side-rail` 신규(고정 표시라 스크롤해도 보임, 헤더 아래 top 84px, 내부 스크롤 가능).
  **분기점 1440px**: 그 아래에서는 양쪽 레일 전부 안 보임. 너비는 양쪽 여백 안에서만 커짐
  (왼쪽 `clamp(168px, (100vw-1080px)/2 - 12px, 220px)`, 오른쪽 `clamp(120px, (100vw-1080px)/2 - 12px, 180px)`) —
  가운데 콘텐츠(최대 1080px)를 절대 덮지 않음. 1440px에서 왼쪽 168px·오른쪽 168px, 1600px·1920px에서 왼쪽 220px·오른쪽 180px.
  오른쪽 레일은 기존 "광고 영역 · 준비 중" 표시 그대로(실제 광고·애드센스 코드 없음). 다크 독서 모드에서 레일도 어둡게 표시.
- **`README.md`**: 광고 자리 설명 갱신 — 광고 예약 자리는 오른쪽 레일 + 하단만, 왼쪽 레일은 메뉴+검색이라 광고를 넣지 않음.
- **건드리지 않은 것**: `data/books.json`, `data/chapters/mortification-of-sin-book01.json`, `assets/js/app.js`,
  `assets/js/reader.js` (수정 시간 Dec 4 00:00 / Dec 3 23:59 / Dec 4 00:00 / Dec 4 00:03 그대로 — 미승인 오웬 변경 포함).
  독서 화면의 목차 사이드바는 그대로 둠(왼쪽 레일로 옮기지 않음).

### 테스트 — 29/29 통과, 페이지 오류 0건 (Playwright + Chromium, 로컬 서버)
- **HTTP 200: 20/20** (15개 HTML + CSS + sitemap + robots + og-image.png + 신국론 본문 JSON).
- **1440px 홈**: 왼쪽 레일 보임(168px), 메뉴 6개 링크·href 전부 정확, `aria-current` 홈 표시, 오른쪽 광고 레일 보임(168px),
  레일이 본문·히어로 제목을 가리지 않음, 가로 넘침 없음. 레일 검색 제출 → `search.html?q=오웬`. 메뉴 클릭 → 저자 페이지 이동,
  `aria-current` 저자별 도서관으로 바뀜.
- **1600px·1920px**: 왼쪽 220px·오른쪽 180px, 겹침·넘침 없음.
- **1280px**: 양쪽 레일 전부 안 보임, 넘침 없음. **390px 모바일**: 레일 없음, 햄버거 메뉴 열림, 넘침 없음.
- **독서 화면 1440px**: 왼쪽 레일 보임 + 목차 사이드바 그대로, 레일이 본문 문단 0개 가림, 각주 팝업 열림(z-index 300, 레일 40보다 위),
  ESC 닫힘, 다크 모드에서 레일 어둡게 표시됨(배경 rgb(36,36,32)).
- **JS 꺼짐 1440px**: 왼쪽 레일 보임, 메뉴 6개, 검색 폼 제출 → `search.html?q=칼빈` 이동.
- **15개 페이지 전수**: 레일 완성(메뉴 6개 + 검색 + 지금 읽을 수 있는 책 링크) 15/15.
- **정적 검사**: `example.github.io` 잔재 0건, `ad-rail-left` 잔재 0건(HTML·CSS 전부), `side-rail` 15개 HTML 전부 포함.
- **2차 평가(스크롤)**: 맨 아래까지 내린 뒤에도 왼쪽 레일 보임(top 84px 유지), 푸터 글자를 가리지 않음, 아래쪽 광고 영역 보임.
  이때 발견한 사소한 문제 1건 — "지금 읽을 수 있는 책 →"에서 화살표만 다음 줄로 넘어감 → `&nbsp;→`로 고침(15개 파일),
  재확인 통과(링크가 레일 안에 들어감, 오류 0건).

### 남은 한계 / 부모에게 넘길 것
- **푸시 주의**: 이번에 바꾼 파일만 푸시할 것 — 15개 HTML + `assets/css/style.css` + `README.md` + 이 보고서.
  `data/books.json`, `data/chapters/mortification-of-sin-book01.json`, `assets/js/app.js`, `assets/js/reader.js`는
  미승인 오웬 변경이 들어 있으니 함께 푸시하면 안 된다.
- **광고 코드 없음**: 오른쪽 레일·하단은 여전히 "준비 중" 표시만 있다. 애드센스 승인 후 코드를 넣고 다시 확인해야 한다.
- **헤더 검색창 placeholder 잘림**(1440px에서 "책·저자·주제 검…"으로 보임)은 이전부터 있던 현상이라 이번에 건드리지 않았다.
- **실기기·스크린 리더 실측 미실시**: Chromium 에뮬레이션까지만 확인했다.
