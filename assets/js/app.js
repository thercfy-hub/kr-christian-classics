/* KR Christian Classics — shared site script */
(function () {
  "use strict";
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };

  /* Mobile menu */
  var toggle = $("#menuToggle"), nav = $("#mainNav");
  if (toggle && nav) {
    toggle.addEventListener("click", function () {
      var open = nav.classList.toggle("open");
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
  }
  /* Mark current nav item */
  var path = location.pathname.split("/").pop() || "index.html";
  $$("#mainNav a").forEach(function (a) {
    if (a.getAttribute("href") === path) a.setAttribute("aria-current", "page");
  });

  /* Header search -> search.html */
  $$("form[data-search]").forEach(function (f) {
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      var q = f.querySelector("input[type=search]").value.trim();
      location.href = "search.html" + (q ? "?q=" + encodeURIComponent(q) : "");
    });
  });

  function getJSON(url) {
    return fetch(url).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); });
  }
  window.KRCC = { $, $$, getJSON };

  /* ---- Search page ---- */
  if (document.body.dataset.page === "search") {
    var params = new URLSearchParams(location.search);
    var q = (params.get("q") || "").trim();
    var input = $("#searchInput"), out = $("#searchResults"), meta = $("#searchMeta");
    if (input) input.value = q;
    function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]; }); }
    function norm(s) { return String(s || "").toLowerCase(); }
    if (!q) {
      meta.textContent = "검색어를 입력해 주세요.";
      out.innerHTML = '<div class="empty">책 제목, 저자 이름, 주제, 성경 구절, 신학 용어로 검색할 수 있습니다.</div>';
      return;
    }
    meta.textContent = "“" + q + "” 검색 중…";
    /* NOTE (2026-12-06): CCEL 42권의 장 JSON은 총 약 74MB라서 본문 전문 검색용으로
       여기에 바로 올리지 않았습니다. 도서·저자·주제·소개글 검색은 books.json으로 48권
       전부를 찾습니다. 42권 본문 전문 검색을 원하면 가벼운 별도 색인이 필요합니다. */
    Promise.all([
      getJSON("data/books.json"), getJSON("data/authors.json"),
      getJSON("data/topics.json"), getJSON("data/chapters/city-of-god-book01.json"),
      getJSON("data/chapters/mortification-of-sin-book01.json")
    ]).then(function (res) {
      var books = res[0], authors = res[1], topics = res[2], chFiles = [res[3], res[4]];
      var authorById = {}; authors.forEach(function (a) { authorById[a.id] = a; });
      var nq = norm(q), results = [];
      books.forEach(function (b) {
        var a = authorById[b.authorId] || {};
        var hay = [b.title, b.titleKo, a.name, a.nameKo, b.intro, (b.topics || []).join(" "), (b.refs || []).join(" ")].join(" ");
        if (norm(hay).indexOf(nq) !== -1) {
          results.push({ kind: "도서", title: b.title + " (" + b.titleKo + ")", sub: (a.name || "") + " · " + b.year,
            text: b.intro, link: "book.html?slug=" + b.slug });
        }
      });
      authors.forEach(function (a) {
        if (norm(a.name + " " + a.nameKo + " " + a.desc).indexOf(nq) !== -1) {
          results.push({ kind: "저자", title: a.name + " (" + a.nameKo + ", " + a.years + ")", sub: a.desc,
            text: "", link: "author.html?id=" + a.id });
        }
      });
      topics.forEach(function (t) {
        if (norm(t.name).indexOf(nq) !== -1) {
          results.push({ kind: "주제", title: t.name, sub: "주제별 탐색", text: "",
            link: "topic.html?topic=" + encodeURIComponent(t.name) });
        }
      });
      chFiles.forEach(function (ch) {
        ch.chapters.forEach(function (c) {
          c.paragraphs.forEach(function (p) {
            if (norm(p.en).indexOf(nq) !== -1 || (p.refs || []).some(function (r) { return norm(r).indexOf(nq) !== -1; })) {
              results.push({ kind: "본문", title: ch.bookTitle + " — " + c.n + " " + c.title,
                sub: "문단 " + p.id, text: p.en.slice(0, 220) + "…",
                link: "reader.html?book=" + ch.book + "&ch=" + c.key + "#" + p.id });
            }
          });
        });
      });
      meta.textContent = "“" + q + "” — " + results.length + "건";
      if (!results.length) {
        out.innerHTML = '<div class="empty"><p>검색 결과가 없습니다.</p><p class="small">다른 검색어를 입력해 보세요. 현재 검색 대상은 등록된 도서 48권, 저자 23명, 주제 16개와 『신국론』 제1권 발췌 본문, 『신자 안에 있는 죄의 죽임』 전권 본문입니다. CCEL 42권은 제목·저자·주제·소개글로 검색할 수 있습니다.</p></div>';
        return;
      }
      out.innerHTML = results.map(function (r) {
        return '<article class="search-result"><span class="badge">' + esc(r.kind) + '</span>' +
          '<h3><a href="' + esc(r.link) + '">' + esc(r.title) + '</a></h3>' +
          '<p class="meta">' + esc(r.sub) + '</p>' + (r.text ? '<p>' + esc(r.text) + '</p>' : '') + '</article>';
      }).join("");
    }).catch(function () {
      meta.textContent = "검색 데이터를 불러오지 못했습니다.";
      out.innerHTML = '<div class="empty">데이터 파일을 불러오는 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.</div>';
    });
  }

  /* ---- Generic list rendering for index/authors/books/topics/bible pages ---- */
  function coverHTML(b, authorName) {
    return '<div class="cover" role="img" aria-label="' + b.title + ' 표지 (텍스트 표지)">' +
      '<div class="ct">' + b.title + '</div><div class="rule"></div>' +
      '<div class="ca">' + authorName + '</div></div>';
  }
  window.KRCC.coverHTML = coverHTML;
})();
