/* KR Christian Classics — 사이트 설정 적용
   data/site-settings.json 을 불러와 폰트·색상·메뉴·홈 섹션·문구를 적용한다.
   설정 파일이 없거나 불러오지 못하면 정적 HTML을 그대로 둔다(폴백).
   설정값이 기본값(현재 디자인)과 같으면 CSS 변수를 건드리지 않아 모습이 변하지 않는다. */
(function () {
  "use strict";

  var DEFAULTS = {
    headerBg: "#1e2a3a",
    accent: "#9a7b2d",
    pageBg: "#f7f3ea",
    textColor: "#2b2620",
    headingFont: "Noto Serif KR",
    bodyFont: "system",
    baseSize: 16
  };
  var CACHE_KEY = "krcc-settings-cache-v1";
  var BANNER_KEY = "krcc-banner-dismissed";

  /* Google Fonts에서 실제로 제공하는 굵기만 요청한다(없는 굵기를 요청하면 전체가 실패). */
  var FONT_WEIGHTS = {
    "Noto Serif KR": "500;700",
    "Noto Sans KR": "400;500;700",
    "Nanum Myeongjo": "400;700;800",
    "Nanum Gothic": "400;700;800",
    "Gowun Batang": "400;700",
    "Gowun Dodum": "400",
    "IBM Plex Sans KR": "400;500;700",
    "Song Myung": "400",
    "Jua": "400"
  };

  function $(s, c) { return (c || document).querySelector(s); }
  function isHex(v) { return typeof v === "string" && /^#[0-9a-fA-F]{6}$/.test(v.trim()); }
  function normHex(v) { return v.trim().toLowerCase(); }
  function safeUrl(u) {
    if (typeof u !== "string") return null;
    u = u.trim();
    if (!u) return null;
    if (/^(https?:\/\/|mailto:|#|\/|\.)/i.test(u)) return u;
    if (/^[a-z0-9][a-z0-9\-._~/?#=&%]*$/i.test(u)) return u; /* 상대 경로 */
    return null;
  }

  /* ---------- 색상 계산 ---------- */
  function rgb(hex) {
    var n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function toHex(c) {
    return "#" + c.map(function (v) {
      v = Math.max(0, Math.min(255, Math.round(v)));
      return (v < 16 ? "0" : "") + v.toString(16);
    }).join("");
  }
  function mix(hexA, hexB, ratio) { /* ratio만큼 B 쪽으로 */
    var a = rgb(hexA), b = rgb(hexB);
    return toHex(a.map(function (v, i) { return v + (b[i] - v) * ratio; }));
  }
  function darken(hex, ratio) { return mix(hex, "#000000", ratio); }
  function lighten(hex, ratio) { return mix(hex, "#ffffff", ratio); }

  function pickColor(preset, custom, fallback) {
    if (isHex(custom)) return normHex(custom);
    if (isHex(preset)) return normHex(preset);
    return fallback;
  }

  /* ---------- 적용 ---------- */
  function apply(s) {
    var vars = {};
    var fontHrefs = [];
    var colors = s.colors || {};
    var fonts = s.fonts || {};

    var headerBg = pickColor(colors.headerBg, colors.headerBgCustom, DEFAULTS.headerBg);
    var accent = pickColor(colors.accent, colors.accentCustom, DEFAULTS.accent);
    var pageBg = pickColor(colors.pageBg, colors.pageBgCustom, DEFAULTS.pageBg);
    var textColor = pickColor(colors.textColor, colors.textColorCustom, DEFAULTS.textColor);

    if (headerBg !== DEFAULTS.headerBg) {
      vars["--navy"] = headerBg;
      vars["--accent"] = headerBg;
      vars["--navy-2"] = darken(headerBg, 0.18);
      vars["--hero-top"] = lighten(headerBg, 0.12);
    }
    if (accent !== DEFAULTS.accent) {
      vars["--gold"] = accent;
      vars["--gold-soft"] = lighten(accent, 0.35);
      vars["--gold-text"] = darken(accent, 0.18);
      vars["--gold-hover"] = darken(accent, 0.12);
    }
    if (pageBg !== DEFAULTS.pageBg) {
      vars["--bg"] = pageBg;
      vars["--surface"] = lighten(pageBg, 0.55);
      vars["--surface-2"] = darken(pageBg, 0.06);
      vars["--line"] = darken(pageBg, 0.16);
    }
    if (textColor !== DEFAULTS.textColor) {
      vars["--ink"] = textColor;
      vars["--ink-soft"] = mix(textColor, pageBg, 0.28);
      vars["--ink-faint"] = mix(textColor, pageBg, 0.48);
    }

    /* 폰트 */
    function fontHref(name) {
      if (!FONT_WEIGHTS[name]) return null;
      return "https://fonts.googleapis.com/css2?family=" +
        name.replace(/ /g, "+") + ":wght@" + FONT_WEIGHTS[name] + "&display=swap";
    }
    var heading = fonts.heading || DEFAULTS.headingFont;
    if (heading !== DEFAULTS.headingFont && FONT_WEIGHTS[heading]) {
      fontHrefs.push(fontHref(heading));
      vars["--serif"] = '"' + heading + '","Georgia","Times New Roman",serif';
    }
    var body = fonts.body || DEFAULTS.bodyFont;
    if (body !== DEFAULTS.bodyFont && FONT_WEIGHTS[body]) {
      if (fontHrefs.indexOf(fontHref(body)) === -1) fontHrefs.push(fontHref(body));
      vars["--sans"] = '"' + body + '",-apple-system,BlinkMacSystemFont,"Segoe UI","Noto Sans KR","Malgun Gothic",sans-serif';
    }
    var baseSize = parseInt(fonts.baseSize, 10);
    if (!isNaN(baseSize) && baseSize !== DEFAULTS.baseSize) {
      baseSize = Math.max(13, Math.min(22, baseSize));
      vars["--base-fs"] = baseSize + "px";
    }

    var root = document.documentElement;
    Object.keys(vars).forEach(function (k) { root.style.setProperty(k, vars[k]); });
    fontHrefs.forEach(function (href) {
      if (document.querySelector('link[href="' + href + '"]')) return;
      var link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = href;
      document.head.appendChild(link);
    });
    var themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta && headerBg !== DEFAULTS.headerBg) themeMeta.setAttribute("content", headerBg);

    /* 다음 방문 때 깜빡임 없이 바로 적용할 수 있게 저장 (head 부트스트랩이 읽음) */
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify({ vars: vars, fonts: fontHrefs }));
    } catch (e) { /* 저장 실패해도 적용은 계속 */ }

    /* ---------- 텍스트·메뉴·섹션 (DOM) ---------- */
    if (s.siteTitle) { var bt = $("#brandTitle"); if (bt) bt.textContent = s.siteTitle; }
    if (s.siteSubtitle) { var bs = $("#brandSubtitle"); if (bs) bs.textContent = s.siteSubtitle; }

    if (Array.isArray(s.menu)) {
      var nav = $("#mainNav");
      var items = s.menu.filter(function (m) {
        return m && m.visible !== false && m.label && safeUrl(m.url);
      });
      if (nav && items.length) {
        var path = location.pathname.split("/").pop() || "index.html";
        nav.innerHTML = "";
        items.forEach(function (m) {
          var a = document.createElement("a");
          a.href = safeUrl(m.url);
          a.textContent = m.label;
          if (m.url === path) a.setAttribute("aria-current", "page");
          nav.appendChild(a);
        });
      }
    }

    var hero = s.hero || {};
    var heroEl = $("#homeHero");
    if (heroEl) {
      if (hero.visible === false) heroEl.style.display = "none";
      if (hero.title) { var ht = $("#heroTitle"); if (ht) ht.textContent = hero.title; }
      if (hero.slogan) { var hs = $("#heroSlogan"); if (hs) hs.textContent = hero.slogan; }
      if (hero.lead) { var hl = $("#heroLead"); if (hl) hl.textContent = hero.lead; }
      [["#heroBtn1", hero.btn1Label, hero.btn1Url],
       ["#heroBtn2", hero.btn2Label, hero.btn2Url]].forEach(function (cfg) {
        var btn = $(cfg[0]);
        if (!btn) return;
        if (cfg[1]) btn.textContent = cfg[1];
        if (safeUrl(cfg[2])) btn.setAttribute("href", safeUrl(cfg[2]));
      });
    }

    if (Array.isArray(s.homeSections)) {
      var wrap = $("#homeSections");
      if (wrap) {
        var byId = {};
        Array.prototype.forEach.call(wrap.querySelectorAll("[data-section]"), function (el) {
          byId[el.getAttribute("data-section")] = el;
        });
        var ordered = [];
        s.homeSections.forEach(function (sec) {
          if (!sec || !byId[sec.id]) return;
          byId[sec.id].style.display = sec.visible === false ? "none" : "";
          ordered.push(byId[sec.id]);
          delete byId[sec.id];
        });
        /* 설정에 없는 섹션은 원래 순서대로 뒤에 둔다 */
        Object.keys(byId).forEach(function (id) { ordered.push(byId[id]); });
        ordered.forEach(function (el) { wrap.appendChild(el); });
      }
    }

    var banner = s.banner || {};
    var bannerEl = $("#siteBanner");
    if (bannerEl && banner.visible && banner.text) {
      var dismissed = null;
      try { dismissed = localStorage.getItem(BANNER_KEY); } catch (e) {}
      if (dismissed !== banner.text) {
        bannerEl.innerHTML = "";
        var inner = document.createElement("div");
        inner.className = "wrap site-banner-inner";
        var msg = document.createElement("span");
        msg.textContent = banner.text;
        inner.appendChild(msg);
        if (safeUrl(banner.link)) {
          var link = document.createElement("a");
          link.href = safeUrl(banner.link);
          link.textContent = banner.linkLabel || "자세히 보기";
          inner.appendChild(link);
        }
        var close = document.createElement("button");
        close.type = "button";
        close.className = "site-banner-close";
        close.setAttribute("aria-label", "공지 닫기");
        close.textContent = "×";
        close.addEventListener("click", function () {
          bannerEl.hidden = true;
          try { localStorage.setItem(BANNER_KEY, banner.text); } catch (e) {}
        });
        inner.appendChild(close);
        bannerEl.appendChild(inner);
        bannerEl.hidden = false;
      }
    }

    var footer = s.footer || {};
    if (footer.title) { var ft = $("#footerTitle"); if (ft) ft.textContent = footer.title; }
    if (footer.text) {
      var fx = $("#footerText");
      if (fx) {
        fx.innerHTML = "";
        String(footer.text).split("\n").forEach(function (line, i) {
          if (i) fx.appendChild(document.createElement("br"));
          fx.appendChild(document.createTextNode(line));
        });
      }
    }
    if (footer.copy) { var fc = $("#footerCopyText"); if (fc) fc.textContent = footer.copy; }
  }

  fetch("data/site-settings.json", { cache: "no-cache" })
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(apply)
    .catch(function () { /* 설정이 없으면 정적 HTML 그대로 */ });
})();
