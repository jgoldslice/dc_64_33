// Blueprint completion feedback. Installed in the existing Capacitor bridge source.
@objc(BlueprintFeedbackPlugin)
public final class BlueprintFeedbackPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "BlueprintFeedbackPlugin"
    public let jsName = "BlueprintFeedback"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "complete", returnType: CAPPluginReturnPromise)
    ]

    @objc func complete(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            if UIApplication.shared.applicationState == .active && !UIAccessibility.isReduceMotionEnabled {
                if call.getBool("finished") == true {
                    UINotificationFeedbackGenerator().notificationOccurred(.success)
                } else {
                    UIImpactFeedbackGenerator(style: .light).impactOccurred(intensity: 0.55)
                }
            }
            call.resolve()
        }
    }
}
