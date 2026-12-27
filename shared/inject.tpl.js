(function () {
  if (window.top !== window || window.__cbLoaded) return;
  if (location.protocol !== "http:" && location.protocol !== "https:") return;
  window.__cbLoaded = true;

  var VERSION = "__VERSION__";
  var LOGO = "__LOGO__";
  var SETTINGS = load("cb-set", {}); if (!SETTINGS || typeof SETTINGS !== "object") SETTINGS = {};
  // 화면 언어: 부모 설정에서 고른 값, 없으면 기기 언어 (한국어가 아니면 영어)
  var LANG = SETTINGS.lang === "ko" || SETTINGS.lang === "en" ? SETTINGS.lang : (/^ko/i.test(navigator.language || "ko") ? "ko" : "en");
  var EN = __EN__;
  // 한국어 문장을 열쇠로 영어를 찾는다. {0} {1} 자리에는 값을 넣는다
  function T(s) {
    var a = arguments, x = LANG === "en" && EN[s] !== undefined ? EN[s] : s;
    return x.replace(/\{(\d)\}/g, function (_, i) { return a[+i + 1]; });
  }
  var SUFFIXES = { ko: "색칠공부 도안", en: "coloring page" }, SUFFIX = SUFFIXES[LANG];
  // 검색 낱말 단추 — 배포용 기본값에는 특정 작품·캐릭터 이름을 넣지 않는다
  var TOPICS = [
    ["👸", "공주"], ["🧜‍♀️", "인어"], ["🧚", "요정"], ["🦄", "유니콘"], ["🩰", "발레리나"], ["⛄", "눈사람"], ["🏰", "성"],
    ["🐱", "고양이"], ["🐶", "강아지"], ["🐰", "토끼"], ["🦋", "나비"], ["🌸", "꽃"], ["🐳", "고래"],
    ["🦖", "공룡"], ["🚗", "자동차"], ["🚒", "소방차"], ["🚀", "로켓"], ["🤖", "로봇"], ["🍓", "과일"], ["🎂", "케이크"]
  ];
  TOPICS.forEach(function (x) { x[1] = T(x[1]); });
  var CATS = [["all", "⭐", "전체"], ["animal", "🦁", "동물"], ["princess", "👑", "공주·요정"], ["ride", "🚗", "탈것"],
    ["food", "🍎", "과일·음식"], ["nature", "🌸", "자연·계절"], ["life", "🏠", "생활"]];
  // 허니 컬러링 기본 도안: 이 앱을 위해 직접 그린 그림 [이름, 분류, SVG]
  var ART = __ART__;
  var BANDS = ["#ffe08a", "#bfe8c6", "#bcdcff", "#dcc8ff", "#ffd0b8", "#d9f2a8", "#ffc2d4"];
  var HOME_URL = "https://www.google.com/robots.txt";       // 검색 없이 기본 도안만 보여 주는 시작 화면의 바탕 쪽
  var isGoogle = /(^|\.)google\.[a-z.]+$/.test(location.hostname);
  var isHome = isGoogle && location.pathname === "/robots.txt";
  var isApp = isHome || (isGoogle && location.pathname === "/search");

  function searchURL(kw) {
    return "https://www.google.com/search?udm=2&safe=active&tbs=itp:lineart,isz:lt,islt:xga&q=" + encodeURIComponent((kw + " " + SUFFIX).trim());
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
  function addCSS(css) {
    try {
      var sheet = new CSSStyleSheet(); sheet.replaceSync(css);
      document.adoptedStyleSheets = document.adoptedStyleSheets.concat([sheet]);
    } catch (e) {
      whenRoot(function () {
        var st = document.createElement("style"); st.textContent = css;
        (document.head || document.documentElement).appendChild(st);
      });
    }
  }
  function whenRoot(f) {
    if (document.documentElement) return f();
    var t = setInterval(function () { if (document.documentElement) { clearInterval(t); f(); } }, 10);
  }
  function load(key, def) {
    try { var s = localStorage.getItem(key); return s ? JSON.parse(s) : def; } catch (e) { return def; }
  }
  function save(key, val) { try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) {} }
  function listOf(key) { var a = load(key, []); return Array.isArray(a) ? a : []; }

  document.addEventListener("click", function (e) {
    var a = e.target && e.target.closest ? e.target.closest("a[target]") : null;
    if (a && a.target && a.target !== "_self") a.target = "_self";
  }, true);
  try { window.open = function (u) { if (u) location.href = u; return null; }; } catch (err) {}

  /* ---------- 앱 화면이 아닌 곳(구글의 확인 절차 등): 돌아가기 단추만 ---------- */
  if (!isApp) {
    whenRoot(function () {
      if (isGoogle && /^\/sorry/.test(location.pathname)) {
        document.documentElement.appendChild(h("div", { text: T("구글이 사람인지 확인하고 있어요. 어른이 아래 네모에 체크해 주세요. 확인이 끝나면 그림이 다시 나옵니다."),
          css: "position:fixed;left:0;right:0;top:0;z-index:2147483647;padding:14px 18px;background:#ffc93c;color:#4a2208;" +
            "font:700 18px 'Malgun Gothic',sans-serif;text-align:center" }));
      }
      var bar = h("div", { css: "position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:2147483647;" +
        "padding:8px;border-radius:22px;background:#6b3410;box-shadow:0 8px 28px rgba(0,0,0,.35)" }, [
        h("button", { text: T("⬅ 허니 컬러링으로 돌아가기"), css: "font:700 17px 'Malgun Gothic',sans-serif;border:0;border-radius:12px;" +
          "padding:12px 18px;background:#ffc93c;color:#4a2208;cursor:pointer", onclick: function () { location.href = HOME_URL; } })
      ]);
      document.documentElement.appendChild(bar);
    });
    return;
  }

  /* ---------- 앱 화면: 구글 화면은 가리고 우리 화면만 보여 준다 ---------- */
  var kw = (function () {
    var q = new URLSearchParams(location.search).get("q") || "";
    for (var k in SUFFIXES) if (q.slice(-SUFFIXES[k].length) === SUFFIXES[k]) { q = q.slice(0, -SUFFIXES[k].length); break; }
    return q.trim();
  })();
  var settings = SETTINGS; if (settings.search === undefined) settings.search = true;
  // 전체 통계(익명 숫자)는 부모가 직접 켤 때만 보낸다. 꺼져 있으면 통계 서버에 아예 접속하지 않는다
  if (settings.stats === undefined) settings.stats = false;

  var F = "'Jua','Malgun Gothic','맑은 고딕',sans-serif";
  var G = "linear-gradient(180deg,rgba(255,255,255,.5) 0,rgba(255,255,255,.1) 45%,rgba(255,255,255,0) 60%)";
  var EM = "font-style:normal;font-family:'Segoe UI Emoji','Apple Color Emoji','Noto Color Emoji',sans-serif;line-height:1";
  addCSS([
    "@media screen{html{background:#fff6dc!important}body{opacity:0!important;pointer-events:none!important}}",
    "#cb{--br:#5b2e12;--line:#9a6a3a;--pink:#ff5fa0;--purple:#a66bff;--green:#45c45a;--honey:#ffcf47;position:fixed;inset:0;z-index:2147483646;display:flex;flex-direction:column;font-family:" + F + ";color:var(--br);user-select:none;text-align:left;" +
      "background:radial-gradient(circle at 6% 30%,rgba(255,255,255,.8) 0 90px,rgba(255,255,255,0) 91px),radial-gradient(circle at 96% 60%,rgba(255,226,150,.5) 0 160px,rgba(255,226,150,0) 161px),linear-gradient(180deg,#fff8e3 0,#fff1c9 100%)}",
    "#cb *{box-sizing:border-box;font-family:inherit}",
    "#cb button{font-family:inherit;color:inherit}",
    "#cb i{" + EM + "}",
    /* 위: 로고 · 검색 · 즐겨찾기 · 설정 */
    "#cb-top{flex:none;position:relative;z-index:3;display:flex;align-items:center;gap:14px;padding:8px 20px 6px;background:linear-gradient(180deg,#ffdf6e,#ffcf47)}",
    "#cb-top::after{content:\"\";position:absolute;left:0;right:0;top:100%;height:20px;pointer-events:none;background:radial-gradient(circle at 50% -8px,#ffcf47 0 24px,rgba(255,207,71,0) 25px) repeat-x;background-size:52px 20px}",
    "#cb-logo{flex:none;height:78px;width:auto;display:block;cursor:pointer;filter:drop-shadow(0 2px 0 rgba(255,255,255,.75))}",
    "#cb-find{flex:1 1 auto;min-width:0;max-width:700px;margin-left:auto;display:flex;align-items:center;gap:8px;background:#fff;border:3px solid var(--br);border-radius:999px;padding:5px 6px 5px 18px;box-shadow:0 4px 0 rgba(91,46,18,.28)}",
    "#cb-find:focus-within{border-color:var(--pink)}",
    "#cb-find>i{font-size:24px;flex:none}",
    "#cb-kw{flex:1 1 auto;min-width:0;font-size:22px;border:0;padding:8px 4px;color:var(--br);background:transparent;outline:none;user-select:text;box-shadow:none;height:auto}",
    "#cb-kw::placeholder{color:#b99566}",
    "#cb-go{flex:none;font-size:22px;border:0;border-radius:999px;padding:9px 26px;background:var(--pink) " + G + ";color:#fff!important;cursor:pointer;box-shadow:0 3px 0 #d63d83;text-shadow:0 2px 0 rgba(120,20,70,.3)}",
    "#cb-go:active{transform:translateY(2px);box-shadow:0 1px 0 #d63d83}",
    ".cb-hbtn{flex:none;display:flex;align-items:center;gap:8px;font-size:20px;border-radius:999px;cursor:pointer;padding:10px 20px;border:3px solid var(--br);box-shadow:0 4px 0 rgba(91,46,18,.28)}",
    "#cb-favbtn{background:var(--pink) " + G + ";color:#fff!important;text-shadow:0 2px 0 rgba(120,20,70,.3)}",
    "#cb-setbtn{background:#fff;width:56px;height:56px;padding:0;justify-content:center;font-size:26px}",
    "#cb-langbtn{background:#fff;gap:5px;padding:10px 15px}#cb-langbtn b{font-weight:400;opacity:.4}#cb-langbtn b.cb-on{opacity:1;color:#e0408a}.cb-lang{display:flex;gap:8px;flex:none}.cb-lang .cb-sbtn{white-space:nowrap}.cb-lang .cb-on{background:var(--pink)!important;border-color:#e0408a!important;color:#fff!important}",
    ".cb-hbtn:active{transform:translateY(3px);box-shadow:0 1px 0 rgba(91,46,18,.28)}",
    /* 가운데: 왼쪽(분류·목록) + 오른쪽(미리보기 판) */
    "#cb-mid{flex:1 1 auto;min-height:0;display:flex;gap:16px;padding:30px 18px 8px}",
    "#cb-left{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;gap:8px}",
    "#cb-chips{flex:none;display:flex;gap:10px;overflow-x:auto;overflow-y:hidden;padding:4px 4px 10px}",
    "#cb-chips::-webkit-scrollbar{height:8px}#cb-chips::-webkit-scrollbar-track{background:#ffecb5;border-radius:99px}#cb-chips::-webkit-scrollbar-thumb{background:#f5b63a;border-radius:99px}",
    ".cb-chip{position:relative;flex:none;display:flex;align-items:center;gap:8px;background:#fffaf0;border:2px solid #f1d9a6;border-radius:999px;padding:9px 20px;font-size:20px;cursor:pointer;box-shadow:0 3px 0 rgba(91,46,18,.14);white-space:nowrap}",
    ".cb-chip i{font-size:24px}",
    ".cb-chip.cb-on{background:var(--pink) " + G + ";border-color:#e0408a;color:#fff!important;text-shadow:0 2px 0 rgba(120,20,70,.3)}",
    ".cb-chip.cb-title{cursor:default;background:transparent;border-color:transparent;box-shadow:none;font-size:24px;padding-left:6px}",
    ".cb-chip:active:not(.cb-title){transform:translateY(2px);box-shadow:0 1px 0 rgba(91,46,18,.14)}",
    ".cb-del{flex:none;width:24px;height:24px;border-radius:50%;background:var(--br);color:#fff;font:700 14px/24px sans-serif;text-align:center;margin-right:-8px}",
    "#cb-gridrow{flex:1 1 auto;min-height:0;display:flex;align-items:center;gap:10px}",
    ".cb-pg{flex:none;width:54px;height:54px;border-radius:50%;border:3px solid #d99a1c;background:var(--honey) " + G + ";color:var(--br)!important;font:700 28px/1 sans-serif;cursor:pointer;box-shadow:0 4px 0 #c98a12;display:flex;align-items:center;justify-content:center;padding:0 0 3px}",
    ".cb-pg:active{transform:translateY(3px);box-shadow:0 1px 0 #c98a12}.cb-pg[disabled]{opacity:.3;cursor:default}",
    "#cb-grid{flex:1 1 auto;min-width:0;height:100%;display:grid;gap:16px}",
    ".cb-card{position:relative;display:flex;flex-direction:column;min-width:0;min-height:0;background:#fff;border:3px solid var(--line);border-radius:22px;overflow:hidden;padding:0;cursor:pointer;box-shadow:0 4px 0 rgba(91,46,18,.16);transition:transform .12s}",
    ".cb-card:hover{transform:translateY(-4px)}",
    ".cb-card:active{transform:scale(.97)}",
    ".cb-card.cb-sel{border-color:var(--purple);box-shadow:0 0 0 4px #dcc8ff,0 6px 0 rgba(120,80,200,.3)}",
    ".cb-pic{flex:1 1 0;min-height:0;padding:8px;display:flex}",
    ".cb-pic img{width:100%;height:100%;object-fit:contain;display:block;pointer-events:none}",
    ".cb-lab{flex:none;height:42px;position:relative;display:flex;align-items:center;justify-content:center;font-size:18px;letter-spacing:-.5px;background:var(--c);padding:0 38px 0 6px}",
    ".cb-lab span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
    ".cb-heart{position:absolute;right:7px;top:50%;margin-top:-16px;width:32px;height:32px;border-radius:50%;background:#fff;border:2px solid #ffb3cb;color:#ff4f8f;font:700 18px/28px sans-serif;text-align:center;cursor:pointer}",
    ".cb-heart.cb-on{background:#ff5fa0;border-color:#e0408a;color:#fff}",
    ".cb-chk{position:absolute;right:-3px;top:-3px;width:38px;height:38px;border-radius:0 20px 0 20px;background:var(--purple);color:#fff;font:700 22px/38px sans-serif;text-align:center}",
    "#cb-foot{flex:none;display:flex;flex-direction:column;align-items:center;gap:4px;min-height:40px}",
    "#cb-dots{display:flex;gap:10px;height:16px}",
    ".cb-dot{width:14px;height:14px;border-radius:50%;background:#ffe2a0;border:0;padding:0;cursor:pointer}.cb-dot.cb-on{background:var(--pink)}",
    "#cb-note{margin:0;text-align:center;font:12px/1.4 'Malgun Gothic','Noto Sans KR',sans-serif;color:#8a8a8a;word-break:keep-all}",
    "#cb-empty{flex:1 1 auto;display:none;flex-direction:column;align-items:center;justify-content:center;gap:10px;font-size:28px;text-align:center;line-height:1.5;word-break:keep-all}",
    "#cb-empty i{font-size:72px}#cb-empty img{width:min(420px,70vw);height:auto;animation:cb-bounce 1.2s infinite}",
    "@keyframes cb-bounce{0%,100%{transform:translateY(0)}50%{transform:translateY(-14px)}}",
    /* 오른쪽 미리보기 판 (넓은 화면) */
    "#cb-panel{flex:none;width:clamp(300px,25vw,400px);position:relative;display:flex;flex-direction:column;align-items:center;justify-content:space-between;gap:12px;background:#fffaf0;border:3px solid #f3d39a;border-radius:30px;padding:36px 18px 18px;box-shadow:0 6px 0 rgba(91,46,18,.14)}",
    "#cb-panel::before{content:\"\";position:absolute;left:50%;top:-22px;margin-left:-58px;width:116px;height:44px;border-radius:22px 22px 14px 14px;background:#c9a4f5 " + G + ";border:3px solid #a67be0;box-shadow:0 3px 0 rgba(120,80,200,.3)}",
    "#cb-panel::after{content:\"\";position:absolute;left:50%;top:-12px;margin-left:-9px;width:18px;height:18px;border-radius:50%;background:#fffaf0;border:3px solid #a67be0}",
    "#cb-ppaper{flex:none;display:flex;align-items:center;justify-content:center;border:2px dashed #e3a99a;border-radius:18px;background:#fff;padding:8px;overflow:hidden}",
    "#cb-ppaper.cb-wait .cb-page img,#cb-paper.cb-wait .cb-page img{opacity:.35}",
    "#cb-pname{flex:none;width:100%;display:flex;align-items:center;justify-content:center;gap:10px;font-size:26px;min-height:40px;position:relative}",
    "#cb-pname .cb-heart{position:static;margin:0;width:40px;height:40px;font-size:22px;line-height:36px}",
    ".cb-pbtn{flex:none;width:100%;border-radius:999px;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:10px;transition:transform .1s}",
    "#cb-pnext{font-size:22px;padding:10px;border:2px solid #cdb3f3;background:#e6d6ff " + G + ";color:#6a3fb5!important;box-shadow:0 4px 0 #bfa0ee}",
    "#cb-pprint{font-size:30px;padding:16px 10px;border:3px solid #2c9a42;background:var(--green) " + G + ";color:#fff!important;box-shadow:0 6px 0 #2c9a42;text-shadow:0 2px 0 rgba(20,90,40,.4)}",
    "#cb-pprint i{font-size:34px;text-shadow:none}",
    ".cb-pbtn:active{transform:translateY(4px);box-shadow:0 1px 0 rgba(0,0,0,.2)!important}",
    "#cb-pprint[disabled],#cb-print-btn[disabled]{background:#c9b48a " + G + ";border-color:#a8946c;box-shadow:0 6px 0 #a8946c;cursor:default;font-size:22px}",
    /* 아래: 메뉴 */
    "#cb-bottom{flex:none;position:relative;z-index:3;display:flex;align-items:center;justify-content:center;gap:10px;padding:8px 18px 10px;background:linear-gradient(180deg,#fffaf0,#ffeebd);border-top:3px solid #f3d39a}",
    "#cb-tabs{flex:1 1 auto;min-width:0;display:flex;align-items:center;justify-content:center;gap:10px}",
    "#cb-stats{flex:none;display:flex;align-items:center;gap:8px}",
    ".cb-stat{display:flex;align-items:center;gap:7px;background:#fff;border:2px solid #f1d39a;border-radius:18px;padding:6px 12px 6px 9px;box-shadow:0 3px 0 rgba(91,46,18,.12)}",
    ".cb-stat.cb-global{background:#fff3c9;border-color:#f5b63a}.cb-stat.cb-global b{color:var(--br);font-size:17px}",
    "@media (max-width:1700px){.cb-has-global .cb-stat:not(.cb-global){display:none}}",
    "#cb-toast{position:absolute;left:18px;bottom:84px;z-index:8;display:none;align-items:center;gap:10px;background:#fffaf0;border:3px solid var(--br);border-radius:22px;padding:10px 12px 10px 16px;box-shadow:0 6px 0 #f5a623;font-size:19px;max-width:calc(100% - 36px)}",
    "#cb-toast.cb-open{display:flex}#cb-toast i{font-size:26px}",
    "#cb-toast button{font-size:17px;border-radius:999px;cursor:pointer;padding:7px 16px;border:3px solid #2c9a42;background:var(--green) " + G + ";color:#fff!important;white-space:nowrap}",
    "#cb-toast button.cb-x{border-color:var(--line);background:#fff;color:var(--br)!important;padding:7px 12px}",
    ".cb-stat i{font-size:24px}.cb-stat span{display:flex;flex-direction:column;line-height:1.1}.cb-stat small{font:11px 'Malgun Gothic','Noto Sans KR',sans-serif;color:#9a7a4f;white-space:nowrap}.cb-stat b{font-weight:400;font-size:19px;color:#e0408a;white-space:nowrap}",
    "@media (max-width:1500px){.cb-tab{min-width:0!important;padding-left:12px!important;padding-right:12px!important}.cb-stat small{display:none}.cb-stat{padding:6px 10px 6px 8px}}",
    "@media (max-width:1180px){.cb-stat:nth-child(n+3){display:none}}",
    ".cb-tab{flex:none;min-width:132px;display:flex;flex-direction:column;align-items:center;gap:3px;padding:8px 18px 6px;border-radius:26px;border:0;background:transparent;font-size:19px;cursor:pointer}",
    ".cb-tab i{font-size:36px}",
    ".cb-tab.cb-on{background:#ffcfe0;box-shadow:inset 0 -4px 0 #ffb0cc}",
    ".cb-tab:active{transform:translateY(2px)}",
    /* 좁은 화면에서 쓰는 전체 화면 미리보기 */
    "#cb-view{position:absolute;inset:0;z-index:5;display:none;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:12px 14px 14px;background:linear-gradient(180deg,#fff3cf 0,#ffe08f 100%)}",
    "#cb-view.cb-open{display:flex}",
    "#cb-vlogo{height:56px;width:auto}",
    "#cb-paper{flex:none;display:flex;align-items:center;justify-content:center}",
    "#cb-paper .cb-page{box-shadow:0 0 0 3px var(--line),0 10px 0 3px rgba(91,46,18,.22);border-radius:8px}",
    "#cb-side{display:flex;gap:14px;width:100%}",
    ".cb-big{flex:1 1 0;min-width:0;height:100px;white-space:nowrap;border-radius:30px;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:8px;color:#fff!important;text-shadow:0 2px 0 rgba(60,30,10,.3)}",
    ".cb-big i{text-shadow:none}",
    "#cb-back-btn{font-size:21px;border:3px solid #7d5bd0;background:#b592f5 " + G + ";box-shadow:0 7px 0 #7d5bd0}#cb-back-btn i{font-size:30px}",
    "#cb-print-btn{font-size:30px;border:3px solid #2c9a42;background:var(--green) " + G + ";box-shadow:0 7px 0 #2c9a42}#cb-print-btn i{font-size:40px}",
    ".cb-big:active{transform:translateY(5px);box-shadow:0 2px 0 rgba(0,0,0,.25)!important}",
    "#cb-vnote{margin:0;text-align:center;font:10.5px/1.4 'Malgun Gothic','Noto Sans KR',sans-serif;color:#8a8a8a;word-break:keep-all}",
    /* 알림 창 · 설정 창 */
    ".cb-over{position:absolute;inset:0;z-index:9;background:rgba(74,34,8,.55);display:none;align-items:center;justify-content:center;padding:16px}",
    ".cb-over.cb-open{display:flex}",
    "#cb-pop{cursor:pointer}",
    "#cb-pop-card{background:#fffaf0;border:5px solid var(--br);border-radius:48px;padding:30px 54px 36px;display:flex;flex-direction:column;align-items:center;gap:12px;box-shadow:0 12px 0 #f5a623;animation:cb-pop .25s ease-out;max-width:86%}",
    "#cb-pop-card i{font-size:120px;animation:cb-bounce 1s infinite}",
    "#cb-pop-card p{font-size:42px;margin:0;text-align:center;line-height:1.3;word-break:keep-all}",
    "#cb-pop-card span{font-size:34px;color:#fff;background:#3d9bff " + G + ";border:4px solid #2470cc;border-radius:999px;padding:10px 48px;box-shadow:0 6px 0 #2470cc;margin-top:8px}",
    "@keyframes cb-pop{from{transform:scale(.6);opacity:0}to{transform:scale(1);opacity:1}}",
    "#cb-set-card{background:#fffaf0;border:4px solid var(--br);border-radius:32px;padding:22px 26px;width:min(620px,100%);max-height:92%;overflow:auto;display:flex;flex-direction:column;gap:12px;font-family:'Malgun Gothic','Noto Sans KR',sans-serif;font-size:16px;line-height:1.55}",
    "#cb-set-card h2{font-family:" + F + ";font-weight:400;font-size:28px;margin:0}",
    "#cb-set-card h3{font-size:16px;margin:8px 0 0}",
    "#cb-set-card p{margin:0;color:#6f4a25;word-break:keep-all}",
    "#cb-set-card label{display:flex;align-items:center;gap:10px;cursor:pointer;font-weight:700}",
    "#cb-set-card input{width:22px;height:22px;accent-color:#ff5fa0}",
    ".cb-row{display:flex;gap:8px;flex-wrap:wrap}",
    ".cb-pset{display:flex;flex-direction:column;gap:10px}.cb-prow{display:flex;align-items:center;justify-content:space-between;gap:12px;font-weight:700}",
    ".cb-step{display:flex;align-items:center;gap:10px}.cb-step b{min-width:44px;text-align:center}.cb-step .cb-sbtn{width:38px;height:38px;padding:0;font-size:20px!important}",
    ".cb-pick{font:15px 'Malgun Gothic','Noto Sans KR',sans-serif;padding:7px 10px;border:2px solid var(--line);border-radius:10px;background:#fff;color:var(--br)}",
    ".cb-sbtn{font:700 15px 'Malgun Gothic','Noto Sans KR',sans-serif!important;border:2px solid var(--line);background:#fff;border-radius:999px;padding:8px 16px;cursor:pointer}",
    ".cb-sbtn.cb-main{background:var(--pink);border-color:#e0408a;color:#fff!important;align-self:flex-end;padding:10px 26px}",
    /* 인쇄용 종이 */
    ".cb-page{position:relative;background:#fff;display:flex;flex-direction:column;overflow:hidden;box-sizing:border-box}",
    ".cb-nameline{flex:none;display:flex;align-items:flex-end;white-space:nowrap;color:#222;font-family:'Malgun Gothic','Noto Sans KR',sans-serif}",
    ".cb-page img{width:100%;height:100%;object-fit:contain;display:block;flex:none}",
    ".cb-imgbox{flex:1 1 0;min-width:0;min-height:0;display:flex;align-items:center;justify-content:center}",
    ".cb-size{flex:none;display:flex;align-items:center;justify-content:center;gap:10px;font-size:19px;width:100%}",
    ".cb-size b{font-weight:400;min-width:92px;text-align:center}",
    ".cb-size button{width:42px;height:42px;border-radius:50%;border:3px solid #d99a1c;background:var(--honey) " + G + ";font:700 24px/1 sans-serif;cursor:pointer;box-shadow:0 3px 0 #c98a12;padding:0 0 2px}",
    ".cb-size .cb-pcfg{margin-left:6px;background:#fff;border-color:var(--line);box-shadow:0 3px 0 rgba(91,46,18,.25);font-size:18px;padding:0}",
    ".cb-size button:active{transform:translateY(2px);box-shadow:0 1px 0 #c98a12}.cb-size button[disabled]{opacity:.35;cursor:default}",
    ".cb-foot{position:absolute;left:0;right:0;text-align:center;color:#8a8a8a;line-height:1;white-space:nowrap;font-family:'Malgun Gothic','Noto Sans KR',sans-serif}",
    "#cb-print{display:none}",
    "@page{size:A4 portrait;margin:0}@page cbland{size:A4 landscape;margin:0}",
    "@media print{html,body{margin:0!important;padding:0!important;background:#fff!important}body,#cb{display:none!important}#cb-print{display:block!important}#cb-print .cb-land{page:cbland}#cb-print .cb-page{break-after:page;page-break-after:always}#cb-print .cb-page:last-child{break-after:auto;page-break-after:auto}}",
    /* 좁은 화면 */
    "@media (max-width:900px){#cb-panel,#cb-logo,#cb-favbtn,#cb-langbtn,#cb-stats{display:none}#cb-tabs{gap:2px}#cb-top{padding:8px 10px 4px;gap:8px}#cb-find{margin:0;padding:3px 4px 3px 12px;border-width:3px}#cb-find>i{font-size:19px}#cb-kw{font-size:17px;padding:7px 2px}#cb-go{font-size:17px;padding:7px 16px}#cb-setbtn{width:46px;height:46px;font-size:21px}" +
      "#cb-mid{padding:24px 8px 4px;gap:0}.cb-chip{font-size:15px;padding:7px 13px;gap:5px}.cb-chip i{font-size:18px}.cb-chip.cb-title{font-size:19px}#cb-gridrow{gap:4px}.cb-pg{width:38px;height:38px;font-size:20px;border-width:2px}#cb-grid{gap:9px}" +
      ".cb-card{border-radius:16px;border-width:2px}.cb-pic{padding:5px}.cb-lab{height:32px;font-size:15px;padding:0 32px 0 8px}.cb-heart{width:26px;height:26px;margin-top:-13px;font-size:14px;line-height:22px;right:5px}.cb-chk{width:30px;height:30px;font-size:17px;line-height:30px}" +
      "#cb-note{font-size:9.5px}#cb-bottom{padding:5px 4px 6px;gap:2px}.cb-tab{flex:1 1 0;min-width:0;padding:5px 1px 4px;font-size:12px;letter-spacing:-.3px;word-break:keep-all;border-radius:18px}.cb-tab i{font-size:26px}" +
      "#cb-toast{right:8px;left:8px;bottom:78px;font-size:15px;flex-wrap:wrap;justify-content:center}#cb-pop-card{padding:22px 26px 26px;border-radius:32px;border-width:4px}#cb-pop-card i{font-size:80px}#cb-pop-card p{font-size:26px}#cb-pop-card span{font-size:24px;padding:8px 32px}#cb-empty{font-size:20px}#cb-empty i{font-size:54px}}",
    /* 높이가 낮은 노트북 화면: 위·아래 띠를 얇게 해서 그림 세 줄이 들어가게 한다 */
    "@media (min-width:901px) and (max-height:820px){#cb-top{padding:5px 18px 3px}#cb-logo{height:56px}#cb-kw{font-size:19px;padding:5px 4px}#cb-go{font-size:19px;padding:6px 22px}.cb-hbtn{font-size:17px;padding:7px 16px}#cb-setbtn{width:46px;height:46px;font-size:21px}" +
      "#cb-mid{padding:24px 16px 4px;gap:14px}#cb-left{gap:4px}#cb-chips{padding:2px 4px 6px}.cb-chip{font-size:17px;padding:6px 15px}.cb-chip i{font-size:20px}#cb-grid{gap:12px}.cb-pic{padding:5px}.cb-lab{height:32px;font-size:16px}.cb-heart{width:26px;height:26px;margin-top:-13px;font-size:14px;line-height:22px}" +
      "#cb-foot{min-height:30px;gap:2px}#cb-dots{height:12px}.cb-dot{width:11px;height:11px}#cb-note{font-size:10.5px}" +
      "#cb-bottom{padding:4px 18px 5px}.cb-stat{padding:4px 9px 4px 7px;border-radius:14px}.cb-stat i{font-size:19px}.cb-stat b{font-size:16px}.cb-tab{flex-direction:row;gap:8px;min-width:0;padding:6px 20px;font-size:17px;border-radius:20px}.cb-tab i{font-size:24px}" +
      "#cb-panel{padding:30px 14px 12px;gap:8px}#cb-pname{font-size:21px;min-height:32px}#cb-pname .cb-heart{width:32px;height:32px;font-size:17px;line-height:28px}.cb-size{font-size:16px;gap:8px}.cb-size button{width:34px;height:34px;font-size:20px}#cb-pnext{font-size:18px;padding:6px}#cb-pprint{font-size:24px;padding:10px 8px}#cb-pprint i{font-size:26px}}",
    "@media (prefers-reduced-motion:reduce){#cb *{animation:none!important;transition:none!important}}"
  ].join(""));

  /* ---------- 프로그램 쪽 기능: 버전·자동 업데이트, 전체 통계 ---------- */
  var NAT = (function () {
    var parse = function (s) { try { return JSON.parse(s); } catch (e) { return null; } };
    if (window.cbUpdateInfo && window.cbTotals) {
      var call = function (fn, cb) { try { fn().then(function (s) { cb(parse(s)); }, function () { cb(null); }); } catch (e) { cb(null); } };
      return { kind: "windows",
        info: function (cb) { call(window.cbUpdateInfo, cb); },
        totals: function (cb) { call(window.cbTotals, cb); },
        stat: function (k, n) { try { window.cbStat(k, n || 1); } catch (e) {} },
        check: function () { try { window.cbCheckUpdate(); } catch (e) {} },
        apply: function () { try { window.cbRestart(); } catch (e) {} } };
    }
    return null;
  })();
  var upd = null, global = null;
  // 전체 통계에는 "1 더하기"만 보낸다. 누가·어느 기기인지 알 수 있는 정보는 보내지 않는다. (부모 설정에서 켤 때만)
  function share(key, n) { if (NAT && settings.stats === true) NAT.stat(key, n || 1); }
  function num(n) { try { return (n | 0).toLocaleString(LANG === "en" ? "en-US" : "ko-KR"); } catch (e) { return String(n | 0); } }

  /* ---------- 사용 통계: 이 기기에서 센 숫자 ---------- */
  var stat = load("cb-stat", {});
  (function () {
    var d = { search: 0, print: 0, days: 0, last: "", kw: {} };
    for (var k in d) if (stat[k] === undefined || stat[k] === null) stat[k] = d[k];
    if (typeof stat.kw !== "object") stat.kw = {};
    var now = new Date(), today = now.getFullYear() + "-" + (now.getMonth() + 1) + "-" + now.getDate();
    if (stat.last !== today) { stat.last = today; stat.days = (stat.days | 0) + 1; save("cb-stat", stat); }
  })();
  function bump(key, n, word) {
    stat[key] = (stat[key] | 0) + (n || 1);
    if (word) { stat.kw[word] = (stat.kw[word] | 0) + 1; var ks = Object.keys(stat.kw); if (ks.length > 200) delete stat.kw[ks[0]]; }
    save("cb-stat", stat); drawStats();
    if (key === "print") share("prints", n || 1); else if (key === "search") share("searches", 1);
  }
  function topWords(n) {
    return Object.keys(stat.kw).sort(function (a, b) { return stat.kw[b] - stat.kw[a]; }).slice(0, n);
  }
  var statBox;
  function drawStats() {
    if (!statBox) return;
    statBox.textContent = "";
    var shown = settings.stats === true && global && global.known;
    statBox.classList.toggle("cb-has-global", !!shown);
    if (shown) {
      statBox.appendChild(h("div", { class: "cb-stat cb-global", title: T("허니 컬러링을 쓰는 모든 기기를 합친 숫자") }, [h("i", { text: "🌍" }), h("span", {}, [
        h("small", { text: T("모두 함께") }),
        h("b", { text: T("사용자 {0}명 · 그림 {1}장 · 찾기 {2}번", num(global.users), num(global.prints), num(global.searches)) })])]));
    }
    var favs = listOf("cb-fav").length, top = topWords(1)[0];
    [["🖨️", T("뽑은 그림"), T("{0}장", stat.print)], ["🔍", T("찾아본 횟수"), T("{0}번", stat.search)], ["💗", T("즐겨찾기"), T("{0}개", favs)], ["📅", T("함께한 날"), T("{0}일", stat.days)]].forEach(function (s) {
      statBox.appendChild(h("div", { class: "cb-stat", title: s[1] }, [h("i", { text: s[0] }), h("span", {}, [h("small", { text: s[1] }), h("b", { text: s[2] })])]));
    });
    statBox.title = top ? T("가장 많이 찾은 낱말: {0} ({1}번)", top, stat.kw[top]) : "";
  }

  /* ---------- 그림 자료 ---------- */
  // 인쇄 설정(부모 설정에서 바꾼다): 매수, 여백(mm), 방향, 선 진하게, 이름·날짜 줄, 인쇄 창 열기(윈도우)
  var pset = load("cb-print", {});
  (function () {
    var d = { copies: 1, margin: 10, orient: "auto", sharp: false, nameline: false, dialog: false };
    for (var k in d) if (pset[k] === undefined) pset[k] = d[k];
    pset.copies = Math.max(1, Math.min(5, pset.copies | 0)); pset.margin = [5, 10, 20].indexOf(+pset.margin) < 0 ? 10 : +pset.margin;
  })();
  function savePset() { save("cb-print", pset); try { if (window.cbPrintDialog) window.cbPrintDialog(!!pset.dialog); } catch (e) {} }
  try { if (window.cbPrintDialog) window.cbPrintDialog(!!pset.dialog); } catch (e) {}
  var sizePct = 100;                          // 그림 크기: 100 = 종이에 가득(기본)
  var MIN_LONG = 1000, MIN_SHORT = 700;       // A4에 뽑을 만한 최소 크기(약 90~100dpi)
  function bigEnough(w, hh) { return Math.max(w, hh) >= MIN_LONG && Math.min(w, hh) >= MIN_SHORT; }
  function external(src) {
    return /^https?:/.test(src) && !/(^|\.)(gstatic|google|googleusercontent|ggpht)\.[a-z.]+$/.test(new URL(src, location.href).hostname);
  }
  var byKey = {};
  var HOME = ART.map(function (a) {
    var uri = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(a[2]);
    var it = { key: "art:" + a[0], name: T(a[0]), cat: a[1], src: uri, thumb: uri, w: 1200, h: 1600, ok: true, builtin: true };
    byKey[it.key] = it; return it;
  });
  var SEARCH = [];
  function toRec(it) { return it.builtin ? { key: it.key } : { key: it.key, src: it.orig || it.src, thumb: it.thumb, w: it.w, h: it.h }; }
  function fromRec(r) {
    if (!r || !r.key) return null;
    if (byKey[r.key]) return byKey[r.key];
    if (r.key.slice(0, 4) === "art:" || !r.src) return null;
    var it = { key: r.key, src: r.thumb || r.src, thumb: r.thumb || r.src, w: r.w, h: r.h, orig: r.src, el: null, ok: false, stored: true };
    byKey[it.key] = it; return it;
  }
  function stored(key) { return listOf(key).map(fromRec).filter(function (x) { return x && !x.bad; }); }
  function isFav(it) { return listOf("cb-fav").some(function (r) { return r.key === it.key; }); }
  function toggleFav(it) {
    var list = listOf("cb-fav"), had = list.some(function (r) { return r.key === it.key; });
    list = list.filter(function (r) { return r.key !== it.key; });
    if (!had) list.unshift(toRec(it));
    save("cb-fav", list.slice(0, 200)); drawStats();
  }
  function addRecent(it) {
    var list = listOf("cb-recent").filter(function (r) { return r.key !== it.key; });
    list.unshift(toRec(it)); save("cb-recent", list.slice(0, 60));
  }
  function dropEverywhere(it) {
    ["cb-fav", "cb-recent"].forEach(function (k) { save(k, listOf(k).filter(function (r) { return r.key !== it.key; })); });
    SEARCH = SEARCH.filter(function (x) { return x !== it; });
  }
  function srcHost(it) {
    try { var u = it.orig || it.src; if (!/^https?:/.test(u) || !external(u)) return ""; return new URL(u).hostname.replace(/^www\./, ""); } catch (e) { return ""; }
  }

  /* ---------- A4 한 장 ---------- */
  function isLand(it) {
    if (pset.orient === "l") return true;
    if (pset.orient === "p") return false;
    return (it.w || 3) > (it.h || 4) * 1.1;
  }
  function buildPage(it, u, unit, shrink) {
    var MARGIN = pset.margin;
    var land = isLand(it), pw = land ? 297 : 210, ph = (land ? 210 : 297) - (shrink || 0);
    var page = h("div", { class: "cb-page" + (land ? " cb-land" : ""),
      css: "width:" + (pw * u) + unit + ";height:" + (ph * u) + unit + ";padding:" + (MARGIN * u) + unit });
    if (pset.nameline) {
      var line = function (label) {
        return h("span", { css: "margin-right:" + (8 * u) + unit }, [label + " ", h("b", { css: "display:inline-block;border-bottom:" + Math.max(0.35 * u, unit === "mm" ? 0.35 : 1) + unit + " solid #222;width:" + (48 * u) + unit + ";height:" + (5 * u) + unit })]);
      };
      page.appendChild(h("div", { class: "cb-nameline", css: "font-size:" + (4.6 * u) + unit + ";height:" + (9 * u) + unit + ";margin-bottom:" + (3 * u) + unit }, [line(T("이름")), line(T("날짜"))]));
    }
    var img = h("img", { src: it.src, alt: "", decoding: "sync" });
    if (!it.builtin) {
      // 작은 그림을 늘리면 선이 계단처럼 깨진다 → 살짝 번지게 한 뒤 대비를 올려 선을 매끈하게
      var dpr = unit === "mm" ? 2 : (window.devicePixelRatio || 1), px = unit === "mm" ? 96 / 25.4 : u;
      var bw = (pw - 2 * MARGIN) * px, bh = (ph - 2 * MARGIN) * px;
      var scale = Math.min(bw / (it.w || bw), bh / (it.h || bh)) * dpr;
      if (pset.sharp) img.style.filter = "grayscale(1) contrast(2.4) brightness(1.08)";   // 선은 진하게, 배경은 하얗게(잉크 절약)
      else if (scale > 1.25) img.style.filter = "blur(" + Math.min(0.42 * scale / dpr, 1.6).toFixed(2) + "px) brightness(.96) contrast(" + Math.min(1.5 + scale * 0.35, 2.6).toFixed(2) + ")";
    }
    var pct = Math.max(30, Math.min(100, sizePct));
    img.style.width = pct + "%"; img.style.height = pct + "%";
    page.appendChild(h("div", { class: "cb-imgbox" }, [img]));
    var host = srcHost(it);
    page.appendChild(h("div", { class: "cb-foot", css: "bottom:" + (3 * u) + unit + ";font-size:" + (2.35 * u) + unit,
      text: it.builtin ? T("© Honey Coloring · 허니 컬러링 기본 도안")
        : (host ? T("출처: {0}", host) + " · " : "") + T("저작권은 원작자에게 있습니다 · 가정 내 개인 용도 전용 (Personal use only)") }));
    return page;
  }

  /* ---------- 화면 상태 ---------- */
  var tab = isHome ? "home" : "search", cat = "all", page = 0, per = 12, cur = null;
  var root, chips, grid, gridrow, empty, dots, note, prevBtn, nextBtn, panel, ppaper, pname, pprint, pnext, psize, vsize, tabs = {}, findBox, input;
  var view, paper, vnote, printBtn, pop, setBox, printBox;
  var startAt = Date.now(), busy = false, pauseUntil = 0, seen = {};
  function wide() { return !(window.matchMedia && window.matchMedia("(max-width:900px)").matches); }

  var NOTE = {
    home: T("허니 컬러링 기본 도안입니다. 이 앱을 위해 직접 그린 그림이라 마음껏 뽑아 색칠해도 됩니다."),
    other: T("검색으로 찾은 그림의 저작권은 각 원작자에게 있습니다. 가정에서 개인 용도로만 뽑고, 판매하거나 나눠 주지 마세요.")
  };
  function currentList() {
    if (tab === "home") return cat === "all" ? HOME : HOME.filter(function (x) { return x.cat === cat; });
    if (tab === "fav") return stored("cb-fav");
    if (tab === "recent") return stored("cb-recent");
    return SEARCH;
  }
  function setTab(t) { tab = t; page = 0; cur = null; render(); }

  function chip(emoji, label, on, fn, extra) {
    return h("button", { type: "button", class: "cb-chip" + (on ? " cb-on" : ""), onclick: fn }, [h("i", { text: emoji }), h("span", { text: label }), extra]);
  }
  function drawChips() {
    chips.textContent = "";
    if (tab === "home") {
      CATS.forEach(function (c) { chips.appendChild(chip(c[1], T(c[2]), cat === c[0], function () { cat = c[0]; page = 0; cur = null; render(); })); });
    } else if (tab === "search") {
      listOf("cb-custom").forEach(function (w) {
        if (typeof w !== "string") return;
        chips.appendChild(chip("⭐", w, w === kw, function () { goSearch(w); }, h("b", { class: "cb-del", text: "×", title: T("단추 지우기"), onclick: function (e) {
          e.stopPropagation(); save("cb-custom", listOf("cb-custom").filter(function (x) { return x !== w; })); drawChips();
        } })));
      });
      TOPICS.forEach(function (t) { chips.appendChild(chip(t[0], t[1], (t[2] || t[1]) === kw, function () { goSearch(t[2] || t[1]); })); });
      var on = chips.querySelector(".cb-on"); if (on) chips.scrollLeft = Math.max(on.offsetLeft - chips.offsetLeft - chips.clientWidth / 2 + 60, 0);
    } else {
      chips.appendChild(h("div", { class: "cb-chip cb-title" }, [h("i", { text: tab === "fav" ? "💗" : "🖨️" }), h("span", { text: tab === "fav" ? T("내 즐겨찾기") : T("인쇄 목록") })]));
    }
  }
  function heart(it, after) {
    return h("span", { class: "cb-heart" + (isFav(it) ? " cb-on" : ""), role: "button", title: T("즐겨찾기"), text: isFav(it) ? "♥" : "♡",
      onclick: function (e) { e.stopPropagation(); toggleFav(it); after(); } });
  }
  function layout() {
    var w = gridrow.clientWidth - (wide() ? 148 : 92), hh = gridrow.clientHeight, gap = wide() ? 16 : 9;
    var cols, rows, cw;
    if (wide()) {
      // 넓은 화면(노트북 전체 화면 등)은 세 줄을 기본으로 하고, 카드 모양이 알맞도록 칸 수를 맞춘다
      rows = hh >= 390 ? 3 : (hh >= 260 ? 2 : 1);
      var ch = (hh - gap * (rows - 1)) / rows;
      cols = Math.max(3, Math.min(9, Math.round((w + gap) / (ch / 1.22 + gap))));
      cw = (w - gap * (cols - 1)) / cols;
    } else {
      cols = Math.max(2, Math.min(7, Math.floor((w + gap) / (130 + gap))));
      cw = (w - gap * (cols - 1)) / cols;
      rows = Math.max(1, Math.round((hh + gap) / (cw * 1.2 + gap)));
    }
    while (rows > 1 && (hh - gap * (rows - 1)) / rows < cw * 0.85) rows--;
    grid.style.gridTemplateColumns = "repeat(" + cols + ",minmax(0,1fr))";
    grid.style.gridTemplateRows = "repeat(" + rows + ",minmax(0,1fr))";
    per = cols * rows;
  }
  function render() {
    if (!root) return;
    Object.keys(tabs).forEach(function (k) { tabs[k].classList.toggle("cb-on", k === tab); });
    tabs.search.style.display = settings.search ? "" : "none";
    findBox.style.visibility = settings.search ? "" : "hidden";
    drawChips();
    var list = currentList();
    // 빈 화면 안내
    var msg = null;
    if (!list.length) {
      if (tab === "fav") msg = ["💗", T("하트를 누르면 여기에 모여요.")];
      else if (tab === "recent") msg = ["🖨️", T("아직 뽑은 그림이 없어요.")];
      else if (tab === "search") msg = isHome || !kw ? ["🔍", T("위에서 찾고 싶은 그림을 써 보세요.")]
        : (Date.now() - startAt > 9000 ? ["🙈", T("그림을 못 찾았어요. 다른 낱말로 찾아 볼까요?")] : ["", T("그림을 찾고 있어요…")]);
      else msg = ["🖍️", T("이 분류에는 아직 그림이 없어요.")];
    }
    empty.textContent = "";
    empty.style.display = msg ? "flex" : "none"; gridrow.style.display = msg ? "none" : "flex";
    if (msg) { empty.appendChild(msg[0] ? h("i", { text: msg[0] }) : h("img", { src: LOGO, alt: "" })); empty.appendChild(h("div", { text: msg[1] })); }
    layout();
    var pages = Math.max(1, Math.ceil(list.length / per));
    if (page >= pages) page = pages - 1;
    if (wide() && (!cur || list.indexOf(cur) < 0)) { cur = list[page * per] || null; if (cur && !cur.ok) check(cur); }
    // 목록
    grid.textContent = "";
    list.slice(page * per, page * per + per).forEach(function (it, n) {
      var img = h("img", { src: it.thumb || it.src, alt: it.name || "", loading: "lazy" });
      img.addEventListener("error", function () { if (it.orig && img.src !== it.orig) img.src = it.orig; });
      grid.appendChild(h("button", { type: "button", class: "cb-card" + (cur === it && wide() ? " cb-sel" : ""), css: "--c:" + BANDS[(page * per + n) % BANDS.length],
        onclick: function () { pick(it); } }, [
        h("div", { class: "cb-pic" }, [img]),
        h("div", { class: "cb-lab" }, [h("span", { text: it.name || "" }), heart(it, render)]),
        cur === it && wide() ? h("span", { class: "cb-chk", text: "✓" }) : null
      ]));
    });
    // 쪽 표시
    prevBtn.disabled = page <= 0; nextBtn.disabled = page >= pages - 1;
    prevBtn.style.visibility = nextBtn.style.visibility = pages > 1 ? "" : "hidden";
    dots.textContent = "";
    if (pages > 1 && pages <= 12) for (var i = 0; i < pages; i++) (function (i) {
      dots.appendChild(h("button", { type: "button", class: "cb-dot" + (i === page ? " cb-on" : ""), "aria-label": T("{0}쪽", i + 1), onclick: function () { page = i; cur = null; render(); } }));
    })(i);
    note.textContent = tab === "home" ? NOTE.home : NOTE.other;
    drawPanel();
    if (tab === "search" && !strict() && page >= pages - 1) more();
  }
  function goPage(d) {
    var pages = Math.max(1, Math.ceil(currentList().length / per));
    var p = Math.max(0, Math.min(pages - 1, page + d));
    if (p !== page) { page = p; cur = null; render(); }
  }

  /* ---------- 고르기 · 미리보기 · 인쇄 ---------- */
  function noteFor(it) {
    var host = srcHost(it);
    return it.builtin ? T("허니 컬러링 기본 도안 · 마음껏 뽑아 색칠하세요")
      : (host ? T("출처: {0}", host) + " · " : "") + T("이 그림의 저작권은 원작자에게 있습니다. 가정에서 개인 용도로만 뽑아 주세요. 판매·재배포는 할 수 없습니다.");
  }
  function btnState(b, ready, label) {
    b.textContent = ""; b.disabled = !ready;
    b.appendChild(h("i", { text: ready ? "🖨️" : "⏳" })); b.appendChild(document.createTextNode(ready ? label : T("잠깐만요…")));
  }
  // 미리보기 종이 칸은 언제나 A4(세로) 비율: 판 안에 들어가는 가장 큰 크기로 잡는다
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
    var minus = h("button", { type: "button", text: "−", title: T("작게"), "aria-label": T("그림 작게"), onclick: function () { set(sizePct - 10); } });
    var plus = h("button", { type: "button", text: "+", title: T("크게"), "aria-label": T("그림 크게"), onclick: function () { set(sizePct + 10); } });
    minus.disabled = sizePct <= 30; plus.disabled = sizePct >= 100;
    el.appendChild(minus); el.appendChild(h("b", { text: sizePct >= 100 ? T("크기 가득") : T("크기 {0}%", sizePct) })); el.appendChild(plus);
    el.appendChild(h("button", { type: "button", class: "cb-pcfg", title: T("인쇄 설정"), "aria-label": T("인쇄 설정"), onclick: function () {
      openSettings(); var s = document.getElementById("cb-set-print"); if (s && s.scrollIntoView) s.scrollIntoView();
    } }, [h("i", { text: "⚙️" })]));
  }
  function drawPanel() {
    if (!panel) return;
    sizeRow(psize);
    ppaper.textContent = ""; pname.textContent = "";
    sizePaperBox();
    if (!cur) { btnState(pprint, false, ""); pprint.textContent = T("프린트하기"); return; }
    var land = isLand(cur), pw = land ? 297 : 210, ph = land ? 210 : 297;
    var box = sizePaperBox();
    var u = Math.min((box.w - 20) / pw, (box.h - 20) / ph);
    if (u > 0) ppaper.appendChild(buildPage(cur, u, "px"));
    ppaper.classList.toggle("cb-wait", !cur.ok);
    pname.appendChild(h("span", { text: cur.name || (srcHost(cur) || T("찾은 그림")) }));
    pname.appendChild(heart(cur, render));
    btnState(pprint, !!cur.ok, T("프린트하기"));
  }
  function showPaper() {
    if (!cur || !view.classList.contains("cb-open")) return;
    paper.textContent = "";
    var land = isLand(cur), pw = land ? 297 : 210, ph = land ? 210 : 297;
    sizeRow(vsize);
    var aw = view.clientWidth - 36, ah = Math.max(view.clientHeight - 26 - 56 - 100 - 70 - 42 - 56, 180);
    paper.appendChild(buildPage(cur, Math.min(aw / pw, ah / ph), "px"));
    paper.classList.toggle("cb-wait", !cur.ok);
    vnote.textContent = noteFor(cur);
    btnState(printBtn, !!cur.ok, T("뽑기"));
  }
  function pick(it) {
    if (cur !== it) sizePct = 100;
    cur = it;
    if (wide()) render(); else { view.classList.add("cb-open"); showPaper(); }
    if (!it.ok) check(it);
  }
  function closeView() { view.classList.remove("cb-open"); if (!wide()) cur = null; }
  function refreshCur(it) { if (cur !== it) return; if (wide()) drawPanel(); else showPaper(); }
  function popup(emoji, text, btn) {
    pop.textContent = "";
    pop.appendChild(h("div", { id: "cb-pop-card" }, [h("i", { text: emoji }), h("p", { text: text }), h("span", { text: btn })]));
    pop.classList.add("cb-open");
  }
  function closePop() { pop.classList.remove("cb-open"); closeView(); if (wide()) render(); }
  function doPrint() {
    var it = cur;
    if (!it || !it.ok) return;
    btnState(pprint, false, ""); btnState(printBtn, false, "");
    printBox.textContent = "";
    var pg = buildPage(it, 1, "mm", 1), img = pg.querySelector("img"), fired = false;
    for (var c = 1; c < pset.copies; c++) printBox.appendChild(buildPage(it, 1, "mm", 1));
    var go = function () {
      if (fired) return; fired = true;
      setTimeout(function () {
        try { window.print(); } catch (e) {}
        addRecent(it); bump("print", pset.copies);
        popup("🎉", T("프린터에서 나오고 있어요!"), T("👍 좋아요"));
      }, 80);
    };
    printBox.appendChild(pg);
    if (img.complete) go(); else { img.addEventListener("load", go); img.addEventListener("error", go); setTimeout(go, 4000); }
  }
  function nextPicture() {
    var list = currentList(); if (!list.length) return;
    var i = (list.indexOf(cur) + 1) % list.length;
    page = Math.floor(i / per); pick(list[i]);
  }

  /* ---------- 검색 ---------- */
  function goSearch(word, remember) {
    word = (word || "").trim(); if (!word || !settings.search) return;
    if (remember) {     // 어른이 직접 넣은 낱말은 단추로 남긴다
      var known = TOPICS.some(function (t) { return t[1] === word || t[2] === word; });
      if (!known) { var list = listOf("cb-custom").filter(function (x) { return x !== word; }); list.unshift(word.slice(0, 20)); save("cb-custom", list.slice(0, 100)); }
    }
    bump("search", 1, word);
    location.href = searchURL(word);
  }
  // 구글 화면에 함께 들어 있는 "원본 주소와 크기" 정보를 읽어 둔다 → 작은 그림은 목록에 넣기 전에 거른다
  var sizeMap = {}, sizeCount = 0, parseTries = 0;
  function tbnId(src) { var m = /tbn:([A-Za-z0-9_-]+)/.exec(src || ""); return m ? m[1] : null; }
  function unesc(t) {
    return t.replace(/\\u([0-9a-fA-F]{4})/g, function (_, c) { return String.fromCharCode(parseInt(c, 16)); }).replace(/\\\//g, "/");
  }
  function parseSizes() {
    parseTries++;
    var re = /\["(https:\/\/encrypted-tbn\d*\.gstatic\.com\/images\?q[^"]+)",\s*(\d+),\s*(\d+)\]\s*,\s*\["(https?:[^"]+)",\s*(\d+),\s*(\d+)\]/g;
    Array.prototype.forEach.call(document.scripts, function (sc) {
      var t = sc.textContent || "";
      if (t.length < 200 || t.indexOf("encrypted-tbn") < 0) return;
      var m;
      while ((m = re.exec(t))) {
        var id = tbnId(unesc(m[1]));
        if (!id || sizeMap[id]) continue;
        sizeMap[id] = { url: unesc(m[4]), h: +m[5], w: +m[6] };
        sizeCount++;
      }
    });
  }
  function strict() { return sizeCount >= 10; }   // 크기 정보를 읽어 낸 경우에만 미리 거른다
  function isThumb(src) { return /^https:\/\/encrypted-tbn\d*\.gstatic\.com\//.test(src) || /^data:image\/(jpe?g|png|webp)/.test(src); }
  var lastMore = 0;
  function more() {
    if (isHome || Date.now() - lastMore < 1500) return; lastMore = Date.now();
    try { window.scrollTo(0, Math.max(document.body.scrollHeight, document.documentElement.scrollHeight)); } catch (e) {}
  }
  var lastCount = -1, lateShown = false;
  function harvest() {
    if (!root || isHome || document.readyState === "loading") return;
    if (!sizeCount && parseTries < 6) parseSizes();
    if (!sizeCount && parseTries < 3) return;       // 크기 정보를 조금 더 기다려 본다
    if (!busy && Date.now() > pauseUntil) {
      Array.prototype.forEach.call(document.images, function (img) {
        if (SEARCH.length >= 400 || root.contains(img)) return;
        var src = img.currentSrc || img.src || "";
        if (!isThumb(src) || seen[src] || img.naturalWidth < 150 || img.naturalHeight < 150) return;
        seen[src] = 1;
        var info = sizeMap[tbnId(src)];
        if (info ? !bigEnough(info.w, info.h) : strict()) return;   // 작은 그림(또는 크기를 모르는 그림)은 목록에 넣지 않는다
        var key = info ? info.url : src;
        if (byKey[key]) { if (SEARCH.indexOf(byKey[key]) < 0 && !byKey[key].bad) { byKey[key].el = img; SEARCH.push(byKey[key]); } return; }
        var it = { key: key, src: src, thumb: src, w: img.naturalWidth, h: img.naturalHeight, el: img, orig: info ? info.url : null, ok: false };
        byKey[key] = it; SEARCH.push(it);
      });
    }
    var late = !SEARCH.length && Date.now() - startAt > 9000;
    if (tab === "search" && (SEARCH.length !== lastCount || (late && !lateShown))) { lastCount = SEARCH.length; lateShown = late; render(); }
  }

  /* ---------- 고른 그림의 원본을 받아 크기를 확인한다 ---------- */
  function accept(it) { it.ok = true; refreshCur(it); }
  function reject(it) {
    it.bad = true; dropEverywhere(it);
    if (cur === it) { cur = null; popup("🙈", T("이 그림은 뽑을 수 없어요. 다른 그림을 골라요!"), T("다른 그림")); }
    else render();
  }
  function check(it) {
    if (it.ok || it.bad || it.checking) return;
    if (it.orig) {            // 원본 주소를 이미 아는 그림: 바로 받아 본다
      it.checking = true;
      var pr = new Image();
      var done = function (ok) {
        it.checking = false;
        if (ok && bigEnough(pr.naturalWidth, pr.naturalHeight)) { it.src = it.orig; it.w = pr.naturalWidth; it.h = pr.naturalHeight; accept(it); }
        else reject(it);
      };
      var g = setTimeout(function () { pr.onload = pr.onerror = null; done(false); }, 9000);
      pr.onload = function () { clearTimeout(g); done(true); };
      pr.onerror = function () { clearTimeout(g); done(false); };
      pr.src = it.orig;
      return;
    }
    if (busy) { setTimeout(function () { if (cur === it) check(it); }, 200); return; }
    if (!it.el || !it.el.isConnected) { if (bigEnough(it.w, it.h)) accept(it); else reject(it); return; }
    it.checking = true; busy = true;
    var before = {}; Array.prototype.forEach.call(document.images, function (x) { before[x.currentSrc || x.src] = 1; });
    var hash0 = location.hash, t0 = Date.now();
    var finish = function (result) {
      if (location.hash !== hash0 && /sv=/.test(location.hash)) { try { history.back(); } catch (err) {} }
      pauseUntil = Date.now() + 1200; busy = false; it.checking = false;
      if (result === "small") reject(it); else accept(it);   // 원본 주소를 못 찾은 경우에는 목록의 그림으로라도 뽑게 둔다
    };
    try { it.el.click(); } catch (err) { finish("unknown"); return; }
    var timer = setInterval(function () {
      var found = null;
      Array.prototype.some.call(document.images, function (x) {
        var s = x.currentSrc || x.src || "";
        if (before[s] || !external(s) || x.width < 120 || root.contains(x)) return false;
        if (!x.closest || !x.closest('a[href^="http"]')) return false;
        found = s; return true;
      });
      if (found) {
        clearInterval(timer);
        var probe = new Image();
        var settle = function (loaded) {
          if (loaded && bigEnough(probe.naturalWidth, probe.naturalHeight)) {
            it.src = found; it.orig = found; it.w = probe.naturalWidth; it.h = probe.naturalHeight; finish("ok");
          } else finish("small");
        };
        var guard = setTimeout(function () { probe.onload = probe.onerror = null; settle(false); }, 7000);
        probe.onload = function () { clearTimeout(guard); settle(true); };
        probe.onerror = function () { clearTimeout(guard); settle(false); };
        probe.src = found;
      } else if (Date.now() - t0 > 4500) { clearInterval(timer); finish("unknown"); }
    }, 200);
  }

  /* ---------- 버전·자동 업데이트 ---------- */
  function curVersion() { return (upd && upd.current) || VERSION; }
  function updText() {
    if (!NAT) return T("이 화면에서는 업데이트를 확인할 수 없습니다.");
    if (!upd) return T("새 버전을 확인하는 중…");
    var v = upd.latest || "";
    switch (upd.state) {
      case "latest": return T("최신 버전입니다.");
      case "downloading": return T("새 버전 {0}을(를) 받는 중…", v);
      case "ready": return T("새 버전 {0} 준비 완료 — 프로그램을 다시 켜면 자동으로 바뀝니다.", v);
      case "available": return T("새 버전 {0}이(가) 있습니다. 「설치」를 누르면 내려받아 설치 화면을 엽니다.", v);
      case "error": return T("새 버전을 확인하지 못했습니다. 인터넷 연결을 확인해 주세요.");
      default: return T("새 버전을 확인하는 중…");
    }
  }
  var toast, toastFor = "";
  function drawUpdate() {
    var line = document.getElementById("cb-set-upd"), act = document.getElementById("cb-set-updbtn"), ver = document.getElementById("cb-set-ver");
    var canApply = upd && (upd.state === "ready" || upd.state === "available");
    if (ver) ver.textContent = T("현재 버전 {0}", curVersion());
    if (line) line.textContent = updText();
    if (act) { act.style.display = canApply ? "" : "none"; act.textContent = T("지금 다시 시작"); }
    // 새 버전이 준비되면 한 번 알려 준다
    if (toast && canApply && toastFor !== upd.latest) {
      var seen = ""; try { seen = sessionStorage.getItem("cb-upd-seen") || ""; } catch (e) {}
      toastFor = upd.latest;
      if (seen !== upd.latest) {
        toast.textContent = "";
        toast.appendChild(h("i", { text: "🎁" }));
        toast.appendChild(h("span", { text: T("새 버전 {0} 준비 완료! 다시 켜면 바뀌어요.", upd.latest) }));
        toast.appendChild(h("button", { type: "button", text: T("지금 다시 시작"), onclick: function () { NAT.apply(); toast.classList.remove("cb-open"); } }));
        toast.appendChild(h("button", { type: "button", class: "cb-x", text: T("나중에"), onclick: function () { toast.classList.remove("cb-open"); try { sessionStorage.setItem("cb-upd-seen", upd.latest); } catch (e) {} } }));
        toast.classList.add("cb-open");
      }
    }
  }
  function pollNative() {
    if (!NAT) return;
    NAT.info(function (o) { if (o) { upd = o; drawUpdate(); } });
    if (settings.stats === true) NAT.totals(function (o) { if (o) { global = o; drawStats(); var g = document.getElementById("cb-set-global"); if (g) g.textContent = globalText(); } });
  }
  function globalText() {
    if (!NAT) return T("이 화면에서는 전체 통계를 볼 수 없습니다.");
    if (settings.stats !== true) return T("꺼져 있습니다. 아래를 켜면 모든 사용자의 숫자를 합쳐 보여 줍니다.");
    if (!global || !global.known) return T("전체 통계를 불러오는 중이거나 아직 받아 오지 못했습니다.");
    return T("전체 사용자 {0}명 · 켠 횟수 {1}번 · 뽑은 그림 {2}장 · 찾아본 횟수 {3}번", num(global.users), num(global.opens), num(global.prints), num(global.searches)) +
      (global.downloads ? " · " + T("내려받기 {0}번", num(global.downloads)) : "");
  }

  /* ---------- 부모 설정 ---------- */
  function printSettings() {
    var changed = function () { savePset(); render(); showPaper(); };
    var sel = function (key, pairs, num) {
      var s = h("select", { class: "cb-pick", id: "cb-ps-" + key });
      pairs.forEach(function (p) { var o = h("option", { value: String(p[0]), text: p[1] }); if (String(pset[key]) === String(p[0])) o.selected = true; s.appendChild(o); });
      s.addEventListener("change", function () { pset[key] = num ? +s.value : s.value; changed(); });
      return s;
    };
    var chk = function (key, label, after) {
      var c = h("input", { type: "checkbox", id: "cb-ps-" + key }); c.checked = !!pset[key];
      c.addEventListener("change", function () { pset[key] = c.checked; changed(); if (after) after(); });
      return h("label", {}, [c, label]);
    };
    var count = h("b", { id: "cb-ps-copies", text: T("{0}장", pset.copies) });
    var step = function (d) { return function () { pset.copies = Math.max(1, Math.min(5, pset.copies + d)); count.textContent = T("{0}장", pset.copies); changed(); }; };
    var box = h("div", { class: "cb-pset" }, [
      h("div", { class: "cb-prow" }, [h("span", { text: T("한 번에 뽑는 장수") }),
        h("span", { class: "cb-step" }, [h("button", { type: "button", class: "cb-sbtn", text: "−", onclick: step(-1) }), count, h("button", { type: "button", class: "cb-sbtn", text: "+", onclick: step(1) })])]),
      h("div", { class: "cb-prow" }, [h("span", { text: T("종이 여백") }), sel("margin", [[5, T("좁게 (5mm)")], [10, T("보통 (10mm)")], [20, T("넓게 (20mm)")]], true)]),
      h("div", { class: "cb-prow" }, [h("span", { text: T("종이 방향") }), sel("orient", [["auto", T("그림에 맞춤")], ["p", T("세로")], ["l", T("가로")]])]),
      chk("sharp", T("선을 진하게, 배경은 하얗게 (찾은 그림 · 잉크 절약)")),
      chk("nameline", T("이름·날짜 쓰는 줄 넣기"))
    ]);
    if (window.cbPrintDialog) {
      var note = h("p", { text: T("꺼 두면 기본 프린터로 바로 인쇄합니다. 켜면 프린터·컬러·용지를 고르는 창이 열립니다. 바꾼 뒤 프로그램을 껐다 켜야 적용됩니다.") });
      box.appendChild(chk("dialog", T("인쇄할 때 프린터 고르는 창 열기"), function () { note.style.fontWeight = "700"; }));
      box.appendChild(note);
    }
    return box;
  }
  function shareToggle() {
    var c = h("input", { type: "checkbox", id: "cb-set-share" }); c.checked = settings.stats === true;
    c.addEventListener("change", function () {
      settings.stats = c.checked; save("cb-set", settings); global = null;
      if (c.checked) countOpen();
      drawStats(); pollNative();
      var g = document.getElementById("cb-set-global"); if (g) g.textContent = globalText();
    });
    return h("label", {}, [c, T("전체 통계에 익명 숫자 보내기")]);
  }
  function setLang(v) {
    settings.lang = v; save("cb-set", settings);
    if (isHome) location.reload(); else location.href = HOME_URL;
  }
  function langPick() {
    return h("span", { class: "cb-lang" }, [["ko", "한국어"], ["en", "English"]].map(function (x) {
      return h("button", { type: "button", class: "cb-sbtn" + (LANG === x[0] ? " cb-on" : ""), "aria-pressed": String(LANG === x[0]), text: x[1], onclick: function () { if (LANG !== x[0]) setLang(x[0]); } });
    }));
  }
  function openSettings() {
    setBox.textContent = "";
    var chk = h("input", { type: "checkbox", id: "cb-set-search" }); chk.checked = !!settings.search;
    chk.addEventListener("change", function () { settings.search = chk.checked; save("cb-set", settings); if (!settings.search && tab === "search") tab = "home"; render(); });
    var clear = function (label, key) {
      return h("button", { type: "button", class: "cb-sbtn", text: label, onclick: function (e) { save(key, []); e.target.textContent = T("지웠어요"); render(); } });
    };
    setBox.appendChild(h("div", { id: "cb-set-card", onclick: function (e) { e.stopPropagation(); } }, [
      h("h2", { text: T("부모 설정") }),
      h("div", { class: "cb-prow" }, [h("span", { text: "언어 · Language" }), langPick()]),
      h("label", {}, [chk, T("인터넷에서 그림 찾기 사용")]),
      h("p", { text: T("끄면 검색창과 「찾은 그림」이 사라지고, 앱에 들어 있는 기본 도안만 보입니다.") }),
      h("h3", { id: "cb-set-print", text: T("인쇄 설정") }),
      printSettings(),
      h("h3", { text: T("버전 · 자동 업데이트") }),
      h("p", { id: "cb-set-ver", css: "font-weight:700", text: T("현재 버전 {0}", curVersion()) }),
      h("p", { id: "cb-set-upd", text: updText() }),
      h("div", { class: "cb-row" }, [
        h("button", { type: "button", class: "cb-sbtn", text: T("업데이트 확인"), onclick: function () { if (NAT) { NAT.check(); upd = null; drawUpdate(); setTimeout(pollNative, 2500); setTimeout(pollNative, 7000); } } }),
        h("button", { type: "button", class: "cb-sbtn cb-main", id: "cb-set-updbtn", css: "align-self:auto;display:none", onclick: function () { if (NAT) NAT.apply(); } })
      ]),
      h("h3", { text: T("전체 통계 (모든 사용자)") }),
      h("p", { id: "cb-set-global", text: globalText() }),
      shareToggle(),
      h("p", { text: T("켜면 사용자 수·켠 횟수·뽑은 장수·찾아본 횟수에 「1 더하기」만 외부 집계 서비스(Abacus)로 보냅니다. 찾은 낱말이나 그림은 보내지 않습니다.") }),
      h("h3", { text: T("사용 통계 (이 기기)") }),
      h("p", { id: "cb-set-stat", text: T("뽑은 그림 {0}장 · 찾아본 횟수 {1}번 · 즐겨찾기 {2}개 · 함께한 날 {3}일", stat.print, stat.search, listOf("cb-fav").length, stat.days) +
        (topWords(3).length ? " · " + T("많이 찾은 낱말:") + " " + topWords(3).map(function (w) { return w + "(" + stat.kw[w] + ")"; }).join(", ") : "") }),
      h("h3", { text: T("기록 지우기") }),
      h("div", { class: "cb-row" }, [clear(T("즐겨찾기 지우기"), "cb-fav"), clear(T("인쇄 목록 지우기"), "cb-recent"), clear(T("추가한 낱말 지우기"), "cb-custom"),
        h("button", { type: "button", class: "cb-sbtn", text: T("통계 지우기"), onclick: function (e) { stat.search = 0; stat.print = 0; stat.kw = {}; stat.days = 1; save("cb-stat", stat); drawStats(); e.target.textContent = T("지웠어요"); } })]),
      h("h3", { text: T("저작권 안내") }),
      h("p", { text: T("「홈」의 기본 도안은 허니 컬러링을 위해 직접 그린 그림으로, 자유롭게 인쇄해 색칠할 수 있습니다.") }),
      h("p", { text: T("검색으로 찾은 그림의 저작권은 각 원작자에게 있습니다. 가정에서 아이와 색칠하는 개인 용도로만 인쇄해 주세요. 어린이집·학교·행사에서 쓰거나, 판매하거나, 인터넷에 올리려면 원작자의 허락을 먼저 받아야 합니다. 앱은 다시 찾을 수 있게 즐겨찾기와 인쇄 목록의 그림 주소와 작은 미리보기만 이 기기에 남깁니다.") }),
      h("p", { text: "허니 컬러링 Honey Coloring · " + T("버전 {0}", curVersion()) }),
      h("button", { type: "button", class: "cb-sbtn cb-main", text: T("닫기"), onclick: function () { setBox.classList.remove("cb-open"); } })
    ]));
    setBox.classList.add("cb-open");
    drawUpdate(); pollNative();
  }

  /* ---------- 화면 만들기 ---------- */
  function countOpen() {
    if (settings.stats !== true) return;
    try {
      if (!localStorage.getItem("cb-counted")) { localStorage.setItem("cb-counted", "1"); share("users", 1); }
      if (!sessionStorage.getItem("cb-open")) { sessionStorage.setItem("cb-open", "1"); share("opens", 1); }
    } catch (e) {}
  }
  function build() {
    if (root) return;
    input = h("input", { id: "cb-kw", type: "text", value: kw, autocomplete: "off", placeholder: T("도안 찾기 (예: 동물, 공주, 자동차)"), "aria-label": T("찾고 싶은 그림") });
    ["keydown", "keyup", "keypress"].forEach(function (ev) {
      input.addEventListener(ev, function (e) { e.stopPropagation(); if (ev === "keydown" && e.key === "Enter") goSearch(input.value, true); });
    });
    findBox = h("label", { id: "cb-find" }, [h("i", { text: "🔍" }), input,
      h("button", { type: "button", id: "cb-go", text: T("찾기"), onclick: function () { goSearch(input.value, true); } })]);
    chips = h("div", { id: "cb-chips" });
    chips.addEventListener("wheel", function (e) { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { chips.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });
    grid = h("div", { id: "cb-grid" });
    prevBtn = h("button", { type: "button", class: "cb-pg", text: "‹", "aria-label": T("앞쪽"), onclick: function () { goPage(-1); } });
    nextBtn = h("button", { type: "button", class: "cb-pg", text: "›", "aria-label": T("뒤쪽"), onclick: function () { goPage(1); } });
    gridrow = h("div", { id: "cb-gridrow" }, [prevBtn, grid, nextBtn]);
    empty = h("div", { id: "cb-empty" });
    dots = h("div", { id: "cb-dots" }); note = h("p", { id: "cb-note" });
    ppaper = h("div", { id: "cb-ppaper" }); pname = h("div", { id: "cb-pname" });
    pprint = h("button", { type: "button", id: "cb-pprint", class: "cb-pbtn", onclick: doPrint });
    pnext = h("button", { type: "button", id: "cb-pnext", class: "cb-pbtn", onclick: nextPicture }, [h("i", { text: "🖼️" }), T("다른 그림")]);
    psize = h("div", { class: "cb-size" });
    panel = h("div", { id: "cb-panel" }, [ppaper, pname, psize, pnext, pprint]);
    var tabBtn = function (k, emoji, label, fn) {
      tabs[k] = h("button", { type: "button", class: "cb-tab", onclick: fn || function () { setTab(k); } }, [h("i", { text: emoji }), h("span", { text: label })]);
      return tabs[k];
    };
    paper = h("div", { id: "cb-paper" }); vnote = h("p", { id: "cb-vnote" });
    printBtn = h("button", { type: "button", id: "cb-print-btn", class: "cb-big", onclick: doPrint });
    view = h("div", { id: "cb-view" }, [
      h("img", { id: "cb-vlogo", src: LOGO, alt: "Honey Coloring" }), paper, (vsize = h("div", { class: "cb-size" })),
      h("div", { id: "cb-side" }, [
        h("button", { type: "button", id: "cb-back-btn", class: "cb-big", onclick: closeView }, [h("i", { text: "⬅️" }), T("다른 그림")]), printBtn]),
      vnote
    ]);
    pop = h("div", { id: "cb-pop", class: "cb-over", onclick: closePop });
    setBox = h("div", { id: "cb-set", class: "cb-over", onclick: function () { setBox.classList.remove("cb-open"); } });
    root = h("div", { id: "cb" }, [
      h("div", { id: "cb-top" }, [
        h("img", { id: "cb-logo", src: LOGO, alt: "허니 컬러링 Honey Coloring", onclick: function () { setTab("home"); } }),
        findBox,
        h("button", { type: "button", id: "cb-favbtn", class: "cb-hbtn", onclick: function () { setTab("fav"); } }, [h("span", { text: "♥" }), T("즐겨찾기")]),
        h("button", { type: "button", id: "cb-langbtn", class: "cb-hbtn", title: "언어 · Language", "aria-label": LANG === "ko" ? "Switch to English" : "한국어로 바꾸기", onclick: function () { setLang(LANG === "ko" ? "en" : "ko"); } },
          [h("b", { class: LANG === "ko" ? "cb-on" : "", text: "한" }), "·", h("b", { class: LANG === "en" ? "cb-on" : "", text: "EN" })]),
        h("button", { type: "button", id: "cb-setbtn", class: "cb-hbtn", title: T("부모 설정"), "aria-label": T("부모 설정"), onclick: openSettings }, [h("i", { text: "⚙️" })])
      ]),
      h("div", { id: "cb-mid" }, [
        h("div", { id: "cb-left" }, [chips, gridrow, empty, h("div", { id: "cb-foot" }, [dots, note])]),
        panel
      ]),
      h("div", { id: "cb-bottom" }, [
        h("div", { id: "cb-tabs" }, [
          tabBtn("home", "🏠", T("홈")), tabBtn("fav", "💗", T("내 즐겨찾기")), tabBtn("recent", "🖨️", T("인쇄 목록")),
          tabBtn("search", "🔎", T("찾은 그림")), tabBtn("set", "👩", T("부모 설정"), openSettings)
        ]),
        (statBox = h("div", { id: "cb-stats" }))
      ]),
      (toast = h("div", { id: "cb-toast" })),
      view, pop, setBox
    ]);
    printBox = h("div", { id: "cb-print" });
    document.documentElement.appendChild(root);
    document.documentElement.appendChild(printBox);
    document.documentElement.appendChild(h("link", { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=Jua&display=swap" }));
    window.__cbBack = function () {
      if (setBox.classList.contains("cb-open")) { setBox.classList.remove("cb-open"); return true; }
      if (pop.classList.contains("cb-open")) { closePop(); return true; }
      if (view.classList.contains("cb-open")) { closeView(); return true; }
      if (tab !== "home") { setTab("home"); return true; }
      return false;
    };
    var rs; window.addEventListener("resize", function () { clearTimeout(rs); rs = setTimeout(function () { if (wide()) view.classList.remove("cb-open"); render(); showPaper(); }, 120); });
    document.addEventListener("keydown", function (e) {
      if (e.target === input) return;
      if (e.key === "Escape") window.__cbBack(); else if (e.key === "ArrowRight") goPage(1); else if (e.key === "ArrowLeft") goPage(-1);
    });
    // 휠·밀기로 쪽 넘기기
    var wheelAt = 0, tx = null;
    gridrow.addEventListener("wheel", function (e) { if (Date.now() - wheelAt < 350) return; wheelAt = Date.now(); goPage(e.deltaY > 0 || e.deltaX > 0 ? 1 : -1); }, { passive: true });
    gridrow.addEventListener("touchstart", function (e) { tx = e.touches[0].clientX; }, { passive: true });
    gridrow.addEventListener("touchend", function (e) { if (tx === null) return; var dx = e.changedTouches[0].clientX - tx; tx = null; if (Math.abs(dx) > 50) goPage(dx < 0 ? 1 : -1); }, { passive: true });
    drawStats();
    render();
    // 전체 통계: 이 기기는 처음 한 번만 "사용자"로, 켤 때마다 한 번 "켠 횟수"로 센다
    countOpen();
    if (NAT) {
      var polls = 0;
      var tick = function () { pollNative(); polls++; setTimeout(tick, polls < 40 ? 4000 : 60000); };
      setTimeout(tick, 1500);
    }
    setTimeout(render, 400);          // 글꼴·크기가 자리 잡은 뒤 한 번 더
    setInterval(harvest, 600); harvest();
  }
  whenRoot(function () {
    if (document.body) build(); else document.addEventListener("DOMContentLoaded", build);
    setTimeout(build, 1500);
  });
})();
