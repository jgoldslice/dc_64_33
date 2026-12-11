"""Install Blueprint's reminder bridge in the existing App Xcode target."""
import argparse
import subprocess
import tempfile
from pathlib import Path

SOURCE = "BlueprintRemindersPlugin.swift"
FILE_ID = "B10E98500000000000000001"
BUILD_ID = "B10E98500000000000000002"


def insert_after(text, anchor, contents):
    if text.count(anchor) != 1:
        raise ValueError("Expected one wrapper anchor: " + anchor.strip())
    if contents in text:
        if anchor + contents not in text:
            raise ValueError("Existing reminder integration requires review: " + contents.strip())
        return text
    return text.replace(anchor, anchor + contents)


def integrate(wrapper):
    app = wrapper / "ios/App"
    source = app / SOURCE
    project = app / "App.xcodeproj/project.pbxproj"
    delegate = app / "App/AppDelegate.swift"
    bridge = app / "BlueprintShareBridgeViewController.swift"
    swift = (Path(__file__).resolve().parents[1] / "native-reminders" / SOURCE).read_text()
    project_text = project.read_text()
    if "PRODUCT_BUNDLE_IDENTIFIER = com.jgoldslice.canvas;" not in project_text:
        raise ValueError("This is not the existing com.jgoldslice.canvas App target.")
    if source.exists() and source.read_text() != swift:
        raise ValueError("The wrapper already has different reminder source. Review it before replacing it.")
    project_text = insert_after(project_text, "/* Begin PBXBuildFile section */\n",
        f"\t\t{BUILD_ID} /* {SOURCE} in Sources */ = "
        f"{{isa = PBXBuildFile; fileRef = {FILE_ID} /* {SOURCE} */; }};\n")
    project_text = insert_after(project_text, "/* Begin PBXFileReference section */\n",
        f"\t\t{FILE_ID} /* {SOURCE} */ = "
        f'{{isa = PBXFileReference; lastKnownFileType = sourcecode.swift; path = {SOURCE}; sourceTree = "<group>"; }};\n')
    project_text = insert_after(project_text,
        "\t\t\t\t4432E9B130A5468700E9169E /* BlueprintShareBridgeViewController.swift */,\n",
        f"\t\t\t\t{FILE_ID} /* {SOURCE} */,\n")
    project_text = insert_after(project_text,
        "\t\t\t\t4432E9B730A5468700E9169E /* BlueprintShareBridgeViewController.swift in Sources */,\n",
        f"\t\t\t\t{BUILD_ID} /* {SOURCE} in Sources */,\n")
    delegate_text = insert_after(delegate.read_text(),
        "    func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {\n",
        "        BlueprintReminderNotifications.shared.install()\n")
    bridge_text = insert_after(bridge.read_text(),
        "        nativeBridge.registerPluginInstance(BlueprintPencilPlugin())\n",
        "        nativeBridge.registerPluginInstance(BlueprintRemindersPlugin())\n")
    with tempfile.NamedTemporaryFile(mode="w", suffix=".pbxproj") as staged:
        staged.write(project_text)
        staged.flush()
        subprocess.run(["plutil", "-lint", staged.name], check=True)
    return {source: swift, delegate: delegate_text, bridge: bridge_text, project: project_text}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("wrapper", type=Path)
    parser.add_argument("--apply", action="store_true", help="write the validated wrapper changes")
    args = parser.parse_args()
    try:
        updates = integrate(args.wrapper.resolve())
        for path, text in updates.items():
            if path.exists() and path.read_text() == text:
                continue
            print(("Installing " if args.apply else "Would update ") + str(path))
            if args.apply:
                path.write_text(text)
    except (OSError, ValueError, subprocess.CalledProcessError) as error:
        parser.exit(1, f"{error}\n")


if __name__ == "__main__":
    main()
