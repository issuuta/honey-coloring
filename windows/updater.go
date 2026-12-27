package main

// 자동 업데이트와 전체 사용 통계.
//   - 새 버전: GitHub Releases(issuuta/honey-coloring, 태그 vX.Y)에서 확인해 내려받는다.
//   - 전체 통계: 부모 설정에서 켰을 때만, 숫자만 올리는 공개 카운터에 "1 더하기"만 보낸다. 기기·사용자를 알아볼 정보는 보내지 않는다.

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"strconv"
	"strings"
	"sync"
	"time"
)

// 빌드할 때 VERSION 파일의 값이 들어간다 (scripts/build-windows.sh)
var appVersion = "0.0"

var (
	releasesAPI = "https://api.github.com/repos/issuuta/honey-coloring/releases?per_page=30"
	tagPrefix   = "v"
	dlPrefix    = "https://github.com/issuuta/honey-coloring/releases/download/"
	counterBase = "https://abacus.jasoncameron.dev"
	counterNS   = "issuuta-honey-coloring"
	exeName     = func(ver string) string { return "HoneyColoring-v" + ver + ".exe" }
)

var apiClient = &http.Client{Timeout: 20 * time.Second}
var dlClient = &http.Client{Timeout: 10 * time.Minute}

// verLess reports whether version a is older than b ("2.9" < "2.10").
func verLess(a, b string) bool {
	as, bs := strings.Split(a, "."), strings.Split(b, ".")
	for i := 0; i < len(as) || i < len(bs); i++ {
		var x, y int
		if i < len(as) {
			x, _ = strconv.Atoi(strings.TrimSpace(as[i]))
		}
		if i < len(bs) {
			y, _ = strconv.Atoi(strings.TrimSpace(bs[i]))
		}
		if x != y {
			return x < y
		}
	}
	return false
}

func validVersion(v string) bool {
	if v == "" || len(v) > 20 {
		return false
	}
	for _, p := range strings.Split(v, ".") {
		if _, err := strconv.Atoi(p); err != nil {
			return false
		}
	}
	return true
}

type relAsset struct {
	Name          string `json:"name"`
	URL           string `json:"browser_download_url"`
	Size          int64  `json:"size"`
	DownloadCount int    `json:"download_count"`
	Digest        string `json:"digest"`
}

type release struct {
	TagName    string     `json:"tag_name"`
	Draft      bool       `json:"draft"`
	Prerelease bool       `json:"prerelease"`
	Assets     []relAsset `json:"assets"`
}

// latestFor picks the newest published release that carries a file with the given extension,
// and adds up how many times this app's files were downloaded.
func latestFor(rels []release, ext string) (ver string, asset relAsset, downloads int) {
	for _, r := range rels {
		if r.Draft || r.Prerelease || !strings.HasPrefix(r.TagName, tagPrefix) {
			continue
		}
		v := strings.TrimPrefix(r.TagName, tagPrefix)
		if !validVersion(v) {
			continue
		}
		for _, a := range r.Assets {
			downloads += a.DownloadCount
			if strings.HasSuffix(strings.ToLower(a.Name), ext) && strings.HasPrefix(a.URL, dlPrefix) && (ver == "" || verLess(ver, v)) {
				ver, asset = v, a
			}
		}
	}
	return
}

func fetchReleases() ([]release, error) {
	req, err := http.NewRequest("GET", releasesAPI, nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("User-Agent", "HoneyColoring/"+appVersion)
	req.Header.Set("Accept", "application/vnd.github+json")
	resp, err := apiClient.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()
	if resp.StatusCode != 200 {
		return nil, fmt.Errorf("status %d", resp.StatusCode)
	}
	var rels []release
	if err := json.NewDecoder(io.LimitReader(resp.Body, 4<<20)).Decode(&rels); err != nil {
		return nil, err
	}
	return rels, nil
}

func isProgram(path string) bool {
	f, err := os.Open(path)
	if err != nil {
		return false
	}
	defer f.Close()
	head := make([]byte, 2)
	if _, err := io.ReadFull(f, head); err != nil || head[0] != 'M' || head[1] != 'Z' {
		return false
	}
	st, err := f.Stat()
	return err == nil && st.Size() > 500<<10
}

// download saves the asset as target, checking its size and (when GitHub gives one) its SHA-256.
func download(a relAsset, target string) error {
	if !strings.HasPrefix(a.URL, dlPrefix) {
		return errors.New("unexpected download address")
	}
	resp, err := dlClient.Get(a.URL)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	if resp.StatusCode != 200 {
		return fmt.Errorf("status %d", resp.StatusCode)
	}
	tmp := target + ".part"
	f, err := os.Create(tmp)
	if err != nil {
		return err
	}
	sum := sha256.New()
	n, err := io.Copy(io.MultiWriter(f, sum), io.LimitReader(resp.Body, 200<<20))
	f.Close()
	if err == nil && a.Size > 0 && n != a.Size {
		err = errors.New("size mismatch")
	}
	if err == nil && strings.HasPrefix(a.Digest, "sha256:") && !strings.EqualFold(strings.TrimPrefix(a.Digest, "sha256:"), hex.EncodeToString(sum.Sum(nil))) {
		err = errors.New("checksum mismatch")
	}
	if err == nil && !isProgram(tmp) {
		err = errors.New("not a program file")
	}
	if err != nil {
		os.Remove(tmp)
		return err
	}
	os.Remove(target)
	return os.Rename(tmp, target)
}

/* ---------- 업데이트 상태 ---------- */

type updater struct {
	mu        sync.Mutex
	dataDir   string
	self      string
	State     string `json:"state"` // idle, checking, latest, downloading, ready, error
	Current   string `json:"current"`
	Latest    string `json:"latest"`
	Downloads int    `json:"downloads"`
	readyPath string
	busy      bool
}

type pendingUpdate struct {
	Version string `json:"version"`
	Path    string `json:"path"`
}

func (u *updater) pendingFile() string { return filepath.Join(u.dataDir, "update-pending.json") }

func (u *updater) info() string {
	u.mu.Lock()
	defer u.mu.Unlock()
	b, _ := json.Marshal(u)
	return string(b)
}

func (u *updater) set(state, latest string) {
	u.mu.Lock()
	u.State = state
	if latest != "" {
		u.Latest = latest
	}
	u.mu.Unlock()
}

// check looks for a newer version and downloads it next to the running program.
func (u *updater) check() {
	u.mu.Lock()
	if u.busy {
		u.mu.Unlock()
		return
	}
	u.busy = true
	u.State = "checking"
	u.mu.Unlock()
	defer func() { u.mu.Lock(); u.busy = false; u.mu.Unlock() }()

	rels, err := fetchReleases()
	if err != nil {
		u.set("error", "")
		return
	}
	ver, asset, downloads := latestFor(rels, ".exe")
	u.mu.Lock()
	u.Downloads = downloads
	u.mu.Unlock()
	if ver == "" || !verLess(appVersion, ver) {
		u.set("latest", appVersion)
		return
	}
	u.set("downloading", ver)
	target := filepath.Join(filepath.Dir(u.self), exeName(ver))
	if !isProgram(target) {
		if err := download(asset, target); err != nil {
			// 프로그램이 있는 폴더에 쓸 수 없으면 자료 폴더에 받는다
			target = filepath.Join(u.dataDir, exeName(ver))
			if !isProgram(target) {
				if err := download(asset, target); err != nil {
					u.set("error", ver)
					return
				}
			}
		}
	}
	b, _ := json.Marshal(pendingUpdate{Version: ver, Path: target})
	os.MkdirAll(u.dataDir, 0o755)
	os.WriteFile(u.pendingFile(), b, 0o644)
	u.mu.Lock()
	u.readyPath = target
	u.State = "ready"
	u.mu.Unlock()
}

func ourProgramName(base string) bool {
	return strings.EqualFold(filepath.Ext(base), ".exe") &&
		(strings.HasPrefix(base, "허니 컬러링") || strings.HasPrefix(base, "HoneyColoring") || strings.HasPrefix(base, "색칠공부하기"))
}

func samePath(a, b string) bool {
	x, _ := filepath.Abs(a)
	y, _ := filepath.Abs(b)
	return strings.EqualFold(x, y)
}

// startup runs before the window opens. It returns the path of a newer program to hand over to, or "".
func (u *updater) startup(args []string) string {
	if len(args) == 2 && args[0] == "--cleanup" {
		// 새 버전이 처음 켜질 때: 예전 실행 파일을 지운다
		old := args[1]
		os.Remove(u.pendingFile())
		if ourProgramName(filepath.Base(old)) && !samePath(old, u.self) {
			go func() {
				for i := 0; i < 8; i++ {
					time.Sleep(time.Second)
					if os.Remove(old) == nil {
						return
					}
				}
			}()
		}
		return ""
	}
	b, err := os.ReadFile(u.pendingFile())
	if err != nil {
		return ""
	}
	var p pendingUpdate
	if json.Unmarshal(b, &p) != nil || !validVersion(p.Version) || !verLess(appVersion, p.Version) ||
		samePath(p.Path, u.self) || !ourProgramName(filepath.Base(p.Path)) || !isProgram(p.Path) {
		os.Remove(u.pendingFile())
		return ""
	}
	return p.Path
}

func handOver(newProgram, self string) error {
	return exec.Command(newProgram, "--cleanup", self).Start()
}

/* ---------- 전체 사용 통계 ---------- */

var statKeys = map[string]bool{"users": true, "opens": true, "prints": true, "searches": true}

type totals struct {
	mu   sync.Mutex
	vals map[string]int
	at   time.Time
	busy bool
}

func counterGet(action, key string) (int, error) {
	req, err := http.NewRequest("GET", counterBase+"/"+action+"/"+counterNS+"/"+key, nil)
	if err != nil {
		return 0, err
	}
	req.Header.Set("User-Agent", "HoneyColoring/"+appVersion)
	resp, err := apiClient.Do(req)
	if err != nil {
		return 0, err
	}
	defer resp.Body.Close()
	if resp.StatusCode == 404 {
		return 0, nil // 아직 한 번도 세지 않은 숫자
	}
	if resp.StatusCode != 200 {
		return 0, fmt.Errorf("status %d", resp.StatusCode)
	}
	var v struct {
		Value int `json:"value"`
	}
	if err := json.NewDecoder(io.LimitReader(resp.Body, 1<<16)).Decode(&v); err != nil {
		return 0, err
	}
	return v.Value, nil
}

func (t *totals) hit(key string, n int) {
	if !statKeys[key] {
		return
	}
	if n < 1 {
		n = 1
	}
	if n > 5 {
		n = 5
	}
	for i := 0; i < n; i++ {
		if v, err := counterGet("hit", key); err == nil {
			t.mu.Lock()
			if t.vals == nil {
				t.vals = map[string]int{}
			}
			t.vals[key] = v
			t.mu.Unlock()
		}
	}
}

func (t *totals) refresh() {
	t.mu.Lock()
	if t.busy || time.Since(t.at) < time.Minute {
		t.mu.Unlock()
		return
	}
	t.busy = true
	t.mu.Unlock()
	got := map[string]int{}
	ok := true
	for k := range statKeys {
		v, err := counterGet("get", k)
		if err != nil {
			ok = false
			break
		}
		got[k] = v
	}
	t.mu.Lock()
	if ok {
		if t.vals == nil {
			t.vals = map[string]int{}
		}
		for k, v := range got {
			if v > t.vals[k] {
				t.vals[k] = v
			}
		}
		t.at = time.Now()
	}
	t.busy = false
	t.mu.Unlock()
}

func (t *totals) json(downloads int) string {
	t.mu.Lock()
	defer t.mu.Unlock()
	out := map[string]interface{}{"downloads": downloads, "known": t.vals != nil}
	for k := range statKeys {
		out[k] = t.vals[k]
	}
	b, _ := json.Marshal(out)
	return string(b)
}
