//go:build windows

package main

import (
	_ "embed"
	"os"
	"path/filepath"
	"strings"
	"time"

	webview2 "github.com/jchv/go-webview2"
	"github.com/jchv/go-webview2/pkg/edge"
	"golang.org/x/sys/windows"
)

//go:embed inject.js
var injectJS string

var testArgs string // 시험용으로 만들 때만 채운다 (scripts/build-windows.sh)

func appTitle() string { return "허니 컬러링 · Honey Coloring v" + appVersion }

func fail(msg string) {
	t, _ := windows.UTF16PtrFromString(appTitle())
	m, _ := windows.UTF16PtrFromString(msg)
	windows.MessageBox(0, m, t, windows.MB_OK|windows.MB_ICONERROR)
	os.Exit(1)
}

func main() {
	dataPath := filepath.Join(os.Getenv("LOCALAPPDATA"), "ColoringStudy") // 저장해 둔 단추를 유지하려고 폴더 이름은 그대로 둔다
	// 기본: 인쇄 창을 거치지 않고 기본 프린터로 바로 뽑는다 (아이가 단추 하나로 인쇄).
	// 부모 설정에서 「프린터 고르는 창 열기」를 켜 두면 다음 실행부터 인쇄 창이 열린다.
	// 지난번에 받아 둔 새 버전이 있으면 그쪽으로 넘어간다 (자동 업데이트)
	self, _ := os.Executable()
	upd := &updater{dataDir: dataPath, self: self, Current: appVersion, State: "idle"}
	if next := upd.startup(os.Args[1:]); next != "" {
		if handOver(next, self) == nil {
			return
		}
	}
	var all totals
	restartTo := ""
	dialogFlag := filepath.Join(dataPath, "print-dialog.on")
	args := []string{}
	if _, err := os.Stat(dialogFlag); err != nil {
		args = append(args, "--kiosk-printing")
	}
	if testArgs != "" {
		args = append(args, testArgs)
	}
	edge.BrowserArguments = strings.Join(args, " ") // scripts/webview-options.py가 끼워 넣는 자리

	w := webview2.NewWithOptions(webview2.WebViewOptions{
		DataPath:  dataPath,
		AutoFocus: true,
		WindowOptions: webview2.WindowOptions{
			Title:  appTitle(),
			Width:  1440,
			Height: 900,
			IconId: 2, // rsrc.syso 안의 아이콘 그룹 번호
			Center: true,
		},
	})
	if w == nil {
		fail("Microsoft Edge WebView2 런타임이 필요합니다.\n\nhttps://developer.microsoft.com/microsoft-edge/webview2 에서 'Evergreen Bootstrapper'를 설치한 뒤 다시 실행해 주세요.\n\nHoney Coloring needs the Microsoft Edge WebView2 runtime. Please install the Evergreen Bootstrapper from the address above and open the app again.")
	}
	defer w.Destroy()
	w.SetSize(1000, 680, webview2.HintMin)
	// 큰 화면으로 시작
	windows.NewLazySystemDLL("user32.dll").NewProc("ShowWindow").Call(uintptr(w.Window()), 3)

	// 화면의 인쇄 설정을 다음 실행 때 쓸 수 있게 적어 둔다 (참/거짓 값만 받는다)
	w.Bind("cbPrintDialog", func(on bool) bool {
		if on {
			os.MkdirAll(dataPath, 0o755)
			os.WriteFile(dialogFlag, []byte("1"), 0o644)
		} else {
			os.Remove(dialogFlag)
		}
		return on
	})
	// 자동 업데이트: 켤 때 한 번 확인하고, 새 버전이 있으면 뒤에서 받아 둔다
	go func() {
		time.Sleep(3 * time.Second)
		upd.check()
	}()
	w.Bind("cbUpdateInfo", func() string { return upd.info() })
	w.Bind("cbCheckUpdate", func() bool { go upd.check(); return true })
	w.Bind("cbRestart", func() bool {
		upd.mu.Lock()
		p := upd.readyPath
		upd.mu.Unlock()
		if p == "" || !isProgram(p) {
			return false
		}
		restartTo = p
		w.Terminate()
		return true
	})
	// 전체 사용 통계: 정해진 네 가지 숫자에 "더하기"만 보낸다
	w.Bind("cbStat", func(key string, n int) bool { go all.hit(key, n); return true })
	w.Bind("cbTotals", func() string {
		go all.refresh()
		upd.mu.Lock()
		d := upd.Downloads
		upd.mu.Unlock()
		return all.json(d)
	})
	// 구글 화면은 가리고 검색된 그림만 아이용 화면으로 보여 주는 스크립트
	w.Init(injectJS)
	// 시작 화면은 검색 없이 기본 도안만 보여 준다 (가벼운 쪽을 바탕으로 쓴다)
	start := "https://www.google.com/robots.txt"
	w.Navigate(start)
	w.Run()
	if restartTo != "" {
		handOver(restartTo, self)
	}
}
