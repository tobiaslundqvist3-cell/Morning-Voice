import Foundation
import SwiftUI
import Capacitor
import AppIntents
#if canImport(AlarmKit)
import AlarmKit
#endif

/// Wake-up alarm for the web app (Capacitor.Plugins.WakeAlarm).
/// iOS 26+ uses AlarmKit: a real alarm that rings through silent mode and Focus, with a
/// "Start routine" button that opens the app. Older iOS versions report supported: false.
/// Written without a Mac: the first Xcode build may need small API-name fixes (see docs/launch.md).
@objc(WakeAlarmPlugin)
public class WakeAlarmPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "WakeAlarmPlugin"
    public let jsName = "WakeAlarm"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "status", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "set", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "off", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "stop", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "snooze", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "test", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "consumeLaunch", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "openExactSettings", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "openFullScreenSettings", returnType: CAPPluginReturnPromise)
    ]

    static let launchKey = "mv.wake.launch"
    static let launchNote = Notification.Name("mv.wake.launch")
    private let d = UserDefaults.standard

    override public func load() {
        NotificationCenter.default.addObserver(forName: WakeAlarmPlugin.launchNote, object: nil, queue: .main) { [weak self] _ in
            self?.notifyListeners("wake", data: ["kind": "start"], retainUntilConsumed: true)
        }
    }

    private var supported: Bool {
        if #available(iOS 26.0, *) { return true }
        return false
    }

    private func state(_ extra: [String: Any] = [:]) -> [String: Any] {
        var o: [String: Any] = [
            "supported": supported, "snooze": false,
            "on": d.bool(forKey: "mv.wake.on"),
            "hour": d.object(forKey: "mv.wake.hour") as? Int ?? 7,
            "minute": d.object(forKey: "mv.wake.minute") as? Int ?? 0,
            "days": d.object(forKey: "mv.wake.days") as? Int ?? 127,
            "canExact": true, "canFullScreen": true, "notifications": true
        ]
        #if canImport(AlarmKit)
        if #available(iOS 26.0, *) {
            o["authorized"] = AlarmManager.shared.authorizationState == .authorized
            o["denied"] = AlarmManager.shared.authorizationState == .denied
        }
        #endif
        extra.forEach { o[$0.key] = $0.value }
        return o
    }

    @objc func status(_ call: CAPPluginCall) { call.resolve(state()) }

    @objc func set(_ call: CAPPluginCall) {
        let h = call.getInt("hour") ?? 7, m = call.getInt("minute") ?? 0, days = call.getInt("days") ?? 127
        #if canImport(AlarmKit)
        if #available(iOS 26.0, *) {
            Task {
                do {
                    try await WakeAlarmKit.schedule(hour: h, minute: m, days: days == 0 ? 127 : days)
                    self.d.set(true, forKey: "mv.wake.on"); self.d.set(h, forKey: "mv.wake.hour")
                    self.d.set(m, forKey: "mv.wake.minute"); self.d.set(days, forKey: "mv.wake.days")
                    call.resolve(self.state())
                } catch {
                    call.resolve(self.state(["error": "\(error.localizedDescription)"]))
                }
            }
            return
        }
        #endif
        call.resolve(state(["error": "unsupported"]))
    }

    @objc func off(_ call: CAPPluginCall) {
        #if canImport(AlarmKit)
        if #available(iOS 26.0, *) { WakeAlarmKit.cancelAll() }
        #endif
        d.set(false, forKey: "mv.wake.on")
        call.resolve(state())
    }

    /// The system alarm screen already stops the sound; nothing to do here.
    @objc func stop(_ call: CAPPluginCall) { call.resolve() }
    @objc func snooze(_ call: CAPPluginCall) { call.resolve(state()) }
    @objc func test(_ call: CAPPluginCall) { call.resolve(state(["ok": false])) }

    @objc func consumeLaunch(_ call: CAPPluginCall) {
        let k = d.string(forKey: WakeAlarmPlugin.launchKey)
        d.removeObject(forKey: WakeAlarmPlugin.launchKey)
        call.resolve(["kind": k as Any])
    }

    @objc func openExactSettings(_ call: CAPPluginCall) { openSettings(); call.resolve() }
    @objc func openFullScreenSettings(_ call: CAPPluginCall) { openSettings(); call.resolve() }
    private func openSettings() {
        DispatchQueue.main.async {
            if let u = URL(string: UIApplication.openSettingsURLString) { UIApplication.shared.open(u) }
        }
    }
}

#if canImport(AlarmKit)
@available(iOS 26.0, *)
struct WakeMetadata: AlarmMetadata {}

@available(iOS 26.0, *)
enum WakeAlarmKit {
    static let idsKey = "mv.wake.ids"

    static func schedule(hour: Int, minute: Int, days: Int) async throws {
        let m = AlarmManager.shared
        if m.authorizationState != .authorized {
            let s = try await m.requestAuthorization()
            guard s == .authorized else { throw NSError(domain: "WakeAlarm", code: 1, userInfo: [NSLocalizedDescriptionKey: "denied"]) }
        }
        cancelAll()
        let all: [Locale.Weekday] = [.monday, .tuesday, .wednesday, .thursday, .friday, .saturday, .sunday]
        let weekdays = all.enumerated().filter { days & (1 << $0.offset) != 0 }.map { $0.element }
        let time = Alarm.Schedule.Relative.Time(hour: hour, minute: minute)
        let schedule = Alarm.Schedule.relative(.init(time: time, repeats: .weekly(weekdays)))
        let stop = AlarmButton(text: "Stop", textColor: .white, systemImageName: "stop.circle")
        let start = AlarmButton(text: "Start routine", textColor: .white, systemImageName: "sun.max")
        let alert = AlarmPresentation.Alert(title: "Good morning", stopButton: stop, secondaryButton: start, secondaryButtonBehavior: .custom)
        let attributes = AlarmAttributes<WakeMetadata>(presentation: AlarmPresentation(alert: alert), tintColor: Color(red: 0.91, green: 0.45, blue: 0.10))
        let id = UUID()
        let config = AlarmManager.AlarmConfiguration<WakeMetadata>.alarm(
            schedule: schedule, attributes: attributes,
            secondaryIntent: OpenWakeIntent(alarmID: id.uuidString),
            sound: .named("sunrise.caf"))
        _ = try await m.schedule(id: id, configuration: config)
        UserDefaults.standard.set([id.uuidString], forKey: idsKey)
    }

    static func cancelAll() {
        let ids = UserDefaults.standard.stringArray(forKey: idsKey) ?? []
        for s in ids { if let id = UUID(uuidString: s) { try? AlarmManager.shared.cancel(id: id) } }
        UserDefaults.standard.removeObject(forKey: idsKey)
    }
}

/// The alarm's "Start routine" button: opens Morning Voice on the wake-up screen.
@available(iOS 26.0, *)
struct OpenWakeIntent: LiveActivityIntent {
    static var title: LocalizedStringResource = "Start routine"
    static var openAppWhenRun = true
    @Parameter(title: "alarmID") var alarmID: String
    init(alarmID: String) { self.alarmID = alarmID }
    init() { self.alarmID = "" }
    func perform() async throws -> some IntentResult {
        UserDefaults.standard.set("start", forKey: WakeAlarmPlugin.launchKey)
        await MainActor.run { NotificationCenter.default.post(name: WakeAlarmPlugin.launchNote, object: nil) }
        return .result()
    }
}
#endif

/// Bridge view controller that also registers the app's own plugins.
class MVBridgeViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(WakeAlarmPlugin())
    }
}
