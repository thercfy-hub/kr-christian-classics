# 테스트 보고서 — Pages CMS 관리자 시스템

작성일: 2026-12-02 · 대상: `~/workspace/kr-christian-classics/` (로컬 v1.1 복사본)
원칙: 기존 파일은 하나도 수정·삭제하지 않았습니다. 새로 만든 파일 3개만 추가했습니다.

## 1. 새로 만든 파일 (3개)

| 파일 | 위치 | 용도 |
|---|---|---|
| `.pages.yml` | 저장소 루트 | Pages CMS 설정. 관리자 메뉴·편집 폼 정의 |
| `ADMIN-GUIDE.md` | 저장소 루트 | 관리자용 한국어 단계별 안내 |
| `TEST-REPORT-CMS.md` | 저장소 루트 | 이 보고서 |

기존 파일 수정 0건, 삭제 0건. (파일 수정 시간 확인: 기존 파일은 모두 2026-12-02 11:05~11:17 그대로, 새 파일 3개만 13:53 이후.)

## 2. 실제 데이터 구조 확인 결과 (추측 없이 읽은 것)

| 파일 | 실제 구조 | 예시 |
|---|---|---|
| `data/authors.json` | 최상위 배열, 19명. 키: `id, name, nameKo, years, desc` | `{"id": "augustine", "name": "Augustine", "nameKo": "어거스틴", "years": "354–430", "desc": "히포의 주교…"}` |
| `data/books.json` | 최상위 배열, 6권. 키: `slug, title, titleKo, authorId, year, yearNote, translator, status, source, license, edition, intro, toc, topics, refs, languages, koStatus` | `{"slug": "city-of-god", "status": "reading", "translator": null, "topics": ["하나님의 섭리", …], "toc": [{"n": "서문", "title": "Preface", "ready": true}]}` |
| `data/topics.json` | 최상위 배열, 16개. 키: `id, name` (`id`는 `"1"`~`"16"` 문자열) | `{"id": "1", "name": "신론"}` |
| `data/bible-refs.json` | 최상위 배열, 3개. 키: `ref, occurrences[{book, chapter, para}]` | `{"ref": "Psalm 94:15", "occurrences": [{"book": "city-of-god", "chapter": "preface", "para": "book-01-preface-p001"}]}` |
| `data/chapters/city-of-god-book01.json` | 객체. 키: `book, bookTitle, bookTitleKo, volumeLabel, excerptNote, nextNote, chapters[]` | 장: `{"key": "1", "n": "제1장", "title": "…", "titleKo": "…", "paragraphs": […], "footnotes": […]}` |
| 문단 | 키: `id, en, ko, refs, fns` (`ko`는 13개 문단 전부 `null`, `fns`는 전부 `[]`) | `{"id": "book-01-chapter-01-p001", "en": "…{{fn:1}}", "ko": null, "refs": [], "fns": []}` |
| 각주 | 장마다 배열. 키: `n, text` | `{"n": 1, "text": "편집자 주: 410년 …"}` |
| `books/city-of-god/book-01.en.md` | **프런트매터 없음.** `#` 제목 + 인용 출처 + `[...]` 생략 표시 + `[^1]` 각주 표기 | — |
| `books/city-of-god/book-01.ko.md` | **프런트매터 없음.** "번역 준비 중" 자리 표시자 | — |
| 이미지 | **없음.** `assets/`에는 `css`, `js`만 있고, `<img>` 태그 0건, 표지는 CSS 텍스트 표지 | — |

독서 화면(`assets/js/reader.js`)이 실제로 쓰는 필드:
`book, bookTitle, bookTitleKo, volumeLabel, excerptNote, nextNote, chapters[].key/n/title/titleKo/paragraphs/footnotes, paragraph id/en/ko/refs, footnote n/text, 본문 안 {{fn:N}} 표기`.
검색(`assets/js/app.js`)은 `data/chapters/city-of-god-book01.json` 파일명을 직접 적어 불러옵니다(새 책 본문은 검색에 안 나옴 — 아래 한계 참고).
도서 상세(`book.html`)는 `translator`가 비어 있으면 "번역 준비 중"으로 표시합니다(`b.translator || "번역 준비 중"`). `status`는 `"reading"`/`"preparing"` 두 값만 의미가 있고, `languages`는 `"en"`→English, 그 외→한국어로 표시합니다.

## 3. `.pages.yml` 설정 내용

### 3-1. 최상위 구조 (공식 문서 근거)

```yaml
settings:
  content:
    merge: true
content:
  - … (그룹 3개, 항목 7개)
```

- `settings.content.merge: true` — 공식 문서("File formats"): "기본적으로 저장은 필드에 적은 키만 다시 씁니다. 스키마가 파일의 일부만 다룰 때는 `settings.content.merge: true`로 나머지를 유지하세요." 이 사이트 문단의 `fns` 필드처럼 폼에 넣지 않은 키가 저장할 때 사라지지 않도록 켰습니다.
- `media:` 설정은 **없습니다**. 공식 문서는 "미디어가 있는 폴더를 찾아 `input`/`output`을 적으라"고 하는데, 이 저장소에는 이미지 폴더가 없습니다. 없는 폴더를 지어내지 않았습니다.

### 3-2. 컬렉션·파일 목록 (7개 항목)

| 이름 | 종류 | 경로 | 설명 |
|---|---|---|---|
| `books` | file, `list: true` | `data/books.json` | 도서 6권. `status`는 select(`preparing`/`reading`), `languages`는 select 다중 선택(`en`/`ko`), `toc`는 object 목록, `topics`·`refs`는 문자열 목록 |
| `city-of-god-chapters` | file | `data/chapters/city-of-god-book01.json` | 신국론 제1권 본문. `chapters` → `paragraphs` → `footnotes` 3단 중첩 object 목록. `book`·`key`·문단 `id`는 `readonly: true` |
| `authors` | file, `list: true` | `data/authors.json` | 저자 19명. `id`에 패턴 `^[a-z0-9-]+$` |
| `topics` | file, `list: true` | `data/topics.json` | 주제 16개. `id`에 패턴 `^[0-9]+$` |
| `bible-refs` | file, `list: true` | `data/bible-refs.json` | 성경 구절 3개. `occurrences`는 object 목록(`book`/`chapter`/`para`) |
| `city-of-god-en-md` | file, `format: code`, fields 없음 | `books/city-of-god/book-01.en.md` | 영어 원문 원고. 소스 편집기 |
| `city-of-god-ko-md` | file, `format: code`, fields 없음 | `books/city-of-god/book-01.ko.md` | 한국어 번역 원고. 소스 편집기 |

공식 문서 근거:
- "Collections and files": "`path`가 최상위 목록(예: 저자 배열)인 파일은 `list: true`로 설정하세요." — `authors`·`books`·`topics`·`bible-refs`가 여기에 해당합니다.
- "Fields overview": `readonly: true`는 "값을 보여 주되 편집은 막습니다", `pattern`은 저장 전 정규식 검사, `list: true`는 목록 편집, `select`는 `options: {values: [...]}` 또는 `{value, label}` 목록입니다.
- "File formats": `.md`는 fields가 있으면 `yaml-frontmatter`, 없으면 `code`(소스 편집기)입니다. 이 사이트의 .md 파일은 프런트매터가 없고 `[^1]`·`[...]` 표기가 있어, fields를 두지 않고 `format: code`로 그대로 편집하게 했습니다. rich-text 필드를 쓰면 `{{fn:}}`·`[^1]` 같은 표기가 바뀔 위험이 있습니다.
- "Quick start": 로그인은 `app.pagescms.org`에서 GitHub으로 하고, 저장소를 소유한 계정에 **GitHub App을 설치**해야 합니다. (OAuth 로그인만으로는 안 되고, App 설치 승인이 별도로 필요합니다.)
- "Configuration reference": `reference` 필드는 "다른 컬렉션을 가리킨다"고 되어 있어, `file` 종류인 저자 목록을 가리키는 데 쓸 수 있다고 확인되지 않았습니다. 그래서 도서의 `authorId`는 문자열 필드로 두고 설명에 "authors.json의 id와 똑같이 적으라"고 적었습니다. (자동 완성 드롭다운이 없는 대신, 존재하지 않는 연결을 만들지 않았습니다.)

### 3-3. 영어·한국어 분리

- CMS의 `i18n` 기능은 쓰지 않았습니다. 이 사이트는 언어를 `en`/`ko` 별도 필드와 `.en.md`/`.ko.md` 별도 파일로 관리하도록 설계되어 있기 때문입니다. i18n을 켜면 저장 형태가 바뀌어 독서 화면이 읽지 못합니다.
- 문단 `ko`는 `text` 필드입니다. 비워 두면 독서 화면에서 "번역 준비 중"으로 표시됩니다. (`reader.js`는 `if (p.ko)`로 판단하므로 빈 값도 `null`과 똑같이 동작합니다.)
- `en` 필드도 `text`(일반 여러 줄 글)입니다. rich-text가 아니라서 `{{fn:1}}` 표기가 그대로 보존됩니다.

## 4. 로컬 검증 결과 (배포 없이 확인한 것)

| 검사 | 결과 |
|---|---|
| `.pages.yml` YAML 파싱 (PyYAML 6.0.1) | 통과. 최상위 키 `settings`, `content` |
| `.pages.yml`의 모든 `path`가 저장소에 존재하는가 | 통과. 7개 경로 전부 존재, 없는 경로 0건 |
| 모든 필드 이름이 실제 JSON 키와 일치하는가 | 통과. 저자·도서·주제·성경·장·문단·각주·등장 위치·목차 전 단계 일치, 어긋난 필드 0건 |
| 항목 이름 중복 | 없음 (7개 전부 고유) |
| select 선택지가 실제 데이터 값과 일치하는가 | 통과. `status`는 `preparing`/`reading`만, `languages`는 `en`만 사용 중 |
| 각주 표기 `{{fn:N}}`과 각주 배열 일치 | 통과. 서문 0개, 제1장 1·2·3, 제2장 1·2, 제3장 1·2 전부 일치 |
| 기존 파일 변경 여부 | 수정 0건, 삭제 0건 (기존 파일 수정 시간 전부 2026-12-02 11:05~11:17 그대로) |

## 5. 테스트 계획 — 로컬에서 되는 것과 나중에 해야 할 것

사용자가 요청한 8개 테스트 항목에 대한 구분입니다.

| # | 테스트 항목 | 지금(로컬) 확인 가능? | 확인 방법 |
|---|---|---|---|
| 1 | 기존 저자·도서 정보가 CMS에서 정상 표시되는가 | **나중에** (Pages CMS 로그인 후) | `cms-test` 브랜치에서 Pages CMS를 열어 저자 19명·도서 6권이 보이는지 확인 |
| 2 | 도서 정보를 수정하고 저장할 수 있는가 | **나중에** | 소개 문구를 고쳐 저장 → GitHub `cms-test` 브랜치에 커밋이 생기는지 확인 |
| 3 | 영어 원문 Markdown을 수정할 수 있는가 | **나중에** | `book-01.en.md`를 소스 편집기로 고쳐 저장 → 파일 내용이 그대로인지 확인 |
| 4 | 한국어 번역을 입력할 수 있는가 | **나중에** | `book-01.ko.md`에 글 입력, 또는 본문 JSON 문단 `ko` 필드에 번역 입력 후 저장 |
| 5 | 문단 ID가 보존되는가 | 로컬에서 설정으로 확인 | 문단 `id` 필드에 `readonly: true` 적용됨. 단, 저장 후 JSON을 직접 열어 ID가 그대로인지 최종 확인이 필요 (나중에) |
| 6 | 각주 번호와 각주 팝업이 정상 작동하는가 | **나중에** (main 병합 후) | main 병합 뒤 독서 화면에서 각주 버튼 클릭 → 팝업·ESC 닫기·본문 복귀 확인 |
| 7 | 저장 후 기존 독서 화면이 정상 작동하는가 | **나중에** (main 병합 후) | main 병합 뒤 `reader.html?book=city-of-god&ch=1` 열기 |
| 8 | Pages 배포 후 기존 URL·디자인이 유지되는가 | **나중에** (main 병합 후) | `.pages.yml`은 사이트 파일을 건드리지 않으므로, main 병합 뒤 홈페이지·저자·도서 페이지가 그대로인지 확인 |

로컬에서 미리 검증한 것은 설정 파일의 문법·경로·필드 일치뿐입니다. CMS 화면이 실제로 뜨는지, 저장이 커밋되는지는 GitHub 연결이 없어 로컬에서 확인할 수 없으므로, 반드시 테스트 브랜치에서 확인해야 합니다.

## 6. 자동화하지 못한 기능 (솔직한 한계)

1. **새 책의 본문 JSON 폼 편집**: 지금은 신국론 제1권(`data/chapters/city-of-god-book01.json`)만 폼으로 편집할 수 있습니다. 새 책은 `data/chapters/<slug>-book01.json` 파일을 직접 만든 뒤 `.pages.yml`에 항목을 추가해야 합니다. (파일이 존재하지 않는데 설정만 만들 수는 없습니다.)
2. **.md → .json 자동 변환**: 없습니다. 원문 원고와 독서 화면 본문은 따로 넣어 주어야 합니다. 원문 보호를 위해 일부러 자동화하지 않았습니다.
3. **표지·이미지 관리**: 사이트에 이미지 폴더와 `<img>`가 없어 `media` 설정을 넣지 않았습니다. 이미지를 쓰려면 `assets/images/` 같은 폴더를 실제로 만든 뒤 설정을 추가해야 합니다.
4. **검색 색인**: 검색은 신국론 본문만 찾습니다(`app.js`에 파일명이 직접 적혀 있음). 새 책 본문을 검색에 넣으려면 `assets/js/app.js`를 고쳐야 합니다. 사이트 코드 변경이라 관리자 작업이 아닙니다.
5. **새 문단·새 장의 ID 입력**: 문단 `id`와 장 `key`를 `readonly: true`로 잠갔습니다. CMS 폼에서는 새 문단·새 장의 ID를 입력할 수 없을 수 있습니다. 새 문단·새 장은 GitHub에서 JSON을 직접 편집해 추가하는 것을 안내서에 적었습니다. 만약 CMS 안에서 새 ID를 입력할 수 있게 바꾸려면 `.pages.yml`에서 해당 필드의 `readonly: true` 한 줄만 지우면 됩니다. (대신 기존 ID를 실수로 바꿀 위험이 생깁니다. 이 동작은 로그인 후 실제로 확인해야 합니다.)
6. **저자·주제 자동 완성**: 도서의 `authorId`와 `topics`는 문자열 필드입니다. Pages CMS의 `reference` 필드는 다른 "컬렉션"을 가리키는 것으로 문서에 나와 있어, `file` 종류인 저자·주제 목록을 가리키는 데 쓸 수 있다고 확인되지 않았습니다. 그래서 자동 완성 드롭다운 대신 설명 문구로 안내합니다.
7. **삭제 되돌리기**: Pages CMS의 저장은 바로 커밋됩니다. 삭제 실수는 GitHub History에서 되돌려야 합니다.
