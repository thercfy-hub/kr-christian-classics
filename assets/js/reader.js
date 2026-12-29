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
  /* books.json 전체 목차(그룹 정보 g/g2 포함). 장 파일과 1:1이면 독서 목차도
     이 항목으로 그려 도서 상세와 순번·그룹이 일치한다. */
  var bookTocAll = null;
  var tocCollapsed = {};
  /* 성경 구절 찾기에서 온 문단 하이라이트 대상(hl=1일 때만). 목차 이동 시 해제된다. */
  var highlightPid = params.get("hl") && location.hash ? location.hash.slice(1) : null;
  var popup = $("#fnPopup"), backdrop = $("#fnBackdrop"), lastRef = null, lastFocus = null;

  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]; }); }
  /* 본문에 남은 마크다운 강조(**굵게**, *기울임*)를 표시 단계에서 변환한다. 데이터는 불변. */
  function mdEmph(html) {
    return html.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
               .replace(/\*([^*\n]+)\*/g, "<em>$1</em>");
  }
  function refLinks(text) {
    return mdEmph(esc(text)).replace(/(Psalm|James|1 Peter|2 Peter|John|Romans|Genesis|Matthew|Ephesians)\s+(\d+:\d+(?:–\d+)?)/g,
      function (m) { return '<a class="ref-link" href="bible.html?ref=' + encodeURIComponent(m) + '">' + m + '</a>'; });
  }
  /* ---------- 각주 ----------
     형태가 두 가지다.
     1) 구조화 각주: 본문 {{fn:N}} 표시 + 장 footnotes 배열 (43권)
     2) 대괄호 각주: 본문 [N] 표시 + "[N] ..." 각주 문단이 본문에 섞인 형태
        (샤프 교부집 등 104권, 각주 문단 약 15.9만 개)
     어느 쪽이든 기본은 접힌 상태이고, 표시를 누르면 그 자리에서 펼쳐진다.
     데이터는 건드리지 않고 표시 단계에서만 분리한다(문단 id 불변). */
  var fnIndex = null; /* {enabled, fnParaIds:{}, claims:{ko:{pid:[fnPid]}, en:{...}}, fnText:{pid:{n,ko,en}}} */
  function buildFootnoteIndex() {
    fnIndex = { enabled: false, fnParaIds: {}, claims: { ko: {}, en: {} }, fnText: {} };
    if (!data) return;
    var paras = [];
    data.chapters.forEach(function (c) { c.paragraphs.forEach(function (p) { paras.push(p); }); });
    var fnRe = /^\[(\d+)\]\s/;
    function fnNum(text) { var m = text && text.match(fnRe); return m ? +m[1] : null; }
    var fnCount = 0, bodyMarkParas = 0;
    paras.forEach(function (p) {
      var n = fnNum(p.ko) !== null ? fnNum(p.ko) : fnNum(p.en);
      if (n !== null) {
        fnCount++;
        fnIndex.fnParaIds[p.id] = n;
        fnIndex.fnText[p.id] = {
          n: n,
          ko: p.ko ? p.ko.replace(fnRe, "") : null,
          en: p.en ? p.en.replace(fnRe, "") : null
        };
      } else if ((p.ko && /\[\d+\]/.test(p.ko)) || (p.en && /\[\d+\]/.test(p.en))) {
        bodyMarkParas++;
      }
    });
    /* 각주 문단과 본문 표시가 모두 충분한 책만 분리한다.
       한쪽만 있는 책(본문 번호 목록 등)은 오탐을 막기 위해 그대로 둔다. */
    if (fnCount < 10 || bodyMarkParas < 10) return;
    fnIndex.enabled = true;
    ["ko", "en"].forEach(function (lang) {
      /* 번호별 각주 문단 위치 목록. 표시는 뒤에 오는 같은 번호 각주를 차례로 차지한다
         (각주 묶음이 본문 구간 뒤에 오는 CCEL 구조). 뒤에 없으면 앞의 미사용 각주. */
      var byNum = {};
      paras.forEach(function (p, i) {
        var n = fnNum(p[lang]);
        if (n !== null && fnIndex.fnParaIds[p.id] !== undefined) {
          (byNum[n] = byNum[n] || []).push({ pos: i, pid: p.id });
        }
      });
      var claimed = {};
      paras.forEach(function (p, i) {
        if (fnIndex.fnParaIds[p.id] !== undefined) return;
        var text = p[lang];
        if (!text || !/\[\d+\]/.test(text)) return;
        var list = [];
        var re = /\[(\d+)\]/g, m;
        while ((m = re.exec(text)) !== null) {
          var cand = byNum[+m[1]] || [], pick = null;
          for (var j = 0; j < cand.length; j++) {
            if (!claimed[cand[j].pid] && cand[j].pos > i) { pick = cand[j]; break; }
          }
          if (!pick) {
            for (var k = cand.length - 1; k >= 0; k--) {
              if (!claimed[cand[k].pid]) { pick = cand[k]; break; }
            }
          }
          if (pick) claimed[pick.pid] = true;
          list.push(pick ? pick.pid : null);
        }
        fnIndex.claims[lang][p.id] = list;
      });
    });
  }
  function isFnPara(p) {
    return !!(fnIndex && fnIndex.enabled && fnIndex.fnParaIds[p.id] !== undefined);
  }
  /* Render one paragraph's text (either language) with scripture links + footnote buttons.
     A paragraph's Korean text lives in p.ko; when it is null the "번역 준비 중" panel shows. */
  /* ---------- 긴 문단 나누기 (표시 단계) ----------
     폰 화면에서 한 문단이 너무 길면 읽기 힘들어, 일정 길이를 넘는 문단을
     문장 경계에서 나눠 여러 문단처럼 보여준다. 데이터·문단 id는 불변이라
     앵커·하이라이트·각주·검색 착지는 그대로 동작한다.
     한국어 460자 초과 문단을 약 300자 조각으로, 영어는 720자 초과를 약 480자로.
     인용부호(굽은·홑·곧은)·괄호 안쪽 경계는 피하고, 약어(St.·Thes. 등)·소수점·이니셜·
     홀로 선 목록 번호 뒤에서는 끊지 않는다. 공백 뒤 각주 표시는 앞 문장에 붙인다.
     문장 경계가 없어 너무 길게 남은 조각은 절 표시 앞이나 공백에서 나눈다. */
  var ABBREV = { st:1, mr:1, mrs:1, ms:1, dr:1, rev:1, hon:1, prof:1, vs:1, etc:1,
                 no:1, vol:1, chap:1, sec:1, cf:1, viz:1, ibid:1, p:1, pp:1, ed:1,
                 trans:1, al:1, fig:1, gen:1, ex:1, lev:1, deut:1, ps:1, isa:1,
                 matt:1, rom:1, cor:1, gal:1, eph:1, phil:1, col:1, thess:1, tim:1, heb:1,
                 /* 성경 책 약어 보완 */
                 num:1, josh:1, judg:1, sam:1, chron:1, neh:1, esth:1, prov:1, eccl:1,
                 cant:1, jer:1, lam:1, ezek:1, dan:1, hos:1, obad:1, mic:1, nah:1,
                 hab:1, zeph:1, hag:1, zech:1, mal:1, thes:1, tit:1, philem:1, jas:1,
                 pet:1, psal:1, vv:1,
                 /* 학술·서지 약어 보완 */
                 lib:1, ch:1, bk:1, pt:1, sect:1, art:1, cap:1, tom:1, ann:1, sc:1,
                 ca:1, esp:1, op:1, loc:1, seq:1, ff:1, hist:1, nat:1, comm:1, ep:1,
                 serm:1, hom:1, tract:1, adv:1, contr:1, lect:1, prop:1, div:1,
                 /* 달 이름 약어 (Jul.=율리우스, Aug.=어거스틴인 경우도 함께) */
                 jan:1, feb:1, mar:1, apr:1, jun:1, jul:1, aug:1, sep:1, sept:1,
                 oct:1, nov:1, dec:1 };
  function splitParaText(text, lang) {
    var limit = lang === "en" ? 720 : 460;
    var target = lang === "en" ? 480 : 300;
    if (!text || text.length <= limit) return [text];
    /* 인용 깊이: 굽은 따옴표·홑따옴표·곧은 따옴표(" 토글)·괄호.
       곧은 따옴표는 문단 안 개수가 짝수일 때만 토글을 믿는다
       (홀수면 앞 문단에서 열린 인용일 수 있어 방향을 알 수 없다). */
    var straightTotal = (text.match(/"/g) || []).length;
    var useStraight = straightTotal % 2 === 0;
    var depth = new Array(text.length + 1), d = 0, paren = 0, straight = 0;
    var parenDepth = new Array(text.length + 1), straightDepth = new Array(text.length + 1);
    for (var i = 0; i < text.length; i++) {
      depth[i] = d; parenDepth[i] = paren; straightDepth[i] = straight;
      var c = text[i];
      if (c === "“" || c === "「" || c === "『" || c === "‘") d++;
      else if (c === "”" || c === "」" || c === "』" || c === "’") d = Math.max(0, d - 1);
      else if (c === "(") paren++;
      else if (c === ")") paren = Math.max(0, paren - 1);
      else if (c === '"' && useStraight) straight = straight ? 0 : 1;
    }
    depth[text.length] = d; parenDepth[text.length] = paren; straightDepth[text.length] = straight;
    var bounds = []; /* {pos, penalty} pos=조각이 끝나는 위치 */
    for (i = 0; i < text.length; i++) {
      c = text[i];
      if (c === "\n") { bounds.push({ pos: i, penalty: 0 }); continue; }
      var isEnd = ".!?…。".indexOf(c) !== -1;
      var isClause = ",;:".indexOf(c) !== -1;
      if (!isEnd && !isClause) continue;
      if (c === ".") {
        if (text[i + 1] === ".") continue; /* 말줄임표는 마지막 점에서만 */
        if (/\d/.test(text[i - 1] || "") && /\d/.test(text[i + 1] || "")) continue; /* 소수점 */
        var wm = text.slice(Math.max(0, i - 12), i).match(/([A-Za-z]+)$/);
        if (wm && (wm[1].length === 1 || ABBREV[wm[1].toLowerCase()])) continue; /* 이니셜·약어 */
        /* 홀로 선 목록 번호(… . 1.) 뒤에서는 끊지 않는다 — 번호가 앞 조각 끝에 남는 것 방지.
           연도(네 자리)는 문장 끝일 수 있어 제외한다. */
        var nm = text.slice(Math.max(0, i - 6), i).match(/(?:^|[\s.!?…。])([0-9]{1,3})$/);
        if (nm && !wm) continue;
      }
      var end = i + 1;
      /* 닫는 따옴표·괄호와 각주 표시는 앞 문장에 붙인다 */
      var more = true;
      while (more) {
        more = false;
        while (end < text.length && "”’\"')」』】".indexOf(text[end]) !== -1) { end++; more = true; }
        var fm = text.slice(end).match(/^(\{\{fn:\d+\}\}|\[\d+\])/);
        if (fm) { end += fm[0].length; more = true; continue; }
        /* 공백 뒤 각주 표시도 앞 문장에 붙인다("…이다. [7] 다음"에서 [7]이 다음 조각 머리에 남지 않게) */
        var fm2 = text.slice(end).match(/^[ \t]+(\{\{fn:\d+\}\}|\[\d+\])(?=[ \t\n]|$)/);
        if (fm2) { end += fm2[0].length; more = true; }
      }
      if (end < text.length && !/\s/.test(text[end])) continue;
      bounds.push({ pos: end, penalty: (isClause ? target * 0.55 : 0) +
        (depth[end] > 0 ? target * 0.6 : 0) +
        (straightDepth[end] > 0 ? target * 0.6 : 0) +
        (parenDepth[end] > 0 ? target * 0.35 : 0) });
    }
    var nPieces = Math.ceil(text.length / target);
    var ideal = text.length / nPieces;
    var minPiece = target * 0.45;
    var cuts = [], start = 0;
    for (var k = 1; k < nPieces; k++) {
      var desired = ideal * k, best = null, bestScore = Infinity;
      bounds.forEach(function (b) {
        if (b.pos - start < minPiece) return;
        if (text.length - b.pos < minPiece) return;
        var score = Math.abs(b.pos - desired) + b.penalty;
        if (score < bestScore) { bestScore = score; best = b; }
      });
      if (!best) continue; /* 한 지점에서 못 끊어도 뒤 지점은 계속 시도 */
      cuts.push(best.pos);
      start = best.pos;
    }
    var pieces = [], prev = 0;
    cuts.concat([text.length]).forEach(function (pos) {
      var seg = text.slice(prev, pos).trim();
      if (seg) pieces.push(seg);
      prev = pos;
    });
    if (!pieces.length) pieces = [text];
    /* 문장 경계가 없어 너무 길게 남은 조각(성경 본문 인용·색인 목록 등)은
       절 표시(12절) 앞이나 공백에서 한 번 더 나눈다. */
    var maxPiece = limit * 1.5, out = [];
    pieces.forEach(function (seg) {
      var rest = seg;
      while (rest.length > maxPiece) {
        var cut = -1, bestScore2 = Infinity;
        var re = /\s(?=\d{1,3}절\s)|\s/g, m;
        while ((m = re.exec(rest)) !== null) {
          var pos2 = m.index;
          if (pos2 < minPiece || rest.length - pos2 < minPiece) continue;
          var isVerse = /^\s\d{1,3}절\s/.test(rest.slice(pos2));
          var score2 = Math.abs(pos2 - target) + (isVerse ? 0 : target * 0.8);
          if (score2 < bestScore2) { bestScore2 = score2; cut = pos2; }
        }
        if (cut < 0) break;
        out.push(rest.slice(0, cut).trim());
        rest = rest.slice(cut).trim();
      }
      if (rest) out.push(rest);
    });
    return out.length ? out : [text];
  }
  /* 문단 하나를 조각 <p>들로. 첫 조각만 id를 가져 앵커가 그대로 동작하고,
     모든 조각에 data-pid를 붙여 하이라이트가 전체에 걸리게 한다.
     각주 표시 순번(occ)은 조각을 가로질러 이어진다. */
  function paraPieces(text, p, lang, cls, withId) {
    var segs = splitParaText(text, lang);
    var occState = { n: 0 };
    return segs.map(function (seg, i) {
      var c = cls;
      if (segs.length > 1 && i < segs.length - 1) c += " para-split";
      if (i > 0) c += " para-cont";
      return '<p class="' + c + '"' + (withId && i === 0 ? ' id="' + p.id + '"' : "") +
        ' data-pid="' + p.id + '">' + paraBody(seg, p, lang, occState) + "</p>";
    }).join("");
  }
  function paraBody(text, p, lang, occState) {
    occState = occState || { n: 0 };
    var claims = (fnIndex && fnIndex.enabled && fnIndex.claims[lang]) ? fnIndex.claims[lang][p.id] : null;
    return refLinks(text).replace(/\{\{fn:(\d+)\}\}/g, function (m, n) {
      return '<button type="button" class="fn-ref" data-fnkey="structured:' + n + '" data-fn="' + n + '" data-para="' + p.id + '" id="ref-' + p.id + '-fn' + n + '" aria-expanded="false" aria-label="각주 ' + n + ' 펼치기" aria-describedby="fn-hint">' + n + '</button>';
    }).replace(/\[(\d+)\]/g, function (m, n) {
      var fnPid = claims ? claims[occState.n++] : null;
      if (!fnPid) return m;
      return '<button type="button" class="fn-ref" data-fnkey="' + fnPid + '" data-fn="' + n + '" data-lang="' + lang + '" aria-expanded="false" aria-label="각주 ' + n + ' 펼치기" aria-describedby="fn-hint">' + n + '</button>';
    }).replace(/\n/g, "<br>");
  }
  function koPendingHTML(p) {
    return '<strong>한국어 번역 준비 중</strong><br><span class="small">이 문단(' + p.id + ')의 한국어 번역은 아직 준비되지 않았습니다. 영어 원문은 “English만 보기” 또는 “나란히 보기”에서 읽을 수 있습니다.</span>';
  }
  function paraHTML(p) {
    /* 대괄호 각주 문단은 본문에 섞어 보여주지 않는다. 표시를 누르면 펼쳐진다.
       검색·구절 찾기로 각주 문단 자체에 착지한 경우만 그대로 보여준다. */
    if (isFnPara(p) && p.id !== highlightPid) return "";
    /* 영어·한국어가 모두 빈 문단(표제 재배정 등으로 생긴 빈 자리)은 숨긴다.
       번역 준비 중 안내는 영어 원문이 있는데 한국어가 없을 때만 보여준다. */
    if (!p.ko && !p.en) return "";
    /* 영어 원문이 없는 문단(en이 null)은 한국어 본문으로 대신 보여준다.
       없으면 paraBody가 "null"이라는 글자를 그대로 찍어낸다. */
    var enText = p.en || p.ko, enLang = p.en ? "en" : "ko";
    if (mode === "ko") {
      if (p.ko) return paraPieces(p.ko, p, "ko", "body", true);
      return '<p class="body para-ko" id="' + p.id + '">' + koPendingHTML(p) + '</p>';
    }
    if (mode === "parallel") {
      var koCol = p.ko
        ? paraPieces(p.ko, p, "ko", "body col-ko", false)
        : '<p class="body col-ko para-ko">' + koPendingHTML(p) + '</p>';
      return '<div class="parallel" id="' + p.id + '">' +
        '<div><div class="col-label">ENGLISH</div>' + paraPieces(enText, p, enLang, "body col-en", false) + '</div>' +
        '<div><div class="col-label">한국어</div>' + koCol + '</div></div>';
    }
    return paraPieces(enText, p, enLang, "body", true);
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
    buildFootnoteIndex();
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
    /* 장 단위 목차 책은 쪽 청크 라벨 대신 목차 항목 라벨을 제목으로 쓴다.
       한 청크에 장 항목이 여럿이면 해시 문단 위치로 현재 장을 정한다. */
    var tocEntry = null;
    if (bookToc && bookToc.length) {
      var hashPid = location.hash ? location.hash.slice(1) : null;
      var pidPos = {};
      current.paragraphs.forEach(function (p, i) { pidPos[p.id] = i; });
      bookToc.forEach(function (t) {
        if (t.chi < idx) tocEntry = t;
        else if (t.chi === idx) {
          if (!tocEntry || tocEntry.chi < idx) tocEntry = t;
          else if (hashPid && t.pid && pidPos[t.pid] !== undefined &&
                   pidPos[hashPid] !== undefined && pidPos[t.pid] <= pidPos[hashPid]) tocEntry = t;
        }
      });
    }
    var heading = tocEntry
      ? (((tocEntry.g || tocEntry.g2) ? (tocEntry.g || tocEntry.g2) + " " : "") + tocLabel(tocEntry.n, tocEntry.title))
      : chapterLabel(current);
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
    /* TOC — 클릭하면 새로고침 없이 해당 장으로 이동한다(data-ch).
       2단계 목차: 표제가 바뀌는 지점이 그룹 경계(books.json toc의 g/g2).
       그룹 헤더를 누르면 접히고, 순번은 장 항목에만 붙는다. */
    var toc = $("#tocList");
    function stripGroup(t) {
      var n = (t.n || "").trim();
      if (t.g && n.indexOf(t.g + " ") === 0) n = n.slice(t.g.length + 1);
      if (t.g2 && n.indexOf(t.g2 + " ") === 0) n = n.slice(t.g2.length + 1);
      if (n.indexOf("· ") === 0) n = n.slice(2);
      return n;
    }
    /* 항목 라벨: 장 단위 항목은 "2-5 죄의 동기에 관하여"처럼 번호+짧은 제목. */
    function shortTitle(title) {
      var t = (title || "").trim().replace(/^[—\-–:\s]+/, "").replace(/\.$/, "");
      if (t.length > 26) {
        var seps = [", ", "; ", " — ", "—"];
        for (var i = 0; i < seps.length; i++) {
          var p = t.indexOf(seps[i]);
          if (p >= 6) { t = t.slice(0, p).trim(); break; }
        }
      }
      return t.length > 26 ? t.slice(0, 26).trim() + "…" : t;
    }
    function itemNum(t) {
      var n = stripGroup(t), m;
      if ((m = n.match(/^(\d+)-(\d+)$/))) {
        if (t.g2 || /^제\d+권$/.test(t.g || "")) return m[2];
        return n;
      }
      if (/^\d+$/.test(n)) return n;
      if ((m = n.match(/^제(\d+)권 제(\d+)장$/))) return t.g2 ? m[2] : m[1] + "-" + m[2];
      if ((m = n.match(/^제(\d+)장(?:\s*\(\d+부\))?$/))) return m[1];
      if ((m = n.match(/^§\s*(\d+)\.?\s*(.*)$/))) { t._secTitle = m[2]; return m[1]; }
      return null;
    }
    function itemLabel(t) {
      var num = itemNum(t);
      /* 숫자 뒤에 점을 찍는다: 장 번호 항목은 "5. 제목". */
      var lt = t.title || t._secTitle || "";
      if (num) return { num: num, label: num + "." + (lt ? " " + shortTitle(lt) : "") };
      return { num: null, label: tocLabel(stripGroup(t), t.title, true) };
    }
    /* 그룹 정규화: g 없이 g2(권)만 있는 책은 g2를 그룹으로 올리고,
       g와 g2가 같은 이름이면 하위 헤더를 만들지 않는다(이중 헤더 방지). */
    function effGroup(t) {
      return { g: t.g || t.g2 || null,
               g2: (t.g && t.g2 && t.g !== t.g2) ? t.g2 : null };
    }
    var tocItems = null;
    if (bookToc && bookToc.length) {
      tocItems = bookToc.map(function (t) {
        var target = chs[t.chi];
        if (!target) return null;
        var il = itemLabel(t), eg = effGroup(t);
        return { g: eg.g, g2: eg.g2, key: target.key, pid: t.pid || null,
                 cur: t === tocEntry, num: il.num, label: il.label };
      }).filter(Boolean);
    } else if (bookTocAll && bookTocAll.length === chs.length) {
      tocItems = bookTocAll.map(function (t, i) {
        if (t.empty) return null;
        var il = itemLabel(t), eg = effGroup(t);
        return { g: eg.g, g2: eg.g2, key: chs[i].key, pid: t.pid || null,
                 cur: i === idx, num: il.num, label: il.label };
      }).filter(Boolean);
    } else {
      tocItems = visible.map(function (c) {
        var il = itemLabel({ n: c.n, title: c.titleKo || (/[가-힣]/.test(c.title || "") ? c.title : "") });
        return { g: null, g2: null, key: c.key, pid: null,
                 cur: c.key === current.key, num: il.num, label: il.label };
      });
    }
    var hasGroups = tocItems.some(function (x) { return x.g; });
    /* 번호 없는 항목(머리말 등)은 전체 순번 뒤에 점을 찍어 "1. 머리말"로.
       장 번호 항목은 itemLabel에서 이미 "5. 제목" 형태다. 그룹 헤더에는 번호 없음. */
    tocItems.forEach(function (x, i) {
      x.html = '<li><a href="reader.html?book=' + bookSlug + '&ch=' + x.key + (x.pid ? '#' + x.pid : '') + '" data-ch="' + x.key + '"' + (x.pid ? ' data-pid="' + x.pid + '"' : '') + (x.cur ? ' aria-current="true"' : '') + '>' + (x.num ? '' : (i + 1) + '. ') + esc(x.label) + '</a></li>';
    });
    var tools = $("#tocTools");
    if (tools) tools.hidden = !hasGroups;
    if (!hasGroups) {
      toc.innerHTML = tocItems.map(function (x) { return x.html; }).join("");
    } else {
      var runs = [];
      tocItems.forEach(function (x) {
        var last = runs[runs.length - 1];
        if (last && last.g === x.g) last.items.push(x);
        else runs.push({ g: x.g, items: [x] });
      });
      var gi = 0;
      toc.innerHTML = runs.map(function (r) {
        if (!r.g) return r.items.map(function (x) { return x.html; }).join("");
        gi++;
        var outerGi = gi;
        var subs = [];
        r.items.forEach(function (x) {
          var last = subs[subs.length - 1];
          if (last && last.g2 === x.g2) last.items.push(x);
          else subs.push({ g2: x.g2, items: [x] });
        });
        var inner = subs.map(function (s) {
          if (!s.g2) return s.items.map(function (x) { return x.html; }).join("");
          gi++;
          var open2 = !tocCollapsed[gi];
          return '<li class="toc-group toc-group2"><button type="button" class="toc-group-btn" aria-expanded="' + open2 + '" data-toc-group="' + gi + '">' + esc(s.g2) + ' <span class="toc-count">' + s.items.length + '</span></button>' +
            '<ul class="toc-sub"' + (open2 ? "" : " hidden") + '>' + s.items.map(function (x) { return x.html; }).join("") + '</ul></li>';
        }).join("");
        var open = !tocCollapsed[outerGi];
        /* 현재 읽는 항목이 든 그룹은 접혀 있어도 펼쳐서 보여준다. */
        if (r.items.some(function (x) { return x.cur; })) open = true;
        return '<li class="toc-group"><button type="button" class="toc-group-btn" aria-expanded="' + open + '" data-toc-group="' + outerGi + '">' + esc(r.g) + ' <span class="toc-count">' + r.items.length + '</span></button>' +
          '<ul class="toc-sub"' + (open ? "" : " hidden") + '>' + inner + '</ul></li>';
      }).join("");
    }
    if (data.nextNote) toc.innerHTML += '<li><a class="disabled" href="#" onclick="return false" aria-disabled="true">' + esc(data.nextNote) + '</a></li>';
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
    /* 장 끝 각주 목록: 기본 접힌 상태(<details>), 눌러서 펼친다.
       구조화 각주는 장 footnotes 배열, 대괄호 각주는 이 장 표시가 차지한 각주 문단. */
    var fl = $("#footnotesList");
    var fnItems = [];
    if (current.footnotes && current.footnotes.length) {
      fnItems = current.footnotes.map(function (f) {
        return '<li id="fn-' + current.key + '-' + f.n + '"><strong>' + f.n + '.</strong> ' + esc(f.text) + "</li>";
      });
    } else if (fnIndex && fnIndex.enabled) {
      var seen = {}, lang = mode === "en" ? "en" : "ko";
      function pushFn(fnPid) {
        if (!fnPid || seen[fnPid]) return;
        seen[fnPid] = true;
        var f = fnIndex.fnText[fnPid];
        var text = (lang === "en" ? f.en : f.ko) || f.ko || f.en || "";
        fnItems.push('<li id="fn-' + fnPid + '"><strong>' + f.n + '.</strong> ' + esc(text).replace(/\n/g, "<br>") + "</li>");
      }
      current.paragraphs.forEach(function (p) {
        var list = fnIndex.claims[lang][p.id] || fnIndex.claims.ko[p.id] || [];
        list.forEach(pushFn);
      });
      /* 표시와 연결되지 않은 각주 문단도 이 목록에서 볼 수 있게 한다(숨긴 채 사라지지 않게) */
      current.paragraphs.forEach(function (p) {
        if (fnIndex.fnParaIds[p.id] !== undefined) pushFn(p.id);
      });
    }
    if (fnItems.length) {
      fl.innerHTML = '<details class="fn-details"><summary>각주 ' + fnItems.length + '개</summary><ol>' +
        fnItems.join("") + "</ol></details>";
      fl.style.display = "";
    } else {
      fl.innerHTML = "";
      fl.style.display = "none";
    }
    /* Language buttons state */
    $$("[data-lang-mode]").forEach(function (x) { x.setAttribute("aria-pressed", x.dataset.langMode === mode ? "true" : "false"); });
    /* Hash jump after render. 성경 구절 찾기에서 온 경우(hl=1)는 해당 문단을
       드래그 표시처럼 하이라이트하고 화면 중앙으로 스크롤한다.
       일반 목차 이동(hl 없음)에서는 하이라이트하지 않는다. */
    if (location.hash) {
      var t = document.getElementById(location.hash.slice(1));
      if (t) {
        if (highlightPid && t.id === highlightPid) {
          markHighlight();
          centerHighlight();
        } else {
          t.scrollIntoView();
        }
      }
    }
    bindFootnoteRefs();
  }
  /* 목차·이전/다음 클릭: 새로고침 없이 장을 바꾸고 장 제목으로 스크롤.
     분할 파일의 장도 loadExtra가 전부 불러온 뒤라 이미 메모리에 있다. */
  /* 하이라이트 문단을 화면 중앙으로. 로딩 중 높이가 바뀌므로 로딩 완료 뒤에도 다시 맞춘다. */
  /* 나눠 표시된 문단은 모든 조각에 하이라이트를 건다.
     나란히 보기에서는 감싼 div 하나에만 건다(이중 표시 방지). */
  function markHighlight() {
    if (!highlightPid) return;
    var t = document.getElementById(highlightPid);
    if (!t) return;
    if (t.classList.contains("parallel")) { t.classList.add("para-highlight"); return; }
    var pieces = $$('[data-pid="' + highlightPid + '"]');
    if (pieces.length) pieces.forEach(function (x) { x.classList.add("para-highlight"); });
    else t.classList.add("para-highlight");
  }
  function centerHighlight() {
    if (!highlightPid) return;
    var t = document.getElementById(highlightPid);
    if (!t) return;
    markHighlight();
    var r = t.getBoundingClientRect();
    /* 긴 문단은 중앙이 아니라 시작 부분이 화면 위쪽에 오게 한다.
       나눠 표시된 문단도 첫 조각만 중앙에 두면 뒤 조각이 화면 밖에 남으므로
       조각이 여럿이면 시작 부분을 위쪽에 둔다(검색어가 뒤쪽에 있을 수 있다). */
    var pieceCount = t.classList.contains("parallel") ? 1
      : $$('[data-pid="' + highlightPid + '"]').length;
    var offset = (r.height > window.innerHeight * 0.8 || pieceCount > 1)
      ? window.innerHeight * 0.18
      : window.innerHeight / 2 - r.height / 2;
    window.scrollTo({ top: window.scrollY + r.top - offset, behavior: "instant" });
  }
  function scrollToChapterTitle() {
    var t = $("#chapterTitle");
    /* html의 smooth 스크롤과 겹치면 중간에 멈추므로 즉시 이동 */
    if (t) t.scrollIntoView({ block: "start", behavior: "instant" });
  }
  function gotoChapter(key, push, pid) {
    if (!data || !key) return;
    highlightPid = null;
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
    /* 하이라이트된 문단 밖을 누르면 표시를 지운다 */
    if (highlightPid && !(e.target.closest && e.target.closest(".para-highlight"))) {
      highlightPid = null;
      $$(".para-highlight").forEach(function (x) { x.classList.remove("para-highlight"); });
    }
    var gb = e.target.closest ? e.target.closest(".toc-group-btn") : null;
    if (gb) {
      var sub = gb.nextElementSibling;
      var open = gb.getAttribute("aria-expanded") === "true";
      gb.setAttribute("aria-expanded", open ? "false" : "true");
      if (sub) sub.hidden = open;
      tocCollapsed[gb.dataset.tocGroup] = open;
      return;
    }
    var a = e.target.closest ? e.target.closest("a[data-ch]") : null;
    if (!a || !data) return;
    e.preventDefault();
    gotoChapter(a.dataset.ch, true, a.dataset.pid || null);
  });
  bind("#tocCollapseAll", function () {
    var btn = $("#tocCollapseAll");
    var collapse = btn.textContent === "모두 접기";
    $$(".toc-group-btn").forEach(function (b) {
      b.setAttribute("aria-expanded", collapse ? "false" : "true");
      if (b.nextElementSibling) b.nextElementSibling.hidden = collapse;
      tocCollapsed[b.dataset.tocGroup] = collapse;
    });
    btn.textContent = collapse ? "모두 펼치기" : "모두 접기";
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

  /* ---------- 각주 팝업 ----------
     표시를 누르면 누른 자리 옆에 작은 창으로 뜨고, 밖을 누르면 닫힌다. */
  function footnoteTextFor(btn) {
    var key = btn.dataset.fnkey || "";
    if (key.indexOf("structured:") === 0) {
      var f = (current.footnotes || []).find(function (x) { return x.n === +btn.dataset.fn; });
      return f ? { n: f.n, text: f.text } : null;
    }
    var t = fnIndex && fnIndex.fnText[key];
    if (!t) return null;
    var lang = btn.dataset.lang || "ko";
    return { n: t.n, text: (lang === "en" ? t.en : t.ko) || t.ko || t.en || "" };
  }
  var openFnBtn = null;
  function closeFootnotePopup() {
    if (popup) popup.hidden = true;
    if (backdrop) backdrop.hidden = true;
    if (openFnBtn) openFnBtn.setAttribute("aria-expanded", "false");
    openFnBtn = null;
  }
  function toggleFootnote(btn) {
    if (openFnBtn === btn && popup && !popup.hidden) { closeFootnotePopup(); return; }
    var f = footnoteTextFor(btn);
    if (!f || !popup) return;
    closeFootnotePopup();
    $("#fnNumber").textContent = "각주 " + f.n;
    $("#fnText").innerHTML = esc(f.text).replace(/\n/g, "<br>");
    popup.hidden = false;
    if (backdrop) backdrop.hidden = false;
    /* 누른 자리 옆에 띄우되 화면 밖으로 나가지 않게 위치를 맞춘다 */
    var r = btn.getBoundingClientRect();
    var pw = popup.offsetWidth, ph = popup.offsetHeight;
    var left = Math.min(Math.max(8, r.left), window.innerWidth - pw - 8);
    var top = r.bottom + 8;
    if (top + ph > window.innerHeight - 8) top = Math.max(8, r.top - ph - 8);
    popup.style.left = left + "px";
    popup.style.top = top + "px";
    openFnBtn = btn;
    btn.setAttribute("aria-expanded", "true");
  }
  if (backdrop) backdrop.addEventListener("click", closeFootnotePopup);
  var fnClose = $("#fnClose");
  if (fnClose) fnClose.addEventListener("click", closeFootnotePopup);
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") closeFootnotePopup();
  });
  var fnViewAll = $("#fnViewAll");
  if (fnViewAll) fnViewAll.addEventListener("click", function () { closeFootnotePopup(); });
  function bindFootnoteRefs() {
    $$(".fn-ref").forEach(function (b) {
      b.addEventListener("click", function (e) {
        e.preventDefault();
        toggleFootnote(b);
      });
    });
  }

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
        if (highlightPid) centerHighlight();
        else window.scrollTo(0, y);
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
    if (book && book.toc) bookTocAll = book.toc;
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
          centerHighlight();
          loadExternalEnglish(book);
        }
      });
    });
  }).catch(function () {
    $("#chapterBody").innerHTML = '<div class="empty">본문 데이터를 불러오지 못했습니다. 이 책의 본문 파일(' + chapterFile + ')이 아직 준비되지 않았을 수 있습니다.</div>';
  });
})();
