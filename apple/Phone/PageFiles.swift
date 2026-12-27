import Foundation
import WebKit

/// Serves the page, its styles, scripts and fonts from inside the app, at `fuel://app/`. A fixed address of
/// its own gives the page a secure context, so sharing and the clipboard work, and keeps
/// its snapshots from one open to the next.
final class PageFiles: NSObject, WKURLSchemeHandler {
    static let scheme = "fuel"
    static let start = URL(string: "fuel://app/")!

    func webView(_ webView: WKWebView, start task: any WKURLSchemeTask) {
        guard let url = task.request.url, let file = Self.file(for: url), let data = try? Data(contentsOf: file.url)
        else {
            task.didFailWithError(URLError(.fileDoesNotExist))
            return
        }
        let response = HTTPURLResponse(
            url: url, statusCode: 200, httpVersion: "HTTP/1.1",
            headerFields: ["Content-Type": file.type, "Content-Length": String(data.count)])!
        task.didReceive(response)
        task.didReceive(data)
        task.didFinish()
    }

    func webView(_ webView: WKWebView, stop task: any WKURLSchemeTask) {}

    /// Only the page, what is in `page/`, and its fonts.
    private static func file(for url: URL) -> (url: URL, type: String)? {
        guard let root = Bundle.main.resourceURL else { return nil }
        let parts = url.path.split(separator: "/").map(String.init)
        if parts.isEmpty || parts == ["index.html"] {
            return (root.appending(path: "index.html"), "text/html; charset=utf-8")
        }
        if parts.count == 2, parts[0] == "page" {
            let types = ["css": "text/css; charset=utf-8", "js": "text/javascript; charset=utf-8"]
            guard let type = types[(parts[1] as NSString).pathExtension] else { return nil }
            return (root.appending(path: "page").appending(path: parts[1]), type)
        }
        if parts.count == 2, parts[0] == "fonts", parts[1].hasSuffix(".woff2") {
            return (root.appending(path: "fonts").appending(path: parts[1]), "font/woff2")
        }
        return nil
    }
}
