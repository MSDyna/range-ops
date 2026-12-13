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
    } else if (entry.isFile() && entry.name === 'MainActivity.java') return fullPath;
  }
  return null;
}

if (!fs.existsSync(javaRoot)) throw new Error('Generated Android Java source directory was not found.');
const activityPath = findMainActivity(javaRoot);
if (!activityPath) throw new Error('MainActivity.java was not found.');

let source = fs.readFileSync(activityPath, 'utf8');
if (!source.includes('OnBackPressedCallback')) {
  source = source.replace(/(package [^;]+;)/, '$1\n\nimport androidx.activity.OnBackPressedCallback;');
  const onCreate = '    @Override\n    public void onCreate(Bundle savedInstanceState) {\n        super.onCreate(savedInstanceState);';
  if (!source.includes(onCreate)) throw new Error('Expected Capacitor MainActivity onCreate method was not found.');
  source = source.replace(onCreate, onCreate + `
        // Intercept Android system Back and ask the web app to navigate first.
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (getBridge() == null || getBridge().getWebView() == null) {
                    setEnabled(false);
                    getOnBackPressedDispatcher().onBackPressed();
                    setEnabled(true);
                    return;
                }
                getBridge().getWebView().evaluateJavascript(
                    "(function(){ return !!(window.rangeOpsHandleBack && window.rangeOpsHandleBack()); })()",
                    result -> {
                        if (!"true".equals(result)) {
                            setEnabled(false);
                            getOnBackPressedDispatcher().onBackPressed();
                            setEnabled(true);
                        }
                    }
                );
            }
        });`);
  fs.writeFileSync(activityPath, source);
}
console.log('Installed AndroidX Back dispatcher integration for Range Ops.');
