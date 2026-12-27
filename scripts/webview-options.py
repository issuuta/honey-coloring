"""go-webview2에 브라우저 인자를 넘기는 자리를 만들어 준다. windows 폴더에서 실행한다.
라이브러리를 build-webview2 폴더에 복사해 한 줄을 바꾸고, 그 복사본을 쓰는 build.mod를 만든다.
그 뒤 go build -modfile=build.mod 로 만든다."""
import json, os, pathlib, shutil, subprocess
here = pathlib.Path.cwd(); assert (here / "go.mod").exists(), "windows 폴더에서 실행하세요"
M = "github.com/jchv/go-webview2"
src = pathlib.Path(json.loads(subprocess.run(["go", "mod", "download", "-json", M], check=True, capture_output=True, text=True).stdout)["Dir"])
out = here / "build-webview2"
shutil.rmtree(out, ignore_errors=True)
for f in src.rglob("*"):   # 원본은 읽기 전용이라 내용만 옮긴다. 예제 폴더(cmd)는 뺀다
    r = f.relative_to(src)
    if f.is_file() and r.parts[0] != "cmd":
        (out / r).parent.mkdir(parents=True, exist_ok=True); (out / r).write_bytes(f.read_bytes())
p = out / "pkg" / "edge" / "corewebview2.go"; s = p.read_text(encoding="utf8"); old = "\t\tenvironmentOptions,\n"
assert s.count(old) == 1, "go-webview2가 달라졌습니다. 이 스크립트를 고쳐야 합니다"
p.write_text(s.replace(old, "\t\toptionsPointer(),\n"), encoding="utf8", newline="\n")
shutil.copyfile(here / "webview-options" / "options.go.txt", out / "pkg" / "edge" / "honey_options.go")
(here / "build.mod").write_text((here / "go.mod").read_text(encoding="utf8") + f"\nreplace {M} => ./build-webview2\n", encoding="utf8", newline="\n")
shutil.copyfile(here / "go.sum", here / "build.sum")
