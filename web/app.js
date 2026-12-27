/* 허니 컬러링 웹 버전. 서버 없이 이 파일들만으로 움직인다. */
(function () {
  "use strict";
  var VERSION = "2.7";
  var EN = window.HC_EN, ART = window.HC_ART, LOGO = window.HC_LOGO || "logo.webp";
  var FRAMED = window.top !== window;
  var UA = navigator.userAgent;
  var IOS = /iP(hone|ad|od)/.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1);
  var WEBKIT = IOS || (/Safari\//.test(UA) && !/Chrome|Chromium|Edg|Android/.test(UA));
  var TOUCH = !!(window.matchMedia && window.matchMedia("(pointer:coarse)").matches);
  // 인스타그램, 카카오톡 같은 앱 안의 작은 브라우저에서는 인쇄가 되지 않는다
  var INAPP = /KAKAOTALK|Instagram|FBAN|FBAV|FB_IAB|NAVER\(inapp|\bLine\/|BytedanceWebview|musical_ly|trill|; wv\)/i.test(UA);

  /* ---------- 저장 ---------- */
  function load(key, def) { try { var s = localStorage.getItem(key); return s ? JSON.parse(s) : def; } catch (e) { return def; } }
  function save(key, val) { try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) {} }
  function listOf(key) { var a = load(key, []); return Array.isArray(a) ? a : []; }
  // 가져온 그림은 이 기기의 브라우저 안(IndexedDB)에만 둔다
  var db = null;
  function openDB(done) {
    try {
      var r = indexedDB.open("honey-coloring", 1);
      r.onupgradeneeded = function () { r.result.createObjectStore("pics", { keyPath: "key" }); };
      r.onsuccess = function () { db = r.result; done(); };
      r.onerror = function () { done(); };
    } catch (e) { done(); }
  }
  function dbDo(fn) { if (!db) return; try { fn(db.transaction("pics", "readwrite").objectStore("pics")); } catch (e) {} }

  var settings = load("cb-set", {}); if (!settings || typeof settings !== "object") settings = {};
  if (settings.search === undefined) settings.search = true;

  /* ---------- 언어 ---------- */
  var LANG = (function () {
    var q = ""; try { q = new URLSearchParams(location.search).get("lang") || ""; } catch (e) {}
    if (settings.lang === "ko" || settings.lang === "en") return settings.lang;
    if (q === "ko" || q === "en") return q;
    return /^ko/i.test(navigator.language || "ko") ? "ko" : "en";
  })();
  // 한국어 문장을 열쇠로 영어를 찾는다. {0} {1} 자리에는 값을 넣는다
  function T(s) {
    var a = arguments, x = LANG === "en" && EN[s] !== undefined ? EN[s] : s;
    return x.replace(/\{(\d)\}/g, function (_, i) { return a[+i + 1]; });
  }

  // 찾기 단추. 특정 작품이나 캐릭터 이름은 넣지 않는다
  var TOPICS = [["👸", "공주"], ["🧜‍♀️", "인어"], ["🧚", "요정"], ["🦄", "유니콘"], ["🩰", "발레리나"], ["⛄", "눈사람"], ["🏰", "성"],
    ["🐱", "고양이"], ["🐶", "강아지"], ["🐰", "토끼"], ["🦋", "나비"], ["🌸", "꽃"], ["🐳", "고래"],
    ["🦖", "공룡"], ["🚗", "자동차"], ["🚒", "소방차"], ["🚀", "로켓"], ["🤖", "로봇"], ["🍓", "과일"], ["🎂", "케이크"]];
  var CATS = [["all", "⭐", "전체"], ["animal", "🦁", "동물"], ["princess", "👑", "공주·요정"], ["ride", "🚗", "탈것"],
    ["food", "🍎", "과일·음식"], ["nature", "🌸", "자연·계절"], ["life", "🏠", "생활"]];
  // 앱 도안을 찾을 때 함께 보는 비슷한 말
  var ALIKE = { "강아지": "개 멍멍이 dog", "고양이": "야옹이 kitty", "토끼": "rabbit", "공룡": "dino 티라노", "공주님": "공주 드레스", "왕관": "공주 왕자 king queen",
    "인어": "공주 바다", "유니콘": "요정 말 horse", "자동차": "차 탈것 vehicle", "비행기": "탈것 plane", "배": "보트 바다 boat ship", "로켓": "우주 space 탈것",
    "사과": "과일 fruit", "포도": "과일 fruit grape", "케이크": "생일 birthday", "선물": "생일 크리스마스 birthday christmas present", "풍선": "생일 birthday balloon",
    "눈사람": "겨울 크리스마스 winter christmas", "물고기": "바다 생선 sea", "고래": "바다 sea", "꽃": "봄 spring 해바라기", "나비": "봄 곤충 spring insect",
    "꿀벌": "벌 허니 곤충 bee insect", "무지개": "하늘 sky", "별": "우주 하늘 space sky", "해": "태양 하늘 여름 summer sky", "성": "공주 궁전 palace", "하트": "사랑 love",
    "아이스크림": "여름 간식 summer", "집": "우리집 home", "나무": "숲 forest" };
  var BANDS = ["#ffe08a", "#bfe8c6", "#bcdcff", "#dcc8ff", "#ffd0b8", "#d9f2a8", "#ffc2d4"];

  // 구글 이미지 검색 화면의 주소(세이프서치, 선 그림, 큰 그림). 새 창으로 구글을 그대로 연다
  function googleURL(w) {
    var q = (w ? w + " " : "") + (LANG === "en" ? "coloring page" : "색칠공부 도안");
    return "https://www.google.com/search?udm=2&safe=active&tbs=itp:lineart,isz:lt,islt:xga&q=" + encodeURIComponent(q);
  }
  function h(tag, attrs, kids) {
    var e = document.createElement(tag), k;
    for (k in (attrs || {})) {
      if (k === "text") e.textContent = attrs[k];
      else if (k === "css") e.style.cssText = attrs[k];
      else if (k.slice(0, 2) === "on") e.addEventListener(k.slice(2), attrs[k]);
      else e.setAttribute(k, attrs[k]);
    }
    (kids || []).forEach(function (c) { if (c) e.appendChild(typeof c === "string" ? document.createTextNode(c) : c); });
    return e;
  }
  function em(t) { return h("i", { text: t, "aria-hidden": "true" }); }
  function btn(cls, attrs, kids) { attrs.type = "button"; attrs.class = cls; return h("button", attrs, kids); }

  /* ---------- 이 기기에서 센 숫자 (밖으로 보내지 않는다) ---------- */
  var stat = load("cb-stat", {}); if (!stat || typeof stat !== "object") stat = {};
  (function () {
    var d = { search: 0, print: 0, days: 0, last: "" };
    for (var k in d) if (stat[k] === undefined || stat[k] === null) stat[k] = d[k];
    var now = new Date(), today = now.getFullYear() + "-" + (now.getMonth() + 1) + "-" + now.getDate();
    if (stat.last !== today) { stat.last = today; stat.days = (stat.days | 0) + 1; save("cb-stat", stat); }
  })();
  function bump(key, n) { stat[key] = (stat[key] | 0) + (n || 1); save("cb-stat", stat); drawStats(); }
  function drawStats() {
    if (!statBox) return;
    statBox.textContent = "";
    [["🖨️", T("뽑은 그림"), T("{0}장", stat.print)], ["🔍", T("찾아본 횟수"), T("{0}번", stat.search)],
      ["💗", T("즐겨찾기"), T("{0}개", listOf("cb-fav").length)], ["📅", T("함께한 날"), T("{0}일", stat.days)]].forEach(function (s) {
      statBox.appendChild(h("div", { class: "cb-stat", title: s[1] }, [em(s[0]), h("span", {}, [h("small", { text: s[1] }), h("b", { text: s[2] })])]));
    });
  }

  /* ---------- 그림 ---------- */
  var pset = load("cb-print", {}); if (!pset || typeof pset !== "object") pset = {};
  (function () {
    var d = { copies: 1, margin: 10, orient: "auto", sharp: false, nameline: false };
    for (var k in d) if (pset[k] === undefined) pset[k] = d[k];
    pset.copies = Math.max(1, Math.min(5, pset.copies | 0)); pset.margin = [5, 10, 20].indexOf(+pset.margin) < 0 ? 10 : +pset.margin;
  })();
  var sizePct = 100;                          // 그림 크기: 100 = 종이에 가득
  var MIN_LONG = 1000, MIN_SHORT = 700;       // A4에 뽑을 만한 최소 크기(약 90~100dpi)
  function bigEnough(w, hh) { return Math.max(w, hh) >= MIN_LONG && Math.min(w, hh) >= MIN_SHORT; }
  var byKey = {};
  var HOME = ART.map(function (a) {
    var uri = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(a[2]);
    return (byKey["art:" + a[0]] = { key: "art:" + a[0], ko: a[0], cat: a[1], src: uri, w: 1200, h: 1600, builtin: true });
  });
  var MINE = [];
  function nameOf(it) { return it.builtin ? T(it.ko) : T("가져온 그림"); }
  function stored(key) { return listOf(key).map(function (r) { return byKey[r && r.key]; }).filter(Boolean); }
  function isFav(it) { return listOf("cb-fav").some(function (r) { return r.key === it.key; }); }
  function toggleFav(it) {
    var list = listOf("cb-fav"), had = list.some(function (r) { return r.key === it.key; });
    list = list.filter(function (r) { return r.key !== it.key; });
    if (!had) list.unshift({ key: it.key });
    save("cb-fav", list.slice(0, 200)); drawStats();
  }
  function addRecent(it) {
    var list = listOf("cb-recent").filter(function (r) { return r.key !== it.key; });
    list.unshift({ key: it.key }); save("cb-recent", list.slice(0, 60));
  }
  function addMine(rec) {
    if (byKey[rec.key]) return;
    var it = { key: rec.key, src: URL.createObjectURL(rec.blob || new Blob([rec.buf], { type: "image/jpeg" })), w: rec.w, h: rec.h };
    byKey[it.key] = it; MINE.unshift(it); return it;
  }
  function clearMine() {
    MINE.forEach(function (it) { delete byKey[it.key]; URL.revokeObjectURL(it.src); });
    ["cb-fav", "cb-recent"].forEach(function (k) { save(k, listOf(k).filter(function (r) { return r.key.slice(0, 3) !== "my:"; })); });
    MINE = []; if (cur && !cur.builtin) cur = null;
    dbDo(function (s) { s.clear(); });
  }
  function matches(word) {
    var w = word.toLowerCase().replace(/\s+/g, "");
    if (!w) return [];
    return HOME.filter(function (it) {
      var words = [it.ko, EN[it.ko] || ""].concat((ALIKE[it.ko] || "").split(" ")), c = CATS.filter(function (x) { return x[0] === it.cat; })[0];
      words = words.concat(c[2].split("·"), [EN[c[2]] || ""]);
      return words.some(function (x) {
        x = x.toLowerCase().replace(/\s+/g, "");
        return x && (x === w || (w.length > 1 && x.indexOf(w) >= 0) || (x.length > 1 && w.indexOf(x) >= 0));
      });
    });
  }

  /* ---------- 그림 가져오기: 사진첩, 파일, 붙여넣기, 끌어다 놓기 ---------- */
  function readPicture(file, done) {
    var url = URL.createObjectURL(file), img = new Image();
    img.onerror = function () { URL.revokeObjectURL(url); done(null); };
    img.onload = function () {
      var w = img.naturalWidth || 1200, hh = img.naturalHeight || 1600, vector = /svg/.test(file.type), k = Math.min(1, 2400 / Math.max(w, hh));
      if (vector) k = 2000 / Math.max(w, hh);
      var c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(hh * k));
      var x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height);
      try { x.drawImage(img, 0, 0, c.width, c.height); } catch (e) { done(null); return; }
      URL.revokeObjectURL(url);
      c.toBlob(function (b) {
        done(b ? { key: "my:" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7), blob: b, w: c.width, h: c.height, at: Date.now() } : null);
      }, "image/jpeg", 0.93);
    };
    img.src = url;
  }
  function takeFiles(files) {
    files = Array.prototype.slice.call(files || []).filter(function (f) { return f && (/^image\//.test(f.type) || !f.type); }).slice(0, 20);
    if (!files.length) { popup("🙈", T("그림 파일을 찾지 못했어요. 그림을 골라 주세요!"), [[T("알겠어요"), "", closePop]]); return; }
    var recs = [], left = files.length;
    files.forEach(function (f, i) {
      readPicture(f, function (r) {
        recs[i] = r; if (--left) return;
        var good = recs.filter(Boolean), small = good.filter(function (x) { return !bigEnough(x.w, x.h); });
        if (!good.length) { popup("🙈", T("이 그림은 열 수 없어요. 다른 그림을 골라요!"), [[T("알겠어요"), "", closePop]]); return; }
        if (!small.length) { putMine(good); return; }
        popup("🔎", T("그림이 작아서 흐리게 나와요."), [
          [T("다른 그림 고르기"), "", function () { closePop(); var ok = good.filter(function (x) { return small.indexOf(x) < 0; }); if (ok.length) putMine(ok); }],
          [T("그래도 넣기"), "cb-sub", function () { closePop(); putMine(good); }]
        ], T("구글에서는 그림을 한 번 눌러 크게 연 다음 가져오면 또렷해요."));
      });
    });
  }
  function putMine(recs) {
    recs.slice().reverse().forEach(function (r) { addMine(r); keep(r); });
    tab = "search"; kw = ""; input.value = ""; page = 0; cur = null;
    render(); pick(MINE[0]);
  }
  // 사파리 개인정보 보호 창은 Blob을 저장하지 못해서, 어디서나 되는 바이트 묶음으로 저장한다
  function keep(r) {
    var fr = new FileReader();
    fr.onload = function () { dbDo(function (s) { s.put({ key: r.key, buf: fr.result, w: r.w, h: r.h, at: r.at }); }); };
    fr.readAsArrayBuffer(r.blob);
  }
  function pasteButton() {
    navigator.clipboard.read().then(function (items) {
      var found = null;
      items.forEach(function (ci) { ci.types.forEach(function (t) { if (!found && /^image\//.test(t)) found = ci.getType(t); }); });
      if (!found) throw new Error("none");
      return found.then(function (b) { takeFiles([b]); });
    }).catch(function () {
      popup("📋", T("복사한 그림이 없어요."), [[T("알겠어요"), "", closePop]], T("그림을 길게 누르거나 오른쪽 단추로 눌러 「이미지 복사」를 고른 다음 다시 눌러 주세요."));
    });
  }

  /* ---------- A4 한 장 ---------- */
  function isLand(it) { return pset.orient === "l" || (pset.orient === "auto" && it.w > it.h * 1.1); }
  function footText(it) {
    return it.builtin ? T("© Honey Coloring · 허니 컬러링 기본 도안") : T("저작권은 원작자에게 있습니다 · 가정 내 개인 용도 전용 (Personal use only)");
  }
  // pw x ph mm 종이를 1mm = u unit 크기로 그린다
  function buildPage(it, u, unit, pw, ph, margin) {
    var s = function (mm) { return (mm * u).toFixed(3) + unit; };
    var pageEl = h("div", { class: "cb-page", css: "width:" + s(pw) + ";height:" + s(ph) + ";padding:" + s(margin) });
    if (pset.nameline) {
      var line = function (label) {
        return h("span", { css: "margin-right:" + s(8) }, [label + " ", h("b", { css: "display:inline-block;border-bottom:" + (unit === "mm" ? ".35mm" : "1px") + " solid #222;width:" + s(48) + ";height:" + s(5) })]);
      };
      pageEl.appendChild(h("div", { class: "cb-nameline", css: "font-size:" + s(4.6) + ";height:" + s(9) + ";margin-bottom:" + s(3) }, [line(T("이름")), line(T("날짜"))]));
    }
    var img = h("img", { src: it.src, alt: nameOf(it), decoding: "sync" });
    if (!it.builtin) {
      // 작은 그림을 늘리면 선이 계단처럼 깨진다 → 살짝 번지게 한 뒤 대비를 올려 선을 매끈하게
      var dpr = unit === "mm" ? 2 : (window.devicePixelRatio || 1), px = unit === "mm" ? 96 / 25.4 : u;
      var scale = Math.min((pw - 2 * margin) * px / it.w, (ph - 2 * margin) * px / it.h) * dpr;
      if (pset.sharp) img.style.filter = "grayscale(1) contrast(2.4) brightness(1.08)";
      else if (scale > 1.25) img.style.filter = "blur(" + Math.min(0.42 * scale / dpr, 1.6).toFixed(2) + "px) brightness(.96) contrast(" + Math.min(1.5 + scale * 0.35, 2.6).toFixed(2) + ")";
    }
    img.style.width = img.style.height = Math.max(30, Math.min(100, sizePct)) + "%";
    pageEl.appendChild(h("div", { class: "cb-imgbox" }, [img]));
    pageEl.appendChild(h("div", { class: "cb-foot", css: "bottom:" + s(3) + ";font-size:" + s(2.35), text: footText(it) }));
    return pageEl;
  }
  function screenPage(it, u) { return isLand(it) ? buildPage(it, u, "px", 297, 210, pset.margin) : buildPage(it, u, "px", 210, 297, pset.margin); }
  // 인쇄용은 언제나 세로 A4 한 장. 가로 그림은 종이 안에서 돌려 놓아, 프린터 설정을 바꾸지 않아도 된다
  function printSheet(it) {
    // 사파리는 자기 여백을 따로 두는 일이 있어, 그 안에 들어가는 크기로 만들고 안쪽 여백을 그만큼 줄인다
    var w = WEBKIT ? 190 : 210, hh = WEBKIT ? 265 : 296, m = WEBKIT ? Math.max(0, pset.margin - 10) + 2 : pset.margin, land = isLand(it);
    var p = land ? buildPage(it, 1, "mm", hh, w, m) : buildPage(it, 1, "mm", w, hh, m);
    if (land) p.style.cssText += ";position:absolute;top:0;left:" + w + "mm;transform-origin:0 0;transform:rotate(90deg)";
    return h("div", { class: "cb-sheet", css: "width:" + w + "mm;height:" + hh + "mm" }, [p]);
  }

  /* ---------- 화면 상태 ---------- */
  var tab = "home", cat = "all", page = 0, per = 12, cur = null, kw = "";
  var root, chips, acts, how, grid, gridrow, empty, dots, note, prevBtn, nextBtn, panel, ppaper, pname, pprint, pnext, psize, vsize, tabs, input, fileInput;
  var view, paper, vnote, printBtn, pop, setBox, statBox, printBox, lastFocus = null, lastView = "";
  function wide() { return !window.matchMedia("(max-width:900px)").matches; }

  // 앱에 든 도안에서 찾은 것을 먼저, 그다음 같은 분류의 그림을 이어서 보여 준다
  function found(word) {
    var m = matches(word), cats = {}; m.forEach(function (it) { cats[it.cat] = 1; });
    return m.concat(HOME.filter(function (it) { return cats[it.cat] && m.indexOf(it) < 0; }));
  }
  function currentList() {
    if (tab === "home") return cat === "all" ? HOME : HOME.filter(function (x) { return x.cat === cat; });
    if (tab === "fav") return stored("cb-fav");
    if (tab === "recent") return stored("cb-recent");
    return kw ? found(kw) : MINE;
  }
  function setTab(t) { tab = t; page = 0; cur = null; if (t === "search") { kw = ""; input.value = ""; } render(); }

  function chip(emoji, label, on, fn) { return btn("cb-chip" + (on ? " cb-on" : ""), { onclick: fn, "aria-pressed": String(!!on) }, [em(emoji), h("span", { text: label })]); }
  function drawChips() {
    chips.textContent = "";
    if (tab === "home") {
      CATS.forEach(function (c) { chips.appendChild(chip(c[1], T(c[2]), cat === c[0], function () { cat = c[0]; page = 0; cur = null; render(); })); });
    } else if (tab === "search") {
      chips.appendChild(chip("🖼️", T("가져온 그림"), !kw, function () { setTab("search"); }));
      TOPICS.forEach(function (t) { chips.appendChild(chip(t[0], T(t[1]), T(t[1]) === kw, function () { goSearch(T(t[1])); })); });
    } else {
      chips.appendChild(h("div", { class: "cb-chip cb-title" }, [em(tab === "fav" ? "💗" : "🖨️"), h("span", { text: tab === "fav" ? T("내 즐겨찾기") : T("인쇄 목록") })]));
    }
    var on = chips.querySelector(".cb-on"); chips.scrollLeft = on ? Math.max(on.offsetLeft - chips.offsetLeft - chips.clientWidth / 2 + 60, 0) : 0;
  }
  var CANPASTE = !!(navigator.clipboard && navigator.clipboard.read && !FRAMED);
  // 구글에서 그림을 데려오는 단추들과 짧은 순서 안내
  function drawActs() {
    acts.textContent = ""; how.textContent = "";
    acts.style.display = tab === "search" ? "" : "none"; how.style.display = tab === "search" && settings.search ? "" : "none";
    if (tab !== "search") return;
    var part = function (emoji, label) { return [em(emoji), h("span", { text: label })]; };
    if (settings.search) acts.appendChild(h("a", { class: "cb-act cb-a-google", href: googleURL(kw), target: "_blank", rel: "noopener noreferrer" }, part("🌐", kw ? T("구글에서 “{0}” 더 찾기", kw) : T("구글에서 찾기"))));
    if (CANPASTE) acts.appendChild(btn("cb-act cb-a-paste", { onclick: pasteButton }, part("📋", T("복사한 그림 붙여넣기"))));
    acts.appendChild(btn("cb-act cb-a-file", { onclick: function () { fileInput.click(); } }, part("🖼️", TOUCH ? T("사진에서 가져오기") : T("내 그림 가져오기"))));
    [T("구글에서 크게 열기"), !CANPASTE ? T("그림 저장하기") : TOUCH ? T("길게 눌러 복사") : T("오른쪽 단추로 이미지 복사"),
      !CANPASTE ? T("여기로 가져오기") : TOUCH ? T("여기에 붙여넣기") : T("여기에 붙여넣기 (Ctrl+V)")].forEach(function (x, i) {
      how.appendChild(h("li", {}, [h("b", { text: String(i + 1) }), h("span", { text: x })]));
    });
  }
  function heart(it) {
    var on = isFav(it);
    return btn("cb-heart" + (on ? " cb-on" : ""), { "aria-label": T("즐겨찾기") + " " + nameOf(it), "aria-pressed": String(on), text: on ? "♥" : "♡",
      onclick: function (e) { e.stopPropagation(); toggleFav(it); render(); showPaper(); } });
  }
  // 넓은 화면은 쪽을 넘기고, 좁은 화면은 위아래로 밀어서 본다
  function layout(count) {
    var hh = gridrow.clientHeight, w = gridrow.clientWidth, gap = wide() ? 16 : 9, cols, rows, cw;
    root.classList.toggle("cb-scroll", !wide());
    if (!wide()) {
      cols = Math.max(2, Math.min(7, Math.floor((w + gap) / ((w > 600 ? 140 : 108) + gap))));
      grid.style.gridTemplateColumns = "repeat(" + cols + ",minmax(0,1fr))"; grid.style.gridTemplateRows = "";
      per = Math.max(count, 1); return;
    }
    w -= 148;
    rows = hh >= 390 ? 3 : (hh >= 260 ? 2 : 1);
    cols = Math.max(3, Math.min(9, Math.round((w + gap) / ((hh - gap * (rows - 1)) / rows / 1.22 + gap))));
    cw = (w - gap * (cols - 1)) / cols;
    while (rows > 1 && (hh - gap * (rows - 1)) / rows < cw * 0.85) rows--;
    grid.style.gridTemplateColumns = "repeat(" + cols + ",minmax(0,1fr))";
    grid.style.gridTemplateRows = "repeat(" + rows + ",minmax(0,1fr))";
    per = cols * rows;
  }
  function render() {
    if (!root) return;
    Object.keys(tabs).forEach(function (k) { tabs[k].classList.toggle("cb-on", k === tab); });
    drawChips(); drawActs();
    var list = currentList(), msg = null;
    if (!list.length) msg = tab === "fav" ? ["💗", T("하트를 누르면 여기에 모여요.")] : tab === "recent" ? ["🖨️", T("아직 뽑은 그림이 없어요.")]
      : kw ? ["🔎", settings.search ? T("“{0}” 도안은 아직 없어요. 구글에서 찾아 볼까요?", kw) : T("“{0}” 도안은 아직 없어요. 다른 낱말로 찾아 볼까요?", kw)]
      : ["🖼️", T("가져온 그림이 여기에 모여요.")];
    empty.textContent = "";
    empty.style.display = msg ? "flex" : "none"; gridrow.style.display = msg ? "none" : "flex";
    if (msg) { empty.appendChild(em(msg[0])); empty.appendChild(h("div", { text: msg[1] })); }
    layout(list.length);
    var pages = Math.max(1, Math.ceil(list.length / per));
    if (page >= pages) page = pages - 1;
    var view0 = [tab, cat, kw].join("|"), at = view0 === lastView ? grid.scrollTop : 0; lastView = view0;
    var shown = list.slice(page * per, page * per + per);
    if (wide() && (!cur || list.indexOf(cur) < 0)) cur = shown[0] || null;
    grid.textContent = "";
    shown.forEach(function (it, n) {
      var sel = cur === it && wide();
      grid.appendChild(h("div", { class: "cb-card" + (sel ? " cb-sel" : ""), css: "--c:" + BANDS[(page * per + n) % BANDS.length] }, [
        btn("cb-hit", { "aria-label": nameOf(it), onclick: function () { pick(it); } }, [h("img", { src: it.src, alt: "", draggable: "false" })]),
        h("div", { class: "cb-lab" }, [h("span", { text: nameOf(it) }), heart(it)]),
        sel ? h("span", { class: "cb-chk", text: "✓", "aria-hidden": "true" }) : null
      ]));
    });
    grid.scrollTop = at;
    prevBtn.disabled = page <= 0; nextBtn.disabled = page >= pages - 1;
    prevBtn.style.visibility = nextBtn.style.visibility = pages > 1 ? "" : "hidden";
    dots.textContent = "";
    if (pages > 1 && pages <= 12) for (var i = 0; i < pages; i++) (function (i) {
      dots.appendChild(btn("cb-dot" + (i === page ? " cb-on" : ""), { "aria-label": T("{0}쪽", i + 1), onclick: function () { page = i; cur = null; render(); } }));
    })(i);
    note.textContent = tab === "home" ? T("허니 컬러링 기본 도안입니다. 이 앱을 위해 직접 그린 그림이라 마음껏 뽑아 색칠해도 됩니다.")
      : T("인터넷에서 가져온 그림의 저작권은 각 원작자에게 있습니다. 가정에서 개인 용도로만 뽑고, 판매하거나 나눠 주지 마세요.");
    drawPanel();
  }
  function goPage(d) {
    var pages = Math.max(1, Math.ceil(currentList().length / per)), p = Math.max(0, Math.min(pages - 1, page + d));
    if (wide() && p !== page) { page = p; cur = null; render(); }
  }

  /* ---------- 고르기와 미리보기 ---------- */
  function sizePaperBox() {
    var cs = getComputedStyle(panel);
    var iw = panel.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    var ih = panel.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - pname.offsetHeight - pprint.offsetHeight - pnext.offsetHeight - psize.offsetHeight - 52;
    var bw = Math.max(120, Math.min(iw, ih * 210 / 297)), bh = bw * 297 / 210;
    ppaper.style.width = bw + "px"; ppaper.style.height = bh + "px";
    return { w: bw, h: bh };
  }
  function sizeRow(el) {
    el.textContent = "";
    var set = function (v) { sizePct = Math.max(30, Math.min(100, v)); if (wide()) drawPanel(); else showPaper(); };
    var minus = btn("", { text: "−", "aria-label": T("그림 작게"), onclick: function () { set(sizePct - 10); } });
    var plus = btn("", { text: "+", "aria-label": T("그림 크게"), onclick: function () { set(sizePct + 10); } });
    minus.disabled = !cur || sizePct <= 30; plus.disabled = !cur || sizePct >= 100;
    el.appendChild(minus); el.appendChild(h("b", { text: sizePct >= 100 ? T("크기 가득") : T("크기 {0}%", sizePct) })); el.appendChild(plus);
    el.appendChild(btn("cb-pcfg", { title: T("인쇄 설정"), "aria-label": T("인쇄 설정"), onclick: function () { openSettings("cb-set-print"); } }, [em("⚙️")]));
  }
  function drawPanel() {
    sizeRow(psize); ppaper.textContent = ""; pname.textContent = "";
    pprint.disabled = pnext.disabled = !cur;
    var box = sizePaperBox();
    if (!cur) { ppaper.appendChild(h("div", { class: "cb-none" }, [em("🖍️"), h("span", { text: T("그림을 골라 주세요") })])); return; }
    var land = isLand(cur), u = Math.min((box.w - 20) / (land ? 297 : 210), (box.h - 20) / (land ? 210 : 297));
    if (u > 0) ppaper.appendChild(screenPage(cur, u));
    pname.appendChild(h("span", { text: nameOf(cur) })); pname.appendChild(heart(cur));
    sizePaperBox();
  }
  function showPaper() {
    if (!cur || !isOpen(view)) return;
    paper.textContent = ""; sizeRow(vsize);
    vnote.textContent = cur.builtin ? T("허니 컬러링 기본 도안 · 마음껏 뽑아 색칠하세요") : T("이 그림의 저작권은 원작자에게 있습니다. 가정에서 개인 용도로만 뽑아 주세요. 판매·재배포는 할 수 없습니다.");
    var land = isLand(cur), pw = land ? 297 : 210, ph = land ? 210 : 297;
    paper.appendChild(screenPage(cur, Math.max(0.2, Math.min((paper.clientWidth - 8) / pw, (paper.clientHeight - 14) / ph))));
  }
  function isOpen(el) { return el.classList.contains("cb-open"); }
  // 휴대폰의 "뒤로"로 미리보기를 닫을 수 있게 기록을 하나 남긴다
  function openLayer(el) {
    if (isOpen(el)) return;
    if (el !== pop) lastFocus = document.activeElement;
    el.classList.add("cb-open");
    if (el === view && !FRAMED) try { history.pushState({ hc: 1 }, ""); } catch (e) {}
    var f = el.querySelector("[data-first]"); if (f) f.focus({ preventScroll: true });
  }
  function closeLayer(el, fromBack) {
    if (!isOpen(el)) return;
    el.classList.remove("cb-open");
    if (el === view && !FRAMED && !fromBack) try { if (history.state && history.state.hc) history.back(); } catch (e) {}
    if (el !== pop && lastFocus && document.contains(lastFocus)) lastFocus.focus({ preventScroll: true });
  }
  function pick(it) {
    if (cur !== it) sizePct = 100;
    cur = it;
    if (wide()) {
      var i = currentList().indexOf(it); if (i >= 0) { render(); page = Math.floor(i / per); }
      render();
    } else { openLayer(view); showPaper(); }
  }
  function closeView() { closeLayer(view); if (!wide()) cur = null; }
  function nextPicture() { var list = currentList(); if (list.length) pick(list[(list.indexOf(cur) + 1) % list.length]); }

  // btns: [글, 모양, 할 일]
  function popup(emoji, text, btns, small) {
    pop.textContent = "";
    pop.appendChild(h("div", { id: "cb-pop-card", role: "dialog", "aria-modal": "true", "aria-label": text, onclick: function (e) { e.stopPropagation(); } }, [
      em(emoji), h("p", { text: text }), small ? h("small", { text: small }) : null,
      h("div", { class: "cb-pbtns" }, btns.map(function (b, i) { var x = btn("cb-pb " + (b[1] || ""), { text: b[0], onclick: b[2] }); if (!i) x.setAttribute("data-first", ""); return x; }))
    ]));
    pop.classList.remove("cb-open"); openLayer(pop);
  }
  function closePop() { closeLayer(pop); }

  /* ---------- 인쇄 ---------- */
  function doPrint() {
    var it = cur; if (!it) return;
    if (FRAMED || INAPP || typeof window.print !== "function") { cannotPrint(it); return; }
    printBox.textContent = "";
    for (var c = 0; c < pset.copies; c++) printBox.appendChild(printSheet(it));
    var img = printBox.querySelector("img"), fired = false;
    var go = function () {
      if (fired) return; fired = true;
      try { window.print(); } catch (e) { cannotPrint(it); return; }
      askPrinted(it);
    };
    if (img.decode) { img.decode().then(go, go); setTimeout(go, 1500); } else if (img.complete) go(); else img.onload = img.onerror = go;
  }
  // 웹에서는 인쇄가 끝났는지 알 수 없어서, 종이가 나왔는지 물어본 뒤에 센다
  function askPrinted(it) {
    popup("🎉", T("종이가 나왔나요?"), [
      [T("👍 나왔어요"), "cb-yes", function () { addRecent(it); bump("print", pset.copies); closePop(); closeView(); render(); }],
      [T("🖨️ 다시 뽑기"), "cb-sub", function () { closePop(); doPrint(); }],
      [T("프린터가 없어요"), "cb-txt", function () { closePop(); saveSheet(it); }]
    ]);
  }
  function cannotPrint(it) {
    var btns = [[T("그림으로 저장"), "cb-yes", function () { closePop(); saveSheet(it); }]];
    if (!FRAMED) btns.push([T("주소 복사"), "cb-sub", function (e) {
      var u = location.origin + location.pathname, b = e.target;
      navigator.clipboard.writeText(u).then(function () { b.textContent = T("복사했어요"); }, function () { b.textContent = u; });
    }]);
    btns.push([T("닫기"), "cb-txt", closePop]);
    popup("🖨️", FRAMED ? T("미리보기 화면에서는 인쇄할 수 없어요.") : T("이 화면에서는 인쇄할 수 없어요."), btns,
      FRAMED ? T("공개한 주소에서는 인쇄 창이 열려요.") : T("인스타그램이나 카카오톡 안에서 열린 화면이에요. 주소를 복사해 사파리나 크롬에서 열면 인쇄할 수 있어요."));
  }
  // A4 한 장을 그림 파일로 만들어 보여 준다 (약 200dpi)
  function saveSheet(it) {
    var land = isLand(it), W = land ? 2339 : 1654, H = land ? 1654 : 2339, k = W / (land ? 297 : 210), m = pset.margin * k, top = m;
    var c = document.createElement("canvas"), x = c.getContext("2d"), img = new Image(); c.width = W; c.height = H;
    var sans = "'Apple SD Gothic Neo','Malgun Gothic','Noto Sans KR',sans-serif";
    img.onload = function () {
      x.fillStyle = "#fff"; x.fillRect(0, 0, W, H);
      if (pset.nameline) {
        x.fillStyle = "#222"; x.font = 4.6 * k + "px " + sans; x.textBaseline = "alphabetic";
        var px = m; [T("이름"), T("날짜")].forEach(function (t) { x.fillText(t, px, m + 6 * k); px += x.measureText(t).width + 2 * k; x.fillRect(px, m + 6.6 * k, 48 * k, 0.35 * k); px += 56 * k; });
        top += 12 * k;
      }
      var bw = W - 2 * m, bh = H - m - top, s = Math.min(bw / it.w, bh / it.h) * sizePct / 100;
      x.drawImage(img, m + (bw - it.w * s) / 2, top + (bh - it.h * s) / 2, it.w * s, it.h * s);
      x.fillStyle = "#777"; x.font = 2.35 * k + "px " + sans; x.textAlign = "center"; x.fillText(footText(it), W / 2, H - 3 * k);
      c.toBlob(function (b) { if (b) showSaved(b); }, "image/png");
    };
    img.src = it.src;
  }
  function showSaved(blob) {
    var name = "honey-coloring.png", url = URL.createObjectURL(blob), file = null, btns = [];
    try { file = new File([blob], name, { type: "image/png" }); if (!navigator.canShare || !navigator.canShare({ files: [file] })) file = null; } catch (e) { file = null; }
    if (file && !FRAMED) btns.push([T("보내기·저장"), "cb-yes", function () { navigator.share({ files: [file] }).catch(function () {}); }]);
    else if (!FRAMED && !INAPP) btns.push([T("내려받기"), "cb-yes", function () { var a = h("a", { href: url, download: name }); document.body.appendChild(a); a.click(); a.remove(); }]);
    btns.push([T("닫기"), btns.length ? "cb-sub" : "", function () { closePop(); setTimeout(function () { URL.revokeObjectURL(url); }, 500); }]);
    popup("", T("A4 한 장으로 만들었어요"), btns, TOUCH ? T("그림을 길게 눌러 사진에 저장할 수도 있어요.") : "");
    var card = pop.firstChild; card.classList.add("cb-saved"); card.replaceChild(h("img", { src: url, alt: "" }), card.firstChild);
  }

  function goSearch(word) {
    word = (word || "").trim().slice(0, 40); if (!word) { setTab("search"); return; }
    tab = "search"; kw = word; input.value = word; page = 0; cur = null; bump("search"); input.blur(); render();
  }

  /* ---------- 부모 설정 ---------- */
  function printSettings() {
    var changed = function () { save("cb-print", pset); render(); showPaper(); };
    var sel = function (key, pairs, isNum) {
      var s = h("select", { class: "cb-pick", id: "cb-ps-" + key });
      pairs.forEach(function (p) { var o = h("option", { value: String(p[0]), text: p[1] }); if (String(pset[key]) === String(p[0])) o.selected = true; s.appendChild(o); });
      s.addEventListener("change", function () { pset[key] = isNum ? +s.value : s.value; changed(); });
      return s;
    };
    var chk = function (key, label) {
      var c = h("input", { type: "checkbox", id: "cb-ps-" + key }); c.checked = !!pset[key];
      c.addEventListener("change", function () { pset[key] = c.checked; changed(); });
      return h("label", {}, [c, label]);
    };
    var count = h("b", { id: "cb-ps-copies", text: T("{0}장", pset.copies) });
    var step = function (d) { return function () { pset.copies = Math.max(1, Math.min(5, pset.copies + d)); count.textContent = T("{0}장", pset.copies); changed(); }; };
    return h("div", { class: "cb-pset" }, [
      h("div", { class: "cb-prow" }, [h("span", { text: T("한 번에 뽑는 장수") }),
        h("span", { class: "cb-step" }, [btn("cb-sbtn", { text: "−", "aria-label": T("한 장 적게"), onclick: step(-1) }), count, btn("cb-sbtn", { text: "+", "aria-label": T("한 장 더"), onclick: step(1) })])]),
      h("label", { class: "cb-prow" }, [T("종이 여백"), sel("margin", [[5, T("좁게 (5mm)")], [10, T("보통 (10mm)")], [20, T("넓게 (20mm)")]], true)]),
      h("label", { class: "cb-prow" }, [T("종이 방향"), sel("orient", [["auto", T("그림에 맞춤")], ["p", T("세로")], ["l", T("가로")]])]),
      chk("sharp", T("선을 진하게, 배경은 하얗게 (가져온 그림 · 잉크 절약)")),
      chk("nameline", T("이름·날짜 쓰는 줄 넣기"))
    ]);
  }
  function openSettings(goTo) {
    setBox.textContent = "";
    var chk = h("input", { type: "checkbox", id: "cb-set-search" }); chk.checked = !!settings.search;
    chk.addEventListener("change", function () { settings.search = chk.checked; save("cb-set", settings); render(); });
    var clear = function (label, fn) { return btn("cb-sbtn", { text: label, onclick: function (e) { fn(); e.target.textContent = T("지웠어요"); render(); } }); };
    setBox.appendChild(h("div", { id: "cb-set-card", role: "dialog", "aria-modal": "true", "aria-label": T("부모 설정"), onclick: function (e) { e.stopPropagation(); } }, [
      h("div", { class: "cb-prow" }, [h("h2", { text: T("부모 설정") }), btn("cb-sbtn", { "data-first": "", text: T("닫기"), onclick: function () { closeLayer(setBox); } })]),
      h("div", { class: "cb-prow" }, [h("span", { text: "언어 · Language" }), h("span", { class: "cb-lang" }, [["ko", "한국어"], ["en", "English"]].map(function (x) {
        return btn("cb-sbtn" + (LANG === x[0] ? " cb-on" : ""), { "aria-pressed": String(LANG === x[0]), text: x[1], onclick: function () { setLang(x[0]); openSettings(); } });
      }))]),
      h("label", {}, [chk, T("구글에서 찾기 단추 보이기")]),
      h("p", { text: T("끄면 구글로 가는 단추가 사라지고, 앱에 들어 있는 도안과 직접 가져온 그림만 보입니다.") }),
      h("h3", { id: "cb-set-print", text: T("인쇄 설정") }), printSettings(),
      h("p", { text: T("인쇄 창이 뜨면 용지가 A4인지 확인하고 인쇄를 누르세요.") }),
      h("h3", { text: T("이 기기의 기록") }),
      h("p", { text: T("뽑은 그림 {0}장 · 찾아본 횟수 {1}번 · 즐겨찾기 {2}개 · 함께한 날 {3}일", stat.print, stat.search, listOf("cb-fav").length, stat.days) }),
      h("p", { text: T("기록과 가져온 그림은 이 기기의 브라우저에만 저장되고, 밖으로 보내지 않습니다.") }),
      h("div", { class: "cb-row" }, [clear(T("즐겨찾기 지우기"), function () { save("cb-fav", []); }), clear(T("인쇄 목록 지우기"), function () { save("cb-recent", []); }),
        clear(T("가져온 그림 지우기"), clearMine), clear(T("숫자 지우기"), function () { stat.search = stat.print = 0; stat.days = 1; save("cb-stat", stat); })]),
      h("h3", { text: T("저작권 안내") }),
      h("p", { text: T("「홈」의 기본 도안은 허니 컬러링을 위해 직접 그린 그림으로, 자유롭게 인쇄해 색칠할 수 있습니다.") }),
      h("p", { text: T("인터넷에서 가져온 그림의 저작권은 각 원작자에게 있습니다. 가정에서 아이와 색칠하는 개인 용도로만 인쇄해 주세요. 어린이집·학교·행사에서 쓰거나, 판매하거나, 인터넷에 올리려면 원작자의 허락을 먼저 받아야 합니다.") }),
      h("p", { class: "cb-ver", text: "허니 컬러링 Honey Coloring · " + T("웹 버전 {0}", VERSION) }),
      btn("cb-sbtn cb-main", { text: T("닫기"), onclick: function () { closeLayer(setBox); } })
    ]));
    openLayer(setBox); drawStats();
    if (goTo) { var s = document.getElementById(goTo); if (s) s.scrollIntoView(); }
  }

  /* ---------- 화면 만들기 ---------- */
  function setLang(v) {
    if (v === LANG) return;
    LANG = settings.lang = v; save("cb-set", settings);
    if (kw) TOPICS.forEach(function (t) { if (t[1] === kw || EN[t[1]] === kw) kw = T(t[1]); });
    build();
  }
  function build() {
    if (root) { root.remove(); if (isOpen(view)) { cur = null; if (!FRAMED && history.state && history.state.hc) history.back(); } }
    document.documentElement.lang = LANG;
    document.title = LANG === "ko" ? "허니 컬러링 · 색칠 도안 뽑기" : "Honey Coloring · print coloring pages";
    input = h("input", { id: "cb-kw", type: "search", value: kw, autocomplete: "off", enterkeyhint: "search", placeholder: wide() ? T("도안 찾기 (예: 동물, 공주, 자동차)") : T("도안 찾기"), "aria-label": T("찾고 싶은 그림") });
    var form = h("form", { id: "cb-find", role: "search", action: "#", onsubmit: function (e) { e.preventDefault(); goSearch(input.value); } }, [em("🔍"), input, h("button", { type: "submit", id: "cb-go", text: T("찾기") })]);
    fileInput = h("input", { type: "file", id: "cb-file", accept: "image/*", multiple: "", tabindex: "-1", "aria-hidden": "true", onchange: function () { if (fileInput.files.length) takeFiles(fileInput.files); fileInput.value = ""; } });
    chips = h("div", { id: "cb-chips" });
    chips.addEventListener("wheel", function (e) { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { chips.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });
    acts = h("div", { id: "cb-acts" }); how = h("ol", { id: "cb-how" });
    grid = h("div", { id: "cb-grid" });
    prevBtn = btn("cb-pg", { text: "‹", "aria-label": T("앞쪽"), onclick: function () { goPage(-1); } });
    nextBtn = btn("cb-pg", { text: "›", "aria-label": T("뒤쪽"), onclick: function () { goPage(1); } });
    gridrow = h("div", { id: "cb-gridrow" }, [prevBtn, grid, nextBtn]);
    empty = h("div", { id: "cb-empty" }); dots = h("div", { id: "cb-dots" }); note = h("p", { id: "cb-note" });
    ppaper = h("div", { id: "cb-ppaper" }); pname = h("div", { id: "cb-pname" }); psize = h("div", { class: "cb-size" });
    pprint = btn("cb-pbtn", { id: "cb-pprint", onclick: doPrint }, [em("🖨️"), T("프린트하기")]);
    pnext = btn("cb-pbtn", { id: "cb-pnext", onclick: nextPicture }, [em("🖼️"), T("다른 그림")]);
    panel = h("section", { id: "cb-panel", "aria-label": T("종이 미리보기") }, [ppaper, pname, psize, pnext, pprint]);
    tabs = {};
    var tabBtn = function (k, emoji, label, fn) { return (tabs[k] = btn("cb-tab", { onclick: fn || function () { setTab(k); } }, [em(emoji), h("span", { text: label })])); };
    paper = h("div", { id: "cb-paper" }); vnote = h("p", { id: "cb-vnote" }); vsize = h("div", { class: "cb-size" });
    printBtn = btn("cb-big", { id: "cb-print-btn", "data-first": "", onclick: doPrint }, [em("🖨️"), T("뽑기")]);
    view = h("div", { id: "cb-view", role: "dialog", "aria-modal": "true", "aria-label": T("종이 미리보기") }, [paper, h("div", { id: "cb-vctl" }, [vsize,
      h("div", { id: "cb-side" }, [btn("cb-big", { id: "cb-back-btn", onclick: closeView }, [em("⬅️"), T("다른 그림")]), printBtn]), vnote])]);
    pop = h("div", { id: "cb-pop", class: "cb-over", onclick: closePop });
    setBox = h("div", { id: "cb-set", class: "cb-over", onclick: function () { closeLayer(setBox); } });
    root = h("div", { id: "cb" }, [
      h("header", { id: "cb-top" }, [
        btn("", { id: "cb-logobtn", "aria-label": T("홈"), onclick: function () { cat = "all"; setTab("home"); } }, [h("img", { id: "cb-logo", src: LOGO, width: 960, height: 360, alt: "허니 컬러링 Honey Coloring" })]),
        form,
        btn("cb-hbtn", { id: "cb-favbtn", onclick: function () { setTab("fav"); } }, [h("span", { text: "♥" }), T("즐겨찾기")]),
        btn("cb-hbtn", { id: "cb-langbtn", title: "언어 · Language", "aria-label": LANG === "ko" ? "Switch to English" : "한국어로 바꾸기", onclick: function () { setLang(LANG === "ko" ? "en" : "ko"); } },
          [h("b", { class: LANG === "ko" ? "cb-on" : "", text: "한" }), "·", h("b", { class: LANG === "en" ? "cb-on" : "", text: "EN" })]),
        btn("cb-hbtn", { id: "cb-setbtn", title: T("부모 설정"), "aria-label": T("부모 설정"), onclick: function () { openSettings(); } }, [em("⚙️")])
      ]),
      h("main", { id: "cb-mid" }, [h("div", { id: "cb-left" }, [chips, acts, how, gridrow, empty, h("div", { id: "cb-foot" }, [dots, note])]), panel]),
      h("nav", { id: "cb-bottom" }, [
        h("div", { id: "cb-tabs" }, [tabBtn("home", "🏠", T("홈")), tabBtn("fav", "💗", T("내 즐겨찾기")), tabBtn("recent", "🖨️", T("인쇄 목록")),
          tabBtn("search", "🔎", T("더 찾기")), tabBtn("set", "👩", T("부모 설정"), function () { openSettings(); })]),
        (statBox = h("div", { id: "cb-stats" }))
      ]),
      view, pop, setBox, fileInput
    ]);
    document.body.appendChild(root);
    // 옆으로 밀거나 휠을 굴려 쪽 넘기기
    var wheelAt = 0, tx = null;
    gridrow.addEventListener("wheel", function (e) { if (!wide() || Date.now() - wheelAt < 350) return; wheelAt = Date.now(); goPage(e.deltaY > 0 || e.deltaX > 0 ? 1 : -1); }, { passive: true });
    gridrow.addEventListener("touchstart", function (e) { tx = e.touches[0].clientX; }, { passive: true });
    gridrow.addEventListener("touchend", function (e) { if (tx === null || !wide()) return; var dx = e.changedTouches[0].clientX - tx; tx = null; if (Math.abs(dx) > 50) goPage(dx < 0 ? 1 : -1); }, { passive: true });
    drawStats(); render();
  }

  /* ---------- 시작 ---------- */
  printBox = h("div", { id: "cb-print" }); document.body.appendChild(printBox);
  build();
  openDB(function () {
    if (!db) return;
    try {
      db.transaction("pics").objectStore("pics").getAll().onsuccess = function (e) {
        (e.target.result || []).sort(function (a, b) { return a.at - b.at; }).forEach(addMine);
        if (MINE.length) render();
      };
    } catch (e) {}
  });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { render(); });
  var rs; window.addEventListener("resize", function () { clearTimeout(rs); rs = setTimeout(function () { if (wide()) closeLayer(view); render(); showPaper(); }, 120); });
  window.addEventListener("popstate", function () { if (isOpen(view)) { closeLayer(pop); closeLayer(view, true); if (!wide()) cur = null; } });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") { if (isOpen(pop)) closePop(); else if (isOpen(setBox)) closeLayer(setBox); else if (isOpen(view)) closeView(); return; }
    if (/INPUT|SELECT/.test(e.target.tagName) || isOpen(pop) || isOpen(setBox) || isOpen(view)) return;
    if (e.key === "ArrowRight") goPage(1); else if (e.key === "ArrowLeft") goPage(-1);
  });
  document.addEventListener("paste", function (e) {
    var files = e.clipboardData && e.clipboardData.files;
    if (files && files.length) { e.preventDefault(); closeLayer(setBox); takeFiles(files); }
  });
  document.addEventListener("dragover", function (e) { e.preventDefault(); });
  document.addEventListener("drop", function (e) { e.preventDefault(); if (e.dataTransfer && e.dataTransfer.files.length) takeFiles(e.dataTransfer.files); });
})();
