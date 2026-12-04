import { createService } from './service.js';

const service = createService(chrome);
chrome.runtime.onMessage.addListener((message, sender, respond) => {
  service.handleMessage(message, sender).then(
    state => respond({ ok: true, state }),
    error => respond({ ok: false, error: error.message })
  );
  return true;
});
chrome.tabs.onUpdated.addListener((tabId, change, tab) => {
  if (change.status === 'complete') service.resumeTab(tabId, tab.url).catch(error => console.warn('[MacroDeck]', error.message));
});
chrome.runtime.onStartup.addListener(() => { void service.resumeOpenTabs(); });
chrome.runtime.onInstalled.addListener(() => { void service.resumeOpenTabs(); });
chrome.permissions.onRemoved.addListener(() => {
  service.permissionsRemoved().catch(error => console.warn('[MacroDeck]', error.message));
});
