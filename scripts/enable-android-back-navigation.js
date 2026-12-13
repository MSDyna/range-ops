const fs = require('node:fs');
const path = require('node:path');

const javaRoot = path.resolve(__dirname, '..', 'android', 'app', 'src', 'main', 'java');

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
  source = source.replace(/(package [^;]+;)/, '$1\n\nimport android.os.Bundle;\nimport androidx.activity.OnBackPressedCallback;');
  const classClose = source.lastIndexOf('}');
  if (classClose < 0) throw new Error('Could not locate MainActivity class body.');
  const handler = `
    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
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
        });
    }
`;
  source = source.slice(0, classClose) + handler + '\\n' + source.slice(classClose);
  fs.writeFileSync(activityPath, source);
}
console.log('Installed AndroidX Back dispatcher integration for Range Ops.');
