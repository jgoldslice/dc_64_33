"""Validate or add the optional feedback plugin to the compiled share bridge."""
from pathlib import Path
import argparse
import subprocess
import tempfile

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("wrapper", type=Path)
parser.add_argument("--apply", action="store_true")
args = parser.parse_args()
app = args.wrapper.resolve() / "ios/App"
bridge = app / "BlueprintShareBridgeViewController.swift"
project = (app / "App.xcodeproj/project.pbxproj").read_text()
if ("PRODUCT_BUNDLE_IDENTIFIER = com.jgoldslice.canvas;" not in project
        or bridge.name + " in Sources" not in project):
    raise SystemExit("Verify the existing Blueprint target and bridge membership.")
base = bridge.read_text()
plugin = (Path(__file__).resolve().parents[1] /
          "native-feedback/BlueprintFeedbackPlugin.swift").read_text()
anchor = "        nativeBridge.registerPluginInstance(BlueprintRemindersPlugin())"
hook = "        nativeBridge.registerPluginInstance(BlueprintFeedbackPlugin())"
if base.count(anchor) != 1:
    raise SystemExit("Verify the reminders installation first.")
if "BlueprintFeedbackPlugin" in base:
    if anchor + "\n" + hook not in base or not base.endswith(plugin):
        raise SystemExit("Existing feedback code differs. Review before editing.")
    print("Feedback already integrated.")
else:
    updated = base.replace(anchor, anchor + "\n" + hook) + "\n" + plugin
    with tempfile.NamedTemporaryFile(mode="w", suffix=".swift", dir=app) as draft:
        draft.write(updated)
        draft.flush()
        subprocess.run(["xcrun", "swiftc", "-parse", draft.name], check=True)
        if args.apply:
            if bridge.read_text() != base:
                raise SystemExit("Bridge changed while validating.")
            # Keep the original file mode and replace only after a successful parse.
            bridge.write_text(updated)
    print("Feedback installed." if args.apply else "Ready to install feedback.")
