#!/usr/bin/env python3
"""맥용 화면 코드 만들기: 윈도우와 같은 shared/inject.tpl.js를 읽어 맥에서 다른 곳만 바꾸고 mac/build/inject.js로 쓴다.
원본 파일은 고치지 않는다. 바꿀 자리가 달라졌으면 멈춘다."""
import json, pathlib, re, sys
R = pathlib.Path(__file__).resolve().parent.parent
rd = lambda p: (R / p).read_text(encoding="utf8")
s, en, art = rd("shared/inject.tpl.js"), json.loads(rd("shared/en.json")), json.loads(rd("art/art.json"))

def swap(old, new, n=1):
    global s
    if s.count(old) != n: sys.exit(f"바꿀 자리를 {n}곳이 아니라 {s.count(old)}곳 찾음: {old[:70]}")
    s = s.replace(old, new)

# 1) 인쇄: 맥 프로그램이 뽑고, 결과를 듣고 나서 안내를 띄운다
swap("""        try { window.print(); } catch (e) {}
        addRecent(it); bump("print", pset.copies);
        popup("🎉", T("프린터에서 나오고 있어요!"), T("👍 좋아요"));
""", """        window.cbPrint(isLand(it)).then(function (r) {
          if (r === "ok") {
            addRecent(it); bump("print", pset.copies);
            popup("🎉", T("프린터에서 나오고 있어요!"), T("👍 좋아요"));
            return;
          }
          refreshCur(it);
          if (r === "noprinter") popup("🖨️", T("연결된 프린터가 없어요. 어른이 맥의 시스템 설정에서 프린터를 추가해 주세요."), T("알겠어요"));
          else if (r === "error") popup("🖨️", T("뽑지 못했어요. 어른이 프린터를 확인해 주세요."), T("알겠어요"));
        }, function () { refreshCur(it); });
""")
en["연결된 프린터가 없어요. 어른이 맥의 시스템 설정에서 프린터를 추가해 주세요."] = "No printer is set up. Ask a grown-up to add one in System Settings."
en["뽑지 못했어요. 어른이 프린터를 확인해 주세요."] = "It didn't print. Ask a grown-up to check the printer."
en["알겠어요"] = "OK"
# 2) 프린터 고르는 창: 맥은 바꾸면 바로 적용된다
old = "꺼 두면 기본 프린터로 바로 인쇄합니다. 켜면 프린터·컬러·용지를 고르는 창이 열립니다. 바꾼 뒤 프로그램을 껐다 켜야 적용됩니다."
new = "꺼 두면 기본 프린터로 바로 인쇄합니다. 켜면 프린터·컬러·용지를 고르는 창이 열립니다."
swap(old, new); en[new] = "When off, pictures go straight to the default printer. When on, a window lets you choose the printer, color and paper."
swap('kind: "windows"', 'kind: "mac"')
# 3) 트랙패드로 한 번 쓸면 관성 때문에 신호가 1초 넘게 이어진다: 한 번 쓸 때 한 쪽만 넘긴다
swap("if (Date.now() - wheelAt < 350) return; wheelAt = Date.now();",
     "var now = Date.now(), same = now - wheelAt < 180; wheelAt = now; if (same) return;")
# 4) WebKit은 앞에 -webkit-을 붙여야 글자가 드래그로 선택되지 않는다
s = re.sub(r"(?<![\w-])user-select:(none|text)", r"-webkit-user-select:\1;user-select:\1", s)
swap('"#cb *{box-sizing:border-box;font-family:inherit}",', '"html::-webkit-scrollbar{display:none}","#cb .cb-card{align-items:stretch}#cb .cb-pic,#cb .cb-lab{width:100%}","#cb *{box-sizing:border-box;font-family:inherit}",')   # 가려 둔 바탕 쪽의 스크롤 막대, 옛 맥에서 카드 이름 칸이 좁아지는 것
# 맥용이 베타인 동안 버전 옆에 표시한다 (mac/CHANNEL)
if rd("mac/CHANNEL").strip() == "beta":
    swap("return (upd && upd.current) || VERSION;", 'return ((upd && upd.current) || VERSION) + " " + T("베타");'); en["베타"] = "Beta"
# 5) 맥에 있는 한글 글꼴
s = s.replace("'Malgun Gothic'", "'Apple SD Gothic Neo'")

need = set(re.findall(r'\bT\("((?:[^"\\]|\\.)*)"', s)) | {a[0] for a in art}
miss = need - set(en)
if miss: sys.exit("영어 문구가 빠짐: " + ", ".join(sorted(miss)))
js = lambda o: json.dumps(o, ensure_ascii=False, separators=(",", ":"))
out = (s.replace("__VERSION__", rd("VERSION").strip()).replace("__EN__", js(en))
       .replace("__LOGO__", rd("shared/logo.b64").strip()).replace("__ART__", js(art)))
o = R / "mac/build/inject.js"; o.parent.mkdir(parents=True, exist_ok=True); o.write_text(out, encoding="utf8")
print("mac/build/inject.js", len(out))
