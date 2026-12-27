// See run.sh. The made-up phone has no files yet, so the page starts empty.
import AppKit
import WebKit

final class Phone: NSObject, WKUIDelegate {
    var calls: [String] = []

    // The page's one way to call the app: see bridge.js and PageView.swift.
    func webView(
        _ webView: WKWebView, runJavaScriptTextInputPanelWithPrompt prompt: String, defaultText: String?,
        initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping @MainActor @Sendable (String?) -> Void
    ) {
        let call = try? JSONSerialization.jsonObject(with: Data(prompt.utf8)) as? [String: Any]
        let name = call?["fuel"] as? String ?? ""
        calls.append(name)
        completionHandler(name == "waiting" ? #"{"ok":true,"entries":[]}"# : #"{"ok":true}"#)
    }
}

/// Runs before the page: notes what the policy stops, and any error.
let notes = """
    window.stopped=[];window.failed=[];
    document.addEventListener('securitypolicyviolation',e=>stopped.push(e.effectiveDirective+' '+e.blockedURI));
    window.addEventListener('error',e=>failed.push(e.message));
    window.addEventListener('unhandledrejection',e=>failed.push(String(e.reason)));
    """

@MainActor func check() async throws -> Bool {
    let configuration = WKWebViewConfiguration()
    configuration.websiteDataStore = .nonPersistent()
    configuration.setURLSchemeHandler(PageFiles(), forURLScheme: PageFiles.scheme)
    // Cuts off every outside request. The policy is checked before this, so it still tells what it stops.
    let cut = #"[{"trigger":{"url-filter":"^https?:"},"action":{"type":"block"}}]"#
    let folder = Bundle.main.resourceURL!
    let store = WKContentRuleListStore(url: folder.appending(path: "rules"))!
    let rules = try await store.compileContentRuleList(forIdentifier: "cut", encodedContentRuleList: cut)!
    configuration.userContentController.add(rules)
    for source in [notes, try String(contentsOf: folder.appending(path: "bridge.js"), encoding: .utf8)] {
        configuration.userContentController.addUserScript(
            WKUserScript(source: source, injectionTime: .atDocumentStart, forMainFrameOnly: true))
    }
    let phone = Phone()
    let view = WKWebView(frame: CGRect(x: 0, y: 0, width: 390, height: 844), configuration: configuration)
    view.uiDelegate = phone
    view.load(URLRequest(url: PageFiles.start))

    func run(_ script: String) async throws -> String {
        try await view.callAsyncJavaScript(script, contentWorld: .page) as? String ?? "no answer"
    }
    var passed = true
    func expect(_ name: String, _ got: String, _ wanted: String) {
        passed = passed && got == wanted
        print(got == wanted ? "ok      \(name)" : "FAILED  \(name): got \(got), wanted \(wanted)")
    }

    for _ in 0..<100 where try await run("return String(document.querySelector('#app h1')?.textContent==='Today')") != "true" {
        try await Task.sleep(for: .milliseconds(100))
    }
    expect("the page is at its address", try await run("return location.href"), "fuel://app/")
    expect("the page's script drew Today", try await run("return String(document.querySelector('#app h1')?.textContent==='Today')"), "true")
    expect("the page read its file through the bridge", String(phone.calls.contains("get")), "true")
    expect("the page's styles apply", try await run("return getComputedStyle(document.body).margin"), "0px")
    expect(
        "every font loads",
        try await run(
            """
            const faces=[...document.fonts];
            await Promise.allSettled(faces.map(f=>f.load()));
            return faces.length+' '+[...new Set(faces.map(f=>f.status))];
            """), "4 loaded")
    // As PageView.swift sends an answer to the page.
    expect("an answer from the app reaches the page", try await run("return typeof window.fuelScores"), "function")
    // The cut stops the request itself. The policy must not.
    let search = """
        openPicker('lib',null,'usda');ctx.pick.q='salmon';
        await usdaSearch();return ctx.pick.msg;
        """
    expect("a food search is sent", try await run(search), "Could not reach USDA. Check your connection.")
    let seen = "await new Promise(r=>setTimeout(r,500));return stopped.splice(0).concat(failed.splice(0)).join(', ')"
    expect("the policy stopped nothing, and there is no error", try await run(seen), "")

    let other = "https://made-up.example.test"
    for (name, act, wanted) in [
        ("a request to another address", "fetch('\(other)/').catch(()=>{})", "connect-src \(other)/"),
        ("an image from another address", "new Image().src='\(other)/a.png'", "img-src \(other)/a.png"),
        (
            "a script inside a tag",
            "document.body.insertAdjacentHTML('beforeend','<i id=\"m\" onclick=\"failed.push(1)\"></i>');document.querySelector('#m').click()",
            "script-src-attr inline"
        ),
        (
            "another base address",
            "document.head.append(Object.assign(document.createElement('base'),{href:'\(other)/'}))",
            "base-uri \(other)/"
        ),
    ] {
        _ = try await run(act)
        expect("the policy stops \(name)", try await run(seen), wanted)
    }
    return passed
}

NSApplication.shared.setActivationPolicy(.prohibited)
Task { @MainActor in
    do { exit(try await check() ? 0 : 1) } catch {
        print("FAILED  \(error)")
        exit(1)
    }
}
DispatchQueue.main.asyncAfter(deadline: .now() + 90) {
    print("FAILED  no answer after 90 seconds")
    exit(1)
}
NSApplication.shared.run()
