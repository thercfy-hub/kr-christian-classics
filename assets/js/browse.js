/* KR Christian Classics — 찾아보기(drill-down)
   주석 / 신학 글 / 작가별 → 작가 → 책 (주석 먼저, 그다음 신학 글).
   data/books.json + data/authors.json을 읽어 그린다. app.js(KRCC)와는
   충돌하지 않는다 — KRCC.getJSON / KRCC.coverHTML만 빌려 쓴다. */
(function () {
  "use strict";
  var root = document.getElementById("browse");
  if (!root || !window.KRCC) return;

  var KIND_LABEL = { commentary: "주석", theology: "신학 글" };
  var state = { view: "categories", kind: null, authorId: null };
  var DATA = { books: [], authors: [] };
  var authorById = {};
  var authorOrder = {};

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function kindOf(b) { return b.kind === "commentary" ? "commentary" : "theology"; }
  function booksOf(authorId) {
    return DATA.books.filter(function (b) { return b.authorId === authorId; });
  }
  function countKind(authorId, kind) {
    return booksOf(authorId).filter(function (b) { return kindOf(b) === kind; }).length;
  }
  function statusBadge(b) {
    return window.KRCC.statusBadge(b);
  }
  function bookCard(b) {
    var a = authorById[b.authorId] || {};
    var range = window.KRCC.readRange(b);
    var readBtn = b.status === "reading"
      ? '<p><a class="btn" href="reader.html?book=' + esc(b.slug) + '&ch=preface">바로 읽기 →</a> <span class="small muted">' + esc(range) + '</span></p>'
      : "";
    return '<article class="card">' + KRCC.coverHTML(b, a.name || "", b.authorId) + statusBadge(b) +
      '<h3><a href="book.html?slug=' + esc(b.slug) + '">' + esc(b.title) + '</a></h3>' +
      '<p class="meta">' + esc(b.year || "") + ' · ' + KIND_LABEL[kindOf(b)] + '</p>' +
      '<p>' + esc((b.intro || "").slice(0, 90)) + '…</p>' + readBtn +
      '<p><a href="book.html?slug=' + esc(b.slug) + '">자세히 보기 →</a></p></article>';
  }
  function bookGroup(kind, books) {
    if (!books.length) return "";
    return '<h3>' + KIND_LABEL[kind] + ' (' + books.length + '권)</h3>' +
      '<div class="grid">' + books.map(bookCard).join("") + '</div>';
  }

  function renderCategories() {
    var nCom = DATA.books.filter(function (b) { return kindOf(b) === "commentary"; }).length;
    var nTheo = DATA.books.filter(function (b) { return kindOf(b) === "theology"; }).length;
    var aCom = DATA.authors.filter(function (a) { return countKind(a.id, "commentary") > 0; }).length;
    var aTheo = DATA.authors.filter(function (a) { return countKind(a.id, "theology") > 0; }).length;
    root.innerHTML =
      '<p class="muted">먼저 종류를 고르세요. 주석이나 신학 글을 고르면 그 종류의 글을 쓴 작가가 나오고, 작가별을 고르면 저자 23명이 모두 나옵니다. 작가를 고르면 그 작가의 글이 주석 먼저, 그다음 신학 글 순서로 나옵니다.</p>' +
      '<div class="btnrow" role="group" aria-label="찾아보기 종류 선택">' +
      '<button type="button" class="btn browse-cat" data-browse="cat:commentary">주석<small>' + nCom + '권 · 작가 ' + aCom + '명</small></button>' +
      '<button type="button" class="btn browse-cat" data-browse="cat:theology">신학 글<small>' + nTheo + '권 · 작가 ' + aTheo + '명</small></button>' +
      '<button type="button" class="btn browse-cat" data-browse="cat:all">작가별<small>저자 ' + DATA.authors.length + '명</small></button>' +
      '</div>';
  }

  function authorCard(a, kind) {
    var mine = booksOf(a.id);
    var nC = countKind(a.id, "commentary"), nT = countKind(a.id, "theology");
    var countText;
    if (!mine.length) {
      countText = '<span class="count">등록된 책 없음</span>';
    } else if (kind === "commentary") {
      countText = '<span class="count">주석 ' + nC + '권' + (nT ? ' · 신학 글 ' + nT + '권' : '') + '</span>';
    } else if (kind === "theology") {
      countText = '<span class="count">신학 글 ' + nT + '권' + (nC ? ' · 주석 ' + nC + '권' : '') + '</span>';
    } else {
      countText = '<span class="count">책 ' + mine.length + '권' +
        (nC && nT ? ' (주석 ' + nC + '권 · 신학 글 ' + nT + '권)' : '') + '</span>';
    }
    return '<a href="#browse=author:' + esc(a.id) + ':' + (kind || "all") + '" class="card browse-author' +
      (mine.length ? '' : ' no-books') + '" data-browse="author:' + esc(a.id) + '">' +
      '<h3>' + esc(a.nameKo) + ' <span class="small muted">' + esc(a.name) + '</span></h3>' +
      '<p class="meta">' + esc(a.years || "") + '</p>' +
      '<p>' + esc(a.desc || "") + '</p>' + countText + '</a>';
  }

  function renderAuthors(kind) {
    var title = kind === "commentary" ? "주석 — 작가"
      : kind === "theology" ? "신학 글 — 작가" : "작가별";
    var list = DATA.authors.filter(function (a) {
      if (!kind) return true;
      return countKind(a.id, kind) > 0;
    });
    var withBooks = list.filter(function (a) { return booksOf(a.id).length > 0; });
    var noBooks = list.filter(function (a) { return booksOf(a.id).length === 0; });
    withBooks.sort(function (x, y) {
      var cx = kind ? countKind(x.id, kind) : booksOf(x.id).length;
      var cy = kind ? countKind(y.id, kind) : booksOf(y.id).length;
      var d = cy - cx;
      return d !== 0 ? d : authorOrder[x.id] - authorOrder[y.id];
    });
    noBooks.sort(function (x, y) { return authorOrder[x.id] - authorOrder[y.id]; });
    root.innerHTML =
      '<p><a href="#" class="browse-back" data-browse="back:categories">← 카테고리 다시 선택</a></p>' +
      '<h3>' + title + ' (' + list.length + '명)</h3>' +
      '<div class="grid">' +
      withBooks.map(function (a) { return authorCard(a, kind); }).join("") +
      noBooks.map(function (a) { return authorCard(a, kind); }).join("") +
      '</div>';
  }

  function renderBooks(authorId) {
    var a = authorById[authorId];
    if (!a) { renderAuthors(state.kind); return; }
    var mine = booksOf(authorId);
    var com = mine.filter(function (b) { return kindOf(b) === "commentary"; });
    var theo = mine.filter(function (b) { return kindOf(b) === "theology"; });
    root.innerHTML =
      '<p><a href="#" class="browse-back" data-browse="back:authors">← 작가 목록</a> · ' +
      '<a href="#" class="browse-back" data-browse="back:categories">← 카테고리 다시 선택</a></p>' +
      '<h3>' + esc(a.nameKo) + ' <span class="small muted">' + esc(a.name) + ' · ' + esc(a.years || "") + '</span></h3>' +
      '<p class="muted">' + esc(a.desc || "") + '</p>' +
      (mine.length
        ? bookGroup("commentary", com) + bookGroup("theology", theo)
        : '<div class="empty">이 저자의 저작은 아직 등록되지 않았습니다. 준비되는 대로 추가합니다.</div>');
  }

  function render() {
    if (state.view === "authors") renderAuthors(state.kind);
    else if (state.view === "books") renderBooks(state.authorId);
    else renderCategories();
    var hash = state.view === "authors"
      ? "#browse=" + (state.kind || "all")
      : state.view === "books"
        ? "#browse=author:" + state.authorId + ":" + (state.kind || "all")
        : "#browse";
    if (history.replaceState) {
      history.replaceState(null, "", hash === "#browse" ? location.pathname + location.search : hash);
    }
  }

  function parseHash() {
    var h = (location.hash || "").replace(/^#browse=?/, "");
    if (!h) { state = { view: "categories", kind: null, authorId: null }; return; }
    if (h.indexOf("author:") === 0) {
      var parts = h.split(":");
      state = { view: "books", kind: parts[2] || null, authorId: parts[1] };
      if (state.kind === "all") state.kind = null;
    } else if (h === "commentary" || h === "theology") {
      state = { view: "authors", kind: h, authorId: null };
    } else if (h === "all") {
      state = { view: "authors", kind: null, authorId: null };
    } else {
      state = { view: "categories", kind: null, authorId: null };
    }
  }

  root.addEventListener("click", function (e) {
    var t = e.target.closest ? e.target.closest("[data-browse]") : null;
    if (!t) return;
    e.preventDefault();
    var v = t.getAttribute("data-browse");
    if (v === "back:categories") {
      state = { view: "categories", kind: null, authorId: null };
    } else if (v === "back:authors") {
      state = { view: "authors", kind: state.kind, authorId: null };
    } else if (v.indexOf("cat:") === 0) {
      var k = v.slice(4);
      state = { view: "authors", kind: k === "all" ? null : k, authorId: null };
    } else if (v.indexOf("author:") === 0) {
      state = { view: "books", kind: state.kind, authorId: v.slice(7) };
    } else {
      return;
    }
    render();
    root.scrollIntoView({ block: "start" });
  });

  window.addEventListener("hashchange", function () { parseHash(); render(); });

  KRCC.getJSON("data/books.json").then(function (books) {
    return KRCC.getJSON("data/authors.json").then(function (authors) {
      DATA.books = books; DATA.authors = authors;
      authors.forEach(function (a, i) { authorById[a.id] = a; authorOrder[a.id] = i; });
      parseHash(); render();
    });
  }).catch(function () {
    root.innerHTML = '<div class="empty">찾아보기 데이터를 불러오지 못했습니다.<p><button class="btn secondary" type="button" onclick="location.reload()">다시 시도</button></p></div>';
  });
})();
