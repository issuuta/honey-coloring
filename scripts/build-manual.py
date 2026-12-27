#!/usr/bin/env python3
"""맥용 설명서 PDF 만들기: docs/manual/mac.html → docs/HoneyColoring-MAC-MANUAL-v<버전>-beta.pdf (글자를 고를 수 있는 PDF)
필요한 것: pip install weasyprint, Noto Sans CJK KR 글꼴, docs/manual/jua.ttf(Google Fonts의 Jua, 저장소에는 넣지 않음)"""
import pathlib, re, weasyprint
R = pathlib.Path(__file__).resolve().parent.parent; v = (R / "VERSION").read_text().strip()
h = (R / "docs/manual/mac.html").read_text(encoding="utf8").replace("@V@", v)
# 한글 낱말이 줄 끝에서 쪼개지지 않게 묶는다
head, body = h.split("</style>", 1)
body = re.sub(r">([^<]+)<", lambda m: ">" + re.sub(r"\S*[가-힣]\S*", r'<span class="w">\g<0></span>', m[1]) + "<", body)
h = head + "</style>" + body
o = R / f"docs/HoneyColoring-MAC-MANUAL-v{v}-beta.pdf"
weasyprint.HTML(string=h, base_url=str(R / "docs/manual") + "/").write_pdf(str(o), optimize_images=True, jpeg_quality=88, dpi=200); print(o, o.stat().st_size)
