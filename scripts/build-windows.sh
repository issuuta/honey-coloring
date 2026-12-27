#!/usr/bin/env bash
# 윈도우용 exe 만들기 (리눅스·맥·윈도우 어디서나 Go와 Python 3만 있으면 된다). 버전은 VERSION 파일에서 읽는다
set -euo pipefail
cd "$(dirname "$0")/.."
V="$(tr -d '[:space:]' < VERSION)"
python3 scripts/make-inject.py
cd windows
cp ../shared/inject.js inject.js
python3 ../scripts/webview-options.py
# 아이콘과 파일 속성(버전, 이름)
python3 - "$V" <<'P'
import json, sys
v = sys.argv[1]; four = ".".join((v.split(".") + ["0"] * 4)[:4])
json.dump({"RT_GROUP_ICON": {"#2": {"0000": "icon.ico"}}, "RT_MANIFEST": {"#1": {"0409": "app.manifest"}},
  "RT_VERSION": {"#1": {"0000": {"fixed": {"file_version": four, "product_version": four}, "info": {"0409": {
    "CompanyName": "issuuta", "FileDescription": "Honey Coloring", "FileVersion": v, "InternalName": "HoneyColoring",
    "LegalCopyright": "MIT License (c) 2026 issuuta", "OriginalFilename": f"HoneyColoring-v{v}.exe", "ProductName": "Honey Coloring", "ProductVersion": v}}}}}},
  open("winres.json", "w"))
P
go run github.com/tc-hib/go-winres@v0.3.3 make --in winres.json --arch amd64 --out rsrc
rm winres.json
mkdir -p ../dist
GOOS=windows GOARCH=amd64 CGO_ENABLED=0 go build -modfile=build.mod -trimpath -buildvcs=false -ldflags "-H windowsgui -s -w -X main.appVersion=$V" -o "../dist/HoneyColoring-v$V.exe" .
# 시험용(원격 확인 포트를 연 것). 내보내는 파일이 아니다
if [ -n "${TEST_ARGS:-}" ]; then
  GOOS=windows GOARCH=amd64 CGO_ENABLED=0 go build -modfile=build.mod -trimpath -buildvcs=false -ldflags "-H windowsgui -s -w -X main.appVersion=$V -X main.testArgs=$TEST_ARGS" -o "../test/HoneyColoring-v$V.exe" .
fi
echo "built: dist/HoneyColoring-v$V.exe"
