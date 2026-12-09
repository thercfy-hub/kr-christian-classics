#!/usr/bin/env python3
"""sitemap.xml을 실제 데이터(48권·23명·16개 주제)에 맞게 재생성한다.
정적 페이지 10개 + 저자 23명 + 도서 48권 + 주제 16개 + 열람 가능 도서 44권의 리더 서문 링크 = 141개 URL.
사용: python3 build_sitemap.py (kr-christian-classics 폴더에서)
"""
import json
from urllib.parse import quote

BASE = "https://thercfy-hub.github.io/kr-christian-classics/"
STATIC = ["index.html", "authors.html", "books.html", "topics.html", "bible.html",
          "about.html", "search.html", "privacy.html", "copyright.html", "contact.html"]
books = json.load(open("data/books.json", encoding="utf-8"))
authors = json.load(open("data/authors.json", encoding="utf-8"))
topics = json.load(open("data/topics.json", encoding="utf-8"))

urls = []
for p in STATIC:
    urls.append(BASE + p)
for a in authors:
    urls.append(BASE + "author.html?id=" + a["id"])
for b in books:
    urls.append(BASE + "book.html?slug=" + b["slug"])
for t in topics:
    urls.append(BASE + "topic.html?topic=" + quote(t["name"], safe=""))
for b in books:
    if b["status"] == "reading":
        urls.append(BASE + "reader.html?book=" + b["slug"] + "&ch=preface")

out = ['<?xml version="1.0" encoding="UTF-8"?>',
       '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
for u in urls:
    out.append("  <url><loc>" + u.replace("&", "&amp;") + "</loc></url>")
out.append("</urlset>")
open("sitemap.xml", "w", encoding="utf-8").write("\n".join(out) + "\n")
print("sitemap:", len(urls), "URLs (static", len(STATIC), "+ authors", len(authors),
      "+ books", len(books), "+ topics", len(topics),
      "+ reader", sum(1 for b in books if b["status"] == "reading"), ")")
