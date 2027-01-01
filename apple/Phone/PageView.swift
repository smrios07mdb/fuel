import FuelCore
import SwiftUI
import WebKit

/// The mTOR page, the same `index.html` and `page/` as the web app, with its data kept in files on the phone.
struct PageView: UIViewRepresentable {
    /// One tap on a widget. A second tap on the same widget is another one.
    struct Tap: Equatable {
        let link: WidgetFace.Link
        private let id = UUID()

        init(link: WidgetFace.Link) { self.link = link }
    }

    var tap: Tap?

    func makeCoordinator() -> Page { Page() }

    func makeUIView(context: Context) -> WKWebView {
        let configuration = WKWebViewConfiguration()
        configuration.setURLSchemeHandler(PageFiles(), forURLScheme: PageFiles.scheme)
        guard let file = Bundle.main.url(forResource: "bridge", withExtension: "js"),
            let bridge = try? String(contentsOf: file, encoding: .utf8)
        else {
            // Without it the page would keep its data in the web view, where the watch cannot reach it.
            fatalError("bridge.js is missing from the app")
        }
        configuration.userContentController.addUserScript(
            WKUserScript(source: bridge, injectionTime: .atDocumentStart, forMainFrameOnly: true))

        configuration.userContentController.addUserScript(
            WKUserScript(source: Self.version, injectionTime: .atDocumentStart, forMainFrameOnly: true))

        let view = WKWebView(frame: .zero, configuration: configuration)
        view.uiDelegate = context.coordinator
        view.navigationDelegate = context.coordinator
        view.isOpaque = false
        view.backgroundColor = .clear
        // The page leaves room for the home indicator itself.
        view.scrollView.contentInsetAdjustmentBehavior = .never
        #if DEBUG
            view.isInspectable = true
        #endif
        context.coordinator.show(view)
        view.load(URLRequest(url: PageFiles.start))
        return view
    }

    /// Tells the page which build this is, and for one from TestFlight the last day it works. Settings shows both.
    private static var version: String {
        let info = Bundle.main.infoDictionary
        var app = [
            "version": info?["CFBundleShortVersionString"] as? String ?? "",
            "build": info?["CFBundleVersion"] as? String ?? "",
        ]
        if let life = BuildLife(built: info?["FuelBuiltAt"] as? String) {
            app["until"] = life.until
            app["warnFrom"] = life.warnFrom
        }
        // The Shortcuts action with its notice (LogReadiness.swift), for its steps in Settings.
        if #available(iOS 26.0, *) { app["doubleTap"] = "yes" }
        guard let data = try? JSONEncoder().encode(app) else { return "" }
        return "window.fuelApp=\(String(decoding: data, as: UTF8.self))"
    }

    func updateUIView(_ view: WKWebView, context: Context) { context.coordinator.follow(tap) }
}

/// Answers the page's calls and keeps the web view on the page.
final class Page: NSObject, WKUIDelegate, WKNavigationDelegate {
    private let folder = URL.applicationSupportDirectory.appending(path: "Fuel")
    private lazy var store = FileStore(folder: folder)
    private let link = PhoneLink.shared
    private let health = BodyReads.shared
    private let written = HealthStore()
    private lazy var cloud = CloudDrive(folder: folder)
    /// The write under way. The next one waits for it, so the list of what was written has one writer.
    private var writing: Task<Void, Never>?
    private weak var view: WKWebView?
    private var followed: PageView.Tap?
    /// What a widget asked for while the page was still opening.
    private var wanted: WidgetFace.Link?
    private var opened = false

    /// A call from the page that is not about its files.
    private struct Call: Decodable {
        let fuel: String
        let on: Bool?
        let ids: [String]?
        let pack: String?
        /// Whether the watch may show Sleep, Ready and Load.
        let scores: Bool?
        let since: String?
        let write: HealthWrite.Request?
        let day: String?
        /// The backup file, for the day's copy in iCloud Drive.
        let text: String?
        /// How far back the week view of Body goes.
        let span: String?
        /// Which health reading a page behind a tile is about.
        let id: String?
        /// Which workout of the day a page is about: when it began, in milliseconds, and its name in Health.
        let start: Double?
        let name: String?
        /// A Whoop Age, for the level of body age.
        let age: Double?
    }

    private struct LastRead: Encodable {
        var ok = true
        let read: BodyStore.Progress?
    }

    private struct AppleSaved: Encodable {
        var ok = true
        let saved: AppleScores.Summary
    }

    private struct LastCopy: Encodable {
        var ok = true
        let uploaded: String?
    }

    private struct Entries: Encodable {
        var ok = true
        let entries: [String]
    }

    /// An entry from the watch that arrives while the page is open is added at once.
    func show(_ view: WKWebView) {
        self.view = view
        NotificationCenter.default.addObserver(
            self, selector: #selector(entryArrived), name: PhoneLink.arrived, object: nil)
        NotificationCenter.default.addObserver(self, selector: #selector(bodyRead), name: BodyReads.read, object: nil)
        NotificationCenter.default.addObserver(self, selector: #selector(bodyRead), name: PhoneLink.noted, object: nil)
        NotificationCenter.default.addObserver(
            self, selector: #selector(leaving), name: UIApplication.didEnterBackgroundNotification, object: nil)
    }

    /// Goes to the tab a tapped widget is about, at once or when the page has opened.
    func follow(_ tap: PageView.Tap?) {
        guard let tap, tap != followed else { return }
        followed = tap
        wanted = tap.link
        goToWanted()
    }

    private func goToWanted() {
        guard opened, let link = wanted else { return }
        wanted = nil
        view?.evaluateJavaScript("window.fuelOpen && window.fuelOpen('\(link.rawValue)')")
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        opened = true
        goToWanted()
    }

    @objc private func entryArrived() {
        view?.evaluateJavaScript("window.fuelArrived && window.fuelArrived()")
    }

    /// The page sends the day's copy for iCloud Drive as mTOR leaves the screen. The app is held until the page has
    /// had its turn: iOS may else stop it first.
    @objc private func leaving() {
        let hold = CloudDrive.Hold()
        view?.evaluateJavaScript("window.fuelClosing && window.fuelClosing()") { _, _ in hold.end() }
    }

    private func answer(_ call: Call) -> String? {
        switch call.fuel {
        case "waiting":
            link.takeApple()
            guard let entries = try? link.inbox.waiting(),
                let reply = try? JSONEncoder().encode(Entries(entries: entries))
            else { return #"{"ok":false}"# }
            return String(decoding: reply, as: UTF8.self)
        case "added":
            guard let ids = call.ids, (try? link.inbox.remove(Set(ids))) != nil else { return #"{"ok":false}"# }
            return #"{"ok":true}"#
        case "pack":
            guard let pack = call.pack else { return #"{"ok":false}"# }
            link.send(Data(pack.utf8), scores: call.scores ?? false)
            return #"{"ok":true}"#
        case "erased":
            link.erased()
            return #"{"ok":true}"#
        case "health":
            guard let since = call.since else { return #"{"ok":false}"# }
            readHealth(since: since)
            return #"{"ok":true}"#
        case "healthKinds":
            guard let since = call.since else { return #"{"ok":false}"# }
            Task { await tell("fuelHealthKinds", await health.kinds(since: since)) }
            return #"{"ok":true}"#
        case "healthLast":
            guard let reply = try? JSONEncoder().encode(LastRead(read: health.progress())) else {
                return #"{"ok":false}"#
            }
            return String(decoding: reply, as: UTF8.self)
        case "scores":
            readScores()
            return #"{"ok":true}"#
        case "body":
            guard let day = call.day else { return #"{"ok":false}"# }
            readBodyDay(day)
            return #"{"ok":true}"#
        case "bodyWeek":
            guard let span = call.span else { return #"{"ok":false}"# }
            readBodyWeek(span)
            return #"{"ok":true}"#
        case "bodyReading":
            guard let id = call.id, let day = call.day else { return #"{"ok":false}"# }
            readBodyReading(id, day: day)
            return #"{"ok":true}"#
        case "bodyMoved":
            guard let id = call.id, let day = call.day else { return #"{"ok":false}"# }
            readBodyMoved(id, day: day)
            return #"{"ok":true}"#
        case "bodyLoad":
            guard let day = call.day else { return #"{"ok":false}"# }
            readBodyLoad(day)
            return #"{"ok":true}"#
        case "bodyWorkout":
            guard let day = call.day, let start = call.start, let name = call.name else { return #"{"ok":false}"# }
            readBodyWorkout(day, start: start, name: name)
            return #"{"ok":true}"#
        case "bodySleep":
            guard let day = call.day else { return #"{"ok":false}"# }
            readBodySleep(day)
            return #"{"ok":true}"#
        case "bodyAge":
            readBodyAge()
            return #"{"ok":true}"#
        case "bodyBirth":
            readBirthDate()
            return #"{"ok":true}"#
        case "bodyAgeLevel":
            guard let age = call.age, let day = call.day else { return #"{"ok":false}"# }
            readBodyAgeLevel(age, day: day)
            return #"{"ok":true}"#
        case "appleScores":
            guard let summary = try? link.apple.summary(), let reply = try? JSONEncoder().encode(AppleSaved(saved: summary))
            else { return #"{"ok":false}"# }
            return String(decoding: reply, as: UTF8.self)
        case "appleShare":
            shareApple()
            return #"{"ok":true}"#
        case "healthWrite":
            guard let write = call.write else { return #"{"ok":false}"# }
            writeHealth(write)
            return #"{"ok":true}"#
        case "cloudLast":
            guard let reply = try? JSONEncoder().encode(LastCopy(uploaded: cloud.lastUploaded())) else {
                return #"{"ok":false}"#
            }
            return String(decoding: reply, as: UTF8.self)
        case "cloudCheck":
            Task { await tell("fuelCloudStatus", await cloud.status()) }
            return #"{"ok":true}"#
        case "cloudCopy":
            guard let text = call.text, let day = call.day else { return #"{"ok":false}"# }
            Task { await tell("fuelCloudStatus", await cloud.copy(text, day: day)) }
            return #"{"ok":true}"#
        default:
            return nil
        }
    }

    /// A read takes a while, so the page does not wait for it: it is told when it is done.
    private func readHealth(since: String) {
        Task {
            let reply = await health.page(since: since)
            await tell("fuelHealthRead", reply)
            // After the page has its answer: the first one goes through years of readings.
            if reply.ok { health.update() }
        }
    }

    /// Also after a read in the background, if the page is still open behind it, and when the watch's live ATP arrives.
    @objc private func bodyRead() {
        Task { await tell("fuelScoresChanged", true) }
    }

    /// The last 30 days of Sleep, Ready and Load, worked out from the files on the phone and kept nowhere.
    private func readScores() {
        Task {
            let folder = folder
            let reply = await Task.detached {
                (try? BodyScores.reply(folder: folder, calendar: HealthDays.calendar())) ?? .failed
            }.value
            await tell("fuelScores", reply)
        }
    }

    /// One day of Today.
    private func readBodyDay(_ day: String) {
        Task {
            let folder = folder
            let reply = await Task.detached {
                (try? BodyScreen.asked(folder: folder, day: day, calendar: HealthDays.calendar())) ?? .failed(day)
            }.value
            // Asked only now: a read can have begun or ended meanwhile.
            await tell("fuelBody", reply.shown(while: health.waits, folder: folder, calendar: HealthDays.calendar()))
        }
    }

    /// Past midnight the page is still on the day before until the new night is in, so all behind Today goes by that time.
    private nonisolated static func clock(_ folder: URL) -> (now: Date, calendar: Calendar) {
        let calendar = HealthDays.calendar()
        return (LongDay.now(folder: folder, calendar: calendar), calendar)
    }

    /// One health reading of a day, over a week, a month and 6 months.
    private func readBodyReading(_ id: String, day: String) {
        Task {
            let folder = folder
            let reply = await Task.detached {
                let (now, calendar) = Self.clock(folder)
                return (try? BodyReading.reply(folder: folder, id: id, day: day, now: now, calendar: calendar))
                    ?? .failed(id, day)
            }.value
            await tell("fuelBodyReading", reply)
        }
    }

    /// What moved one health reading of a day, or its Sleep.
    private func readBodyMoved(_ id: String, day: String) {
        Task {
            let folder = folder
            let reply = await Task.detached {
                let (now, calendar) = Self.clock(folder)
                return (try? BodyMoved.reply(folder: folder, id: id, day: day, now: now, calendar: calendar))
                    ?? .failed(id, day)
            }.value
            await tell("fuelBodyMoved", reply)
        }
    }

    /// The page behind the Load heart.
    private func readBodyLoad(_ day: String) {
        Task {
            let folder = folder
            let reply = await Task.detached {
                let (now, calendar) = Self.clock(folder)
                return (try? BodyLoad.reply(folder: folder, day: day, now: now, calendar: calendar)) ?? .failed(day)
            }.value
            await tell("fuelBodyLoad", reply)
        }
    }

    /// One walk or workout of a day, and the earlier ones of its name.
    private func readBodyWorkout(_ day: String, start: Double, name: String) {
        Task {
            let folder = folder
            let apple = await BodyReads.shared.zones(start: start, name: name)
            let reply = await Task.detached {
                let (now, calendar) = Self.clock(folder)
                return (try? BodyWorkout.reply(
                    folder: folder, day: day, start: start, name: name, apple: apple, now: now, calendar: calendar))
                    ?? .failed(day, start, name)
            }.value
            await tell("fuelBodyWorkout", reply)
        }
    }

    /// The Sleep page of a day.
    private func readBodySleep(_ day: String) {
        Task {
            let folder = folder
            let reply = await Task.detached {
                let (now, calendar) = Self.clock(folder)
                return (try? BodySleep.reply(folder: folder, day: day, now: now, calendar: calendar)) ?? .failed(day)
            }.value
            await tell("fuelBodySleep", reply)
        }
    }

    /// Body age of this week.
    private func readBodyAge() {
        Task {
            let folder = folder
            let reply = await Task.detached {
                (try? BodyAge.reply(folder: folder, calendar: HealthDays.calendar())) ?? .failed
            }.value
            await tell("fuelBodyAge", reply)
        }
    }

    /// Asks for the birth date, then answers with body age, which says whether there is one now.
    private func readBirthDate() {
        Task {
            await health.askBirthDate()
            readBodyAge()
        }
    }

    /// The level that gives this Whoop Age. The page saves it.
    private func readBodyAgeLevel(_ age: Double, day: String) {
        Task {
            let folder = folder
            let reply = await Task.detached {
                (try? BodyAge.level(folder: folder, whoopAge: age, day: day, calendar: HealthDays.calendar())) ?? .failed
            }.value
            await tell("fuelBodyAgeLevel", reply)
        }
    }

    /// The week view behind Today, over a week, a month or 6 months.
    private func readBodyWeek(_ span: String) {
        Task {
            let folder = folder
            let reply = await Task.detached {
                let (now, calendar) = Self.clock(folder)
                return (try? BodyWeek.reply(folder: folder, span: span, now: now, calendar: calendar)) ?? .failed(span)
            }.value
            await tell("fuelBodyWeek", reply)
        }
    }

    /// Makes the file with Apple's scores and the readings beside them, and opens the share sheet. The file is deleted
    /// once that closes. The page hears true when the sheet is open.
    private func shareApple() {
        Task {
            let folder = folder
            let place = FileManager.default.temporaryDirectory.appending(path: "Share")
            let file = await Task.detached { () -> URL? in
                // Also one that a stopped app left.
                try? FileManager.default.removeItem(at: place)
                guard let data = try? AppleShare.make(folder: folder, calendar: HealthDays.calendar())?.data() else {
                    return nil
                }
                let file = place.appending(path: AppleShare.name())
                do {
                    try FileManager.default.createDirectory(at: place, withIntermediateDirectories: true)
                    try data.write(to: file, options: [.atomic, .completeFileProtectionUnlessOpen])
                } catch { return nil }
                return file
            }.value
            var top = view?.window?.rootViewController
            while let next = top?.presentedViewController { top = next }
            // A second tap while a sheet is open does not open another.
            guard let file, let top, !(top is UIActivityViewController) else {
                try? FileManager.default.removeItem(at: place)
                return await tell("fuelAppleShared", false)
            }
            let sheet = UIActivityViewController(activityItems: [file], applicationActivities: nil)
            sheet.completionWithItemsHandler = { _, _, _, _ in try? FileManager.default.removeItem(at: place) }
            top.present(sheet, animated: true)
            await tell("fuelAppleShared", true)
        }
    }

    /// A save in mTOR is done before this starts, and nothing here can undo it.
    private func writeHealth(_ request: HealthWrite.Request) {
        let before = writing
        writing = Task {
            await before?.value
            await tell("fuelHealthWritten", await HealthWrite.run(request, folder: folder, health: written))
        }
    }

    private func tell(_ function: String, _ reply: some Encodable) async {
        guard let data = try? JSONEncoder().encode(reply) else { return }
        _ = try? await view?.callAsyncJavaScript(
            "window.\(function) && window.\(function)(reply)",
            arguments: ["reply": String(decoding: data, as: UTF8.self)], contentWorld: .page)
    }

    // The page's one way to wait for an answer is window.prompt: see bridge.js. Nothing is shown.
    func webView(
        _ webView: WKWebView, runJavaScriptTextInputPanelWithPrompt prompt: String, defaultText: String?,
        initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping @MainActor @Sendable (String?) -> Void
    ) {
        guard frame.securityOrigin.protocol == PageFiles.scheme else { return completionHandler(nil) }
        if let call = try? JSONDecoder().decode(Call.self, from: Data(prompt.utf8)) {
            if call.fuel == "awake" {
                UIApplication.shared.isIdleTimerDisabled = call.on ?? false
                return completionHandler(nil)
            }
            if let reply = answer(call) { return completionHandler(reply) }
        }
        completionHandler(store.answer(prompt))
    }

    // A link out, such as the USDA key sign-up, opens in Safari: the app has no back button.
    func webView(
        _ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
        decisionHandler: @escaping @MainActor @Sendable (WKNavigationActionPolicy) -> Void
    ) {
        guard let url = action.request.url else { return decisionHandler(.cancel) }
        if url.scheme == PageFiles.scheme { return decisionHandler(.allow) }
        // Settings has a link that starts a new shortcut.
        if ["https", "http", "shortcuts"].contains(url.scheme) { UIApplication.shared.open(url) }
        decisionHandler(.cancel)
    }

    // iOS may end the web view's process to free memory. The data is in the file, so open it again.
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        UIApplication.shared.isIdleTimerDisabled = false
        opened = false
        webView.load(URLRequest(url: PageFiles.start))
    }
}
