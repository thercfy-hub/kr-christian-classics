/* KR Christian Classics — reader: chapters, footnotes, language modes, reading controls */
(function () {
  "use strict";
  if (document.body.dataset.page !== "reader") return;
  var $ = window.KRCC.$, $$ = window.KRCC.$$;
  var params = new URLSearchParams(location.search);
  var bookSlug = params.get("book") || "city-of-god";
  var chKey = params.get("ch") || "preface";
  var store = window.localStorage;

  var fs = parseFloat(store.getItem("krcc-fs") || "1.06");
  var lh = parseFloat(store.getItem("krcc-lh") || "1.9");
  var dark = store.getItem("krcc-dark") === "1";
  var mode = store.getItem("krcc-lang") || "en";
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
    });
  }
  function koPendingHTML(p) {
    return '<strong>한국어 번역 준비 중</strong><br><span class="small">이 문단(' + p.id + ')의 한국어 번역은 아직 준비되지 않았습니다. 영어 원문은 “English만 보기” 또는 “나란히 보기”에서 읽을 수 있습니다.</span>';
  }
  function paraHTML(p) {
    var body = paraBody(p.en, p);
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

  function renderChapter() {
    if (!data) return;
    var chs = data.chapters;
    var idx = chs.findIndex(function (c) { return c.key === chKey; });
    if (idx < 0) { idx = 0; chKey = chs[0].key; }
    current = chs[idx];
    document.title = data.bookTitle + " " + current.n + " — KR Christian Classics";
    var md = document.querySelector('meta[name="description"]');
    if (md) md.setAttribute("content", (data.bookTitleKo || data.bookTitle) + " " + (data.volumeLabel || "") + " " + current.n + " " + current.title + " — 영어 원문 발췌 읽기. 한국 기독교 고전 도서관.");
    $("#chapterTitle").textContent = current.n + ". " + current.title;
    $("#chapterTitleKo").textContent = current.titleKo;
    $("#positionLabel").textContent = (data.volumeLabel ? data.volumeLabel + " · " : "") + (idx + 1) + " / " + chs.length + (data.excerptNote ? " (" + data.excerptNote + ")" : "");
    var body = $("#chapterBody");
    body.innerHTML = current.paragraphs.map(paraHTML).join("");
    /* TOC */
    var toc = $("#tocList");
    toc.innerHTML = chs.map(function (c) {
      var cur = c.key === current.key;
      return '<li><a href="reader.html?book=' + bookSlug + '&ch=' + c.key + '"' + (cur ? ' aria-current="true"' : '') + '>' + c.n + '. ' + esc(c.title) + '</a></li>';
    }).join("") + (data.nextNote ? '<li><a class="disabled" href="#" onclick="return false" aria-disabled="true">' + esc(data.nextNote) + '</a></li>' : "");
    /* Prev / next */
    var prev = $("#prevCh"), next = $("#nextCh");
    if (idx > 0) { prev.href = "reader.html?book=" + bookSlug + "&ch=" + chs[idx - 1].key; prev.classList.remove("disabled"); prev.removeAttribute("aria-disabled"); prev.textContent = "← 이전: " + chs[idx - 1].n; }
    else { prev.removeAttribute("href"); prev.classList.add("disabled"); prev.setAttribute("aria-disabled", "true"); prev.textContent = "← 이전 장 없음"; }
    if (idx < chs.length - 1) { next.href = "reader.html?book=" + bookSlug + "&ch=" + chs[idx + 1].key; next.classList.remove("disabled"); next.removeAttribute("aria-disabled"); next.textContent = "다음: " + chs[idx + 1].n + " →"; }
    else { next.removeAttribute("href"); next.classList.add("disabled"); next.setAttribute("aria-disabled", "true"); next.textContent = data.nextNote ? "다음 장 없음 (" + data.nextNote + ") →" : "다음 장 없음 →"; }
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
  function lastRefPara(n) {
    var p = null;
    current.paragraphs.forEach(function (para) { if (para.en.indexOf("{{fn:" + n + "}}") !== -1 || (para.ko && para.ko.indexOf("{{fn:" + n + "}}") !== -1)) p = para.id; });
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
  /* Chapter file follows the book slug: data/chapters/<slug>-book01.json.
     Adding a new book needs no JS change — just add its JSON file in that name. */
  var chapterFile = "data/chapters/" + bookSlug + "-book01.json";
  window.KRCC.getJSON(chapterFile).then(function (d) {
    data = d; renderChapter();
  }).catch(function () {
    $("#chapterBody").innerHTML = '<div class="empty">본문 데이터를 불러오지 못했습니다. 이 책의 본문 파일(' + chapterFile + ')이 아직 준비되지 않았을 수 있습니다.</div>';
  });
})();
