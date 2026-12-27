#!/usr/bin/env python3
"""화면 코드 만들기: shared/inject.tpl.js 에 버전, 영어 문구, 로고, 기본 도안을 넣어 shared/inject.js 를 만든다."""
import json, pathlib, re, sys
R = pathlib.Path(__file__).resolve().parent.parent
rd = lambda p: (R / p).read_text(encoding="utf8")
tpl, en = rd("shared/inject.tpl.js"), json.loads(rd("shared/en.json"))
art = json.loads(rd("art/art.json"))
need = set(re.findall(r'\bT\("((?:[^"\\]|\\.)*)"', tpl)) | {a[0] for a in art}
miss = need - set(en)
if miss: sys.exit("영어 문구가 빠짐: " + ", ".join(sorted(miss)))
js = lambda o: json.dumps(o, ensure_ascii=False, separators=(",", ":"))
out = (tpl.replace("__VERSION__", rd("VERSION").strip()).replace("__EN__", js(en))
       .replace("__LOGO__", rd("shared/logo.b64").strip()).replace("__ART__", js(art)))
(R / "shared/inject.js").write_text(out, encoding="utf8")
print("shared/inject.js", len(out))
