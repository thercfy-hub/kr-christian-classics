#!/usr/bin/env python3
"""books.html의 도서 카드 48개를 books.json 기준으로 재생성한다.
- 설명(intro)은 books.json과 동기화 (90자 넘으면 90자 + …)
- 배지는 열람 상태 기준: 전권=열람 가능, 발췌=일부 열람 가능, 준비 중=준비 중
- 표지에 저자별 색상 클래스(cover--<authorId>) 추가
- 열람 가능 책에 "바로 읽기" 버튼 + 범위(예: 서문+14장 전권) 추가
- 카드 순서·필터 data 속성·정적 HTML 구조는 유지
사용: python3 build_books_cards.py (kr-christian-classics 폴더에서)
"""
import json, re, sys

ROOT = "."
books = json.load(open(ROOT + "/data/books.json", encoding="utf-8"))
authors = {a["id"]: a for a in json.load(open(ROOT + "/data/authors.json", encoding="utf-8"))}
html_path = ROOT + "/books.html"
html = open(html_path, encoding="utf-8").read()

KIND_LABEL = {"commentary": "주석", "theology": "신학 글"}

def status_of(b):
    if b["status"] != "reading":
        return "preparing"
    toc = b.get("toc") or []
    if any(not ch.get("ready", True) for ch in toc):
        return "partial"
    return "full"

def badge(b):
    s = status_of(b)
    if s == "full":
        return '<span class="badge ready">열람 가능</span>'
    if s == "partial":
        return '<span class="badge ready">일부 열람 가능</span>'
    return '<span class="badge">준비 중</span>'

def read_range(b):
    if b["status"] != "reading":
        return ""
    toc = b.get("toc") or []
    if not toc:
        return ""
    # n은 이미 한글 표지(서문·제1장·표제·색인). 본문 장만 골라 범위를 만든다.
    def content_chapters(lst):
        return [ch for ch in lst if ch["n"] == "서문" or str(ch["n"]).startswith("제")]
    ready = [ch for ch in toc if ch.get("ready", True)]
    full = len(ready) == len(toc)
    content = content_chapters(toc if full else ready)
    if not content:
        return "전권" if full else "발췌"
    first, last = content[0]["n"], content[-1]["n"]
    if full:
        return (first + " 전권") if first == last else (first + "–" + last + " 전권")
    return (first + " 발췌") if first == last else (first + "–" + last + " 발췌")

def esc(s):
    return str(s).replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")

def card_html(b):
    a = authors.get(b["authorId"], {})
    intro = b.get("intro", "")
    d = intro[:90] + "…" if len(intro) > 90 else intro
    topics = ",".join(b.get("topics") or [])
    status = status_of(b)
    data_status = "reading" if b["status"] == "reading" else "preparing"
    range_txt = read_range(b)
    read_btn = ""
    if b["status"] == "reading":
        read_btn = ('<p><a class="btn" href="reader.html?book=' + esc(b["slug"]) +
                    '&amp;ch=preface">바로 읽기 →</a> <span class="small muted">' + esc(range_txt) + '</span></p>')
    kind = KIND_LABEL.get(b.get("kind", "theology"), "신학 글")
    return ('<article class="card" data-author="' + esc(b["authorId"]) + '" data-status="' + data_status +
            '" data-kind="' + esc(b.get("kind", "theology")) + '" data-topics="' + esc(topics) + '">' +
            '<div class="cover cover--' + esc(b["authorId"]) + '" role="img" aria-label="' + esc(b["title"]) + ' 표지 (텍스트 표지)">' +
            '<div class="ct">' + esc(b["title"]) + '</div><div class="rule"></div>' +
            '<div class="ca">' + esc(a.get("name", "")) + '</div></div>' +
            badge(b) + ' <span class="badge">' + kind + '</span>' +
            '<h3><a href="book.html?slug=' + esc(b["slug"]) + '">' + esc(b["title"]) + '</a></h3>' +
            '<p class="meta"><a href="authors.html#author-' + esc(b["authorId"]) + '">' + esc(a.get("name", "")) + '</a> · ' + esc(b.get("year", "")) + '</p>' +
            '<p>' + esc(d) + '</p>' + read_btn +
            '<p><a href="book.html?slug=' + esc(b["slug"]) + '">자세히 보기 →</a></p></article>')

# Replace the whole grid at once (per-card regex swallowed cards for multi-book authors).
grid_pat = re.compile(r'(<div class="grid" id="bookList">).*?(</div><div id="bookEmpty">)', re.S)
new_grid = "\\1" + "".join(card_html(b) for b in books) + "\\2"
html2, n = grid_pat.subn(new_grid, html, count=1)
if n != 1:
    print("ERROR: bookList grid not found", file=sys.stderr)
    sys.exit(1)
html = html2
open(html_path, "w", encoding="utf-8").write(html)
print("rebuilt grid with", len(books), "cards in", html_path)
