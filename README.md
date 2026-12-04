# 한국 기독교 고전 도서관 — KR Christian Classics

**슬로건: 시대를 넘어 이어지는 신앙의 지혜**

기독교 고전 문헌(종교개혁, 청교도, 어거스틴, 개혁주의 신학 등)을 한국어 독자에게 무료로 제공하는 디지털 도서관입니다.

## 이 사이트는 어떻게 만들어졌나 (기술 선택)

- **순수 HTML / CSS / JavaScript + JSON 데이터**로 만들었습니다. 서버도, 유료 데이터베이스도, 빌드 과정도 없습니다.
- **Jekyll을 쓰지 않은 이유:** Jekyll은 GitHub Pages에서 빌드 오류가 나기 쉽고, 초보자가 로컬에서 확인하기 어렵습니다. 이 방식은 파일을 그대로 올리기만 하면 되며, 컴퓨터에서 폴더를 열어 바로 확인할 수 있습니다.
- **외부 의존성 없음:** 외부 글꼴이나 CDN을 쓰지 않습니다(시스템 글꼴 사용). 인터넷이 느려도, 오프라인에서도 기본 화면이 뜹니다.
- **데이터는 JSON 파일:** 책·저자·주제 목록은 `data/*.json`에 있고, 본문은 `data/chapters/*.json`에 있습니다. 새 책을 추가할 때는 이 파일들에 항목을 추가하면 됩니다.

## 폴더 구조

```
kr-christian-classics/
├── index.html            홈 (히어로, 추천 도서, 저자, 주제)
├── authors.html          저자 목록
├── author.html           저자 상세 (?id=augustine)
├── books.html            도서 목록 (저자/주제/상태 필터)
├── book.html             도서 상세 (?slug=city-of-god)
├── topics.html           주제 목록
├── topic.html            주제별 도서 (?topic=신론)
├── bible.html            성경 구절 색인 (?ref=James 4:6)
├── search.html           검색 (?q=칼빈)
├── reader.html           문헌 읽기 (?book=city-of-god&ch=1)
├── about.html / privacy.html / copyright.html / contact.html
├── 404.html              없는 주소 안내
├── sitemap.xml / robots.txt
├── assets/css/style.css  전체 디자인 (색·글꼴은 여기만 바꾸면 됩니다)
├── assets/js/app.js      공통 기능 (메뉴, 검색)
├── assets/js/reader.js   독서 화면 (각주 팝업, 언어 전환, 글자 크기)
├── data/
│   ├── authors.json      저자 19명
│   ├── books.json        도서 6권
│   ├── topics.json       주제 16개
│   ├── bible-refs.json   본문에 실제로 등장하는 성경 구절만 수록
│   └── chapters/
│       └── city-of-god-book01.json   『신국론』 제1권 발췌 본문
├── books/city-of-god/
│   ├── book-01.en.md     영어 원문 Markdown (편집용 원본)
│   └── book-01.ko.md     한국어 번역 원고 자리 (아직 번역 없음)
├── README.md
└── TEST-REPORT.md        테스트 결과
```

## 현재 콘텐츠 상태 (정직한 표시)

| 항목 | 상태 |
|---|---|
| 저자 19명 | 등록 완료 (생몰 연도만 확인된 사실 기재) |
| 도서 6권 | 등록 완료. 『신국론』만 일부 열람 가능, 나머지 5권은 원문·번역 모두 **준비 중** |
| 『신국론』 제1권 | 서문 + 제1–3장 **영어 발췌**만 제공 (Marcus Dods 영역본, 퍼블릭 도메인). 한국어 번역 **준비 중** |
| 성경 구절 색인 | 발췌 본문에 실제로 등장하는 구절만 수록: Psalm 94:15, James 4:6, 1 Peter 5:5 |

존재하지 않는 번역이나 본문을 있는 것처럼 표시하지 않습니다.

## 로컬에서 확인하는 방법 (업로드 전)

1. 터미널에서 이 폴더로 이동합니다.
   ```
   cd ~/workspace/kr-christian-classics
   ```
2. 다음 명령으로 로컬 서버를 켭니다.
   ```
   python3 -m http.server 8000
   ```
3. 브라우저에서 `http://localhost:8000/` 을 엽니다.
4. 확인이 끝나면 터미널에서 `Ctrl+C`를 눌러 서버를 끕니다.

> 폴더를 더블클릭해서 `index.html`을 직접 열면 검색·본문 불러오기가 동작하지 않을 수 있습니다. 반드시 위 서버 방식으로 확인하세요.

## GitHub에 올리고 GitHub Pages를 켜는 방법

1. GitHub에 로그인하고 **New repository**를 만듭니다. 저장소 이름은 예: `kr-christian-classics`, 공개(Public)로 설정합니다.
2. 이 폴더의 **모든 파일과 폴더를 그대로** 업로드합니다. (GitHub 웹 화면의 “uploading an existing file” 또는 `git push` 사용)
3. 저장소 **Settings → Pages**로 이동합니다.
4. **Build and deployment → Source**에서 **Deploy from a branch**를 선택합니다.
5. Branch는 `main`, 폴더는 `/ (root)`를 선택하고 **Save**를 누릅니다.
6. 1~2분 뒤 `https://<사용자이름>.github.io/kr-christian-classics/` 주소로 접속합니다.

### 사이트 주소가 위와 다를 경우 바꿔야 할 곳

- `sitemap.xml`과 `robots.txt`, 각 HTML의 `<link rel="canonical">`에는 실제 주소(`https://thercfy-hub.github.io/kr-christian-classics/`)가 들어 있습니다. 저장소 이름이 바뀌면 이 주소를 함께 바꾸세요.

## 새 저자를 추가하는 방법

1. `data/authors.json`을 엽니다.
2. 마지막 항목 뒤에 쉼표(`,`)를 찍고 다음 형식으로 추가합니다.
   ```json
   {"id": "new-author", "name": "New Author", "nameKo": "새 저자", "years": "1800–1850", "desc": "한 줄 소개."}
   ```
   - `id`는 영문 소문자와 하이픈만 사용합니다.
   - `years`는 확인된 생몰 연도만 적습니다. 모르면 `"연도 미확인"`이라고 적지 말고, 저자 추가를 보류하세요.
3. 저장하면 `authors.html`과 홈의 저자 카드에 자동으로 나타납니다.

## 새 문헌(도서)을 추가하는 방법

1. `data/books.json`을 엽니다. 마지막 항목 뒤에 쉼표를 찍고 추가합니다.
   ```json
   {"slug": "new-book", "title": "Book Title", "titleKo": "책 제목", "authorId": "new-author",
    "year": "1850", "yearNote": "출간 연도로 확인됨",
    "translator": null, "status": "preparing",
    "source": "준비 중", "license": "저작권 상태 확인 중", "edition": "준비 중",
    "intro": "한 줄 소개.",
    "toc": [{"n": "전체", "title": "준비 중", "ready": false}],
    "topics": ["신론"], "refs": [], "languages": [], "koStatus": "준비 중"}
   ```
   - `slug`는 영문 소문자와 하이픈만 사용합니다. 도서 상세 주소는 `book.html?slug=new-book`이 됩니다.
   - `authorId`는 `data/authors.json`의 `id`와 정확히 일치해야 합니다.
   - `status`가 `"preparing"`이면 상세 페이지에 “준비 중” 안내가 뜨고, `"reading"`이면 읽기 버튼이 뜹니다. 본문이 실제로 준비되기 전에는 `"reading"`으로 바꾸지 마세요.
   - `topics`는 `data/topics.json`에 있는 16개 주제 이름과 정확히 일치해야 합니다.
2. 본문을 제공할 준비가 되면 아래 “본문 추가” 단계를 따릅니다.

## 본문(장)을 추가하는 방법 — 영어 원문과 한국어 번역

1. `books/<slug>/` 폴더를 만듭니다. 예: `books/new-book/`
2. 영어 원문 Markdown을 `book-01.en.md`로, 한국어 번역을 `book-01.ko.md`로 저장합니다. (편집용 원본입니다.)
3. 독서 화면이 실제로 읽는 파일은 `data/chapters/<slug>-book01.json`입니다. 형식을 `data/chapters/city-of-god-book01.json`과 똑같이 만듭니다.
   - 각 문단에는 고유 ID가 필요합니다. 예: `new-book-01-chapter-01-p001`
   - 영어 문단: `"en": "원문…"`, 한국어 문단: `"ko": "번역…"` (번역이 없으면 `"ko": null` — 그러면 “번역 준비 중” 안내가 뜹니다.)
   - 문단 순서가 영어와 한국어에서 달라도 ID로 연결되므로, 같은 ID끼리 짝을 맞추면 됩니다.
4. 독서 화면은 책 주소(`reader.html?book=<slug>`)에서 slug를 읽어 `data/chapters/<slug>-book01.json` 파일을 자동으로 불러옵니다. 파일 이름만 규칙대로 지으면 `reader.js`를 고칠 필요가 없습니다. (예: `institutes` 책은 `data/chapters/institutes-book01.json`)
5. `data/books.json`에서 해당 책의 `status`를 `"reading"`으로 바꾸고, `toc`의 `ready`를 `true`로 바꿉니다. 본문 JSON 맨 위에는 `"volumeLabel"`(예: "제1권"), `"excerptNote"`(예: "서문·제1–3장 발췌"), `"nextNote"`(예: "제4장 이후 — 준비 중")를 적으면 독서 화면의 위치 표시와 다음 장 안내에 그대로 나옵니다.

## 각주를 작성하는 방법

각주는 본문 JSON의 각 장에 있는 `footnotes` 배열에 적습니다.

```json
"footnotes": [
  {"n": 1, "text": "편집자 주: ……"},
  {"n": 2, "text": "편집자 주: ……"}
]
```

- 본문 문단 안에서는 각주를 넣을 자리에 `{{fn:1}}`이라고 적습니다. 예: `"…그리스도의 이름으로 살려 주었다.{{fn:1}}"`
- `{{fn:1}}`은 독서 화면에서 작은 숫자 버튼으로 바뀌고, 클릭하면 팝업(PC) 또는 아래에서 올라오는 창(모바일)으로 각주가 뜹니다.
- 각주 내용은 **편집자 주**임을 밝히세요. 저자의 원문이 아닌 설명은 원문과 구분해야 합니다.
- 각주 번호는 장마다 1부터 다시 시작합니다.

## 디자인을 수정하는 방법

- 모든 색상과 글꼴은 `assets/css/style.css` 맨 위 `:root` 부분에 모여 있습니다.
  - `--bg`: 배경색 (현재 따뜻한 아이보리)
  - `--navy`: 짙은 네이비, `--gold`: 골드 포인트
  - `--read-w`: 본문 최대 너비 (현재 680px)
  - `--fs`: 기본 글자 크기, `--lh`: 기본 줄 간격
- 값만 바꾸고 저장하면 전체 사이트에 적용됩니다.
- **서체**: 제목과 독서 본문은 Noto Serif KR 웹폰트(Google Fonts, `display=swap`)를 먼저 쓰고, 못 불러오면 Georgia → 시스템 명조 순으로 떨어집니다. 웹폰트가 없어도 사이트는 그대로 동작합니다.
- **독서 화면**: 글자 크기·줄 간격·어두운 화면은 독서 화면 도구 모음에서 조절하며 브라우저에 저장됩니다. 읽기 진행률 표시줄과 "링크 복사" 버튼은 `assets/js/reader-extras.js`에 있습니다(독서 화면 전용, `reader.js`와 별개). 인쇄하면 본문만 나옵니다(헤더·도구·레일·광고·푸터 숨김).

## 광고에 대하여

현재 광고를 삽입하지 않았습니다. 광고 예약 자리는 **왼쪽·오른쪽 레일(1440px 이상 화면에서만 표시)과 페이지 하단**에 있습니다. 나중에 Google AdSense나 쿠팡 파트너스를 검토할 때, "광고 영역 · 준비 중" 표시를 지우고 그 자리에 광고 코드를 넣으면 됩니다. 본문과 각주를 가리지 않는 위치에만 추가하세요. 개인정보처리방침과 저작권 안내 페이지는 이미 만들어져 있습니다.
