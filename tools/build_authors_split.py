#!/usr/bin/env python3
"""authors.html에서 책이 없는 저자 10명을 '준비 중 저자' 섹션으로 분리한다.
- 메인 목록: 책이 있는 저자 13명만 남긴다. 필터 버튼 '전체'를 13명으로 고친다.
- 준비 중 섹션: 책 0권 저자 10명(luther, hodge, kuyper, berkhof, boston, baxter,
  bunyan, spurgeon, wesley, rutherford)을 별도 섹션으로 옮긴다.
- 메인 목록 저자마다 meta 줄에 '등록 N권'을 붙인다(권수 표시).
사용: python3 build_authors_split.py (kr-christian-classics 폴더에서)
"""
import json, re, sys

ZERO_BOOK = {"luther", "hodge", "kuyper", "berkhof", "boston", "baxter",
             "bunyan", "spurgeon", "wesley", "rutherford"}

books = json.load(open("data/books.json", encoding="utf-8"))
counts = {}
for b in books:
    counts[b["authorId"]] = counts.get(b["authorId"], 0) + 1

html = open("authors.html", encoding="utf-8").read()

# Extract all author blocks
blocks = re.findall(r'<article class="author-block"[^>]*>.*?</article>', html, re.S)
if len(blocks) != 23:
    print("ERROR: expected 23 author blocks, found", len(blocks), file=sys.stderr)
    sys.exit(1)

main_blocks, prep_blocks = [], []
for blk in blocks:
    m = re.search(r'id="author-([a-z-]+)"', blk)
    aid = m.group(1)
    if aid in ZERO_BOOK:
        prep_blocks.append(blk)
    else:
        # add book count to the meta line: <p class="meta">YEAR</p> -> <p class="meta">YEAR · 등록 N권</p>
        n = counts.get(aid, 0)
        blk2 = re.sub(r'(<p class="meta">)([^<]*)(</p>)',
                      lambda mm: mm.group(1) + mm.group(2) + " · 등록 " + str(n) + "권" + mm.group(3),
                      blk, count=1)
        main_blocks.append(blk2)

if len(prep_blocks) != 10:
    print("ERROR: expected 10 zero-book authors, found", len(prep_blocks), file=sys.stderr)
    sys.exit(1)
if len(main_blocks) != 13:
    print("ERROR: expected 13 authors with books, found", len(main_blocks), file=sys.stderr)
    sys.exit(1)

# Rebuild the authorList div content
pat = re.compile(r'(<div id="authorList">).*?(</div></section>)', re.S)
new_list = "\\1\n" + "\n".join(main_blocks) + "\n</div>\n</section>\n<section class=\"block\"><div class=\"section-head\"><h2>준비 중 저자 (10명)</h2></div>\n<p class=\"muted\">아직 등록된 저작이 없는 저자입니다. 저작이 준비되는 대로 추가합니다.</p>\n<div id=\"authorListPreparing\">\n" + "\n".join(prep_blocks) + "\n</div>\\2"
html2, n = pat.subn(new_list, html, count=1)
if n != 1:
    print("ERROR: authorList not found", file=sys.stderr)
    sys.exit(1)
html = html2

# Update intro + filter buttons
html = html.replace(
    '<p class="muted">저자 23명의 소개와 등록된 저작 목록입니다. 각 작가의 글은 주석 먼저, 그다음 신학 글 순서로 나옵니다.</p>',
    '<p class="muted">저자 23명의 소개와 등록된 저작 목록입니다. 책이 있는 저자 13명은 아래에, 아직 등록된 저작이 없는 저자 10명은 하단 “준비 중 저자”에 따로 모았습니다. 각 작가의 글은 주석 먼저, 그다음 신학 글 순서로 나옵니다.</p>')
html = html.replace(
    '<button type="button" class="tool-btn" data-afilter="all" aria-pressed="true">전체 (23명)</button>',
    '<button type="button" class="tool-btn" data-afilter="all" aria-pressed="true">전체 (13명)</button>')

open("authors.html", "w", encoding="utf-8").write(html)
print("authors.html split: main 13, preparing 10")
