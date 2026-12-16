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
  /* 읽을 수 있는 범위: 목차 라벨을 이어붙이지 않고 간단히만 표시한다.
     (예전에는 첫/마지막 목차 라벨을 이어붙여 복합 라벨이 그대로 노출됐다) */
  function readRange(b) {
    if (!b || b.status !== "reading") return "";
    var toc = b.toc || [];
    if (!toc.length) return "";
    var ready = toc.filter(function (t) { return t.ready; });
    return ready.length === toc.length ? "전권" : "발췌";
  }
  window.KRCC = { $, $$, getJSON, statusOf: statusOf, statusLabel: statusLabel, statusBadge: statusBadge, readRange: readRange };

  /* ---- Header search scope notice + autocomplete (all pages) ----
     검색 범위 안내를 헤더 검색창 아래에 보이게 넣고, 입력 시 자동완성을 보여준다. */
  var SEARCH_SCOPE = "책 제목, 저자 이름, 본문 단어로 검색할 수 있습니다.";
  var SEARCH_SYNONYMS = {
    "신국": ["city of god"], "신국론": ["city of god"],
    "city of god": ["신국론", "신국"],
    "죄의 죽임": ["mortification"], "mortification": ["죄의 죽임"],
    "기도의 학교": ["school of prayer"], "school of prayer": ["기도의 학교"]
  };
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]; }); }
  /* 저자별 도서 페이지에서 제이미슨·포셋·브라운은 한 그룹으로 묶여 있어
     개별 id 앵커가 없다. 검색 결과 링크도 합본 그룹 앵커로 보낸다. */
  function authorAnchor(id) {
    return ["jamieson", "fausset", "brown"].indexOf(id) !== -1 ? "jamieson-fausset-brown" : id;
  }
  /* ---- 분류 체계 (data/books.json의 era/genre/bibleBooks/topics) ----
     era: 저자 생몰/활동 시기. 샤프 편집 교부 전집은 내용이 교부 저작이라 교부 시대.
     genre: 주석 / 설교(제목에 설교가 명시된 신학 글) / 신학 글.
     bibleBooks: 성경 장·절 색인(bible-index.json)에 연결된 대상 성경책. */
  var ERAS = [
    ["fathers", "교부 시대 (~600년)"],
    ["reformation", "종교개혁 시대 (1500년대)"],
    ["puritan", "청교도·17세기"],
    ["revival", "18세기·부흥 시대"],
    ["modern", "19세기 이후·근대"]
  ];
  var GENRES = [
    ["commentary", "주석"],
    ["sermon", "설교"],
    ["theology", "신학 글"]
  ];
  var BIBLE_BOOKS = ["창세기","출애굽기","레위기","민수기","신명기","여호수아","사사기","룻기",
    "사무엘상","사무엘하","열왕기상","열왕기하","역대상","역대하","에스라","느헤미야","에스더",
    "욥기","시편","잠언","전도서","아가","이사야","예레미야","예레미야애가","에스겔","다니엘",
    "호세아","요엘","아모스","오바댜","요나","미가","나훔","하박국","스바냐","학개","스가랴","말라기",
    "마태복음","마가복음","누가복음","요한복음","사도행전","로마서","고린도전서","고린도후서",
    "갈라디아서","에베소서","빌립보서","골로새서","데살로니가전서","데살로니가후서","디모데전서",
    "디모데후서","디도서","빌레몬서","히브리서","야고보서","베드로전서","베드로후서","요한1서",
    "요한2서","요한3서","유다서","요한계시록"];
  function eraLabel(id) {
    for (var i = 0; i < ERAS.length; i++) if (ERAS[i][0] === id) return ERAS[i][1];
    return id || "";
  }
  function genreLabel(id) {
    for (var i = 0; i < GENRES.length; i++) if (GENRES[i][0] === id) return GENRES[i][1];
    return id || "";
  }
  window.KRCC.eras = ERAS;
  window.KRCC.genres = GENRES;
  window.KRCC.bibleBooks = BIBLE_BOOKS;
  window.KRCC.eraLabel = eraLabel;
  window.KRCC.genreLabel = genreLabel;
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
            items.push({ label: a.name + " (" + a.nameKo + ")", link: "books.html#" + authorAnchor(a.id), score: 1 });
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

  /* ---- Search page (검색어 + 저자/주제/성경책/종류/시대 필터) ---- */
  if (document.body.dataset.page === "search") {
    var params = new URLSearchParams(location.search);
    var q = (params.get("q") || "").trim();
    var filters = {
      author: params.get("author") || "",
      topic: params.get("topic") || "",
      bible: params.get("bible") || "",
      genre: params.get("genre") || "",
      era: params.get("era") || ""
    };
    var input = $("#searchInput"), out = $("#searchResults"), meta = $("#searchMeta");
    var sortSel = $("#searchSort");
    var filterSels = {
      author: $("#filterAuthor"), topic: $("#filterTopic"), bible: $("#filterBible"),
      genre: $("#filterGenre"), era: $("#filterEra")
    };
    if (input) input.value = q;
    $$("form[data-search] input[type=search]").forEach(function (inp) {
      if (inp !== input) inp.value = q;
      inp.addEventListener("input", function () {
        $$("form[data-search] input[type=search]").forEach(function (o) { if (o !== inp) o.value = inp.value; });
        if (input && inp !== input) input.value = inp.value;
      });
    });
    var allResults = [], booksData = [], authorsData = [], authorById = {};
    function hasFilters() {
      return !!(filters.author || filters.topic || filters.bible || filters.genre || filters.era);
    }
    function passFilters(b) {
      if (filters.author && b.authorId !== filters.author) return false;
      if (filters.topic && (b.topics || []).indexOf(filters.topic) === -1) return false;
      if (filters.bible && (b.bibleBooks || []).indexOf(filters.bible) === -1) return false;
      if (filters.genre && (b.genre || b.kind) !== filters.genre) return false;
      if (filters.era && b.era !== filters.era) return false;
      return true;
    }
    function filterLabels() {
      var parts = [];
      if (filters.author && authorById[filters.author]) parts.push(authorById[filters.author].nameKo);
      if (filters.topic) parts.push(filters.topic);
      if (filters.bible) parts.push(filters.bible);
      if (filters.genre) parts.push(genreLabel(filters.genre));
      if (filters.era) parts.push(eraLabel(filters.era));
      return parts;
    }
    function syncUrl() {
      var p = new URLSearchParams();
      if (q) p.set("q", q);
      Object.keys(filters).forEach(function (k) { if (filters[k]) p.set(k, filters[k]); });
      var qs = p.toString();
      history.replaceState(null, "", "search.html" + (qs ? "?" + qs : ""));
    }
    function fillOptions(sel, items, allLabel, value) {
      if (!sel) return;
      sel.innerHTML = '<option value="">' + esc(allLabel) + "</option>" + items.map(function (it) {
        return '<option value="' + esc(it[0]) + '">' + esc(it[1]) + "</option>";
      }).join("");
      sel.value = value || "";
      if (sel.value !== (value || "")) sel.value = "";
    }
    function renderResults() {
      var sort = sortSel ? sortSel.value : "rel";
      var labels = filterLabels();
      if (!q && !hasFilters()) {
        meta.textContent = "검색어를 입력하거나 아래 필터로 좁혀 보세요.";
        out.innerHTML = '<div class="empty">책 제목, 저자 이름, 본문 단어로 검색할 수 있습니다.' +
          '<p class="small">주제·성경책·시대별로 둘러보려면 <a href="topics.html">분류</a> 페이지를 이용하세요.</p></div>';
        return;
      }
      if (!q) {
        /* 필터만으로 둘러보기: 단순 텍스트 목록 */
        var matched = booksData.filter(passFilters);
        matched.sort(function (a, b) {
          return String(a.titleKo || a.title).localeCompare(String(b.titleKo || b.title), "ko");
        });
        meta.textContent = labels.join(" · ") + " — " + matched.length + "권";
        out.innerHTML = matched.length
          ? '<ul class="book-list">' + matched.map(function (b) {
              var a = authorById[b.authorId] || {};
              return '<li><a href="book.html?slug=' + esc(b.slug) + '">' + esc(b.titleKo || b.title) +
                '</a> <span class="muted small">' + esc(a.nameKo || "") + " · " +
                esc(genreLabel(b.genre || b.kind)) + "</span></li>";
            }).join("") + "</ul>"
          : '<div class="empty">조건에 맞는 책이 없습니다. 필터를 줄여 보세요.</div>';
        return;
      }
      var list = allResults.slice();
      if (sort === "title") {
        list.sort(function (a, b) { return String(a.sortKey || a.title).localeCompare(String(b.sortKey || b.title), "ko"); });
      } else {
        list.sort(function (a, b) { return (b.score - a.score) || String(a.title).localeCompare(String(b.title), "ko"); });
      }
      meta.textContent = "“" + q + "” 검색 결과" +
        (labels.length ? " (" + labels.join(" · ") + ")" : "");
      var html = "";
      if (list.length) {
        html += '<h3 class="search-section">책·저자</h3>' + list.map(function (r) {
          return '<article class="search-result">' + (r.badge || '<span class="badge">' + esc(r.kind) + '</span>') +
            (r.reason ? ' <span class="small muted">' + esc(r.reason) + '</span>' : '') +
            '<h3><a href="' + esc(r.link) + '">' + highlightTerms(r.title, r.terms) + '</a></h3>' +
            '<p class="meta">' + esc(r.sub) + '</p>' + (r.text ? '<p>' + highlightTerms(r.text, r.terms) + '</p>' : '') + '</article>';
        }).join("");
      } else {
        html += '<div class="empty">제목·저자에서 찾지 못했습니다.' +
          (labels.length ? " 필터를 줄여 보세요." : "") + "</div>";
      }
      html += '<h3 class="search-section">본문에서 찾기</h3><div id="bodyResults"><p class="muted">본문을 찾는 중…</p></div>';
      out.innerHTML = html;
    }
    if (sortSel) sortSel.addEventListener("change", function () { renderResults(); renderBodyResults(); });
    Object.keys(filterSels).forEach(function (k) {
      var sel = filterSels[k];
      if (!sel) return;
      sel.addEventListener("change", function () {
        filters[k] = sel.value;
        syncUrl();
        computeResults();
        renderResults();
        if (q) { if (bodyState) renderBodyResults(); else searchBody(); }
      });
    });
    var resetBtn = $("#filterReset");
    if (resetBtn) resetBtn.addEventListener("click", function () {
      Object.keys(filters).forEach(function (k) {
        filters[k] = "";
        if (filterSels[k]) filterSels[k].value = "";
      });
      syncUrl();
      computeResults();
      renderResults();
      if (q) { if (bodyState) renderBodyResults(); else searchBody(); }
    });
    /* 검색 페이지 안에서는 새로고침 없이 필터를 유지한 채 다시 검색한다.
       전역 제출 핸들러(검색 페이지로 이동)보다 먼저 잡기 위해 캡처 단계에서 처리. */
    document.addEventListener("submit", function (e) {
      var f = e.target;
      if (!f.matches || !f.matches("form[data-search]")) return;
      e.preventDefault();
      e.stopPropagation();
      q = (input ? input.value : "").trim();
      syncUrl();
      computeResults();
      renderResults();
      if (q) searchBody();
    }, true);

    /* 본문 단어 검색: 첫 음절 샤드 색인(ko2 저장소)을 불러와 어절 접두 일치로 찾는다.
       게시(posting)는 어절당 최대 500개까지 표본 추출돼 있어, 흔한 단어는 총 개수와
       책 단위 묶음으로 보여준다. 미리보기는 장 파일을 불러와 문단 앞뒤 문맥을 붙인다. */
    var SEARCH_BASE = params.get("searchbase") ||
      "https://thercfy-hub.github.io/kr-christian-classics-ko2/data/search/";
    var KO2_CHAPTER_BASE = SEARCH_BASE.replace(/data\/search\/$/, "data/chapters/");
    var bodyState = null;
    function decodePostings(b64) {
      var bin = atob(b64), outArr = [], val = 0, shift = 0, prev = 0;
      for (var i = 0; i < bin.length; i++) {
        var byte = bin.charCodeAt(i);
        val |= (byte & 0x7F) << shift;
        if (byte & 0x80) { shift += 7; continue; }
        prev += val; outArr.push(prev); val = 0; shift = 0;
      }
      return outArr;
    }
    function locateOrdinal(metaBooks, ordinal) {
      var lo = 0, hi = metaBooks.length - 1;
      while (lo <= hi) {
        var mid = (lo + hi) >> 1, b = metaBooks[mid];
        if (ordinal < b[4]) hi = mid - 1;
        else {
          var total = b[5].reduce(function (s, c) { return s + c[1]; }, 0);
          if (ordinal >= b[4] + total) lo = mid + 1;
          else {
            var off = ordinal - b[4];
            for (var i = 0; i < b[5].length; i++) {
              if (off < b[5][i][1]) return { book: b, chKey: b[5][i][0], fileIdx: b[5][i][2], paraIdx: off };
              off -= b[5][i][1];
            }
          }
        }
      }
      return null;
    }
    function snippetHTML(paras, idx, token) {
      function excerpt(text, around) {
        text = String(text || "").replace(/\s+/g, " ");
        if (!around) return esc(text.slice(0, 60)) + (text.length > 60 ? "…" : "");
        var pos = text.indexOf(token);
        if (pos < 0) pos = 0;
        var from = Math.max(0, pos - 60), to = Math.min(text.length, pos + token.length + 80);
        return (from > 0 ? "…" : "") + highlightTerms(text.slice(from, to), [token]) + (to < text.length ? "…" : "");
      }
      var html = "";
      if (paras[idx - 1]) html += '<p class="small muted snippet-ctx">' + excerpt(paras[idx - 1].ko, false) + '</p>';
      html += '<p class="snippet-main">' + excerpt(paras[idx].ko, true) + '</p>';
      if (paras[idx + 1]) html += '<p class="small muted snippet-ctx">' + excerpt(paras[idx + 1].ko, false) + '</p>';
      return html;
    }
    function renderBodyResults() {
      var box = document.getElementById("bodyResults");
      if (!box || !bodyState) return;
      if (bodyState.error) { box.innerHTML = '<p class="muted">' + esc(bodyState.error) + '</p>'; return; }
      var token = bodyState.token;
      var groups = bodyState.groups;
      if (hasFilters()) {
        var allowed = {};
        booksData.forEach(function (b) { if (passFilters(b)) allowed[b.slug] = true; });
        groups = groups.filter(function (g) { return allowed[g.book[0]]; });
      }
      if (!groups.length) {
        box.innerHTML = '<p class="muted">본문에서 “' + esc(token) + '”로 시작하는 단어를 찾지 못했습니다.' +
          (hasFilters() ? " 필터를 줄여 보세요." : "") + "</p>";
        return;
      }
      var shown = groups.slice(0, 30);
      box.innerHTML = '<p class="small muted">“' + esc(token) + '” 본문 일치 ' +
        (hasFilters() ? groups.length + "권 (필터 적용)"
                      : "약 " + bodyState.total.toLocaleString() + "곳 · " + groups.length + "권") +
        (groups.length > shown.length ? ' (많이 나온 책 ' + shown.length + '권만 표시)' : '') + '</p>' +
        shown.map(function (g, gi) {
          return '<article class="search-result"><span class="badge">본문</span> ' +
            '<span class="small muted">' + g.count.toLocaleString() + '곳</span>' +
            '<h3><a href="book.html?slug=' + esc(g.book[0]) + '">' + esc(g.book[1]) + '</a> ' +
            '<span class="small muted">' + esc(g.book[2]) + '</span></h3>' +
            '<div class="body-hits" id="bodyHits' + gi + '"><p class="muted small">미리보기 불러오는 중…</p></div></article>';
        }).join("");
      /* 미리보기: 책당 최대 3문단, 화면에 가까워질 때만 장 파일을 불러온다
         (장 파일이 커서 30권분을 한꺼번에 받으면 느리다) */
      var fileCache = {};
      function loadPreview(g, gi) {
        var hits = g.hits.slice(0, 3);
        Promise.all(hits.map(function (h) {
          var fname = g.book[0] + "-book" + String(h.fileIdx + 1).padStart(2, "0") + ".json";
          var url = (g.book[3] ? KO2_CHAPTER_BASE : "data/chapters/") + fname;
          if (!fileCache[url]) fileCache[url] = getJSON(url).catch(function () { return null; });
          return fileCache[url].then(function (d) {
            if (!d) return "";
            var ch = d.chapters.find(function (c) { return c.key === h.chKey; });
            if (!ch || !ch.paragraphs[h.paraIdx]) return "";
            var p = ch.paragraphs[h.paraIdx];
            var link = "reader.html?book=" + encodeURIComponent(g.book[0]) +
              "&ch=" + encodeURIComponent(h.chKey) + "&hl=1#" + encodeURIComponent(p.id);
            return '<div class="body-hit"><a class="body-hit-link" href="' + link + '">' +
              snippetHTML(ch.paragraphs, h.paraIdx, token) + '</a></div>';
          });
        })).then(function (parts) {
          var el = document.getElementById("bodyHits" + gi);
          if (el) el.innerHTML = parts.join("") || '<p class="muted small">미리보기를 불러오지 못했습니다.</p>';
        });
      }
      if ("IntersectionObserver" in window) {
        var io = new IntersectionObserver(function (entries) {
          entries.forEach(function (en) {
            if (!en.isIntersecting) return;
            io.unobserve(en.target);
            var gi = Number(en.target.id.replace("bodyHits", ""));
            loadPreview(shown[gi], gi);
          });
        }, { rootMargin: "600px" });
        shown.forEach(function (g, gi) {
          var el = document.getElementById("bodyHits" + gi);
          if (el) io.observe(el);
        });
      } else {
        shown.forEach(loadPreview);
      }
    }
    function searchBody() {
      var tokens = q.split(/\s+/).filter(function (t) { return /[가-힣]/.test(t); });
      if (!tokens.length) {
        bodyState = { error: "본문 검색은 한국어 단어로 할 수 있습니다." };
        renderBodyResults();
        return;
      }
      var token = tokens.sort(function (a, b) { return b.length - a.length; })[0]
        .replace(/[^가-힣]/g, "");
      if (!token) { bodyState = { error: "본문 검색은 한국어 단어로 할 수 있습니다." }; renderBodyResults(); return; }
      Promise.all([
        getJSON(SEARCH_BASE + "meta.json"),
        getJSON(SEARCH_BASE + encodeURIComponent(token[0]) + ".json").catch(function () { return null; })
      ]).then(function (res) {
        var metaBooks = res[0].books, shard = res[1];
        if (!shard) { bodyState = { token: token, total: 0, groups: [] }; renderBodyResults(); return; }
        var ordinals = [], total = 0;
        shard.w.forEach(function (w, i) {
          if (w.indexOf(token) === 0) {
            total += shard.c[i];
            /* concat 반복은 배열 복사가 누적돼 1음절 흔한 단어에서 수십 초 멈춘다 */
            var postings = decodePostings(shard.p[i]);
            for (var j = 0; j < postings.length; j++) ordinals.push(postings[j]);
          }
        });
        ordinals = Array.from(new Set(ordinals)).sort(function (a, b) { return a - b; });
        var byBook = {};
        ordinals.forEach(function (o) {
          var loc = locateOrdinal(metaBooks, o);
          if (!loc) return;
          var slug = loc.book[0];
          if (!byBook[slug]) byBook[slug] = { book: loc.book, count: 0, hits: [] };
          byBook[slug].count++;
          if (byBook[slug].hits.length < 10) byBook[slug].hits.push(loc);
        });
        /* 책별 총 개수는 표본 비율로 추정하지 않고 표본 내 개수로 정렬만 한다 */
        var groups = Object.values(byBook).sort(function (a, b) { return b.count - a.count; });
        bodyState = { token: token, total: total, groups: groups };
        renderBodyResults();
      }).catch(function () {
        bodyState = { error: "본문 검색 색인을 불러오지 못했습니다." };
        renderBodyResults();
      });
    }

    function computeResults() {
      allResults = [];
      if (!q || !booksData.length) return;
      var vars = buildVariants(q, booksData, authorsData);
      var results = [];
      booksData.forEach(function (b) {
        if (!passFilters(b)) return;
        var a = authorById[b.authorId] || {};
        var score = 0, reason = "";
        if (matchVariant(b.title + " " + b.titleKo, vars)) { score = 100; reason = "제목 일치"; }
        else if (matchVariant(a.name + " " + a.nameKo, vars)) { score = 80; reason = "저자 일치"; }
        else if ((b.topics || []).some(function (t) { return matchVariant(t, vars); })) { score = 60; reason = "주제 일치"; }
        else if ((b.bibleBooks || []).some(function (t) { return matchVariant(t, vars); })) { score = 60; reason = "성경책 일치"; }
        else if (matchVariant(eraLabel(b.era) + " " + genreLabel(b.genre || b.kind), vars)) { score = 50; reason = "분류 일치"; }
        else if (matchVariant(b.intro, vars)) { score = 40; reason = "소개글 일치"; }
        if (!score) return;
        results.push({ kind: "도서", title: b.title + " (" + b.titleKo + ")", sortKey: b.titleKo || b.title,
          sub: (a.name || "") + " · " + b.year, text: b.intro, link: "book.html?slug=" + b.slug,
          score: score, reason: reason, status: b.status, badge: KRCC.statusBadge(b), terms: vars });
      });
      /* 저자 항목은 책 분류 필터가 걸려 있으면 제외한다 */
      if (!filters.topic && !filters.bible && !filters.genre && !filters.era) {
        authorsData.forEach(function (a) {
          if (filters.author && a.id !== filters.author) return;
          var hay = a.name + " " + a.nameKo + " " + stripBookQuotes(a.desc);
          if (!matchVariant(hay, vars)) return;
          var reason = matchVariant(a.name + " " + a.nameKo, vars) ? "저자 일치" : "소개글 일치";
          results.push({ kind: "저자", title: a.name + " (" + a.nameKo + ", " + a.years + ")", sortKey: a.nameKo || a.name,
            sub: a.desc, text: "", link: "books.html#" + authorAnchor(a.id),
            score: reason === "저자 일치" ? 80 : 40, reason: reason, terms: vars });
        });
      }
      allResults = results;
    }
    meta.textContent = q ? "“" + q + "” 검색 중…" : "";
    Promise.all([getJSON("data/books.json"), getJSON("data/authors.json"),
                 getJSON("data/topics.json").catch(function () { return []; })])
    .then(function (res) {
      booksData = res[0]; authorsData = res[1];
      authorsData.forEach(function (a) { authorById[a.id] = a; });
      /* 표시 이름(한국어) 기준 가나다순 — 영어 이름순으로 정렬하면 한국어
         라벨 순서가 뒤죽박죽으로 보인다 */
      var authorItems = authorsData.slice()
        .sort(function (a, b) { return a.nameKo.localeCompare(b.nameKo, "ko"); })
        .map(function (a) { return [a.id, a.nameKo + " (" + a.name + ")"]; });
      fillOptions(filterSels.author, authorItems, "저자 전체", filters.author);
      fillOptions(filterSels.topic, res[2].map(function (t) { return [t.name, t.name]; }),
        "주제 전체", filters.topic);
      fillOptions(filterSels.bible, BIBLE_BOOKS.map(function (x) { return [x, x]; }),
        "성경책 전체", filters.bible);
      fillOptions(filterSels.genre, GENRES, "종류 전체", filters.genre);
      fillOptions(filterSels.era, ERAS, "시대 전체", filters.era);
      /* URL에 있던 잘못된 필터 값은 비우고 주소에서도 지운다 */
      Object.keys(filterSels).forEach(function (k) {
        if (filterSels[k]) filters[k] = filterSels[k].value;
      });
      syncUrl();
      computeResults();
      renderResults();
      if (q) searchBody();
    }).catch(function () {
      meta.textContent = "검색 데이터를 불러오지 못했습니다.";
      out.innerHTML = '<div class="empty">데이터 파일을 불러오는 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.<p><button class="btn secondary" type="button" onclick="location.reload()">다시 시도</button></p></div>';
    });
  }

  /* ---- 분류 페이지 (topics.html): 주제·성경책·시대·종류 텍스트 목록 ---- */
  if (document.body.dataset.page === "topics") {
    var classifyEl = $("#classifyMain");
    if (classifyEl) {
      Promise.all([getJSON("data/books.json"),
                   getJSON("data/topics.json").catch(function () { return []; })])
      .then(function (res) {
        var books = res[0];
        function countBy(fn) {
          var m = {};
          books.forEach(function (b) { fn(b).forEach(function (x) { m[x] = (m[x] || 0) + 1; }); });
          return m;
        }
        var topicCount = countBy(function (b) { return b.topics || []; });
        var bibleCount = countBy(function (b) { return b.bibleBooks || []; });
        var eraCount = countBy(function (b) { return b.era ? [b.era] : []; });
        var genreCount = countBy(function (b) { return [b.genre || b.kind]; });
        function linkList(items, param) {
          return '<ul class="classify-list">' + items.filter(function (it) {
            return it[2] > 0;
          }).map(function (it) {
            return '<li><a href="search.html?' + param + "=" + encodeURIComponent(it[0]) + '">' +
              esc(it[1]) + "</a></li>";
          }).join("") + "</ul>";
        }
        var topicItems = res[1].map(function (t) { return [t.name, t.name, topicCount[t.name] || 0]; });
        var otItems = BIBLE_BOOKS.slice(0, 39).map(function (x) { return [x, x, bibleCount[x] || 0]; });
        var ntItems = BIBLE_BOOKS.slice(39).map(function (x) { return [x, x, bibleCount[x] || 0]; });
        var eraItems = ERAS.map(function (e) { return [e[0], e[1], eraCount[e[0]] || 0]; });
        var genreItems = GENRES.map(function (g) { return [g[0], g[1], genreCount[g[0]] || 0]; });
        classifyEl.innerHTML =
          '<h2 class="classify-head">주제별</h2>' + linkList(topicItems, "topic") +
          '<h2 class="classify-head">성경책별</h2><h3 class="classify-sub">구약</h3>' +
          linkList(otItems, "bible") +
          '<h3 class="classify-sub">신약</h3>' + linkList(ntItems, "bible") +
          '<h2 class="classify-head">시대별</h2>' + linkList(eraItems, "era") +
          '<h2 class="classify-head">종류별</h2>' + linkList(genreItems, "genre");
      }).catch(function () {
        classifyEl.innerHTML = '<div class="empty">분류 데이터를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.</div>';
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
