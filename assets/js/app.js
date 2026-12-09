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
  /* ---- 열람 상태 (전 사이트 공통 기준) ----
     열람 가능 = 본문(영문 또는 한국어 중 1개 이상) 전권이 리더에서 열리는 책
     일부 열람 가능 = 발췌만 있는 책 (목차 중 ready가 아닌 장이 있음)
     준비 중 = 본문이 없는 책 (status가 preparing) */
  function statusOf(b) {
    if (!b || b.status !== "reading") return "preparing";
    var toc = b.toc || [];
    if (toc.length && toc.some(function (t) { return !t.ready; })) return "partial";
    return "full";
  }
  function statusLabel(b) {
    var s = statusOf(b);
    return s === "full" ? "열람 가능" : s === "partial" ? "일부 열람 가능" : "준비 중";
  }
  function statusBadge(b) {
    var s = statusOf(b);
    if (s === "full") return '<span class="badge ready">열람 가능</span>';
    if (s === "partial") return '<span class="badge ready">일부 열람 가능</span>';
    return '<span class="badge prep">준비 중</span>';
  }
  /* 읽을 수 있는 범위: 전권이면 "전권 · N장", 발췌면 "서문–제3장 발췌" */
  function readRange(b) {
    if (!b || b.status !== "reading") return "";
    var toc = b.toc || [];
    if (!toc.length) return "";
    /* n은 이미 한글 표지(서문·제1장·표제·색인). 본문 장만 골라 범위를 만든다. */
    function contentChapters(list) {
      return list.filter(function (c) { return c.n === "서문" || String(c.n).indexOf("제") === 0; });
    }
    var ready = toc.filter(function (t) { return t.ready; });
    var full = ready.length === toc.length;
    var content = contentChapters(full ? toc : ready);
    if (!content.length) return full ? "전권" : "발췌";
    var first = content[0].n, last = content[content.length - 1].n;
    if (full) return first === last ? first + " 전권" : first + "–" + last + " 전권";
    return first === last ? first + " 발췌" : first + "–" + last + " 발췌";
  }
  window.KRCC = { $, $$, getJSON, statusOf: statusOf, statusLabel: statusLabel, statusBadge: statusBadge, readRange: readRange };

  /* ---- Header search scope notice + autocomplete (all pages) ----
     검색 범위 안내를 헤더 검색창 아래에 보이게 넣고, 입력 시 자동완성을 보여준다. */
  var SEARCH_SCOPE = "본문 검색은 신국론 발췌와 오웬 전권 2권에서만 가능합니다. 나머지 46권은 제목·저자·주제·소개글로 검색됩니다.";
  var SEARCH_SYNONYMS = {
    "신국": ["city of god"], "신국론": ["city of god"],
    "city of god": ["신국론", "신국"],
    "죄의 죽임": ["mortification"], "mortification": ["죄의 죽임"],
    "기도의 학교": ["school of prayer"], "school of prayer": ["기도의 학교"]
  };
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]; }); }
  function norm(s) { return String(s || "").toLowerCase(); }
  function stripBookQuotes(s) {
    /* 저자 소개문의 『...』 책 제목을 검색 색인에서 뺀다. 소개문에만 언급된
       등록되지 않은 책(예: 고백록)이 검색 결과인 것처럼 보이는 것을 막는다. */
    return String(s || "").replace(/『[^』]*』/g, "");
  }
  function highlightTerms(text, terms) {
    var e = esc(text);
    terms.forEach(function (t) {
      if (!t) return;
      var re = new RegExp("(" + String(t).replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ")", "gi");
      e = e.replace(re, "<mark>$1</mark>");
    });
    return e;
  }
  function buildVariants(q, books, authors) {
    var nq = norm(q), vars = [nq];
    function add(v) { v = norm(v); if (v && vars.indexOf(v) === -1) vars.push(v); }
    authors.forEach(function (a) {
      if (norm(a.nameKo).indexOf(nq) !== -1 || norm(a.name).indexOf(nq) !== -1 ||
          (nq && norm(a.nameKo).indexOf(nq) !== -1) || (nq && norm(a.name).indexOf(nq) !== -1)) {
        add(a.name); add(a.nameKo);
      }
    });
    books.forEach(function (b) {
      if (norm(b.titleKo).indexOf(nq) !== -1 || norm(b.title).indexOf(nq) !== -1) {
        add(b.title); add(b.titleKo);
      }
    });
    (SEARCH_SYNONYMS[nq] || []).forEach(add);
    return vars;
  }
  function matchVariant(hay, vars) {
    var h = norm(hay);
    for (var i = 0; i < vars.length; i++) if (vars[i] && h.indexOf(vars[i]) !== -1) return vars[i];
    return null;
  }
  /* Header search: scope notice + autocomplete */
  var acData = null;
  function loadAcData() {
    if (acData) return acData;
    acData = Promise.all([getJSON("data/books.json"), getJSON("data/authors.json")]);
    return acData;
  }
  $$("form[data-search]").forEach(function (f) {
    var inp = f.querySelector("input[type=search]");
    if (!inp) return;
    /* scope notice under the header search */
    if (f.classList.contains("header-search")) {
      var note = document.createElement("span");
      note.className = "search-scope";
      note.textContent = SEARCH_SCOPE;
      f.appendChild(note);
    }
    /* autocomplete dropdown */
    var dd = document.createElement("div");
    dd.className = "ac-dropdown"; dd.hidden = true;
    f.appendChild(dd);
    var hideTimer = null;
    function hideDd() { dd.hidden = true; }
    inp.addEventListener("input", function () {
      var v = inp.value.trim();
      if (v.length < 1) { hideDd(); return; }
      loadAcData().then(function (res) {
        var books = res[0], authors = res[1];
        var vars = buildVariants(v, books, authors);
        var items = [];
        books.forEach(function (b) {
          if (matchVariant(b.title + " " + b.titleKo, vars)) {
            items.push({ label: b.title + " (" + b.titleKo + ")", link: "book.html?slug=" + b.slug, score: 2 });
          }
        });
        authors.forEach(function (a) {
          if (matchVariant(a.name + " " + a.nameKo, vars)) {
            items.push({ label: a.name + " (" + a.nameKo + ")", link: "author.html?id=" + a.id, score: 1 });
          }
        });
        items.sort(function (x, y) { return y.score - x.score || x.label.localeCompare(y.label, "ko"); });
        items = items.slice(0, 5);
        if (!items.length || inp.value.trim() !== v) { hideDd(); return; }
        dd.innerHTML = items.map(function (it) {
          return '<a href="' + esc(it.link) + '">' + highlightTerms(it.label, vars) + '</a>';
        }).join("");
        dd.hidden = false;
      }).catch(function () { hideDd(); });
    });
    inp.addEventListener("blur", function () { hideTimer = setTimeout(hideDd, 200); });
    inp.addEventListener("focus", function () { if (hideTimer) clearTimeout(hideTimer); });
    inp.addEventListener("keydown", function (e) { if (e.key === "Escape") hideDd(); });
    dd.addEventListener("mousedown", function (e) { e.preventDefault(); });
  });

  /* ---- Search page ---- */
  if (document.body.dataset.page === "search") {
    var params = new URLSearchParams(location.search);
    var q = (params.get("q") || "").trim();
    var input = $("#searchInput"), out = $("#searchResults"), meta = $("#searchMeta");
    var filterBox = $("#searchFilter"), sortSel = $("#searchSort");
    if (input) input.value = q;
    /* header search input keeps the same query (P2-3: two boxes stay in sync) */
    $$("form[data-search] input[type=search]").forEach(function (inp) {
      if (inp !== input) inp.value = q;
      inp.addEventListener("input", function () {
        $$("form[data-search] input[type=search]").forEach(function (o) { if (o !== inp) o.value = inp.value; });
        if (input && inp !== input) input.value = inp.value;
      });
    });
    var allResults = [];
    function renderResults() {
      var onlyReadable = filterBox && filterBox.checked;
      var sort = sortSel ? sortSel.value : "rel";
      var list = allResults.filter(function (r) {
        if (!onlyReadable) return true;
        return r.kind === "도서" ? r.status === "reading" : r.kind === "본문";
      });
      if (sort === "title") {
        list = list.slice().sort(function (a, b) { return String(a.sortKey || a.title).localeCompare(String(b.sortKey || b.title), "ko"); });
      } else {
        list = list.slice().sort(function (a, b) { return (b.score - a.score) || String(a.title).localeCompare(String(b.title), "ko"); });
      }
      var readable = allResults.filter(function (r) { return (r.kind === "도서" && r.status === "reading") || r.kind === "본문"; }).length;
      meta.textContent = onlyReadable
        ? "“" + q + "” — 열람 가능 " + list.length + "건만 표시 (전체 " + allResults.length + "건)"
        : "“" + q + "” — 검색 결과 " + allResults.length + "건 중 열람 가능 " + readable + "건";
      if (!list.length) {
        out.innerHTML = '<div class="empty"><p>“' + esc(q) + "”에 대한 검색 결과가 없습니다.</p><p class=\"small\">이 책은 아직 도서관에 등록되지 않았습니다. 등록된 도서는 <a href=\"books.html\">도서 목록</a>에서 확인해 주세요.</p><p class=\"small\">" + esc(SEARCH_SCOPE) + "</p></div>";
        return;
      }
      out.innerHTML = list.map(function (r) {
        return '<article class="search-result">' + (r.badge || '<span class="badge">' + esc(r.kind) + '</span>') +
          (r.reason ? ' <span class="small muted">' + esc(r.reason) + '</span>' : '') +
          '<h3><a href="' + esc(r.link) + '">' + highlightTerms(r.title, r.terms) + '</a></h3>' +
          '<p class="meta">' + esc(r.sub) + '</p>' + (r.text ? '<p>' + highlightTerms(r.text, r.terms) + '</p>' : '') + '</article>';
      }).join("");
    }
    if (filterBox) filterBox.addEventListener("change", renderResults);
    if (sortSel) sortSel.addEventListener("change", renderResults);
    if (!q) {
      meta.textContent = "검색어를 입력해 주세요.";
      out.innerHTML = '<div class="empty">책 제목, 저자 이름, 주제, 성경 구절, 신학 용어로 검색할 수 있습니다.</div>';
    } else {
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
        var vars = buildVariants(q, books, authors);
        var results = [];
        books.forEach(function (b) {
          var a = authorById[b.authorId] || {};
          var score = 0, reason = "";
          if (matchVariant(b.title + " " + b.titleKo, vars)) { score = 100; reason = "제목 일치"; }
          else if (matchVariant(a.name + " " + a.nameKo, vars)) { score = 80; reason = "저자 일치"; }
          else if ((b.topics || []).some(function (t) { return matchVariant(t, vars); })) { score = 60; reason = "주제 일치"; }
          else if (matchVariant(b.intro, vars)) { score = 40; reason = "소개글 일치"; }
          if (!score) return;
          if (b.status !== "reading") score -= 50; /* 준비 중인 책은 뒤로 */
          results.push({ kind: "도서", title: b.title + " (" + b.titleKo + ")", sortKey: b.titleKo || b.title,
            sub: (a.name || "") + " · " + b.year, text: b.intro, link: "book.html?slug=" + b.slug,
            score: score, reason: reason, status: b.status, badge: KRCC.statusBadge(b), terms: vars });
        });
        authors.forEach(function (a) {
          var hay = a.name + " " + a.nameKo + " " + stripBookQuotes(a.desc);
          if (!matchVariant(hay, vars)) return;
          var reason = matchVariant(a.name + " " + a.nameKo, vars) ? "저자 일치" : "소개글 일치";
          results.push({ kind: "저자", title: a.name + " (" + a.nameKo + ", " + a.years + ")", sortKey: a.nameKo || a.name,
            sub: a.desc, text: "", link: "author.html?id=" + a.id,
            score: reason === "저자 일치" ? 80 : 40, reason: reason, terms: vars });
        });
        topics.forEach(function (t) {
          if (!matchVariant(t.name, vars)) return;
          results.push({ kind: "주제", title: t.name, sortKey: t.name,
            sub: "주제별 탐색", text: "", link: "topic.html?topic=" + encodeURIComponent(t.name),
            score: 60, reason: "주제 일치", terms: vars });
        });
        chFiles.forEach(function (ch) {
          ch.chapters.forEach(function (c) {
            c.paragraphs.forEach(function (p) {
              var hitEn = matchVariant(p.en, vars);
              var hitKo = p.ko ? matchVariant(p.ko, vars) : null;
              var hitRef = (p.refs || []).some(function (r) { return matchVariant(r, vars); });
              if (!hitEn && !hitKo && !hitRef) return;
              var snippet = (hitKo && p.ko) ? p.ko : p.en;
              results.push({ kind: "본문", title: ch.bookTitle + " — " + c.n + " " + c.title,
                sortKey: ch.bookTitle,
                sub: "문단 " + p.id, text: String(snippet).slice(0, 220) + "…",
                link: "reader.html?book=" + ch.book + "&ch=" + c.key + "#" + p.id,
                score: 30, reason: "본문 일치", terms: vars });
            });
          });
        });
        allResults = results;
        renderResults();
      }).catch(function () {
        meta.textContent = "검색 데이터를 불러오지 못했습니다.";
        out.innerHTML = '<div class="empty">데이터 파일을 불러오는 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.<p><button class="btn secondary" type="button" onclick="location.reload()">다시 시도</button></p></div>';
      });
    }
  }

  /* ---- Generic list rendering for index/authors/books/topics/bible pages ---- */
  function coverHTML(b, authorName, authorId) {
    var cls = authorId ? " cover--" + authorId : "";
    return '<div class="cover' + cls + '" role="img" aria-label="' + b.title + ' 표지 (텍스트 표지)">' +
      '<div class="ct">' + b.title + '</div><div class="rule"></div>' +
      '<div class="ca">' + authorName + '</div></div>';
  }
  window.KRCC.coverHTML = coverHTML;
})();
