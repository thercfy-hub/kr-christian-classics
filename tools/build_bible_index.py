#!/usr/bin/env python3
"""성경 구절로 주석 찾기 색인 생성기.

도서관에 있는 주석 10권이 실제로 다루는 성경 장(章)을 장 JSON에서 직접 확인해
data/bible-index.json으로 만든다. 장(key)은 파일에서 검증한다.

검증 근거 (2026-12-10 직접 확인):
- 라일 마태복음 강해: 장 JSON 제목이 'Matthew N' — 단, Matthew 14는 원본(CCEL)에 없음.
  key 14의 제목이 Matthew 15라서, 마태복음 15~28장은 key 14~27이다.
- 맨턴 1권: key 5 주기도문(마 6:9-13), key 6 시험(마 4:1-11), key 7 변화산(마 17:1-8),
  key 8 골로새서 1장 설교('In whom we have redemption...' 골 1:14부터).
- 맨턴 2권: key 4 첫 강론 본문 마 9:13('I will have mercy, and not sacrifice').
- 맨턴 3권: key 3 데살로니가후서 2장 설교 18편, key 4 이사야 53장 강해.
- 맨턴 4권: key 3 야고보서 주석 전권. 맨턴 5권: key 3·4 유다서 주석/강해,
  key 5 'Meat Out of the Eater' 본문 슼 14:9 (사사기 14:14이 아님 — 본문 직접 확인).
- 맨턴 6·7·8권: key 3 시편 119편 설교. 설교 제목으로 확인한 범위:
  6권 I(시 119:1)~LII(시 119:46), 7권 LIII(시 119:47)~CIII(시 119:98),
  8권 CIV(시 119:98)~CLVIII(시 119:141). 시 119:142-176은 도서관에 없음.
- 맨턴 20권: key 3 'Sermons on Several Texts' — 설교 표제에서 직접 추출:
  빌 3:7-14,17-21 / 빌 1:21 / 살후 1:4-12 / 마 22:14 / 막 7:37 / 고후 4:17 /
  요일 2:12-14 / 요일 3:1-4.
- 거널: 엡 6:10-20 전신갑주 강해 전권 (1부·2부).
- 오웬: 롬 8:13을 본문으로 한 전권 (제1장 표제 직접 확인).
"""
import json
import os

LIB = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def load(rel):
    with open(os.path.join(LIB, rel), encoding="utf-8") as f:
        return json.load(f)


def chapter_keys(slug):
    """장 JSON 파일명 규칙: <slug>-book01.json (거널은 book01/book02)."""
    if slug == "christian-in-complete-armour":
        return None
    d = load(f"data/chapters/{slug}-book01.json")
    return {c["key"]: c for c in d["chapters"]}


books = {b["slug"]: b for b in load("data/books.json")}

# (성경 책, 장, slug, chapter key, 표시 이름, 비고)
ENTRIES = []
RYLE = "expository-thoughts-on-matthew"


def ryle_map():
    """라일 마태복음 강해: 제목 'Matthew N'에서 key를 역으로 찾는다. 14장 없음."""
    d = load(f"data/chapters/{RYLE}-book01.json")
    by_title = {}
    for c in d["chapters"]:
        t = (c.get("title") or "").strip()
        if t.startswith("Matthew "):
            by_title[int(t.split()[1])] = c["key"]
    assert 14 not in by_title, "Matthew 14가 생겼으면 매핑을 다시 확인할 것"
    assert by_title[1] == "1" and by_title[28] == "27", by_title
    return by_title


ryle = ryle_map()
for n in range(1, 29):
    if n == 14:
        continue
    ENTRIES.append(("Matthew", n, RYLE, ryle[n], "라일 『마태복음 강해』", f"마태복음 {n}장 강해"))

MANTON = [
    # (slug, key, label, note, [(book, chapter), ...])
    ("manton-works-vol-1", "5", "맨턴 전집 제1권", "주기도문 강해 (마 6:9-13)", [("Matthew", 6)]),
    ("manton-works-vol-1", "6", "맨턴 전집 제1권", "시험 설교 (마 4:1-11)", [("Matthew", 4)]),
    ("manton-works-vol-1", "7", "맨턴 전집 제1권", "변화산 설교 (마 17:1-8)", [("Matthew", 17)]),
    ("manton-works-vol-1", "8", "맨턴 전집 제1권", "그리스도의 영원한 존재 (골 1:14-16)", [("Colossians", 1)]),
    ("manton-works-vol-2", "4", "맨턴 전집 제2권", "자비 강론 포함 (마 9:13)", [("Matthew", 9)]),
    ("manton-works-vol-3", "3", "맨턴 전집 제3권", "데살로니가후서 2장 설교 18편", [("2 Thessalonians", 2)]),
    ("manton-works-vol-3", "4", "맨턴 전집 제3권", "이사야 53장 강해", [("Isaiah", 53)]),
    ("manton-works-vol-5", "5", "맨턴 전집 제5권", "스가랴 14:9 설교", [("Zechariah", 14)]),
    ("manton-works-vol-20", "3", "맨턴 전집 제20권", "마 22:14 설교", [("Matthew", 22)]),
    ("manton-works-vol-20", "3", "맨턴 전집 제20권", "막 7:37 설교", [("Mark", 7)]),
    ("manton-works-vol-20", "3", "맨턴 전집 제20권", "고후 4:17 설교", [("2 Corinthians", 4)]),
    ("manton-works-vol-20", "3", "맨턴 전집 제20권", "빌 1:21 설교", [("Philippians", 1)]),
    ("manton-works-vol-20", "3", "맨턴 전집 제20권", "빌 3:7-14, 17-21 설교", [("Philippians", 3)]),
    ("manton-works-vol-20", "3", "맨턴 전집 제20권", "살후 1:4-12 설교", [("2 Thessalonians", 1)]),
    ("manton-works-vol-20", "3", "맨턴 전집 제20권", "요일 2:12-14 설교", [("1 John", 2)]),
    ("manton-works-vol-20", "3", "맨턴 전집 제20권", "요일 3:1-4 설교", [("1 John", 3)]),
]
for slug, key, label, note, refs in MANTON:
    for book, ch in refs:
        ENTRIES.append((book, ch, slug, key, label, note))

for ch in range(1, 6):
    ENTRIES.append(("James", ch, "manton-works-vol-4", "3", "맨턴 전집 제4권", "야고보서 주석 전권"))
for key, note in (("3", "유다서 주석"), ("4", "유다서 강해")):
    ENTRIES.append(("Jude", 1, "manton-works-vol-5", key, "맨턴 전집 제5권", note))

PS119 = [
    ("manton-works-vol-6", "시편 119:1-46 설교"),
    ("manton-works-vol-7", "시편 119:47-98 설교"),
    ("manton-works-vol-8", "시편 119:98-141 설교"),
]
for slug, note in PS119:
    ENTRIES.append(("Psalms", 119, slug, "3", "맨턴 전집 제" + slug[-1] + "권", note))

ENTRIES.append(("Ephesians", 6, "christian-in-complete-armour", "1", "거널 『완전 무장한 그리스도인』 1부", "엡 6:10-20 전신갑주 강해"))
ENTRIES.append(("Ephesians", 6, "christian-in-complete-armour", "2", "거널 『완전 무장한 그리스도인』 2부", "엡 6:10-20 전신갑주 강해"))
ENTRIES.append(("Romans", 8, "mortification-of-sin", "1", "오웬 『신자 안에 있는 죄의 죽임』", "롬 8:13을 본문으로 한 전권"))

# 검증: 모든 slug·key가 실제 파일에 존재하는지
key_cache = {}
for book, ch, slug, key, label, note in ENTRIES:
    assert slug in books, slug
    assert books[slug].get("status") == "reading", slug
    if slug == "christian-in-complete-armour":
        fn = f"data/chapters/christian-in-complete-armour-book0{key}.json"
        d = load(fn)
        assert any(c["key"] == key for c in d["chapters"]), (slug, key)
    else:
        if slug not in key_cache:
            key_cache[slug] = chapter_keys(slug)
        assert key in key_cache[slug], (slug, key)

KO = {
    "Psalms": "시편", "Isaiah": "이사야", "Zechariah": "스가랴",
    "Matthew": "마태복음", "Mark": "마가복음", "Romans": "로마서",
    "2 Corinthians": "고린도후서", "Ephesians": "에베소서",
    "Philippians": "빌립보서", "Colossians": "골로새서",
    "2 Thessalonians": "데살로니가후서", "James": "야고보서",
    "1 John": "요한1서", "Jude": "유다서",
}
ORDER = ["Psalms", "Isaiah", "Zechariah", "Matthew", "Mark", "Romans",
         "2 Corinthians", "Ephesians", "Philippians", "Colossians",
         "2 Thessalonians", "James", "1 John", "Jude"]
TESTAMENT = {"Psalms": "OT", "Isaiah": "OT", "Zechariah": "OT"}

grouped = {}
for book, ch, slug, key, label, note in ENTRIES:
    grouped.setdefault(book, {}).setdefault(ch, []).append(
        {"slug": slug, "ch": key, "label": label, "note": note})

out = {"generated": "2026-12-10",
       "note": "도서관 주석 10권이 다루는 성경 장. 마태복음 14장은 원본(CCEL)에 강해가 없어 색인에서 빠짐.",
       "books": []}
for book in ORDER:
    if book not in grouped:
        continue
    out["books"].append({
        "bookEn": book, "bookKo": KO[book],
        "testament": TESTAMENT.get(book, "NT"),
        "chapters": [{"n": n, "items": grouped[book][n]}
                     for n in sorted(grouped[book])],
    })
# 마태복음 14장 빠짐을 명시
for b in out["books"]:
    if b["bookEn"] == "Matthew":
        b["chapters"].append({"n": 14, "missing": True,
                              "note": "원본(CCEL)에 마태복음 14장 강해가 없어요"})
        b["chapters"].sort(key=lambda c: c["n"])

with open(os.path.join(LIB, "data/bible-index.json"), "w", encoding="utf-8") as f:
    json.dump(out, f, ensure_ascii=False, indent=1)
    f.write("\n")

n_ch = sum(len(b["chapters"]) for b in out["books"])
n_links = sum(len(c["items"]) for b in out["books"] for c in b["chapters"] if "items" in c)
print(f"books={len(out['books'])} chapters={n_ch} links={n_links}")
