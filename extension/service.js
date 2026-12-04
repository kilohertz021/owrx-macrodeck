import { inspectReceiver, controlReceiver } from './page-actions.js';

export function siteFromUrl(value) {
  try {
    const url = new URL(value);
    if (!['http:', 'https:'].includes(url.protocol)) return null;
    return { origin: url.origin, pattern: url.protocol + '//' + url.hostname + '/*' };
  } catch { return null; }
}

export function createService(api) {
  let settingsQueue = Promise.resolve();
  const modifySettings = action => {
    const task = settingsQueue.then(action);
    settingsQueue = task.catch(() => {});
    return task;
  };
  async function origins() {
    const stored = (await api.storage.local.get('enabledOrigins')).enabledOrigins;
    return Array.isArray(stored) ? [...new Set(stored.filter(value => siteFromUrl(value)?.origin === value))] : [];
  }
  async function execute(tabId, func, args = []) {
    const results = await api.scripting.executeScript({ target: { tabId }, world: 'MAIN', func, args });
    return results[0]?.result;
  }
  async function badge(tabId, status) {
    await api.action.setBadgeText({ tabId, text: status?.enabled && !status.serverPluginActive ? 'ON' : '' });
    await api.action.setBadgeBackgroundColor({ tabId, color: '#198754' });
  }
  async function configured(site) {
    return !!site && (await origins()).includes(site.origin) && await api.permissions.contains({ origins: [site.pattern] });
  }
  async function attach(tabId, forceEnable = false) {
    await api.scripting.executeScript({ target: { tabId }, world: 'MAIN', files: ['controller.js'] });
    const status = await execute(tabId, controlReceiver, [forceEnable ? 'enable' : 'status']);
    await badge(tabId, status);
    return status;
  }
  async function resumeTab(tabId, url) {
    const site = siteFromUrl(url);
    if (!await configured(site)) return;
    const page = await execute(tabId, inspectReceiver);
    if (!page.isReceiver || page.source && page.source !== 'extension') return;
    // Verify the URL again after asynchronous inspection, before injection.
    const current = siteFromUrl((await api.tabs.get(tabId)).url);
    if (current?.origin !== site.origin || !await configured(site)) return;
    await attach(tabId);
    if (!await configured(site)) await execute(tabId, controlReceiver, ['destroy']);
  }
  async function resumeOpenTabs() {
    const tabs = await api.tabs.query({});
    await Promise.allSettled(tabs.map(tab => resumeTab(tab.id, tab.url)));
  }
  async function getState(tabId) {
    const tab = await api.tabs.get(tabId);
    const site = siteFromUrl(tab.url);
    if (!site) return { supported: false, reason: 'Open an OpenWebRX+ receiver page.' };
    let page = await execute(tabId, inspectReceiver);
    const saved = await configured(site);
    if (saved && page.isReceiver && !page.source) {
      await resumeTab(tabId, tab.url);
      page = await execute(tabId, inspectReceiver);
    }
    return { supported: true, ...site, saved, ...page };
  }
  async function enable(tabId, expectedOrigin) {
    return modifySettings(async () => {
      const state = await getState(tabId);
      if (!state.supported || state.origin !== expectedOrigin) throw new Error('The page has changed. Reopen the extension popup.');
      if (!state.isReceiver) throw new Error('No OpenWebRX+ receiver was found on this page.');
      if (state.source && state.source !== 'extension') throw new Error('Disable the MacroDeck userscript in Tampermonkey and reload the receiver.');
      if (state.serverPluginActive) throw new Error('First disable the server MacroDeck plugin with ?macrodeck=0 and reload the page.');
      if (!await api.permissions.contains({ origins: [state.pattern] })) throw new Error('Access to this server has not been granted.');
      const current = siteFromUrl((await api.tabs.get(tabId)).url);
      if (current?.origin !== expectedOrigin) throw new Error('The page has changed. Try enabling again.');
      const status = await attach(tabId, true);
      if (!status) throw new Error('Could not start MacroDeck. Reload the receiver.');
      await api.storage.local.set({ enabledOrigins: [...new Set([...(await origins()), state.origin])] });
      await resumeOpenTabs();
      return getState(tabId);
    });
  }
  async function disable(tabId, expectedOrigin) {
    return modifySettings(async () => {
      const tab = await api.tabs.get(tabId);
      const site = siteFromUrl(tab.url);
      if (!site || site.origin !== expectedOrigin) throw new Error('The page has changed. Try disabling again.');
      const remaining = (await origins()).filter(origin => origin !== site.origin);
      await api.storage.local.set({ enabledOrigins: remaining });
      const tabs = await api.tabs.query({});
      const stopped = await Promise.allSettled(tabs.filter(item => siteFromUrl(item.url)?.origin === site.origin)
        .map(async item => { await execute(item.id, controlReceiver, ['destroy']); await badge(item.id, null); }));
      // Chrome host permissions cover all ports. Retain the permission if a
      // receiver on another port of the same host is still configured.
      if (!remaining.some(origin => siteFromUrl(origin).pattern === site.pattern)) {
        await api.permissions.remove({ origins: [site.pattern] });
      }
      return { disabled: true, needsReload: stopped.some(result => result.status === 'rejected') };
    });
  }
  async function permissionsRemoved() {
    return modifySettings(async () => {
      const enabled = await origins();
      const checks = await Promise.all(enabled.map(origin => api.permissions.contains({ origins: [siteFromUrl(origin).pattern] })));
      await api.storage.local.set({ enabledOrigins: enabled.filter((_, index) => checks[index]) });
    });
  }
  async function handleMessage(message, sender) {
    if (sender.id !== api.runtime.id || sender.url !== api.runtime.getURL('popup.html')) throw new Error('Invalid command source.');
    if (!Number.isInteger(message.tabId)) throw new Error('No receiver tab is selected.');
    if (message.action === 'state') return getState(message.tabId);
    if (message.action === 'enable') return enable(message.tabId, message.origin);
    if (message.action === 'disable') return disable(message.tabId, message.origin);
    throw new Error('Unknown command.');
  }
  return { handleMessage, resumeTab, resumeOpenTabs, permissionsRemoved };
}
