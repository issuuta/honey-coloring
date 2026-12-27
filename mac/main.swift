// 허니 컬러링 맥용. 구글 화면은 가리고 우리 화면(shared/inject.tpl.js)만 보여 주는 작은 브라우저 창이다.
import AppKit
import CryptoKit
import WebKit

let info = Bundle.main.infoDictionary ?? [:]
let appVersion = info["CFBundleShortVersionString"] as? String ?? "0.0"
let bundleID = Bundle.main.bundleIdentifier ?? "io.github.issuuta.honeycoloring"
let homeURL = URL(string: "https://www.google.com/robots.txt")!   // 검색 없이 기본 도안만 보여 주는 시작 화면의 바탕 쪽
let korean = (Locale.preferredLanguages.first ?? "ko").lowercased().hasPrefix("ko")
func L(_ ko: String, _ en: String) -> String { korean ? ko : en }
let isBeta = info["HoneyChannel"] as? String == "beta"
let appTitle = "허니 컬러링 · Honey Coloring v" + appVersion + (isBeta ? L(" 베타", " Beta") : "")

#if HCTEST
let testEnv = ProcessInfo.processInfo.environment
#endif

let dataDir: URL = {
    #if HCTEST
    if let d = testEnv["HC_DATA"] { return URL(fileURLWithPath: d, isDirectory: true) }
    #endif
    return FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0].appendingPathComponent("HoneyColoring", isDirectory: true)
}()

func fetch(_ address: String, timeout: TimeInterval = 20, accept: String? = nil) -> (Int, Data)? {
    guard let url = URL(string: address) else { return nil }
    var req = URLRequest(url: url, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: timeout)
    req.setValue("HoneyColoring/" + appVersion, forHTTPHeaderField: "User-Agent")
    if let a = accept { req.setValue(a, forHTTPHeaderField: "Accept") }
    let done = DispatchSemaphore(value: 0)
    var out: (Int, Data)?
    URLSession.shared.dataTask(with: req) { data, resp, _ in
        if let h = resp as? HTTPURLResponse, let d = data { out = (h.statusCode, d) }
        done.signal()
    }.resume()
    done.wait()
    return out
}

func jsonText(_ o: Any) -> String {
    guard let d = try? JSONSerialization.data(withJSONObject: o) else { return "{}" }
    return String(decoding: d, as: UTF8.self)
}

@discardableResult
func run(_ tool: String, _ args: [String]) -> Int32 {
    let p = Process()
    p.executableURL = URL(fileURLWithPath: tool); p.arguments = args
    p.standardOutput = FileHandle.nullDevice; p.standardError = FileHandle.nullDevice
    do { try p.run() } catch { return -1 }
    p.waitUntilExit()
    return p.terminationStatus
}

/* ---------- 자동 업데이트 ----------
   GitHub Releases(issuuta/honey-coloring, 태그 vX.Y)에 맥용 ZIP이 새로 있으면 받아 두고, 다음에 켤 때 새 앱으로 넘어간다. */
final class Updater {
    static let assetPrefix = "HoneyColoring-MAC-v"
    private let lock = NSLock()
    private var state = "idle", latest = "", busy = false
    private(set) var downloads = 0
    private var ready: URL?
    private var releasesAPI = "https://api.github.com/repos/issuuta/honey-coloring/releases?per_page=30"
    private var downloadPrefix = "https://github.com/issuuta/honey-coloring/releases/download/"
    private let me = Bundle.main.bundleURL
    private var pendingFile: URL { dataDir.appendingPathComponent("update-pending.json") }
    // 받은 자리에서 바로 켜면 맥이 앱을 임시 자리로 옮겨 실행한다. 그때는 앱 옆에 새 버전을 둘 수 없다
    private var translocated: Bool { me.path.contains("/AppTranslocation/") }

    init() {
        #if HCTEST
        if let b = testEnv["HC_RELEASES"] { releasesAPI = b + "/releases.json"; downloadPrefix = b + "/download/" }
        #endif
    }

    static func parts(_ v: String) -> [Int]? {
        if v.isEmpty || v.count > 20 { return nil }
        let p = v.split(separator: ".", omittingEmptySubsequences: false).map { Int($0) }
        return p.contains { $0 == nil || $0! < 0 } ? nil : p.map { $0! }
    }
    static func older(_ a: String, than b: String) -> Bool {      // 2.9 < 2.10
        guard let x = parts(a), let y = parts(b) else { return false }
        for i in 0..<max(x.count, y.count) {
            let m = i < x.count ? x[i] : 0, n = i < y.count ? y[i] : 0
            if m != n { return m < n }
        }
        return false
    }
    // 앱과 ZIP 이름 끝에는 베타일 때만 -beta가 붙는다. 다음 버전이 베타든 정식이든 찾을 수 있게 둘 다 본다
    static func appNames(_ v: String) -> [String] { ["HoneyColoring-v" + v + ".app", "HoneyColoring-v" + v + "-beta.app"] }
    static func zipNames(_ v: String) -> [String] { [assetPrefix + v + ".zip", assetPrefix + v + "-beta.zip"] }

    func info() -> String {
        lock.lock(); defer { lock.unlock() }
        return jsonText(["state": state, "current": appVersion, "latest": latest, "downloads": downloads])
    }
    private func set(_ s: String, _ v: String? = nil) {
        lock.lock(); state = s; if let v = v { latest = v }; lock.unlock()
    }

    // 우리 앱이 맞는지: 이름표, 버전, 서명이 온전한지 본다
    private func isOurs(_ app: URL, version: String) -> Bool {
        guard let d = NSDictionary(contentsOf: app.appendingPathComponent("Contents/Info.plist")),
              d["CFBundleIdentifier"] as? String == bundleID,
              d["CFBundleShortVersionString"] as? String == version else { return false }
        return run("/usr/bin/codesign", ["--verify", "--deep", "--strict", app.path]) == 0
    }

    func check() {
        lock.lock()
        if busy { lock.unlock(); return }
        busy = true; state = "checking"
        lock.unlock()
        defer { lock.lock(); busy = false; lock.unlock() }

        guard let (code, body) = fetch(releasesAPI, accept: "application/vnd.github+json"), code == 200,
              let rels = try? JSONSerialization.jsonObject(with: body) as? [[String: Any]] else { set("error"); return }
        var best = "", asset: [String: Any] = [:], count = 0
        for r in rels {
            guard r["draft"] as? Bool != true, r["prerelease"] as? Bool != true, let tag = r["tag_name"] as? String, tag.hasPrefix("v") else { continue }
            let v = String(tag.dropFirst())
            if Updater.parts(v) == nil { continue }
            for a in r["assets"] as? [[String: Any]] ?? [] {
                count += a["download_count"] as? Int ?? 0
                guard let name = a["name"] as? String, let u = a["browser_download_url"] as? String,
                      Updater.zipNames(v).contains(name), u.hasPrefix(downloadPrefix) else { continue }
                if best.isEmpty || Updater.older(best, than: v) { best = v; asset = a }
            }
        }
        lock.lock(); downloads = count; lock.unlock()
        if best.isEmpty || !Updater.older(appVersion, than: best) { set("latest", appVersion); return }
        set("downloading", best)
        guard let app = install(best, asset) else { set("error", best); return }
        try? FileManager.default.createDirectory(at: dataDir, withIntermediateDirectories: true)
        try? jsonText(["version": best, "path": app.path]).write(to: pendingFile, atomically: true, encoding: .utf8)
        lock.lock(); ready = app; state = "ready"; lock.unlock()
    }

    private func install(_ v: String, _ asset: [String: Any]) -> URL? {
        let fm = FileManager.default
        var places = [dataDir]
        if !translocated { places.insert(me.deletingLastPathComponent(), at: 0) }
        for p in places { for n in Updater.appNames(v) { let t = p.appendingPathComponent(n); if isOurs(t, version: v) { return t } } }
        guard let u = asset["browser_download_url"] as? String, let (code, zip) = fetch(u, timeout: 600), code == 200 else { return nil }
        if let size = asset["size"] as? Int, size > 0, size != zip.count { return nil }
        if let d = asset["digest"] as? String, d.hasPrefix("sha256:") {
            let sum = SHA256.hash(data: zip).map { String(format: "%02x", $0) }.joined()
            if d.dropFirst(7).lowercased() != sum { return nil }
        }
        let work = fm.temporaryDirectory.appendingPathComponent("honey-" + UUID().uuidString, isDirectory: true)
        defer { try? fm.removeItem(at: work) }
        let zipFile = work.appendingPathComponent("new.zip"), out = work.appendingPathComponent("out", isDirectory: true)
        do {
            try fm.createDirectory(at: out, withIntermediateDirectories: true)
            try zip.write(to: zipFile)
        } catch { return nil }
        if run("/usr/bin/ditto", ["-x", "-k", zipFile.path, out.path]) != 0 { return nil }
        guard let name = Updater.appNames(v).first(where: { isOurs(out.appendingPathComponent($0), version: v) }) else { return nil }
        let fresh = out.appendingPathComponent(name)
        for p in places {      // 앱이 있는 폴더에 쓸 수 없으면 자료 폴더에 둔다
            let t = p.appendingPathComponent(name)
            try? fm.createDirectory(at: p, withIntermediateDirectories: true)
            if fm.fileExists(atPath: t.path) { try? fm.removeItem(at: t) }
            if (try? fm.copyItem(at: fresh, to: t)) != nil, isOurs(t, version: v) { return t }
        }
        return nil
    }

    private func handOver(_ app: URL) -> Bool {
        run("/usr/bin/open", ["-n", app.path, "--args", "--cleanup", me.path]) == 0
    }
    func restart() -> Bool {
        lock.lock(); let r = ready; lock.unlock()
        guard let app = r else { return false }
        return handOver(app)
    }

    // 창을 열기 전에 부른다. 새 버전으로 넘겼으면 true
    func startup(_ args: [String]) -> Bool {
        let fm = FileManager.default
        if args.count >= 2, args[0] == "--cleanup" {      // 새 버전이 처음 켜질 때: 예전 앱을 휴지통으로
            try? fm.removeItem(at: pendingFile)
            let old = URL(fileURLWithPath: args[1])
            let name = old.lastPathComponent
            if name.hasPrefix("HoneyColoring"), name.hasSuffix(".app"), !args[1].contains("/AppTranslocation/"),
               old.standardizedFileURL.path != me.standardizedFileURL.path,
               NSDictionary(contentsOf: old.appendingPathComponent("Contents/Info.plist"))?["CFBundleIdentifier"] as? String == bundleID {
                DispatchQueue.global().asyncAfter(deadline: .now() + 3) { try? fm.trashItem(at: old, resultingItemURL: nil) }
            }
            return false
        }
        guard let d = try? Data(contentsOf: pendingFile), let o = try? JSONSerialization.jsonObject(with: d) as? [String: String],
              let v = o["version"], let path = o["path"] else { return false }
        let app = URL(fileURLWithPath: path)
        if Updater.older(appVersion, than: v), Updater.appNames(v).contains(app.lastPathComponent), app.path != me.path, isOurs(app, version: v) {
            return handOver(app)
        }
        try? fm.removeItem(at: pendingFile)
        return false
    }
}

/* ---------- 전체 사용 통계 ----------
   부모 설정에서 켰을 때만, 숫자만 올리는 공개 카운터에 "1 더하기"만 보낸다. 기기나 사람을 알아볼 정보는 보내지 않는다. */
final class Totals {
    static let base = "https://abacus.jasoncameron.dev", space = "issuuta-honey-coloring"
    static let keys: Set<String> = ["users", "opens", "prints", "searches"]
    private let lock = NSLock()
    private var vals: [String: Int] = [:], known = false, busy = false, at = Date.distantPast

    private func ask(_ action: String, _ key: String) -> Int? {
        guard let (code, body) = fetch("\(Totals.base)/\(action)/\(Totals.space)/\(key)") else { return nil }
        if code == 404 { return 0 }       // 아직 한 번도 세지 않은 숫자
        guard code == 200, let o = try? JSONSerialization.jsonObject(with: body) as? [String: Any] else { return nil }
        return o["value"] as? Int
    }
    func hit(_ key: String, _ n: Int) {
        guard Totals.keys.contains(key) else { return }
        for _ in 0..<min(5, max(1, n)) {
            if let v = ask("hit", key) { lock.lock(); vals[key] = v; known = true; lock.unlock() }
        }
    }
    func refresh() {
        lock.lock()
        if busy || Date().timeIntervalSince(at) < 60 { lock.unlock(); return }
        busy = true
        lock.unlock()
        var got: [String: Int]? = [:]
        for k in Totals.keys { if let v = ask("get", k) { got?[k] = v } else { got = nil; break } }
        lock.lock()
        if let g = got { for (k, v) in g { vals[k] = max(v, vals[k] ?? 0) }; known = true; at = Date() }
        busy = false
        lock.unlock()
    }
    func text(_ downloads: Int) -> String {
        lock.lock(); defer { lock.unlock() }
        var o: [String: Any] = ["downloads": downloads, "known": known]
        for k in Totals.keys { o[k] = vals[k] ?? 0 }
        return jsonText(o)
    }
}

/* ---------- 창 ---------- */
final class App: NSObject, NSApplicationDelegate, NSWindowDelegate, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandlerWithReply {
    var window: NSWindow!
    var web: WKWebView!
    let updater: Updater
    let totals = Totals()
    var printReply: ((String) -> Void)?
    var printPanel = false

    init(_ u: Updater) { updater = u }

    func applicationDidFinishLaunching(_ n: Notification) {
        makeMenu()
        let conf = WKWebViewConfiguration()
        let uc = WKUserContentController()
        for name in ["bridge", "inject"] {
            guard let u = Bundle.main.url(forResource: name, withExtension: "js"), let src = try? String(contentsOf: u, encoding: .utf8) else {
                fail(L("앱 파일이 빠져 있어요. 다시 받아 주세요.", "Some app files are missing. Please download the app again.")); return
            }
            uc.addUserScript(WKUserScript(source: src, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        }
        uc.addScriptMessageHandler(self, contentWorld: .page, name: "honey")
        conf.userContentController = uc
        conf.websiteDataStore = .default()
        // 맥에 깔린 사파리와 같은 엔진이라 그 버전을 알리고, 앱 이름을 덧붙인다
        let safari = Bundle(path: "/Applications/Safari.app")?.infoDictionary?["CFBundleShortVersionString"] as? String ?? "17.0"
        conf.applicationNameForUserAgent = "Version/\(safari) Safari/605.1.15 HoneyColoring/\(appVersion)"

        web = WKWebView(frame: NSRect(x: 0, y: 0, width: 1440, height: 900), configuration: conf)
        web.navigationDelegate = self
        web.uiDelegate = self
        window = NSWindow(contentRect: web.frame, styleMask: [.titled, .closable, .miniaturizable, .resizable], backing: .buffered, defer: false)
        window.title = appTitle
        window.appearance = NSAppearance(named: .aqua)
        window.isRestorable = false
        window.isReleasedWhenClosed = false
        window.tabbingMode = .disallowed
        window.contentMinSize = NSSize(width: 1000, height: 640)
        window.contentView = web
        window.delegate = self
        if let s = window.screen ?? NSScreen.main { window.setFrame(s.visibleFrame, display: true) }   // 큰 화면으로 시작
        window.makeKeyAndOrderFront(nil)
        window.makeFirstResponder(web)
        NSApp.activate(ignoringOtherApps: true)
        web.load(URLRequest(url: homeURL, timeoutInterval: 15))
        // 켤 때 한 번 새 버전을 확인하고, 있으면 뒤에서 받아 둔다
        DispatchQueue.global().asyncAfter(deadline: .now() + 3) { self.updater.check() }
        #if HCTEST
        startTest()
        #endif
    }
    func applicationShouldTerminateAfterLastWindowClosed(_ s: NSApplication) -> Bool { true }
    func applicationSupportsSecureRestorableState(_ a: NSApplication) -> Bool { true }

    func say(_ text: String) {
        let a = NSAlert(); a.messageText = appTitle; a.informativeText = text
        a.beginSheetModal(for: window, completionHandler: nil)
    }
    func fail(_ text: String) {
        let a = NSAlert(); a.alertStyle = .critical; a.messageText = appTitle; a.informativeText = text
        a.runModal(); NSApp.terminate(nil)
    }

    func makeMenu() {
        let bar = NSMenu(), name = L("허니 컬러링", "Honey Coloring")
        func add(_ title: String, _ items: [NSMenuItem]) {
            let top = NSMenuItem(), m = NSMenu(title: title)
            items.forEach { m.addItem($0) }
            top.submenu = m; bar.addItem(top)
        }
        func item(_ t: String, _ s: Selector, _ k: String, _ mods: NSEvent.ModifierFlags = .command, target: AnyObject? = nil) -> NSMenuItem {
            let i = NSMenuItem(title: t, action: s, keyEquivalent: k); i.keyEquivalentModifierMask = mods; i.target = target; return i
        }
        add(name, [
            item(L("\(name)에 관하여", "About \(name)"), #selector(NSApplication.orderFrontStandardAboutPanel(_:)), ""), .separator(),
            item(L("\(name) 가리기", "Hide \(name)"), #selector(NSApplication.hide(_:)), "h"),
            item(L("기타 가리기", "Hide Others"), #selector(NSApplication.hideOtherApplications(_:)), "h", [.command, .option]), .separator(),
            item(L("\(name) 종료", "Quit \(name)"), #selector(NSApplication.terminate(_:)), "q")])
        add(L("파일", "File"), [
            item(L("프린트하기", "Print"), #selector(printPicture(_:)), "p", target: self), .separator(),
            item(L("닫기", "Close"), #selector(NSWindow.performClose(_:)), "w")])
        add(L("편집", "Edit"), [       // 이 메뉴가 있어야 검색창에서 복사와 붙여넣기 단축키가 먹는다
            item(L("실행 취소", "Undo"), Selector(("undo:")), "z"), item(L("실행 복귀", "Redo"), Selector(("redo:")), "z", [.command, .shift]), .separator(),
            item(L("오려두기", "Cut"), #selector(NSText.cut(_:)), "x"), item(L("복사하기", "Copy"), #selector(NSText.copy(_:)), "c"),
            item(L("붙여넣기", "Paste"), #selector(NSText.paste(_:)), "v"), item(L("전체 선택", "Select All"), #selector(NSText.selectAll(_:)), "a")])
        add(L("윈도우", "Window"), [
            item(L("최소화", "Minimize"), #selector(NSWindow.performMiniaturize(_:)), "m"),
            item(L("확대/축소", "Zoom"), #selector(NSWindow.performZoom(_:)), ""),
            item(L("전체 화면 시작 또는 종료", "Toggle Full Screen"), #selector(NSWindow.toggleFullScreen(_:)), "f", [.command, .control])])
        NSApp.mainMenu = bar
        NSApp.windowsMenu = bar.items.last?.submenu
    }
    @objc func printPicture(_ s: Any?) {
        web.evaluateJavaScript("(function(){var v=document.querySelector('#cb-view.cb-open'),b=document.getElementById(v?'cb-print-btn':'cb-pprint');if(b&&!b.disabled)b.click()})()", completionHandler: nil)
    }

    /* 화면에서 온 부탁. 구글 쪽(우리 화면이 얹힌 쪽)에서 온 것만 받는다 */
    func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage, replyHandler reply: @escaping (Any?, String?) -> Void) {
        let host = m.frameInfo.securityOrigin.host
        guard m.frameInfo.isMainFrame, host == "google.com" || host.hasPrefix("www.google."), let a = m.body as? [Any], let name = a.first as? String else { reply(nil, "no"); return }
        switch name {
        case "cbPrintDialog":
            printPanel = (a[1] as? NSNumber)?.boolValue ?? false; reply(printPanel, nil)
        case "cbPrint":
            printPage(landscape: (a[1] as? NSNumber)?.boolValue ?? false) { reply($0, nil) }
        case "cbUpdateInfo": reply(updater.info(), nil)
        case "cbCheckUpdate": DispatchQueue.global().async { self.updater.check() }; reply(true, nil)
        case "cbRestart":
            let ok = updater.restart(); reply(ok, nil)
            if ok { DispatchQueue.main.asyncAfter(deadline: .now() + 0.3) { NSApp.terminate(nil) } }
        case "cbStat":
            let key = a[1] as? String ?? "", n = (a[2] as? NSNumber)?.intValue ?? 1
            DispatchQueue.global().async { self.totals.hit(key, n) }; reply(true, nil)
        case "cbTotals":
            DispatchQueue.global().async { self.totals.refresh() }; reply(totals.text(updater.downloads), nil)
        default: reply(nil, "no")
        }
    }

    /* 인쇄: 기본은 창 없이 기본 프린터로 바로, 부모 설정에서 켜면 프린터 고르는 창 */
    func printPage(landscape: Bool, _ reply: @escaping (String) -> Void) {
        if printReply != nil { reply("busy"); return }
        if NSPrinter.printerNames.isEmpty && !printPanel { reply("noprinter"); return }
        let pi = NSPrintInfo()
        pi.paperSize = NSSize(width: 210 / 25.4 * 72, height: 297 / 25.4 * 72)
        pi.orientation = landscape ? .landscape : .portrait
        pi.topMargin = 0; pi.bottomMargin = 0; pi.leftMargin = 0; pi.rightMargin = 0
        pi.horizontalPagination = .automatic; pi.verticalPagination = .automatic
        pi.isHorizontallyCentered = false; pi.isVerticallyCentered = false
        let op = web.printOperation(with: pi)
        op.jobTitle = "Honey Coloring"
        op.showsPrintPanel = printPanel
        op.showsProgressPanel = printPanel
        op.view?.frame = NSRect(origin: .zero, size: pi.paperSize)     // 이 크기를 주지 않으면 빈 종이가 나온다
        printReply = reply
        op.runModal(for: window, delegate: self, didRun: #selector(printed(_:success:contextInfo:)), contextInfo: nil)
    }
    @objc func printed(_ op: NSPrintOperation, success: Bool, contextInfo: UnsafeMutableRawPointer?) {
        let r = printReply; printReply = nil
        r?(success ? "ok" : (op.showsPrintPanel ? "cancel" : "error"))
    }

    /* 이동 */
    func webView(_ w: WKWebView, decidePolicyFor a: WKNavigationAction, decisionHandler d: @escaping (WKNavigationActionPolicy) -> Void) {
        let s = a.request.url?.scheme?.lowercased() ?? ""
        d(["https", "http", "about", "data", "blob"].contains(s) ? .allow : .cancel)
    }
    func webView(_ w: WKWebView, createWebViewWith c: WKWebViewConfiguration, for a: WKNavigationAction, windowFeatures f: WKWindowFeatures) -> WKWebView? {
        if a.request.url != nil { w.load(a.request) }      // 새 창 대신 이 창에서 연다
        return nil
    }
    // 인터넷이 없어도 앱에 든 도안은 쓸 수 있게 시작 화면을 직접 띄운다
    func webView(_ w: WKWebView, didFailProvisionalNavigation n: WKNavigation!, withError e: Error) {
        let x = e as NSError
        if x.domain == NSURLErrorDomain && x.code == NSURLErrorCancelled { return }
        if x.domain == "WebKitErrorDomain" { return }
        let failed = (x.userInfo[NSURLErrorFailingURLErrorKey] as? URL) ?? homeURL
        w.loadSimulatedRequest(URLRequest(url: homeURL), responseHTML: "<!doctype html><meta charset=\"utf-8\"><title>Honey Coloring</title><body></body>")
        if failed.path != homeURL.path { say(L("인터넷에 연결되지 않아 그림을 찾지 못했어요. 앱에 든 도안은 그대로 쓸 수 있어요.", "You're offline, so pictures can't be searched. The built-in drawings still work.")) }
    }
    func webViewWebContentProcessDidTerminate(_ w: WKWebView) { w.reload() }

    #if HCTEST
    /* 시험용으로 만들 때만 들어간다: 폴더에 놓인 cmd-N.js를 차례로 실행하고 out-N.txt를 쓴다 */
    func startTest() {
        guard let dir = testEnv["HC_DIR"] else { return }
        var n = 1, working = false
        Timer.scheduledTimer(withTimeInterval: 0.1, repeats: true) { _ in
            let f = "\(dir)/cmd-\(n).js"
            if working { return }
            guard let src = try? String(contentsOfFile: f, encoding: .utf8) else { return }
            working = true
            let done: (String) -> Void = { r in try? r.write(toFile: "\(dir)/out-\(n).txt", atomically: true, encoding: .utf8); n += 1; working = false }
            let first = src.split(separator: "\n", maxSplits: 1).first.map(String.init) ?? ""
            if first.hasPrefix("!snap ") {
                self.web.takeSnapshot(with: nil) { img, e in
                    if let t = img?.tiffRepresentation, let r = NSBitmapImageRep(data: t), let p = r.representation(using: .png, properties: [:]) {
                        try? p.write(to: URL(fileURLWithPath: String(first.dropFirst(6)))); done("ok \(r.pixelsWide)x\(r.pixelsHigh)")
                    } else { done("ERR \(String(describing: e))") }
                }
            } else if first.hasPrefix("!page ") {      // !page <주소> 다음 줄부터 HTML
                let html = src.split(separator: "\n", maxSplits: 1).last.map(String.init) ?? ""
                self.web.loadSimulatedRequest(URLRequest(url: URL(string: String(first.dropFirst(6)))!), responseHTML: html); done("ok")
            } else if first == "!sheet" { done(self.window.attachedSheet == nil ? "none" : "open")
            } else {
                self.web.callAsyncJavaScript(src, arguments: [:], in: nil, in: .page) { r in
                    switch r {
                    case .success(let v): done(jsonText(["v": v ?? NSNull()]))
                    case .failure(let e): done("ERR \(e)")
                    }
                }
            }
        }
    }
    #endif
}

let updater = Updater()
var launchArgs = Array(CommandLine.arguments.dropFirst())
if updater.startup(launchArgs) { exit(0) }
let app = NSApplication.shared
app.setActivationPolicy(.regular)
let delegate = App(updater)
app.delegate = delegate
app.run()
