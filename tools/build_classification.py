#!/usr/bin/env python3
"""642권 분류 데이터 정비: 주제(topics) 보완 + 성경책(bibleBooks)·시대(era)·종류(genre) 부여.

기준
- bibleBooks: data/bible-index.json(성경 장·절 주석 색인)에 그 책이 연결된 성경책.
  색인에 없는 책은 빈 배열(주석이 아니거나 전권 서론·주석론 등).
- era: 저자 생몰/활동 시기. 단 샤프 편집 교부 전집(ANF·NPNF)은 내용이 교부 저작이라
  편집자(19세기)가 아니라 교부 시대로 분류한다.
    fathers     교부 시대 (~600년)        어거스틴, 샤프 교부 전집
    reformation 종교개혁 시대 (1500년대)  루터, 칼빈
    puritan     청교도·17세기             오웬·백스터·번연·매튜 헨리 등 (보스턴 포함)
    revival     18세기·부흥 시대          에드워즈·웨슬리·휫필드·길
    modern      19세기 이후·근대          스펄전·샤프(교회사 등)·JFB·반스 등
- genre: kind=commentary면 주석. 제목에 설교가 명시된 신학 글은 설교, 나머지는 신학 글.
  (크리소스톰 강해처럼 성경책 강해인 책은 kind가 commentary라 주석으로 남는다.)
- topics: 기존 16개에 교회역사·교부신학·조직신학을 더하고, 기본값으로 붙은
  신론/기도와 경건 중 명백히 어긋나는 것만 아래 표로 고친다.
  성경론은 성경 자체·해석을 다룬 책에만 남긴다(아래 KEEP_BIBLE_DOCTRINE).
  주석·강해에 기본값으로 붙어 있던 성경론은 제거한다 — 그대로 두면 주제별
  성경론이 379권(전체의 59%)이 되어 분류 구실을 못 한다(2026-12-16 감사).
  그 결과 주석 중 332권은 주제가 비지만, 성경책·종류 분류로 찾을 수 있고
  도서 상세에서는 관련 주제 대신 대상 성경책이 표시된다.
"""
import json
import re
import collections
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"

NEW_TOPICS = ["교회역사", "교부신학", "조직신학"]

ERA_BY_AUTHOR = {
    "augustine": "fathers",
    "luther": "reformation", "calvin": "reformation",
    "owen": "puritan", "watson": "puritan", "boston": "puritan",
    "baxter": "puritan", "bunyan": "puritan", "rutherford": "puritan",
    "flavel": "puritan", "gurnall": "puritan", "manton": "puritan",
    "charnock": "puritan", "matthew-henry": "puritan",
    "edwards": "revival", "wesley": "revival", "whitefield": "revival",
    "gill": "revival",
    "hodge": "modern", "bavinck": "modern", "kuyper": "modern",
    "berkhof": "modern", "spurgeon": "modern", "pink": "modern",
    "ryle": "modern", "murray": "modern", "boyce": "modern",
    "edersheim": "modern", "schaff": "modern", "barnes": "modern",
    "jamieson": "modern", "fausset": "modern", "brown": "modern",
}
# 샤프 편집 교부 전집: 내용이 교부 저작이므로 교부 시대
FATHERS_PREFIX = ("schaff-anf", "schaff-npnf", "schaff-ante-nicene")

# 주제 교체(기존 주제를 버리고 이 목록으로) — 기본값 오분류 수정
TOPIC_REPLACE = {
    "augustine-city-of-god-korean": ["하나님의 섭리", "교회론", "종말론", "인간론"],
    "augustine-handbook-on-faith-hope-and-love-enchiridion": ["구원론", "기도와 경건"],
    "augustine-on-christian-doctrine-in-four-books-de-doctrina": ["성경론"],
    "berkhof-introduction-to-the-new-testament": ["성경론"],
    "boston-the-crook-in-the-lot": ["하나님의 섭리", "기도와 경건"],
    "baxter-the-reformed-pastor": ["교회론", "청교도 신앙"],
    "baxter-the-saints-everlasting-rest": ["종말론", "기도와 경건"],
    "luther-ninety-five-theses": ["종교개혁", "교회론"],
    "luther-open-letter-on-translating": ["성경론", "종교개혁"],
    "luther-smalcald-articles": ["종교개혁", "교회론"],
    "luther-table-talk": ["종교개혁", "기도와 경건"],
    "luther-preface-to-the-letter-of-st-paul-to-the-romans": ["성경론", "구원론"],
    "luther-treatise-on-good-works": ["칭의와 성화", "종교개혁"],
    "owen-a-brief-instruction-in-the-worship-of-god": ["교회론"],
    "owen-a-discourse-concerning-liturgies-and-their-imposition": ["교회론"],
    "owen-of-schism": ["교회론"],
    "owen-of-temptation": ["칭의와 성화", "기도와 경건"],
    "owen-sacramental-discourses": ["교회론", "기도와 경건"],
    "owen-the-duty-of-pastors-and-people-distinguished": ["교회론"],
    "owen-two-short-catechisms": ["교회론"],
    "owen-the-doctrine-of-the-saints-perseverance-explained-and": ["구원론", "예정론"],
    "owen-the-nature-and-causes-of-apostasy-from-the-gospel": ["구원론"],
    "owen-a-display-of-arminianism": ["예정론", "구원론"],
    "edwards-select-sermons": ["구원론", "기도와 경건"],
    "kuyper-to-be-near-unto-god": ["기도와 경건"],
    "spurgeon-commenting-and-commentaries": ["성경론"],
    "watson-the-ten-commandments": ["칭의와 성화", "기도와 경건"],
    "wesley-a-plain-account-of-christian-perfection": ["칭의와 성화"],
}
# 주제 추가(기존 유지 + 덧붙임)
TOPIC_ADD = {
    "augustine-confessions-and-enchiridion": ["기도와 경건", "인간론"],
    "augustine-npnf1-01-the-confessions-and-letters-of-st-augustine": ["기도와 경건", "인간론"],
    "augustine-npnf1-04-the-writings-against-the-manichaeans-and": ["교회론"],
    "augustine-npnf1-05-st-augustine-anti-pelagian-writings": ["구원론", "인간론"],
    "luther-large-catechism": ["종교개혁"],
    "luther-concerning-christian-liberty": ["칭의와 성화"],
    "kuyper-calvinism-six-stone-lectures": ["종교개혁"],
    "hodge-what-is-darwinism": ["인간론"],
    "edersheim-the-temple-its-ministry-and-services": ["교회론"],
    "flavel-life-of-john-flavel": ["교회역사"],
    "life-of-john-flavel": ["교회역사"],
}
# 성경론 주제를 유지할 책: 성경 자체·번역·해석·주석사를 다룬 책만
KEEP_BIBLE_DOCTRINE = {
    "divine-inspiration-of-the-bible", "why-four-gospels",
    "augustine-on-christian-doctrine-in-four-books-de-doctrina",
    "luther-open-letter-on-translating",
    "luther-preface-to-the-letter-of-st-paul-to-the-romans",
    "berkhof-introduction-to-the-new-testament",
    "schaff-a-dictionary-of-the-bible", "institutes",
    "spurgeon-commenting-and-commentaries", "jfb-introduction",
}
# bible-index에 연결이 빠져 있어 제목·목차로 확인해 수동으로 더하는 대상 성경책
# (크리소스톰 제13권은 제목에 빌립보·골로새·데살로니가·디도·빌레몬 강해가 명시됨.
#  반스 신약 주석 목차의 "요한일서" 표기를 색인이 못 잡음)
MANUAL_BIBLE_ADD = {
    "schaff-npnf1-13-saint-chrysostom-homilies-on-galatians": [
        "빌립보서", "골로새서", "데살로니가전서", "데살로니가후서", "디도서", "빌레몬서"],
    "barnes-new-testament-notes": ["요한1서"],
}
SYSTEMATIC_PREFIX = (
    "hodge-systematic-theology", "berkhof-systematic-theology",
    "berkhof-summary-of-christian-doctrine", "boyce-abstract-of-systematic-theology",
    "reformed-dogmatics", "body-of-divinity", "institutes",
)


def main():
    books = json.loads((DATA / "books.json").read_text(encoding="utf-8"))
    topics = json.loads((DATA / "topics.json").read_text(encoding="utf-8"))
    bible_index = json.loads((DATA / "bible-index.json").read_text(encoding="utf-8"))

    # topics.json에 새 주제 추가(기존 id 유지)
    names = [t["name"] for t in topics]
    next_id = max(int(t["id"]) for t in topics) + 1
    for name in NEW_TOPICS:
        if name not in names:
            topics.append({"id": str(next_id), "name": name})
            next_id += 1
    valid_topics = {t["name"] for t in topics}

    # bibleBooks: 성경책 순서대로
    order = [b["bookKo"] for b in bible_index["books"]]
    slug_bible = collections.defaultdict(set)
    for bk in bible_index["books"]:
        for ch in bk["chapters"]:
            for it in ch["items"]:
                slug_bible[it["slug"]].add(bk["bookKo"])

    for b in books:
        slug = b["slug"]
        bible_set = set(slug_bible.get(slug, ())) | set(MANUAL_BIBLE_ADD.get(slug, ()))
        b["bibleBooks"] = [x for x in order if x in bible_set]
        b["era"] = ("fathers" if slug.startswith(FATHERS_PREFIX)
                    else ERA_BY_AUTHOR[b["authorId"]])
        if b["kind"] == "commentary":
            b["genre"] = "commentary"
        elif re.search(r"설교|sermon", b["titleKo"] + " " + b["title"], re.I) \
                and not slug.startswith("bunyan-miscellaneous"):
            b["genre"] = "sermon"
        else:
            b["genre"] = "theology"

        t = list(TOPIC_REPLACE.get(slug, b.get("topics") or []))
        for extra in TOPIC_ADD.get(slug, []):
            if extra not in t:
                t.append(extra)
        if b["era"] == "fathers" and "교부신학" not in t:
            t.append("교부신학")
        if slug.startswith(("schaff-history-of-the-christian-church",
                            "schaff-creeds-of-christendom",
                            "schaff-new-schaff-herzog-encyclopedia",
                            "schaff-herzog-encyclopedia",
                            "edersheim-")) and "교회역사" not in t:
            t.append("교회역사")
        if slug.startswith(SYSTEMATIC_PREFIX) and "조직신학" not in t:
            t.append("조직신학")
        if slug not in KEEP_BIBLE_DOCTRINE:
            t = [x for x in t if x != "성경론"]
        # 중복 제거(순서 유지), 빈 값 제거
        seen, dedup = set(), []
        for x in t:
            if x and x not in seen:
                seen.add(x)
                dedup.append(x)
        b["topics"] = dedup

    # 검증
    assert len(books) == 642, len(books)
    for b in books:
        # 주제가 비는 책(주석 332권)은 성경책·종류 분류로 찾는다
        assert b["topics"] or b["bibleBooks"], b["slug"]
        assert all(x in valid_topics for x in b["topics"]), (b["slug"], b["topics"])
        assert b["era"] in {"fathers", "reformation", "puritan", "revival", "modern"}
        assert b["genre"] in {"commentary", "sermon", "theology"}
        assert all(x in order for x in b["bibleBooks"])

    (DATA / "books.json").write_text(
        json.dumps(books, ensure_ascii=False, indent=1), encoding="utf-8")
    (DATA / "topics.json").write_text(
        json.dumps(topics, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    print("books", len(books))
    print("era", dict(collections.Counter(b["era"] for b in books)))
    print("genre", dict(collections.Counter(b["genre"] for b in books)))
    print("bibleBooks 있는 책", sum(1 for b in books if b["bibleBooks"]),
          "/ 없는 책", sum(1 for b in books if not b["bibleBooks"]))
    tc = collections.Counter(x for b in books for x in b["topics"])
    print("topics", len(tc))
    for k, v in tc.most_common():
        print(" ", k, v)
    bc = collections.Counter(x for b in books for x in b["bibleBooks"])
    print("bible book counts (66권 전부 등장:", len(bc), ")")
    for x in order:
        print(" ", x, bc[x])


if __name__ == "__main__":
    main()
