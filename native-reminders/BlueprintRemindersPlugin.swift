import Capacitor
import UIKit
import UserNotifications

final class BlueprintReminderNotifications: NSObject, UNUserNotificationCenterDelegate {
    static let shared = BlueprintReminderNotifications()
    static let tapAvailable = Notification.Name("BlueprintReminderTapAvailable")
    static let prefix = "blueprint.reminder."
    private let pendingKey = "blueprint.reminder.pendingTap"

    func install() {
        UNUserNotificationCenter.current().delegate = self
    }

    func pendingTap() -> [String: String] {
        UserDefaults.standard.dictionary(forKey: pendingKey) as? [String: String] ?? [:]
    }

    func acknowledge(_ token: String) {
        if pendingTap()["token"] == token {
            UserDefaults.standard.removeObject(forKey: pendingKey)
        }
    }

    func userNotificationCenter(_ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse,
                                withCompletionHandler completion: @escaping () -> Void) {
        let notification = response.notification
        let data = notification.request.content.userInfo
        guard response.actionIdentifier == UNNotificationDefaultActionIdentifier,
              notification.request.identifier.hasPrefix(Self.prefix),
              let kind = data["kind"] as? String,
              let itemId = data["itemId"] as? String else { completion(); return }

        let formatter = DateFormatter()
        formatter.locale = Locale(identifier: "en_US_POSIX")
        formatter.calendar = Calendar(identifier: .gregorian)
        formatter.timeZone = .autoupdatingCurrent
        formatter.dateFormat = "yyyy-MM-dd"
        let date = formatter.string(from: notification.date)
        // Persist before signaling the bridge. On a cold launch the web view may not exist yet.
        DispatchQueue.main.async {
            UserDefaults.standard.set(
                ["token": UUID().uuidString, "kind": kind, "itemId": itemId, "date": date],
                forKey: self.pendingKey
            )
            NotificationCenter.default.post(name: Self.tapAvailable, object: nil)
            completion()
        }
    }

    func userNotificationCenter(_ center: UNUserNotificationCenter, willPresent notification: UNNotification,
                                withCompletionHandler completion: @escaping (UNNotificationPresentationOptions) -> Void) {
        completion(notification.request.identifier.hasPrefix(Self.prefix) ? [.banner, .list, .sound] : [])
    }
}

@objc(BlueprintRemindersPlugin)
public final class BlueprintRemindersPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "BlueprintRemindersPlugin"
    public let jsName = "BlueprintReminders"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "enable", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "disable", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "reconcile", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "pendingTap", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "ackTap", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "openSettings", returnType: CAPPluginReturnPromise)
    ]

    private let preferenceKey = "blueprint.reminder.enabledOnDevice"
    private let center = UNUserNotificationCenter.current()
    private var tapObserver: NSObjectProtocol?

    public override func load() {
        tapObserver = NotificationCenter.default.addObserver(
            forName: BlueprintReminderNotifications.tapAvailable, object: nil, queue: .main
        ) { [weak self] _ in
            self?.bridge?.triggerWindowJSEvent(eventName: "blueprintReminderTap")
        }
    }

    deinit {
        if let tapObserver { NotificationCenter.default.removeObserver(tapObserver) }
    }

    @objc func enable(_ call: CAPPluginCall) {
        let explicit = call.getString("source") == "device"
        Task { @MainActor in
            let preferences = UserDefaults.standard
            // A synced alert never calls enable. Respect an existing per-device opt-out
            // when someone edits a reminder on this device.
            if explicit || preferences.object(forKey: preferenceKey) == nil {
                preferences.set(true, forKey: preferenceKey)
            }
            if preferences.bool(forKey: preferenceKey),
               await center.notificationSettings().authorizationStatus == .notDetermined {
                do {
                    _ = try await center.requestAuthorization(options: [.alert, .sound])
                } catch {
                    call.reject("Unable to request notification permission")
                    return
                }
            }
            call.resolve()
        }
    }

    @objc func disable(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            UserDefaults.standard.set(false, forKey: self.preferenceKey)
            call.resolve()
        }
    }

    @objc func pendingTap(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            call.resolve(BlueprintReminderNotifications.shared.pendingTap())
        }
    }

    @objc func ackTap(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            if let token = call.getString("token") {
                BlueprintReminderNotifications.shared.acknowledge(token)
            }
            call.resolve()
        }
    }

    @objc func openSettings(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            let name: String
            if #available(iOS 16.0, *) {
                name = UIApplication.openNotificationSettingsURLString
            } else {
                name = UIApplication.openSettingsURLString
            }
            guard let url = URL(string: name) else {
                call.reject("Unable to open notification settings")
                return
            }
            UIApplication.shared.open(url) { opened in
                if opened { call.resolve() }
                else { call.reject("Unable to open notification settings") }
            }
        }
    }

    private func request(_ record: JSObject) -> UNNotificationRequest? {
        guard let id = record["id"] as? String,
              let itemId = record["itemId"] as? String,
              let kind = record["kind"] as? String, ["habit", "task", "week"].contains(kind),
              id.hasPrefix(BlueprintReminderNotifications.prefix + kind + "."),
              let time = record["time"] as? String else { return nil }
        let clock = time.split(separator: ":").compactMap { Int($0) }
        guard clock.count == 2, (0...23).contains(clock[0]), (0...59).contains(clock[1]) else { return nil }

        var components = DateComponents()
        components.hour = clock[0]
        components.minute = clock[1]
        components.second = 0
        if kind == "task" {
            guard let date = record["date"] as? String else { return nil }
            let parts = date.split(separator: "-").compactMap { Int($0) }
            guard parts.count == 3, (1...12).contains(parts[1]), (1...31).contains(parts[2]) else { return nil }
            components.year = parts[0]
            components.month = parts[1]
            components.day = parts[2]
        } else {
            guard let day = record["weekday"] as? Int, (1...7).contains(day) else { return nil }
            components.weekday = day
        }
        // Blueprint date strings are Gregorian. Keep the time zone floating
        // so the chosen wall-clock time follows the device's local time zone.
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = .autoupdatingCurrent
        components.calendar = calendar
        let trigger = UNCalendarNotificationTrigger(dateMatching: components, repeats: kind != "task")
        let content = UNMutableNotificationContent()
        let title = (record["title"] as? String ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        content.title = title.isEmpty ? "Blueprint" : title
        switch kind {
        case "habit": content.body = "Open today’s habit checkoff."
        case "task": content.body = "Open this task."
        default: content.body = "Open your upcoming weekly plan."
        }
        content.sound = .default
        content.userInfo = ["kind": kind, "itemId": itemId]
        return UNNotificationRequest(identifier: id, content: content, trigger: trigger)
    }

    private func matches(_ existing: UNNotificationRequest, _ incoming: UNNotificationRequest) -> Bool {
        guard let old = existing.trigger as? UNCalendarNotificationTrigger,
              let new = incoming.trigger as? UNCalendarNotificationTrigger else { return false }
        return old.repeats == new.repeats && old.dateComponents == new.dateComponents &&
            existing.content.title == incoming.content.title &&
            existing.content.userInfo["itemId"] as? String == incoming.content.userInfo["itemId"] as? String
    }

    @objc func reconcile(_ call: CAPPluginCall) {
        guard let records = call.getArray("requests", JSObject.self) else {
            call.reject("Missing reminder requests")
            return
        }
        Task { @MainActor in
            let enabled = UserDefaults.standard.bool(forKey: preferenceKey)
            let settings = await center.notificationSettings()
            let permission: String
            switch settings.authorizationStatus {
            case .authorized, .provisional, .ephemeral:
                permission = settings.alertSetting == .enabled ? "authorized" : "quiet"
            case .denied: permission = "denied"
            default: permission = "notDetermined"
            }
            let allPending = await center.pendingNotificationRequests()
            let owned = allPending.filter { $0.identifier.hasPrefix(BlueprintReminderNotifications.prefix) }
            let old = Dictionary(uniqueKeysWithValues: owned.map { ($0.identifier, $0) })
            let usable = enabled && (permission == "authorized" || permission == "quiet")
            let available = max(0, 64 - (allPending.count - owned.count))
            let desired = usable ? records.compactMap { record -> (UNNotificationRequest, Date)? in
                guard let item = request(record), let trigger = item.trigger as? UNCalendarNotificationTrigger,
                      let next = trigger.nextTriggerDate(), next > Date() else { return nil }
                return (item, next)
            }.sorted { $0.1 == $1.1 ? $0.0.identifier < $1.0.identifier : $0.1 < $1.1 } : []
            let chosen = desired.prefix(available)
            let ids = Set(chosen.map { $0.0.identifier })
            let obsolete = old.keys.filter { !ids.contains($0) }
            if !obsolete.isEmpty { center.removePendingNotificationRequests(withIdentifiers: obsolete) }
            var first: Date?
            var failed = false
            for (item, next) in chosen {
                do {
                    // Adding an existing identifier replaces it atomically.
                    if old[item.identifier].map({ matches($0, item) }) != true {
                        try await center.add(item)
                    }
                    if first == nil { first = next }
                } catch {
                    // A failed time edit must not leave the old time active.
                    center.removePendingNotificationRequests(withIdentifiers: [item.identifier])
                    failed = true
                }
            }
            var result: JSObject = ["enabled": enabled, "permission": permission,
                                    "failed": failed, "limited": desired.count > chosen.count]
            if let first { result["next"] = first.timeIntervalSince1970 * 1000 }
            call.resolve(result)
        }
    }
}
