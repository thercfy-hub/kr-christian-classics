/* KR Christian Classics — reader extras: reading progress + copy chapter link.
   Standalone file (does not modify reader.js). Runs on the reader page only. */
(function () {
  "use strict";
  if (document.body.dataset.page !== "reader") return;
  var store = window.localStorage;

  /* ---- Reader toolbar collapse (persisted; button only shows with JS) ---- */
  var tb = document.getElementById("readerToolbar");
  var tbBtn = document.getElementById("toolbarToggle");
  if (tb && tbBtn) {
    tbBtn.hidden = false;
    var tbCollapsed = store.getItem("krcc-toolbar-collapsed") === "1";
    var applyToolbar = function () {
      tb.classList.toggle("collapsed", tbCollapsed);
      tbBtn.setAttribute("aria-expanded", tbCollapsed ? "false" : "true");
      tbBtn.setAttribute("aria-label", tbCollapsed ? "독서 도구 펼치기" : "독서 도구 접기");
      tbBtn.textContent = tbCollapsed ? "▾" : "▴";
    };
    tbBtn.addEventListener("click", function () {
      tbCollapsed = !tbCollapsed;
      store.setItem("krcc-toolbar-collapsed", tbCollapsed ? "1" : "0");
      applyToolbar();
    });
    applyToolbar();
  }

  /* ---- Reading progress bar ---- */
  var bar = document.getElementById("readingProgress");
  var article = document.querySelector(".reader");
  function updateProgress() {
    if (!bar || !article) return;
    var rect = article.getBoundingClientRect();
    var total = rect.height - window.innerHeight;
    var done = Math.min(Math.max(-rect.top, 0), Math.max(total, 0));
    var pct = total > 0 ? (done / total) * 100 : 100;
    bar.style.width = pct.toFixed(1) + "%";
    bar.setAttribute("aria-valuenow", Math.round(pct));
  }
  window.addEventListener("scroll", updateProgress, { passive: true });
  window.addEventListener("resize", updateProgress);
  /* Content renders after fetch; re-check a few times. */
  updateProgress();
  setTimeout(updateProgress, 500);
  setTimeout(updateProgress, 1500);

  /* ---- Copy link to this chapter ---- */
  var btn = document.getElementById("copyLinkBtn");
  if (btn) {
    btn.addEventListener("click", function () {
      var url = location.href.split("#")[0];
      var done = function () {
        btn.textContent = "복사됨 ✓";
        btn.classList.add("copied");
        setTimeout(function () { btn.textContent = "링크 복사"; btn.classList.remove("copied"); }, 2000);
      };
      var fallback = function () {
        var ta = document.createElement("textarea");
        ta.value = url; ta.style.position = "fixed"; ta.style.opacity = "0";
        document.body.appendChild(ta); ta.select();
        try { document.execCommand("copy"); done(); }
        catch (e) { btn.textContent = "복사 실패"; }
        document.body.removeChild(ta);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(done, fallback);
      } else { fallback(); }
    });
  }
})();
