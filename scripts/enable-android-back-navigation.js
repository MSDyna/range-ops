const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const javaRoot = path.join(root, 'android', 'app', 'src', 'main', 'java');

function findMainActivity(directory) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      const found = findMainActivity(fullPath);
      if (found) return found;
    } else if (entry.isFile() && entry.name === 'MainActivity.java') {
      return fullPath;
    }
  }
  return null;
}

if (!fs.existsSync(javaRoot)) throw new Error('Generated Android Java source directory was not found.');
const activityPath = findMainActivity(javaRoot);
if (!activityPath) throw new Error('MainActivity.java was not found.');

let source = fs.readFileSync(activityPath, 'utf8');
if (source.includes('rangeOpsHandleBack')) {
  console.log('Range Ops native Back handling is already installed.');
  process.exit(0);
}

const classClose = source.lastIndexOf('}');
if (classClose < 0) throw new Error('Could not locate the MainActivity class body.');

const handler = `
    // Let the web app navigate its own screen stack before Android exits the activity.
    private void finishBackPressIfUnhandled() {
        super.onBackPressed();
    }

    @Override
    public void onBackPressed() {
        if (getBridge() == null || getBridge().getWebView() == null) {
            finishBackPressIfUnhandled();
            return;
        }
        getBridge().getWebView().evaluateJavascript(
            "(function(){ return !!(window.rangeOpsHandleBack && window.rangeOpsHandleBack()); })()",
            result -> {
                if (!"true".equals(result)) {
                    finishBackPressIfUnhandled();
                }
            }
        );
    }
`;

source = source.slice(0, classClose) + handler + '\\n' + source.slice(classClose);
fs.writeFileSync(activityPath, source);
console.log('Installed native Android Back-button routing in MainActivity.');
