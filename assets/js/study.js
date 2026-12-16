/* KR Christian Classics — 공부용 기능: 북마크·메모·이어 읽기.
   로그인이 없으므로 모든 기록은 이 기기의 localStorage에만 저장된다.
   기기 밖으로 나가지 않으며, 다른 기기와 동기화되지 않는다.
   독서(reader)·홈(index)·검색(search) 화면에서만 동작한다. */
(function () {
  "use strict";
  var KEY = "krcc-study-v1";
  var store = window.localStorage;

  function load() {
    try {
      var d = JSON.parse(store.getItem(KEY) || "null");
      if (d && typeof d === "object") {
        return {
          bookmarks: Array.isArray(d.bookmarks) ? d.bookmarks : [],
          memos: Array.isArray(d.memos) ? d.memos : [],
          last: d.last || null,
          recent: Array.isArray(d.recent) ? d.recent : []
        };
      }
    } catch (e) { /* 깨진 데이터는 빈 상태로 시작 */ }
    return { bookmarks: [], memos: [], last: null, recent: [] };
  }
  var data = load();
  var saveFailed = false;
  function save() {
    try { store.setItem(KEY, JSON.stringify(data)); saveFailed = false; }
    catch (e) { saveFailed = true; }
    return !saveFailed;
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
  function cleanText(s, max) {
    s = String(s || "").replace(/\s+/g, " ").trim();
    return max && s.length > max ? s.slice(0, max).trim() + "…" : s;
  }
  /* 같은 자리 판정: 책+장+문단(pid가 없으면 장 전체) */
  function sameSpot(a, b) {
    return a.book === b.book && a.ch === b.ch && (a.pid || null) === (b.pid || null);
  }
  function linkFor(it) {
    return "reader.html?book=" + encodeURIComponent(it.book) +
      "&ch=" + encodeURIComponent(it.ch) +
      (it.pid ? "&hl=1#" + encodeURIComponent(it.pid) : "");
  }
  function findBookmark(spot) {
    for (var i = 0; i < data.bookmarks.length; i++)
      if (sameSpot(data.bookmarks[i], spot)) return data.bookmarks[i];
    return null;
  }
  function toggleBookmark(spot) {
    var ex = findBookmark(spot);
    if (ex) {
      data.bookmarks = data.bookmarks.filter(function (b) { return b.id !== ex.id; });
      save();
      return { added: false, item: ex };
    }
    var item = {
      id: uid(), book: spot.book, bookTitle: spot.bookTitle || spot.book,
      ch: spot.ch, chLabel: spot.chLabel || "", pid: spot.pid || null,
      excerpt: cleanText(spot.excerpt, 140), createdAt: Date.now()
    };
    data.bookmarks.unshift(item);
    save();
    return { added: true, item: item };
  }
  function removeBookmark(id) {
    data.bookmarks = data.bookmarks.filter(function (b) { return b.id !== id; });
    save();
  }
  function saveMemo(spot, text, memoId) {
    text = String(text || "").trim();
    if (!text) return null;
    if (memoId) {
      for (var i = 0; i < data.memos.length; i++) {
        if (data.memos[i].id === memoId) {
          data.memos[i].text = text;
          data.memos[i].updatedAt = Date.now();
          save();
          return data.memos[i];
        }
      }
    }
    var item = {
      id: uid(), book: spot.book, bookTitle: spot.bookTitle || spot.book,
      ch: spot.ch, chLabel: spot.chLabel || "", pid: spot.pid || null,
      excerpt: cleanText(spot.excerpt, 140), text: text,
      createdAt: Date.now(), updatedAt: Date.now()
    };
    data.memos.unshift(item);
    save();
    return item;
  }
  function removeMemo(id) {
    data.memos = data.memos.filter(function (m) { return m.id !== id; });
    save();
  }
  function setLast(spot) {
    if (!spot || !spot.book || !spot.ch) return;
    var entry = {
      book: spot.book, bookTitle: spot.bookTitle || spot.book,
      ch: spot.ch, chLabel: spot.chLabel || "", pid: spot.pid || null,
      excerpt: cleanText(spot.excerpt, 140), updatedAt: Date.now()
    };
    data.last = entry;
    data.recent = [entry].concat(data.recent.filter(function (r) {
      return r.book !== entry.book;
    })).slice(0, 5);
    save();
  }
  function fmtDate(ts) {
    var d = new Date(ts);
    return d.getFullYear() + "." + (d.getMonth() + 1) + "." + d.getDate();
  }
  window.KRCCStudy = {
    getAll: function () { return data; },
    toggleBookmark: toggleBookmark, removeBookmark: removeBookmark,
    findBookmark: findBookmark, saveMemo: saveMemo, removeMemo: removeMemo,
    setLast: setLast, linkFor: linkFor
  };

  var page = document.body.dataset.page || "";

  /* ================= 홈: 이어 읽기 + 내 기록 요약 ================= */
  if (page === "" && document.getElementById("homeSections")) {
    var renderHome = function () {
      if (!data.last && !data.bookmarks.length && !data.memos.length) return;
      var wrap = document.getElementById("homeSections");
      var old = document.getElementById("studyHome");
      if (old) old.remove();
      var sec = document.createElement("section");
      sec.className = "block simple-page study-home";
      sec.id = "studyHome";
      var html = "<h2 class=\"az-title\">이어 읽기</h2>";
      if (data.last) {
        html += '<p class="study-last"><a href="' + esc(linkFor(data.last)) + '">' +
          esc(data.last.bookTitle) + "</a>" +
          (data.last.chLabel ? ' <span class="muted">' + esc(data.last.chLabel) + "</span>" : "") +
          ' <a class="study-go" href="' + esc(linkFor(data.last)) + '">이어 읽기 →</a></p>';
        if (data.recent.length > 1) {
          html += '<ul class="study-list">' + data.recent.slice(1).map(function (r) {
            return '<li><a href="' + esc(linkFor(r)) + '">' + esc(r.bookTitle) + "</a>" +
              (r.chLabel ? ' <span class="muted small">' + esc(r.chLabel) + "</span>" : "") + "</li>";
          }).join("") + "</ul>";
        }
      }
      if (data.bookmarks.length || data.memos.length) {
        html += '<p class="small muted">북마크 ' + data.bookmarks.length + "개 · 메모 " +
          data.memos.length + "개 — 책을 열어 독서 도구 모음의 「내 기록」에서 볼 수 있습니다.</p>";
        var recentItems = data.bookmarks.slice(0, 3).map(function (b) {
          return { it: b, kind: "북마크" };
        }).concat(data.memos.slice(0, 3).map(function (m) {
          return { it: m, kind: "메모" };
        }));
        html += '<ul class="study-list">' + recentItems.map(function (x) {
          return '<li><span class="study-kind">' + x.kind + '</span> <a href="' +
            esc(linkFor(x.it)) + '">' + esc(x.it.bookTitle) + "</a>" +
            (x.it.chLabel ? ' <span class="muted small">' + esc(x.it.chLabel) + "</span>" : "") +
            (x.kind === "메모" ? '<br><span class="small">' + esc(cleanText(x.it.text, 80)) + "</span>" : "") +
            "</li>";
        }).join("") + "</ul>";
      }
      html += '<p class="small muted">기록은 이 기기에만 저장됩니다. 다른 기기와 동기화되지 않습니다.</p>';
      sec.innerHTML = html;
      wrap.insertBefore(sec, wrap.firstChild);
    };
    renderHome();
    /* 사이트 설정이 홈 섹션 순서를 다시 잡은 뒤에도 맨 위에 두기 */
    setTimeout(renderHome, 1200);
    return;
  }

  /* ================= 검색: 본문 결과 문단 북마크·메모 ================= */
  if (page === "search") {
    var resultsBox = document.getElementById("searchResults");
    if (!resultsBox) return;
    function decorateHits() {
      var hits = resultsBox.querySelectorAll(".body-hit:not([data-study])");
      Array.prototype.forEach.call(hits, function (hit) {
        hit.setAttribute("data-study", "1");
        var a = hit.querySelector("a.body-hit-link");
        if (!a) return;
        var u;
        try { u = new URL(a.getAttribute("href"), location.href); } catch (e) { return; }
        var article = hit.closest ? hit.closest("article") : null;
        var titleEl = article ? article.querySelector("h3 a") : null;
        var mainEl = hit.querySelector(".snippet-main");
        var spot = {
          book: u.searchParams.get("book") || "",
          ch: u.searchParams.get("ch") || "",
          pid: u.hash ? decodeURIComponent(u.hash.slice(1)) : null,
          bookTitle: titleEl ? cleanText(titleEl.textContent, 80) : "",
          chLabel: "",
          excerpt: mainEl ? cleanText(mainEl.textContent, 140) : ""
        };
        if (!spot.book || !spot.ch) return;
        var bar = document.createElement("div");
        bar.className = "study-hit-bar";
        var bmBtn = document.createElement("button");
        bmBtn.type = "button";
        bmBtn.className = "tool-btn study-hit-btn";
        var syncBm = function () {
          var on = !!findBookmark(spot);
          bmBtn.textContent = on ? "북마크됨 ✓" : "북마크";
          bmBtn.setAttribute("aria-pressed", on ? "true" : "false");
        };
        syncBm();
        bmBtn.addEventListener("click", function () { toggleBookmark(spot); syncBm(); });
        var memoBtn = document.createElement("button");
        memoBtn.type = "button";
        memoBtn.className = "tool-btn study-hit-btn";
        memoBtn.textContent = "메모";
        var editor = document.createElement("div");
        editor.className = "study-hit-editor";
        editor.hidden = true;
        editor.innerHTML = '<label class="sr-only">이 문단에 메모</label>' +
          '<textarea rows="3" placeholder="이 문단에 대한 메모를 적어 보세요"></textarea>' +
          '<div class="study-row"><button type="button" class="tool-btn" data-act="save">메모 저장</button>' +
          '<button type="button" class="tool-btn" data-act="cancel">취소</button>' +
          '<span class="small muted" data-role="msg" aria-live="polite"></span></div>';
        memoBtn.addEventListener("click", function () {
          editor.hidden = !editor.hidden;
          if (!editor.hidden) editor.querySelector("textarea").focus();
        });
        editor.addEventListener("click", function (e) {
          var act = e.target.getAttribute && e.target.getAttribute("data-act");
          if (act === "cancel") { editor.hidden = true; return; }
          if (act !== "save") return;
          var ta = editor.querySelector("textarea");
          var msg = editor.querySelector('[data-role="msg"]');
          if (!ta.value.trim()) { msg.textContent = "메모 내용을 적어 주세요."; return; }
          saveMemo(spot, ta.value);
          ta.value = "";
          msg.textContent = saveFailed ? "저장에 실패했습니다(기기 저장 공간 부족)." : "메모를 저장했습니다.";
          memoBtn.textContent = "메모 ✓";
        });
        bar.appendChild(bmBtn);
        bar.appendChild(memoBtn);
        hit.appendChild(bar);
        hit.appendChild(editor);
      });
    }
    new MutationObserver(decorateHits).observe(resultsBox, { childList: true, subtree: true });
    decorateHits();
    return;
  }

  /* ================= 독서 화면 ================= */
  if (page !== "reader") return;
  var params = new URLSearchParams(location.search);
  var bookSlug = params.get("book") || "city-of-god";
  var toolbar = document.getElementById("readerToolbar");
  var chapterBody = document.getElementById("chapterBody");
  if (!toolbar || !chapterBody) return;

  function currentChKey() {
    var p = new URLSearchParams(location.search);
    if (p.get("ch")) return p.get("ch");
    /* chi로 들어온 경우 목차 현재 항목 링크에서 장 key를 읽는다 */
    var cur = document.querySelector('#tocList a[aria-current="true"]');
    if (cur) {
      var m = (cur.getAttribute("href") || "").match(/[?&]ch=([^&#]+)/);
      if (m) return decodeURIComponent(m[1]);
    }
    return "preface";
  }
  function bookTitle() {
    var h1 = document.getElementById("bookH1");
    if (!h1) return bookSlug;
    /* H1은 "영어 제목 <span>한국어 제목</span>" 구조다. 기록에는 한국어 제목만
       남긴다(홈 이어 읽기에 영어 제목까지 길게 나오지 않도록). */
    var ko = h1.querySelector("span");
    var koText = ko ? cleanText(ko.textContent, 80) : "";
    return koText || cleanText(h1.textContent, 80);
  }
  function chLabel() {
    var t = document.getElementById("chapterTitle");
    return t ? cleanText(t.textContent, 80) : "";
  }
  /* 문단 요소들: 나눠 표시된 조각은 data-pid, 나란히 보기는 .parallel[id] */
  function paraEls() {
    var els = chapterBody.querySelectorAll("[data-pid], .parallel[id], p.body[id]");
    var seen = {}, out = [];
    Array.prototype.forEach.call(els, function (el) {
      var pid = el.getAttribute("data-pid") || el.id;
      if (!pid || seen[pid]) return;
      seen[pid] = true;
      out.push({ pid: pid, el: el });
    });
    return out;
  }
  function paraText(pid) {
    var pieces = chapterBody.querySelectorAll('[data-pid="' + pid + '"]');
    if (pieces.length) {
      /* 나란히 보기에서는 한국어 칸만, 아니면 조각 전체 */
      var ko = [];
      Array.prototype.forEach.call(pieces, function (p) {
        if (p.classList.contains("col-ko")) ko.push(p.textContent);
      });
      var src = ko.length ? ko : Array.prototype.map.call(pieces, function (p) { return p.textContent; });
      return cleanText(src.join(" "), 140);
    }
    var el = document.getElementById(pid);
    if (!el) return "";
    var koCol = el.querySelector ? el.querySelector(".col-ko") : null;
    return cleanText((koCol || el).textContent, 140);
  }

  var selectedPid = null;   /* 눌러서 고른 문단 */
  var currentPid = null;    /* 화면 위쪽에 와 있는 문단 */
  function spotFor(pid) {
    return {
      book: bookSlug, bookTitle: bookTitle(), ch: currentChKey(),
      chLabel: chLabel(), pid: pid || null,
      excerpt: pid ? paraText(pid) : ""
    };
  }
  function activePid() { return selectedPid || currentPid; }

  /* ---- 도구 모음 버튼 ---- */
  function makeBtn(id, label) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "tool-btn study-tool";
    b.id = id;
    b.textContent = label;
    return b;
  }
  var bmBtn = makeBtn("studyBookmarkBtn", "북마크");
  var memoBtn = makeBtn("studyMemoBtn", "메모");
  var listBtn = makeBtn("studyListBtn", "내 기록");
  listBtn.setAttribute("aria-expanded", "false");
  var toggleBtn = document.getElementById("toolbarToggle");
  [bmBtn, memoBtn, listBtn].forEach(function (b) {
    if (toggleBtn) toolbar.insertBefore(b, toggleBtn);
    else toolbar.appendChild(b);
  });

  /* ---- 기록 패널 ---- */
  var panel = document.createElement("section");
  panel.className = "study-panel";
  panel.id = "studyPanel";
  panel.hidden = true;
  panel.setAttribute("aria-label", "북마크와 메모");
  panel.innerHTML =
    '<div class="study-panel-head"><h2>내 기록</h2>' +
    '<button type="button" class="tool-btn" id="studyClose">닫기</button></div>' +
    '<p class="small muted">북마크·메모·이어 읽기는 이 기기에만 저장됩니다. 다른 기기와 동기화되지 않습니다. ' +
    '문단을 누르면 그 문단을 고를 수 있습니다.</p>' +
    '<p class="study-spot" id="studySpot"></p>' +
    '<div class="study-row">' +
    '<button type="button" class="tool-btn" id="studyBmToggle">이 문단 북마크</button>' +
    '<label class="study-chapter-check"><input type="checkbox" id="studyChapterMemo"> 장 전체에 메모</label></div>' +
    '<label class="study-memo-label" for="studyMemoText">메모</label>' +
    '<textarea id="studyMemoText" rows="3" placeholder="고른 문단(또는 장 전체)에 대한 메모를 적어 보세요"></textarea>' +
    '<div class="study-row">' +
    '<button type="button" class="tool-btn" id="studyMemoSave">메모 저장</button>' +
    '<button type="button" class="tool-btn" id="studyMemoCancel" hidden>수정 취소</button>' +
    '<span class="small muted" id="studyMsg" aria-live="polite"></span></div>' +
    '<h3>북마크 <span class="muted" id="studyBmCount"></span></h3>' +
    '<ul class="study-list" id="studyBmList"></ul>' +
    '<h3>메모 <span class="muted" id="studyMemoCount"></span></h3>' +
    '<ul class="study-list" id="studyMemoList"></ul>' +
    '<h3>이어 읽기</h3><ul class="study-list" id="studyRecentList"></ul>';
  toolbar.parentNode.insertBefore(panel, toolbar.nextSibling);

  var spotEl = panel.querySelector("#studySpot");
  var msgEl = panel.querySelector("#studyMsg");
  var memoText = panel.querySelector("#studyMemoText");
  var chapterCheck = panel.querySelector("#studyChapterMemo");
  var memoSaveBtn = panel.querySelector("#studyMemoSave");
  var memoCancelBtn = panel.querySelector("#studyMemoCancel");
  var bmToggleBtn = panel.querySelector("#studyBmToggle");
  var editingMemoId = null;
  var editingSpot = null;

  function say(msg) { msgEl.textContent = msg; }

  function itemHTML(it, kind) {
    var head = '<a href="' + esc(linkFor(it)) + '">' + esc(it.bookTitle) + "</a>" +
      (it.chLabel ? ' <span class="muted small">' + esc(it.chLabel) + "</span>" : "") +
      (it.pid ? "" : ' <span class="muted small">(장 전체)</span>') +
      ' <span class="muted small">' + fmtDate(it.createdAt) + "</span>";
    var body = "";
    if (kind === "memo") body = '<div class="study-memo-body">' + esc(it.text) + "</div>";
    if (it.excerpt) body += '<div class="small muted study-excerpt">' + esc(it.excerpt) + "</div>";
    var acts = kind === "memo"
      ? '<button type="button" class="study-mini" data-edit-memo="' + it.id + '">수정</button>' +
        '<button type="button" class="study-mini" data-del-memo="' + it.id + '">삭제</button>'
      : '<button type="button" class="study-mini" data-del-bm="' + it.id + '">삭제</button>';
    return "<li>" + head + body + '<div class="study-item-acts">' + acts + "</div></li>";
  }

  function renderLists() {
    panel.querySelector("#studyBmCount").textContent = data.bookmarks.length + "개";
    panel.querySelector("#studyMemoCount").textContent = data.memos.length + "개";
    panel.querySelector("#studyBmList").innerHTML = data.bookmarks.length
      ? data.bookmarks.map(function (b) { return itemHTML(b, "bookmark"); }).join("")
      : '<li class="muted small">아직 북마크가 없습니다. 도구 모음의 「북마크」를 눌러 지금 문단을 표시해 보세요.</li>';
    panel.querySelector("#studyMemoList").innerHTML = data.memos.length
      ? data.memos.map(function (m) { return itemHTML(m, "memo"); }).join("")
      : '<li class="muted small">아직 메모가 없습니다.</li>';
    panel.querySelector("#studyRecentList").innerHTML = data.recent.length
      ? data.recent.map(function (r) {
          return '<li><a href="' + esc(linkFor(r)) + '">' + esc(r.bookTitle) + "</a>" +
            (r.chLabel ? ' <span class="muted small">' + esc(r.chLabel) + "</span>" : "") + "</li>";
        }).join("")
      : '<li class="muted small">읽은 기록이 없습니다.</li>';
  }

  function refreshMarks() {
    var ch = currentChKey();
    var bmPids = {}, memoPids = {};
    data.bookmarks.forEach(function (b) {
      if (b.book === bookSlug && b.ch === ch && b.pid) bmPids[b.pid] = true;
    });
    data.memos.forEach(function (m) {
      if (m.book === bookSlug && m.ch === ch && m.pid) memoPids[m.pid] = true;
    });
    Array.prototype.forEach.call(
      chapterBody.querySelectorAll("[data-pid], .parallel[id], p.body[id]"),
      function (el) {
        var pid = el.getAttribute("data-pid") || el.id;
        el.classList.toggle("study-bookmarked", !!bmPids[pid]);
        el.classList.toggle("study-has-memo", !!memoPids[pid]);
        el.classList.toggle("study-selected", pid === selectedPid);
      });
  }

  function refreshSpot() {
    var pid = activePid();
    var spot = spotFor(pid);
    var label = spot.chLabel || "이 장";
    spotEl.innerHTML = "지금 위치: <strong>" + esc(label) + "</strong>" +
      (pid ? (selectedPid ? " · 고른 문단" : " · 읽고 있는 문단") : "") +
      (spot.excerpt ? '<br><span class="small muted">' + esc(spot.excerpt) + "</span>" : "");
    var on = !!findBookmark(spot);
    bmBtn.textContent = on ? "북마크됨 ✓" : "북마크";
    bmBtn.setAttribute("aria-pressed", on ? "true" : "false");
    bmToggleBtn.textContent = on ? "북마크 해제" : (pid ? "이 문단 북마크" : "이 장 북마크");
    listBtn.textContent = "내 기록" +
      (data.bookmarks.length + data.memos.length
        ? " (" + (data.bookmarks.length + data.memos.length) + ")" : "");
  }
  function refreshAll() { renderLists(); refreshMarks(); refreshSpot(); }

  function openPanel(focusMemo) {
    panel.hidden = false;
    listBtn.setAttribute("aria-expanded", "true");
    refreshAll();
    if (focusMemo) memoText.focus();
  }
  function closePanel() {
    panel.hidden = true;
    listBtn.setAttribute("aria-expanded", "false");
  }
  listBtn.addEventListener("click", function () {
    if (panel.hidden) openPanel(false); else closePanel();
  });
  panel.querySelector("#studyClose").addEventListener("click", closePanel);
  memoBtn.addEventListener("click", function () { openPanel(true); });

  function doToggleBookmark() {
    var res = toggleBookmark(spotFor(activePid()));
    say(saveFailed ? "저장에 실패했습니다(기기 저장 공간 부족)."
      : res.added ? "북마크를 저장했습니다." : "북마크를 해제했습니다.");
    refreshAll();
  }
  bmBtn.addEventListener("click", doToggleBookmark);
  bmToggleBtn.addEventListener("click", doToggleBookmark);

  memoSaveBtn.addEventListener("click", function () {
    if (!memoText.value.trim()) { say("메모 내용을 적어 주세요."); memoText.focus(); return; }
    var spot = editingSpot || spotFor(chapterCheck.checked ? null : activePid());
    var saved = saveMemo(spot, memoText.value, editingMemoId);
    if (!saved) { say("메모 내용을 적어 주세요."); return; }
    say(saveFailed ? "저장에 실패했습니다(기기 저장 공간 부족)."
      : editingMemoId ? "메모를 수정했습니다." : "메모를 저장했습니다.");
    editingMemoId = null;
    editingSpot = null;
    memoText.value = "";
    memoSaveBtn.textContent = "메모 저장";
    memoCancelBtn.hidden = true;
    chapterCheck.checked = false;
    refreshAll();
  });
  memoCancelBtn.addEventListener("click", function () {
    editingMemoId = null;
    editingSpot = null;
    memoText.value = "";
    memoSaveBtn.textContent = "메모 저장";
    memoCancelBtn.hidden = true;
    say("");
  });

  panel.addEventListener("click", function (e) {
    var t = e.target;
    if (!t.getAttribute) return;
    var delBm = t.getAttribute("data-del-bm");
    var delMemo = t.getAttribute("data-del-memo");
    var editMemo = t.getAttribute("data-edit-memo");
    if (delBm) { removeBookmark(delBm); say("북마크를 삭제했습니다."); refreshAll(); }
    if (delMemo) {
      if (window.confirm("이 메모를 삭제할까요?")) {
        removeMemo(delMemo);
        say("메모를 삭제했습니다.");
        refreshAll();
      }
    }
    if (editMemo) {
      var m = null;
      data.memos.forEach(function (x) { if (x.id === editMemo) m = x; });
      if (!m) return;
      editingMemoId = m.id;
      editingSpot = { book: m.book, bookTitle: m.bookTitle, ch: m.ch,
                      chLabel: m.chLabel, pid: m.pid, excerpt: m.excerpt };
      memoText.value = m.text;
      memoSaveBtn.textContent = "메모 수정 저장";
      memoCancelBtn.hidden = false;
      say("메모를 고치는 중입니다: " + m.bookTitle + (m.chLabel ? " · " + m.chLabel : ""));
      memoText.focus();
    }
  });

  /* 문단 눌러 고르기 (각주·링크 클릭은 그대로 둔다) */
  chapterBody.addEventListener("click", function (e) {
    if (e.target.closest && e.target.closest("a, button")) return;
    var el = e.target.closest ? e.target.closest("[data-pid], .parallel[id], p.body[id]") : null;
    if (!el) return;
    var pid = el.getAttribute("data-pid") || el.id;
    selectedPid = selectedPid === pid ? null : pid;
    refreshMarks();
    refreshSpot();
  });

  /* 읽고 있는 문단 추적 + 이어 읽기 저장 */
  var scrollTick = false, lastSaveTimer = null;
  function updateCurrent() {
    var list = paraEls();
    if (!list.length) return;
    var line = window.innerHeight * 0.4;
    var cur = list[0].pid;
    for (var i = 0; i < list.length; i++) {
      if (list[i].el.getBoundingClientRect().top <= line) cur = list[i].pid;
      else break;
    }
    if (cur !== currentPid) {
      currentPid = cur;
      if (!selectedPid) refreshSpot();
    }
    if (lastSaveTimer) clearTimeout(lastSaveTimer);
    lastSaveTimer = setTimeout(function () {
      if (chLabel()) setLast(spotFor(currentPid));
      refreshSpot();
    }, 800);
  }
  window.addEventListener("scroll", function () {
    if (scrollTick) return;
    scrollTick = true;
    requestAnimationFrame(function () { scrollTick = false; updateCurrent(); });
  }, { passive: true });
  window.addEventListener("pagehide", function () {
    if (chLabel() && paraEls().length) setLast(spotFor(currentPid || activePid()));
  });

  /* 장이 바뀌면(목차·이전/다음·언어 전환) 표시와 위치를 다시 잡는다 */
  var bodyObserver = new MutationObserver(function () {
    if (!paraEls().length) return;
    selectedPid = null;
    currentPid = null;
    refreshAll();
    updateCurrent();
    if (chLabel()) setLast(spotFor(currentPid));
  });
  bodyObserver.observe(chapterBody, { childList: true });
  refreshAll();
})();
