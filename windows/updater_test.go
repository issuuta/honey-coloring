package main

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestVerLess(t *testing.T) {
	for _, c := range []struct{ a, b string; want bool }{{"2.9", "2.10", true}, {"2.10", "2.9", false}, {"2.6", "2.6", false}, {"2.6", "3.0", true}, {"2.6.1", "2.6", false}, {"2.6", "2.6.1", true}} {
		if verLess(c.a, c.b) != c.want {
			t.Errorf("verLess(%s,%s) != %v", c.a, c.b, c.want)
		}
	}
}

func TestUpdateFlow(t *testing.T) {
	body := append([]byte("MZ"), make([]byte, 600<<10)...)
	sum := sha256.Sum256(body)
	hits := map[string]int{}
	var srv *httptest.Server
	srv = httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch {
		case strings.HasPrefix(r.URL.Path, "/releases"):
			json.NewEncoder(w).Encode([]release{
				{TagName: "other-app-v9.0", Assets: []relAsset{{Name: "x.exe", URL: srv.URL + "/dl/x.exe", DownloadCount: 99}}},
				{TagName: "v2.10", Assets: []relAsset{{Name: "HoneyColoring-v2.10.exe", URL: srv.URL + "/dl/new.exe", Size: int64(len(body)), DownloadCount: 7, Digest: "sha256:" + hex.EncodeToString(sum[:])}, {Name: "HoneyColoring-v2.10.pdf", URL: srv.URL + "/dl/new.pdf", DownloadCount: 3}}},
				{TagName: "v2.9", Assets: []relAsset{{Name: "HoneyColoring-v2.9.exe", URL: srv.URL + "/dl/old.exe", DownloadCount: 5}}},
				{TagName: "v3.0", Draft: true, Assets: []relAsset{{Name: "d.exe", URL: srv.URL + "/dl/d.exe"}}},
			})
		case r.URL.Path == "/dl/new.exe":
			w.Write(body)
		case strings.HasPrefix(r.URL.Path, "/hit/ns/"):
			k := strings.TrimPrefix(r.URL.Path, "/hit/ns/")
			hits[k]++
			fmt.Fprintf(w, `{"value":%d}`, hits[k])
		case strings.HasPrefix(r.URL.Path, "/get/ns/"):
			k := strings.TrimPrefix(r.URL.Path, "/get/ns/")
			if hits[k] == 0 {
				http.NotFound(w, r)
				return
			}
			fmt.Fprintf(w, `{"value":%d}`, hits[k])
		default:
			http.NotFound(w, r)
		}
	}))
	defer srv.Close()
	appVersion = "2.6"
	releasesAPI, dlPrefix, counterBase, counterNS = srv.URL+"/releases", srv.URL+"/dl/", srv.URL, "ns"

	dir := t.TempDir()
	self := filepath.Join(dir, "HoneyColoring-v2.6.exe")
	os.WriteFile(self, body, 0o755)
	u := &updater{dataDir: filepath.Join(dir, "data"), self: self, Current: appVersion}
	u.check()
	want := filepath.Join(dir, "HoneyColoring-v2.10.exe")
	if u.State != "ready" || u.Latest != "2.10" || u.readyPath != want || u.Downloads != 15 || !isProgram(want) {
		t.Fatalf("after check: %+v", u)
	}
	if got := u.startup(nil); got != want {
		t.Fatalf("startup should hand over to %s, got %q", want, got)
	}
	// 새 버전 쪽에서 본 모습: 정리 인자를 받으면 대기 파일을 지운다
	u2 := &updater{dataDir: u.dataDir, self: want}
	if got := u2.startup([]string{"--cleanup", self}); got != "" {
		t.Fatalf("cleanup run should not hand over: %q", got)
	}
	if _, err := os.Stat(u.pendingFile()); err == nil {
		t.Fatal("pending file should be removed")
	}
	// 바뀐(체크섬이 다른) 파일은 거부
	bad := relAsset{URL: srv.URL + "/dl/new.exe", Size: int64(len(body)), Digest: "sha256:" + strings.Repeat("0", 64)}
	if err := download(bad, filepath.Join(dir, "bad.exe")); err == nil {
		t.Fatal("checksum mismatch must fail")
	}
	if err := download(relAsset{URL: "https://evil.example/x.exe"}, filepath.Join(dir, "e.exe")); err == nil {
		t.Fatal("foreign address must fail")
	}
	// 통계
	var tot totals
	tot.hit("prints", 3)
	tot.hit("users", 1)
	tot.hit("bogus", 1)
	tot.refresh()
	var m map[string]interface{}
	json.Unmarshal([]byte(tot.json(15)), &m)
	if m["prints"].(float64) != 3 || m["users"].(float64) != 1 || m["searches"].(float64) != 0 || m["downloads"].(float64) != 15 || hits["bogus"] != 0 {
		t.Fatalf("totals: %v hits: %v", m, hits)
	}
}
