/* KR Christian Classics — reader: chapters, footnotes, language modes, reading controls */
(function () {
  "use strict";
  if (document.body.dataset.page !== "reader") return;
  var $ = window.KRCC.$, $$ = window.KRCC.$$;
  var params = new URLSearchParams(location.search);
  var bookSlug = params.get("book") || "city-of-god";
  var chKey = params.get("ch") || "preface";
  /* 도서 상세 목차는 장 key를 모르므로 순서 번호(chi)로 들어온다.
     본문을 불러온 뒤 chapters[chi].key로 바꿔 준다. */
  var chIndexParam = params.get("chi");
  var wantChapterScroll = !!(params.get("ch") || chIndexParam);
  var store = window.localStorage;

  var fs = parseFloat(store.getItem("krcc-fs") || "1.06");
  var lh = parseFloat(store.getItem("krcc-lh") || "1.9");
  var dark = store.getItem("krcc-dark") === "1";
  var mode = store.getItem("krcc-lang") || "en";
  /* 한국어만 있는 책(매튜 헨리 주석)에서는 영어 원문이 없어서 en 모드가
     빈 화면("null")이 되므로, 책 정보를 읽은 뒤 ko 모드로 고정한다. */
  var koOnly = false;
  function applyLangMode() {
    $$("[data-lang-mode]").forEach(function (x) {
      x.setAttribute("aria-pressed", x.dataset.langMode === mode ? "true" : "false");
      if (koOnly && x.dataset.langMode !== "ko") x.style.display = "none";
    });
  }
  function applyPrefs() {
    document.documentElement.style.setProperty("--fs", fs + "rem");
    document.documentElement.style.setProperty("--lh", lh);
    document.body.classList.toggle("dark-reader", dark);
    var d = $("#darkToggle"); if (d) d.setAttribute("aria-pressed", dark ? "true" : "false");
    var f = $("#fontSizeLabel"); if (f) f.textContent = Math.round(fs / 1.06 * 100) + "%";
    var l = $("#lineHeightLabel"); if (l) l.textContent = lh.toFixed(1);
  }
  function bind(id, fn) { var el = $(id); if (el) el.addEventListener("click", fn); }
  bind("#fontMinus", function () { fs = Math.max(0.85, +(fs - 0.08).toFixed(2)); store.setItem("krcc-fs", fs); applyPrefs(); });
  bind("#fontPlus", function () { fs = Math.min(1.5, +(fs + 0.08).toFixed(2)); store.setItem("krcc-fs", fs); applyPrefs(); });
  bind("#lhMinus", function () { lh = Math.max(1.4, +(lh - 0.15).toFixed(2)); store.setItem("krcc-lh", lh); applyPrefs(); });
  bind("#lhPlus", function () { lh = Math.min(2.6, +(lh + 0.15).toFixed(2)); store.setItem("krcc-lh", lh); applyPrefs(); });
  bind("#darkToggle", function () { dark = !dark; store.setItem("krcc-dark", dark ? "1" : "0"); applyPrefs(); });

  /* Language mode buttons */
  $$("[data-lang-mode]").forEach(function (b) {
    b.addEventListener("click", function () {
      mode = b.dataset.langMode; store.setItem("krcc-lang", mode);
      $$("[data-lang-mode]").forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
      renderChapter();
    });
  });

  var data = null, current = null;
  /* 장 단위 목차(쪽 단위 분할 책): books.json toc 항목이 chi(쪽 청크 순서)와
     pid(문단 앵커)를 가지면 독서 목차도 그 항목으로 보여준다.
     본문 이동(이전/다음)은 쪽 청크 단위를 유지한다. */
  var bookToc = null;
  var popup = $("#fnPopup"), backdrop = $("#fnBackdrop"), lastRef = null, lastFocus = null;

  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]; }); }
  function refLinks(text) {
    return esc(text).replace(/(Psalm|James|1 Peter|2 Peter|John|Romans|Genesis|Matthew|Ephesians)\s+(\d+:\d+(?:–\d+)?)/g,
      function (m) { return '<a class="ref-link" href="bible.html?ref=' + encodeURIComponent(m) + '">' + m + '</a>'; });
  }
  /* Render one paragraph's text (either language) with scripture links + footnote buttons.
     A paragraph's Korean text lives in p.ko; when it is null the "번역 준비 중" panel shows. */
  function paraBody(text, p) {
    return refLinks(text).replace(/\{\{fn:(\d+)\}\}/g, function (m, n) {
      return '<button type="button" class="fn-ref" data-fn="' + n + '" data-para="' + p.id + '" id="ref-' + p.id + '-fn' + n + '" aria-label="각주 ' + n + ' 보기" aria-describedby="fn-hint">' + n + '</button>';
    }).replace(/\n/g, "<br>");
  }
  function koPendingHTML(p) {
    return '<strong>한국어 번역 준비 중</strong><br><span class="small">이 문단(' + p.id + ')의 한국어 번역은 아직 준비되지 않았습니다. 영어 원문은 “English만 보기” 또는 “나란히 보기”에서 읽을 수 있습니다.</span>';
  }
  function paraHTML(p) {
    /* 영어 원문이 없는 문단(en이 null)은 한국어 본문으로 대신 보여준다.
       없으면 paraBody가 "null"이라는 글자를 그대로 찍어낸다. */
    var body = paraBody(p.en || p.ko, p);
    if (mode === "ko") {
      if (p.ko) return '<p class="body" id="' + p.id + '">' + paraBody(p.ko, p) + '</p>';
      return '<p class="body para-ko" id="' + p.id + '">' + koPendingHTML(p) + '</p>';
    }
    if (mode === "parallel") {
      var koCol = p.ko
        ? '<p class="body col-ko">' + paraBody(p.ko, p) + '</p>'
        : '<p class="body col-ko para-ko">' + koPendingHTML(p) + '</p>';
      return '<div class="parallel" id="' + p.id + '">' +
        '<div><div class="col-label">ENGLISH</div><p class="body col-en">' + body + '</p></div>' +
        '<div><div class="col-label">한국어</div>' + koCol + '</div></div>';
    }
    return '<p class="body" id="' + p.id + '">' + body + '</p>';
  }

  /* 목차 표시 형식: 권 구조는 「제1권 제1장 — 제목」, 권 없으면 「제1장 — 제목」,
     합본은 「작품명 제1장 — 제목」, 주석은 「창세기 1장」, 설교집은 설교 제목만.
     n과 제목이 같거나 제목이 n으로 시작하면 한 번만 보여준다.
     목차 목록에서는 60자로 줄이고, 장 제목(heading)에서는 전체를 보여준다.
     한국어 제목(titleKo)이 있으면 영어 원제(title)보다 먼저 쓴다. */
  function tocLabel(n, title, cap) {
    n = (n || "").trim(); title = (title || "").trim();
    if (/[가-힣]/.test(title) && title.endsWith(".")) title = title.slice(0, -1);
    var s;
    if (!title || title === n) s = n;
    else if (!n || title.indexOf(n) === 0) s = title;
    else s = n + " — " + title;
    if (cap && s.length > 60) s = s.slice(0, 59).trim() + "…";
    return s;
  }
  function chapterLabel(c, cap) {
    /* 한국어 제목이 없으면 영어 원제를 목차에 붙이지 않는다(예: 창세기 1장 — Genesis 1 방지).
       영어 원제는 장 제목 아래 작은 글씨로만 보여준다. */
    var t = c.titleKo || (/[가-힣]/.test(c.title || "") ? c.title : "");
    return tocLabel(c.n, t, cap);
  }
  function shortLabel(s) {
    s = (s || "").trim();
    return s.length > 30 ? s.slice(0, 29).trim() + "…" : s;
  }
  /* 본문 문단이 없는 빈 장(쪽 단위 분할에서 생긴 제목만 있는 항목)은
     목차·이전/다음·위치 표시에서 숨긴다. 데이터와 장 key는 그대로 둔다. */
  function isEmptyChapter(c) {
    return !(c.paragraphs && c.paragraphs.length) && !(c.footnotes && c.footnotes.length);
  }
  function renderChapter() {
    if (!data) return;
    var chs = data.chapters;
    var visible = chs.filter(function (c) { return !isEmptyChapter(c); });
    if (!visible.length) visible = chs;
    var idx = chs.findIndex(function (c) { return c.key === chKey; });
    if (idx < 0 || isEmptyChapter(chs[idx])) {
      /* 빈 장으로 들어오면 다음 본문 장으로, 없으면 이전 본문 장으로 간다. */
      var start = idx < 0 ? 0 : idx;
      var target = null;
      for (var j = start; j < chs.length; j++) if (!isEmptyChapter(chs[j])) { target = chs[j]; break; }
      if (!target) for (var k = start - 1; k >= 0; k--) if (!isEmptyChapter(chs[k])) { target = chs[k]; break; }
      if (!target) target = chs[0];
      chKey = target.key;
      idx = chs.findIndex(function (c) { return c.key === chKey; });
    }
    current = chs[idx];
    var vIdx = visible.findIndex(function (c) { return c.key === current.key; });
    /* 장 단위 목차 책은 쪽 청크 라벨(1쪽 등) 대신 목차 항목 라벨을 제목으로 쓴다. */
    var tocEntry = null;
    if (bookToc && bookToc.length) {
      bookToc.forEach(function (t) { if (t.chi <= idx) tocEntry = t; });
    }
    var heading = tocEntry ? tocLabel(tocEntry.n, tocEntry.title) : chapterLabel(current);
    document.title = data.bookTitle + " " + shortLabel(heading) + " — KR Christian Classics";
    var md = document.querySelector('meta[name="description"]');
    if (md) md.setAttribute("content", (data.bookTitleKo || data.bookTitle) + " " + (data.volumeLabel || "") + " " + heading + " — 영어 원문 발췌 읽기. 한국 기독교 고전 도서관.");
    $("#chapterTitle").textContent = heading;
    /* 영어 원제는 한국어 제목 아래에 작게 보여주고, 한국어 제목과 같으면 숨긴다. */
    var subTitle = (!tocEntry && current.title && current.title !== current.titleKo && /[A-Za-z]{3}/.test(current.title) && !/[가-힣]/.test(current.title))
      ? current.title : "";
    $("#chapterTitleKo").textContent = subTitle;
    $("#chapterTitleKo").style.display = subTitle ? "" : "none";
    $("#positionLabel").textContent = (data.volumeLabel ? data.volumeLabel + " · " : "") + (vIdx + 1) + " / " + visible.length + (data.excerptNote ? " (" + data.excerptNote + ")" : "");
    var body = $("#chapterBody");
    body.innerHTML = current.paragraphs.map(paraHTML).join("");
    /* TOC — 클릭하면 새로고침 없이 해당 장으로 이동한다(data-ch). */
    var toc = $("#tocList");
    if (bookToc && bookToc.length) {
      /* 장 단위 목차: 현재 쪽이 속한 항목을 표시한다. */
      var curEntry = -1;
      bookToc.forEach(function (t, i) { if (t.chi <= idx) curEntry = i; });
      toc.innerHTML = bookToc.map(function (t, i) {
        var target = chs[t.chi];
        if (!target) return "";
        var cur = i === curEntry;
        return '<li><a href="reader.html?book=' + bookSlug + '&ch=' + target.key + (t.pid ? '#' + t.pid : '') + '" data-ch="' + target.key + '"' + (t.pid ? ' data-pid="' + t.pid + '"' : '') + (cur ? ' aria-current="true"' : '') + '>' + (i + 1) + '. ' + esc(tocLabel(t.n, t.title, true)) + '</a></li>';
      }).join("") + (data.nextNote ? '<li><a class="disabled" href="#" onclick="return false" aria-disabled="true">' + esc(data.nextNote) + '</a></li>' : "");
    } else {
      toc.innerHTML = visible.map(function (c, i) {
        var cur = c.key === current.key;
        /* 목차 순번은 표시 단계에서 붙인다(데이터 라벨에는 넣지 않음). */
        return '<li><a href="reader.html?book=' + bookSlug + '&ch=' + c.key + '" data-ch="' + c.key + '"' + (cur ? ' aria-current="true"' : '') + '>' + (i + 1) + '. ' + esc(chapterLabel(c, true)) + '</a></li>';
      }).join("") + (data.nextNote ? '<li><a class="disabled" href="#" onclick="return false" aria-disabled="true">' + esc(data.nextNote) + '</a></li>' : "");
    }
    /* 현재 장이 목차 안에서 보이도록 목차 상자만 스크롤(페이지 스크롤 금지) */
    var curLink = toc.querySelector('a[aria-current="true"]');
    var sidebar = $("#tocSidebar");
    if (curLink && sidebar && sidebar.scrollHeight > sidebar.clientHeight) {
      var top = curLink.offsetTop - sidebar.clientHeight / 2;
      sidebar.scrollTop = Math.max(0, top);
    }
    /* Prev / next — 빈 장은 건너뛴다 */
    var prev = $("#prevCh"), next = $("#nextCh");
    if (vIdx > 0) { prev.href = "reader.html?book=" + bookSlug + "&ch=" + visible[vIdx - 1].key; prev.dataset.ch = visible[vIdx - 1].key; prev.classList.remove("disabled"); prev.removeAttribute("aria-disabled"); prev.textContent = "← 이전: " + shortLabel(bookToc && bookToc.length ? visible[vIdx - 1].n : chapterLabel(visible[vIdx - 1])); }
    else { prev.removeAttribute("href"); delete prev.dataset.ch; prev.classList.add("disabled"); prev.setAttribute("aria-disabled", "true"); prev.textContent = "← 이전 장 없음"; }
    if (vIdx < visible.length - 1) { next.href = "reader.html?book=" + bookSlug + "&ch=" + visible[vIdx + 1].key; next.dataset.ch = visible[vIdx + 1].key; next.classList.remove("disabled"); next.removeAttribute("aria-disabled"); next.textContent = "다음: " + shortLabel(bookToc && bookToc.length ? visible[vIdx + 1].n : chapterLabel(visible[vIdx + 1])) + " →"; }
    else { next.removeAttribute("href"); delete next.dataset.ch; next.classList.add("disabled"); next.setAttribute("aria-disabled", "true"); next.textContent = data.nextNote ? "다음 장 없음 (" + data.nextNote + ") →" : "다음 장 없음 →"; }
    /* Footnotes list at chapter end (no-JS anchor fallback target) */
    var fl = $("#footnotesList");
    if (current.footnotes.length) {
      fl.innerHTML = "<h2>각주</h2><ol>" + current.footnotes.map(function (f) {
        return '<li id="fn-' + current.key + '-' + f.n + '"><strong>' + f.n + '.</strong> ' + esc(f.text) +
          ' <a class="back-link" href="#ref-' + (lastRefPara(f.n) || "") + '-fn' + f.n + '" data-backfn="' + f.n + '">본문으로 돌아가기 ↑</a></li>';
      }).join("") + "</ol>";
    } else {
      fl.innerHTML = "<h2>각주</h2><p class=\"muted\">이 장에는 각주가 없습니다.</p>";
    }
    /* Language buttons state */
    $$("[data-lang-mode]").forEach(function (x) { x.setAttribute("aria-pressed", x.dataset.langMode === mode ? "true" : "false"); });
    /* Hash jump after render */
    if (location.hash) { var t = $(location.hash); if (t) t.scrollIntoView(); }
    bindFootnoteRefs();
  }
  /* 목차·이전/다음 클릭: 새로고침 없이 장을 바꾸고 장 제목으로 스크롤.
     분할 파일의 장도 loadExtra가 전부 불러온 뒤라 이미 메모리에 있다. */
  function scrollToChapterTitle() {
    var t = $("#chapterTitle");
    /* html의 smooth 스크롤과 겹치면 중간에 멈추므로 즉시 이동 */
    if (t) t.scrollIntoView({ block: "start", behavior: "instant" });
  }
  function gotoChapter(key, push, pid) {
    if (!data || !key) return;
    chKey = key;
    renderChapter();
    if (push !== false && window.history && history.pushState) {
      history.pushState({ ch: key }, "", "reader.html?book=" + bookSlug + "&ch=" + key + (pid ? "#" + pid : ""));
    }
    /* 모바일에서는 목차를 닫아 본문이 바로 보이게 */
    if (window.innerWidth <= 900) {
      var s = $("#tocSidebar"), t = $("#tocToggle");
      if (s) s.style.display = "none";
      if (t) t.setAttribute("aria-expanded", "false");
    }
    /* 장 단위 목차는 장이 시작되는 문단으로, 아니면 장 제목으로 이동 */
    var target = pid ? document.getElementById(pid) : null;
    if (target) target.scrollIntoView({ block: "start", behavior: "instant" });
    else scrollToChapterTitle();
  }
  document.addEventListener("click", function (e) {
    var a = e.target.closest ? e.target.closest("a[data-ch]") : null;
    if (!a || !data) return;
    e.preventDefault();
    gotoChapter(a.dataset.ch, true, a.dataset.pid || null);
  });
  window.addEventListener("popstate", function () {
    var p = new URLSearchParams(location.search);
    var k = p.get("ch");
    if (!data) return;
    if (k) gotoChapter(k, false);
    else if (data.chapters.length) gotoChapter(data.chapters[0].key, false);
  });
  function lastRefPara(n) {
    var p = null;
    current.paragraphs.forEach(function (para) { if ((para.en || "").indexOf("{{fn:" + n + "}}") !== -1 || (para.ko && para.ko.indexOf("{{fn:" + n + "}}") !== -1)) p = para.id; });
    return p;
  }

  /* ---------- Footnote popup ---------- */
  function openFootnote(n, refBtn) {
    var f = current.footnotes.find(function (x) { return x.n === +n; });
    if (!f) return;
    lastRef = refBtn;
    lastFocus = document.activeElement;
    $("#fnNumber").textContent = "각주 " + f.n;
    $("#fnText").textContent = f.text;
    var viewAll = $("#fnViewAll");
    viewAll.href = "#fn-" + current.key + "-" + f.n;
    popup.hidden = false; backdrop.hidden = false;
    if (window.innerWidth > 768 && refBtn) {
      var r = refBtn.getBoundingClientRect();
      var pw = Math.min(340, window.innerWidth - 32);
      var left = Math.max(16, Math.min(r.left, window.innerWidth - pw - 16));
      var top = r.bottom + 10;
      var ph = popup.offsetHeight;
      if (top + ph > window.innerHeight - 16) top = Math.max(16, r.top - ph - 10);
      popup.style.left = left + "px"; popup.style.top = top + "px";
      popup.style.right = "auto"; popup.style.bottom = "auto";
    } else {
      popup.style.left = ""; popup.style.top = ""; popup.style.right = ""; popup.style.bottom = "";
    }
    var close = $("#fnClose"); if (close) close.focus();
  }
  function closeFootnote(returnFocus) {
    if (popup.hidden) return;
    popup.hidden = true; backdrop.hidden = true;
    if (returnFocus !== false && lastFocus && lastFocus.focus) lastFocus.focus();
    lastRef = null;
  }
  function bindFootnoteRefs() {
    $$(".fn-ref").forEach(function (b) {
      b.addEventListener("click", function (e) {
        e.preventDefault();
        openFootnote(b.dataset.fn, b);
      });
    });
    /* "본문으로 돌아가기" links: return to the exact invoking ref when known */
    $$("[data-backfn]").forEach(function (a) {
      a.addEventListener("click", function (e) {
        if (lastRef && lastRef.dataset.fn === a.dataset.backfn) {
          e.preventDefault();
          lastRef.scrollIntoView({ block: "center" });
          lastRef.focus();
          lastRef = null;
        }
      });
    });
  }
  bind("#fnClose", function () { closeFootnote(); });
  bind("#fnViewAll", function () { closeFootnote(false); });
  if (backdrop) backdrop.addEventListener("click", function () { closeFootnote(); });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && !popup.hidden) closeFootnote();
  });

  applyPrefs();
  /* The static header in reader.html is the City of God one. For any other
     book, fill the header from books.json / authors.json + the chapter file,
     so the reader never shows the wrong book's title or author. */
  function fillHeader(book, author) {
    if (!book) return;
    var h1 = $("#bookH1");
    if (h1) h1.innerHTML = esc(data.bookTitle) + ' <span class="small muted">' + esc(data.bookTitleKo || "") + "</span>";
    var by = $("#bookByline");
    if (by) by.textContent = (author ? author.name + " (" + author.nameKo + ", " + author.years + ")" : "") + " · " + book.source + " · " + (data.volumeLabel || "");
    var nt = $("#bookNotice");
    if (nt) {
      var hasKo = book.languages && book.languages.indexOf("ko") !== -1;
      var hasEn = book.languages && book.languages.indexOf("en") !== -1;
      var koNote = !hasEn && hasKo ? "한국어 번역만 제공합니다 (영어 원문은 이 책에 없습니다)."
        : hasKo ? "한국어 번역과 영어 원문을 함께 제공합니다." : "한국어 번역은 준비 중입니다.";
      if (data.excerptNote === "전권 전문") {
        nt.innerHTML = "<strong>전권 안내:</strong> 이 화면은 『" + esc(data.bookTitleKo || data.bookTitle) + "』 전권을 제공합니다. " + koNote;
      } else {
        nt.innerHTML = "<strong>발췌 안내:</strong> 이 화면은 『" + esc(data.bookTitleKo || data.bookTitle) + "』 " + esc(data.volumeLabel || "") + "의 " + esc(data.excerptNote || "") + "만 제공합니다. " + koNote;
      }
    }
    var th = $("#tocHeading");
    if (th) th.textContent = "목차 — " + (data.volumeLabel || "");
    var ts = $("#tocScope");
    if (ts) ts.textContent = data.nextNote ? data.excerptNote + ". " + data.nextNote : (data.excerptNote || "") + ".";
    var bl = $("#bookBackLink");
    if (bl) bl.href = "book.html?slug=" + bookSlug;
    var sc = $("#bookSource");
    if (sc) sc.textContent = "출처: " + book.source + ". 판본: " + (book.edition || "") + ".";
  }
  /* Chapter file follows the book slug: data/chapters/<slug>-book01.json.
     Adding a new book needs no JS change — just add its JSON file in that name.
     A book split across files sets data.nextFile (e.g. "book02"); its chapters
     are appended so the reader shows one continuous volume. */
  /* 한국어 본문 분리 저장소: 용량 한계 때문에 신규 주석 책의 장 데이터는
     별도 사이트(kr-christian-classics-ko2)에 둔다. books.json 항목에
     dataBase:"ko2"가 있는 책만 그쪽에서 불러오고, 나머지는 기존 경로.
     테스트용으로 ?ko2base=<주소> 로 바꿀 수 있다. */
  var KO2_DATA_BASE = params.get("ko2base") ||
    "https://thercfy-hub.github.io/kr-christian-classics-ko2/data/chapters/";
  var chapterBase = "data/chapters/";
  var chapterFile = chapterBase + bookSlug + "-book01.json";
  /* 영어 원문 분리 저장소: 용량 한계 때문에 CCEL 신규 책의 영어 문단은
     별도 사이트(data/en/<같은 파일명>)에 두고 문단 id로 병합한다.
     내부 en이 있는 책(기존 한영 대조본)은 외부 요청을 하지 않는다.
     테스트용으로 ?enbase=<주소> 로 바꿀 수 있다. */
  var EN_DATA_BASE = params.get("enbase") ||
    "https://thercfy-hub.github.io/kr-christian-classics-en/data/en/";
  var loadedFiles = [bookSlug + "-book01.json"];
  function loadExtra(d, done) {
    if (!d.nextFile) { done(); return; }
    var fname = bookSlug + "-" + d.nextFile + ".json";
    window.KRCC.getJSON(chapterBase + fname).then(function (d2) {
      loadedFiles.push(fname);
      d.chapters = d.chapters.concat(d2.chapters);
      d.nextFile = d2.nextFile;
      loadExtra(d, done);
    }).catch(function () { done(); });
  }
  function loadExternalEnglish(book) {
    if (!book || !book.languages || book.languages.indexOf("en") === -1) return;
    var hasInternalEn = data.chapters.some(function (c) {
      return c.paragraphs.some(function (p) { return !!p.en; });
    });
    if (hasInternalEn) return;
    var byId = {};
    data.chapters.forEach(function (c) {
      c.paragraphs.forEach(function (p) { byId[p.id] = p; });
    });
    Promise.all(loadedFiles.map(function (fname) {
      return window.KRCC.getJSON(EN_DATA_BASE + fname).catch(function () { return null; });
    })).then(function (results) {
      var merged = 0;
      results.forEach(function (res) {
        if (!res || !res.paragraphs) return;
        Object.keys(res.paragraphs).forEach(function (id) {
          if (byId[id] && !byId[id].en) { byId[id].en = res.paragraphs[id]; merged++; }
        });
      });
      if (merged > 0) {
        /* 영어 병합으로 다시 그려도 읽던 위치가 어긋나지 않게 복원 */
        var y = window.scrollY;
        renderChapter();
        window.scrollTo(0, y);
      }
    }).catch(function () { /* 영어 불러오기 실패 시 한국어만 표시 */ });
  }
  /* 책 정보를 먼저 읽어 본문 위치(dataBase)를 정한 뒤 장 파일을 불러온다.
     books.json을 못 읽으면 기존 경로로 시도한다. */
  var bookInfoPromise = (bookSlug === "city-of-god")
    ? Promise.resolve([null, null])
    : Promise.all([window.KRCC.getJSON("data/books.json"), window.KRCC.getJSON("data/authors.json")])
        .then(function (res) {
          var book = null, author = null;
          res[0].forEach(function (b) { if (b.slug === bookSlug) book = b; });
          if (book) res[1].forEach(function (a) { if (a.id === book.authorId) author = a; });
          return [book, author];
        }).catch(function () { return [null, null]; });
  bookInfoPromise.then(function (info) {
    var book = info[0], author = info[1];
    if (book && book.toc && book.toc.some(function (t) { return typeof t.chi === "number"; })) {
      bookToc = book.toc.filter(function (t) { return !t.empty && typeof t.chi === "number"; });
    }
    if (book && book.dataBase === "ko2") {
      chapterBase = KO2_DATA_BASE;
      chapterFile = chapterBase + bookSlug + "-book01.json";
    }
    return window.KRCC.getJSON(chapterFile).then(function (d) {
      data = d;
      loadExtra(d, function () {
        if (chIndexParam !== null) {
          var ci = parseInt(chIndexParam, 10);
          if (!isNaN(ci) && d.chapters[ci]) chKey = d.chapters[ci].key;
        }
        renderChapter();
        if (wantChapterScroll && !location.hash) scrollToChapterTitle();
        if (bookSlug !== "city-of-god") {
          if (book && book.languages && book.languages.length === 1 && book.languages[0] === "ko") {
            koOnly = true;
            if (mode !== "ko") { mode = "ko"; store.setItem("krcc-lang", "ko"); }
            applyLangMode();
            renderChapter();
          }
          fillHeader(book, author);
          /* 머리말이 바뀌며 높이가 달라질 수 있어, 목차에서 들어온 경우 다시 맞춤 */
          if (wantChapterScroll && !location.hash) scrollToChapterTitle();
          loadExternalEnglish(book);
        }
      });
    });
  }).catch(function () {
    $("#chapterBody").innerHTML = '<div class="empty">본문 데이터를 불러오지 못했습니다. 이 책의 본문 파일(' + chapterFile + ')이 아직 준비되지 않았을 수 있습니다.</div>';
  });
})();
