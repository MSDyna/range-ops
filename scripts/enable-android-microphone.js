const fs = require("node:fs");
const path = require("node:path");

const manifestPath = path.join("android", "app", "src", "main", "AndroidManifest.xml");
if (!fs.existsSync(manifestPath)) {
  throw new Error("Android manifest not found: " + manifestPath);
}

let manifest = fs.readFileSync(manifestPath, "utf8");
const permissions = [
  "android.permission.RECORD_AUDIO",
  "android.permission.MODIFY_AUDIO_SETTINGS",
  "android.permission.VIBRATE"
];

for (const permission of permissions) {
  const declaration = '    <uses-permission android:name="' + permission + '" />';
  if (!manifest.includes('android:name="' + permission + '"')) {
    manifest = manifest.replace(/(<manifest\b[^>]*>)/, "$1\n" + declaration);
  }
}

fs.writeFileSync(manifestPath, manifest);
console.log("Enabled Android microphone and vibration permissions for Range Ops timers.");
