#!/usr/bin/env bash
# 맥용 앱 만들기. 맥에서 Xcode(또는 명령어 도구)와 Python 3만 있으면 된다. 버전은 VERSION 파일에서 읽는다
#   scripts/build-mac.sh          받는 파일(dist/)
#   scripts/build-mac.sh test 2.7 시험용 앱(test/). 내보내지 않는다
set -euo pipefail
cd "$(dirname "$0")/.."
MODE="${1:-release}"; V="${2:-$(tr -d '[:space:]' < VERSION)}"
CH="$(tr -d '[:space:]' < mac/CHANNEL)"; N="v$V"; if [ "$CH" = beta ]; then N="v$V-beta"; fi   # 베타를 떼려면 mac/CHANNEL에 stable
OUT=dist; FLAGS=()
if [ "$MODE" = test ]; then OUT=test; FLAGS=(-D HCTEST); fi
python3 scripts/make-mac-js.py
B=mac/build; APP="$OUT/HoneyColoring-$N.app"
rm -rf "$APP"; mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources" "$B"
# 애플 실리콘과 인텔을 한 앱에 담는다
for a in arm64 x86_64; do
  xcrun swiftc -swift-version 5 -O ${FLAGS[@]+"${FLAGS[@]}"} -target "$a-apple-macos12.0" -file-prefix-map "$PWD=." -o "$B/hc-$a" mac/main.swift
done
lipo -create "$B/hc-arm64" "$B/hc-x86_64" -output "$APP/Contents/MacOS/HoneyColoring"
strip -x "$APP/Contents/MacOS/HoneyColoring"
sed "s/@VERSION@/$V/g;s/@CHANNEL@/$CH/" mac/Info.plist > "$APP/Contents/Info.plist"
if [ "$MODE" = test ]; then plutil -insert NSAppTransportSecurity -json '{"NSAllowsLocalNetworking":true}' "$APP/Contents/Info.plist"; fi
printf 'APPL????' > "$APP/Contents/PkgInfo"
cp mac/bridge.js "$APP/Contents/Resources/bridge.js"
sed "s/\"$(tr -d '[:space:]' < VERSION)\"/\"$V\"/" "$B/inject.js" > "$APP/Contents/Resources/inject.js"
cp LICENSE "$APP/Contents/Resources/LICENSE.txt"
for l in ko en; do
  mkdir -p "$APP/Contents/Resources/$l.lproj"
  if [ $l = ko ]; then n="허니 컬러링"; b=" 베타"; w="가까운 프린터를 찾을 때만 써요."; else n="Honey Coloring"; b=" Beta"; w="Used only to find printers near you."; fi
  printf 'CFBundleName = "%s";\nCFBundleDisplayName = "%s v%s";\nNSLocalNetworkUsageDescription = "%s";\n' "$n" "$n" "$V$([ "$CH" = beta ] && echo "$b")" "$w" > "$APP/Contents/Resources/$l.lproj/InfoPlist.strings"
done
# 아이콘
S="$B/AppIcon.iconset"; rm -rf "$S"; mkdir -p "$S"
for s in 16 32 128 256 512; do
  sips -z $s $s mac/icon-1024.png --out "$S/icon_${s}x$s.png" >/dev/null
  sips -z $((s*2)) $((s*2)) mac/icon-1024.png --out "$S/icon_${s}x$s@2x.png" >/dev/null
done
iconutil -c icns "$S" -o "$APP/Contents/Resources/AppIcon.icns"
xattr -cr "$APP"
codesign --force --sign - "$APP"          # 개발자 계정 없이 하는 서명(ad-hoc). 이게 없으면 애플 실리콘에서 켜지지 않는다
codesign --verify --deep --strict "$APP"
lipo -archs "$APP/Contents/MacOS/HoneyColoring"
if [ "$MODE" = test ]; then exit 0; fi
# 받는 파일: 사람이 받는 DMG와, 앱이 스스로 업데이트할 때 쓰는 ZIP
rm -rf "$B/dmg" "$B/rw.dmg"; mkdir -p "$B/dmg/.background"; ditto "$APP" "$B/dmg/$(basename "$APP")"; ln -s /Applications "$B/dmg/Applications"
tiffutil -cathidpicheck mac/dmg-background.png mac/dmg-background@2x.png -out "$B/dmg/.background/bg.tiff" >/dev/null
VOL="Honey Coloring $N"
for i in 1 2 3; do hdiutil create -quiet -volname "$VOL" -srcfolder "$B/dmg" -fs HFS+ -format UDRW -ov "$B/rw.dmg" && break || sleep 3; done
hdiutil attach -quiet -readwrite -noverify -noautoopen "$B/rw.dmg"
# 창 꾸미기. 화면이 없는 곳에서 만들면 건너뛰어도 쓰는 데는 문제없다
osascript <<A || echo "DMG 창 꾸미기를 건너뜀"
tell application "Finder" to tell disk "$VOL"
  open
  tell container window
    set current view to icon view
    set toolbar visible to false
    set statusbar visible to false
    set bounds to {200, 120, 840, 548}
  end tell
  set o to icon view options of container window
  set arrangement of o to not arranged
  set icon size of o to 112
  set text size of o to 13
  set background picture of o to file ".background:bg.tiff"
  set position of item "HoneyColoring-$N.app" to {170, 190}
  set position of item "Applications" to {470, 190}
  update without registering applications
  delay 1
  close
end tell
A
sync; for i in 1 2 3 4 5; do hdiutil detach -quiet "/Volumes/$VOL" && break || sleep 2; done
hdiutil convert -quiet "$B/rw.dmg" -format UDZO -ov -o "$OUT/HoneyColoring-MAC-$N.dmg"
ditto -c -k --norsrc --keepParent "$APP" "$OUT/HoneyColoring-MAC-$N.zip"
ls -l "$OUT"
