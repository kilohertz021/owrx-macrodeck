import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { createService, siteFromUrl } from '../extension/service.js';

function browserFixture() {
  const stored = {};
  const permissions = new Set();
  const tabs = new Map();
  const calls = [];
  const api = {
    runtime: { id: 'test-extension', getURL: file => 'chrome-extension://test-extension/' + file },
    storage: { local: { async get() { return structuredClone(stored); }, async set(value) { Object.assign(stored, structuredClone(value)); } } },
    permissions: {
      async contains({ origins }) { return origins.every(origin => permissions.has(origin)); },
      async remove({ origins }) { origins.forEach(origin => permissions.delete(origin)); calls.push(['revoke', ...origins]); }
    },
    tabs: {
      async get(tabId) { const tab = tabs.get(tabId); if (!tab) throw new Error('Tab closed'); return { id: tabId, url: tab.url }; },
      async query() { return [...tabs].map(([id, tab]) => ({ id, url: tab.url })); }
    },
    action: { async setBadgeText(value) { calls.push(['badge', value.tabId, value.text]); }, async setBadgeBackgroundColor() {} },
    scripting: {
      async executeScript({ target, files, func, args }) {
        assert.equal(target.allFrames, undefined);
        const page = tabs.get(target.tabId);
        if (!page) throw new Error('Tab closed');
        calls.push([files ? 'inject' : func.name, target.tabId]);
        if (files) {
          assert.deepEqual(files, ['controller.js']);
          if (page.receiver && !page.controller) page.controller = {
            source: 'extension', enabled: !page.paused, getStatus() { return { enabled: this.enabled, serverPluginActive: !!page.serverPlugin, demodulatorReady: true, stepHz: 1000 }; },
            setEnabled(value) { this.enabled = value; }, destroy() { delete page.controller; }
          };
          return [{ result: null }];
        }
        const context = {
          window: { owrxMacrodeck: page.controller },
          document: {
            querySelector: () => page.receiver ? {} : null,
            getElementById: () => page.serverPlugin ? {} : null
          }
        };
        // Execute the actual serialized page functions in a separate scope, as
        // chrome.scripting does. A closure dependency would fail this check.
        vm.createContext(context);
        const result = vm.runInContext('(' + func.toString() + ')(...__args)', vm.createContext({ ...context, __args: args || [] }));
        if (page.controller && !context.window.owrxMacrodeck) delete page.controller;
        return [{ result }];
      }
    }
  };
  const sender = { id: api.runtime.id, url: api.runtime.getURL('popup.html') };
  const service = createService(api);
  const command = (action, tabId = 1, origin = siteFromUrl(tabs.get(tabId)?.url)?.origin) => service.handleMessage({ action, tabId, origin }, sender);
  function addTab(id, url = 'http://radio.example:8073/', extra = {}) { tabs.set(id, { url, receiver: true, ...extra }); }
  addTab(1);
  return { api, service, sender, stored, permissions, tabs, calls, command, addTab };
}

test('origin settings distinguish ports while Chrome permission patterns omit them', () => {
  assert.deepEqual(siteFromUrl('http://radio.example:8073/sdr/?x=1#freq=123'), { origin: 'http://radio.example:8073', pattern: 'http://radio.example/*' });
  assert.equal(siteFromUrl('chrome://extensions'), null);
  assert.equal(siteFromUrl('file:///test.html'), null);
  assert.equal(siteFromUrl('not a URL'), null);
});

test('an unconfigured receiver is inspected without injecting or remembering it', async () => {
  const b = browserFixture();
  const state = await b.command('state');
  assert.equal(state.isReceiver, true);
  assert.equal(state.saved, false);
  assert.equal(b.calls.some(call => call[0] === 'inject'), false);
  assert.deepEqual(b.stored, {});
});

test('enabling requires a granted host permission; it then activates and persists the exact origin', async () => {
  const b = browserFixture();
  await assert.rejects(b.command('enable'), /Access/);
  assert.equal(b.tabs.get(1).controller, undefined);
  b.permissions.add('http://radio.example/*');
  const state = await b.command('enable');
  assert.deepEqual(b.stored.enabledOrigins, ['http://radio.example:8073']);
  assert.equal(state.source, 'extension');
  assert.equal(state.status.enabled, true);
  assert.ok(b.calls.some(call => call[0] === 'badge' && call[2] === 'ON'));
});

test('saved receivers resume after navigation and worker restart; other ports and hosts do not', async () => {
  const b = browserFixture();
  b.permissions.add('http://radio.example/*');
  await b.command('enable');
  b.addTab(1);
  b.addTab(2, 'http://radio.example:8074/');
  b.addTab(3, 'https://another.example/');
  const restarted = createService(b.api);
  await restarted.resumeOpenTabs();
  assert.equal(b.tabs.get(1).controller.source, 'extension');
  assert.equal(b.tabs.get(2).controller, undefined);
  assert.equal(b.tabs.get(3).controller, undefined);
});

test('paused receivers stay paused on reload until explicitly enabled', async () => {
  const b = browserFixture();
  b.permissions.add('http://radio.example/*');
  await b.command('enable');
  b.addTab(1, undefined, { paused: true });
  await b.service.resumeOpenTabs();
  assert.equal(b.tabs.get(1).controller.enabled, false);
  await b.command('enable');
  assert.equal(b.tabs.get(1).controller.enabled, true);
});

test('disabling stops all same-origin tabs and revokes an unused host permission', async () => {
  const b = browserFixture();
  b.addTab(2);
  b.permissions.add('http://radio.example/*');
  await b.command('enable');
  assert.equal(b.tabs.get(2).controller.source, 'extension');
  await b.command('disable');
  assert.equal(b.tabs.get(1).controller, undefined);
  assert.equal(b.tabs.get(2).controller, undefined);
  assert.deepEqual(b.stored.enabledOrigins, []);
  assert.equal(b.permissions.size, 0);
});

test('disabling one port preserves access and controls for a configured receiver on another port', async () => {
  const b = browserFixture();
  b.addTab(2, 'http://radio.example:8074/');
  b.permissions.add('http://radio.example/*');
  await b.command('enable'); await b.command('enable', 2);
  await b.command('disable', 1);
  assert.deepEqual(b.stored.enabledOrigins, ['http://radio.example:8074']);
  assert.ok(b.permissions.has('http://radio.example/*'));
  assert.equal(b.tabs.get(2).controller.enabled, true);
});

test('existing userscripts and server plugins are not taken over', async () => {
  const b = browserFixture();
  b.permissions.add('http://radio.example/*');
  b.tabs.get(1).controller = { source: 'userscript' };
  await assert.rejects(b.command('enable'), /Tampermonkey/);
  delete b.tabs.get(1).controller;
  b.tabs.get(1).serverPlugin = true;
  await assert.rejects(b.command('enable'), /server/);
  assert.equal(b.calls.some(call => call[0] === 'inject'), false);
});

test('automatic injection leaves a new userscript and non-receiver pages alone', async () => {
  const b = browserFixture();
  b.permissions.add('http://radio.example/*');
  b.stored.enabledOrigins = ['http://radio.example:8073'];
  b.tabs.get(1).controller = { source: 'userscript' };
  await b.service.resumeOpenTabs();
  delete b.tabs.get(1).controller;
  b.tabs.get(1).receiver = false;
  await b.service.resumeOpenTabs();
  assert.equal(b.calls.some(call => call[0] === 'inject'), false);
});

test('missing host access is pruned and corrupt saved origins are ignored', async () => {
  const b = browserFixture();
  b.stored.enabledOrigins = ['http://radio.example:8073', 'javascript:alert(1)', 'https://valid.example', 'https://valid.example/path'];
  b.permissions.add('https://valid.example/*');
  await b.service.permissionsRemoved();
  assert.deepEqual(b.stored.enabledOrigins, ['https://valid.example']);
});

test('stale popup commands, content-script senders and non-HTTP pages are rejected', async () => {
  const b = browserFixture();
  b.permissions.add('http://radio.example/*');
  await assert.rejects(b.command('enable', 1, 'http://old.example'), /page has changed/);
  await assert.rejects(b.service.handleMessage({ action: 'enable', tabId: 1 }, { id: b.api.runtime.id, url: b.tabs.get(1).url }), /source/);
  b.addTab(1, 'chrome://extensions/');
  assert.equal((await b.command('state')).supported, false);
  assert.equal(b.calls.some(call => call[0] === 'inject'), false);
});

test('an enabled origin can be forgotten from a Map page without modifying another controller', async () => {
  const b = browserFixture();
  b.permissions.add('http://radio.example/*');
  await b.command('enable');
  b.addTab(1, 'http://radio.example:8073/map', { receiver: false });
  assert.equal((await b.command('state')).saved, true);
  await b.command('disable');
  assert.deepEqual(b.stored.enabledOrigins, []);
});

test('extension package contains all manifest entrypoints and requests site access optionally', async () => {
  const root = new URL('../extension/', import.meta.url);
  const manifest = JSON.parse(await readFile(new URL('manifest.json', root), 'utf8'));
  assert.equal(manifest.manifest_version, 3);
  assert.equal(manifest.host_permissions, undefined);
  assert.equal(manifest.content_scripts, undefined);
  assert.deepEqual(manifest.permissions, ['activeTab', 'scripting', 'storage']);
  for (const file of [manifest.background.service_worker, manifest.action.default_popup, 'popup.js', 'popup.css', 'service.js', 'page-actions.js', 'controller.js']) {
    assert.ok((await readFile(new URL(file, root))).length > 0, file);
  }
  for (const [size, filename] of Object.entries(manifest.icons)) {
    const png = await readFile(new URL(filename, root));
    assert.equal(png.subarray(1, 4).toString(), 'PNG');
    assert.equal(png.readUInt32BE(16), Number(size));
    assert.equal(png.readUInt32BE(20), Number(size));
  }
  const html = await readFile(new URL('popup.html', root), 'utf8');
  assert.match(html, /lang="en"/);
  assert.ok((await readFile(new URL('icons/mark.svg', root))).length > 0);
});

test('a failed stop is reported so the popup can ask for a receiver reload', async () => {
  const b = browserFixture();
  b.permissions.add('http://radio.example/*');
  await b.command('enable');
  const original = b.api.scripting.executeScript;
  b.api.scripting.executeScript = request => request.args?.[0] === 'destroy' ? Promise.reject(new Error('Document replaced')) : original(request);
  assert.equal((await b.command('disable')).needsReload, true);
  assert.deepEqual(b.stored.enabledOrigins, []);
});

async function popupFixture({ source = null, saved = false, enabled = false, grant = true, isReceiver = true, outsideExtension = false } = {}) {
  const controls = new Map();
  for (const id of ['site', 'status', 'detail', 'enable', 'disable', 'refresh', 'error', 'version']) {
    controls.set(id, { hidden: id === 'error', textContent: '', disabled: false, handlers: {}, addEventListener(name, callback) { this.handlers[name] = callback; } });
  }
  let state = { supported: true, isReceiver, origin: 'http://radio.example:8073', pattern: 'http://radio.example/*', source, saved, status: { enabled, demodulatorReady: true, stepHz: 1000 } };
  const calls = [];
  const chrome = {
    runtime: {
      id: 'test-extension',
      getManifest: () => ({ version: '0.1.1' }),
      async sendMessage(message) {
        calls.push(message.action);
        if (message.action === 'enable') state = { ...state, saved: true, source: 'extension', status: { ...state.status, enabled: true } };
        if (message.action === 'disable') return { ok: true, state: { disabled: true } };
        return { ok: true, state };
      }
    },
    tabs: { async query() { return [{ id: 1 }]; } },
    permissions: { async request() { calls.push('permission'); return grant; } }
  };
  const script = await readFile(new URL('../extension/popup.js', import.meta.url), 'utf8');
  await vm.runInNewContext('(async () => {\n' + script + '\n})()', { chrome: outsideExtension ? undefined : chrome, document: { getElementById: id => controls.get(id) } });
  return { controls, calls, click: id => controls.get(id).handlers.click() };
}

test('popup enables a receiver after requesting permission within the click handler', async () => {
  const p = await popupFixture();
  assert.equal(p.controls.get('enable').disabled, false);
  await p.click('enable');
  assert.deepEqual(p.calls, ['state', 'permission', 'enable']);
  assert.equal(p.controls.get('status').textContent, 'MacroDeck is enabled');
  assert.equal(p.controls.get('disable').hidden, false);
});

test('popup handles declined permission without enabling or leaving controls stuck', async () => {
  const p = await popupFixture({ grant: false });
  await p.click('enable');
  assert.deepEqual(p.calls, ['state', 'permission']);
  assert.equal(p.controls.get('error').hidden, false);
  assert.equal(p.controls.get('enable').disabled, false);
});

test('popup shows userscript migration guidance and disables activation', async () => {
  const p = await popupFixture({ source: 'userscript' });
  assert.equal(p.controls.get('enable').disabled, true);
  assert.match(p.controls.get('detail').textContent, /Tampermonkey/);
});

test('popup disables without making another page request after host access is revoked', async () => {
  const p = await popupFixture({ source: 'extension', saved: true, enabled: true });
  await p.click('disable');
  assert.deepEqual(p.calls, ['state', 'disable']);
  assert.equal(p.controls.get('disable').hidden, true);
  assert.equal(p.controls.get('enable').disabled, false);
});

test('popup leaves activation unavailable outside receiver pages', async () => {
  const p = await popupFixture({ isReceiver: false });
  assert.equal(p.controls.get('enable').disabled, true);
  assert.equal(p.controls.get('status').textContent, 'Receiver not found');
});

test('popup explains direct file previews without calling extension APIs', async () => {
  const p = await popupFixture({ outsideExtension: true });
  assert.deepEqual(p.calls, []);
  assert.equal(p.controls.get('status').textContent, 'Open from the browser toolbar');
  assert.equal(p.controls.get('enable').hidden, true);
});
