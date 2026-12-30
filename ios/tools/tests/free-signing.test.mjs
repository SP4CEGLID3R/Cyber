// Darmowy podpis (Sideloadly/AltStore): żadnych uprawnień płatnego konta, zależności od bundle ID ani WebView.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

const ios = new URL('../../', import.meta.url).pathname;
const files = (d) => readdirSync(d, { withFileTypes: true, recursive: true }).filter((f) => f.isFile()).map((f) => join(f.parentPath ?? f.path, f.name));
const app = [...files(join(ios, 'App')), ...files(join(ios, 'Core/Sources'))];
const swift = app.filter((f) => f.endsWith('.swift')).map((f) => [f.slice(ios.length), readFileSync(f, 'utf8')]);
const none = (re, why) => assert.deepEqual(swift.filter(([, t]) => re.test(t)).map(([f]) => f), [], why);
const yml = readFileSync(join(ios, 'project.yml'), 'utf8');

test('bez uprawnień wymagających płatnego konta', () => {
  assert.deepEqual(app.filter((f) => f.endsWith('.entitlements')), []);
  assert.doesNotMatch(yml, /entitlements|aps-environment|application-groups|icloud|associated-domains|keychain-access-groups|UIBackgroundModes/i);
  none(/registerForRemoteNotifications|appGroup|forSecurityApplicationGroupIdentifier|ubiquityIdentityToken|url\(forUbiquityContainer|NSUbiquitousKeyValueStore|CKContainer|kSecAttrAccessGroup/, 'usługi płatnego konta');
});

test('nic poza testami nie zależy od bundle ID ani zespołu', () => {
  const release = swift.map(([f, t]) => [f, t.replace(/#if DEBUG[\s\S]*?#endif/g, '')]);
  assert.deepEqual(release.filter(([, t]) => /bundleIdentifier|app\.cyberquest\.ios/.test(t)).map(([f]) => f), []);
});

test('zero WebView', () => none(/WebKit|WKWebView|SFSafariView|SafariServices|WebPage\b/, 'WebView'));
