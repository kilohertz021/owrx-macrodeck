const elements = Object.fromEntries(['site', 'status', 'detail', 'enable', 'disable', 'refresh', 'error', 'version'].map(id => [id, document.getElementById(id)]));
if (typeof chrome === 'undefined' || !chrome.runtime?.id) {
  elements.status.textContent = 'Open from the browser toolbar';
  elements.detail.textContent = 'This file is part of the MacroDeck extension. Open it using the MacroDeck toolbar icon on a receiver tab.';
  for (const id of ['enable', 'disable', 'refresh']) elements[id].hidden = true;
} else {
elements.version.textContent = 'v' + chrome.runtime.getManifest().version;
let tabId;
let state;
let busy = false;

async function command(action) {
  const response = await chrome.runtime.sendMessage({ action, tabId, origin: state?.origin });
  if (!response?.ok) throw new Error(response?.error || 'The extension did not respond. Reload it at chrome://extensions.');
  return response.state;
}
function errorMessage(error) {
  elements.error.hidden = false;
  elements.error.textContent = error.message || String(error);
}
function render() {
  elements.site.textContent = state?.origin || 'Open a receiver page';
  const conflict = state?.source && state.source !== 'extension';
  const active = state?.source === 'extension' && state.status?.enabled;
  elements.enable.disabled = busy || !state?.isReceiver || !!conflict || state.serverPluginActive || active;
  elements.enable.hidden = !!active;
  elements.disable.hidden = !state?.saved && state?.source !== 'extension';
  elements.disable.disabled = busy;
  elements.refresh.disabled = busy;
  if (!state?.supported || !state.isReceiver) {
    elements.status.textContent = 'Receiver not found';
    elements.detail.textContent = state?.reason || 'Open an OpenWebRX+ receiver, then click the MacroDeck toolbar icon again.';
  } else if (conflict) {
    elements.status.textContent = 'Userscript is active';
    elements.detail.textContent = 'Disable MacroDeck in Tampermonkey and reload the receiver to switch to the extension.';
  } else if (state.serverPluginActive) {
    elements.status.textContent = 'Server plugin is active';
    elements.detail.textContent = 'Disable it with ?macrodeck=0 and reload the page, then enable the extension here.';
  } else if (active) {
    elements.status.textContent = 'MacroDeck is enabled';
    elements.detail.textContent = state.status.demodulatorReady ? 'Ready. Tuning step: ' + state.status.stepHz + ' Hz. This server is saved for future visits.' : 'Wait for the receiver to start and enable audio on the page.';
  } else {
    elements.status.textContent = state.saved ? 'MacroDeck is paused' : 'Ready to connect';
    elements.detail.textContent = state.needsReload ? 'This server is disabled. Reload its tabs to finish stopping MacroDeck.' : state.saved ? 'Click Enable to resume control.' : 'Allow access to this server once. MacroDeck will start automatically on future visits.';
  }
}
async function refresh() {
  elements.error.hidden = true;
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    tabId = tab?.id;
    if (!Number.isInteger(tabId)) throw new Error('No receiver tab is selected.');
    state = await command('state');
  } catch (error) {
    state = { supported: false };
    errorMessage(error);
  }
  render();
}
elements.enable.addEventListener('click', async () => {
  if (busy || !state?.pattern) return;
  // Request optional access directly inside the user gesture, before messaging
  // the worker. Permission prompts cannot be initiated by a background event.
  const permissionRequest = chrome.permissions.request({ origins: [state.pattern] });
  busy = true; render(); elements.error.hidden = true;
  try {
    if (!await permissionRequest) throw new Error('Access was not granted. You can try enabling it again.');
    state = await command('enable');
  } catch (error) { errorMessage(error); }
  finally { busy = false; render(); }
});
elements.disable.addEventListener('click', async () => {
  if (busy) return;
  busy = true; render(); elements.error.hidden = true;
  try {
    const result = await command('disable');
    state = { ...state, saved: false, source: null, status: null, needsReload: result.needsReload };
  }
  catch (error) { errorMessage(error); }
  finally { busy = false; render(); }
});
elements.refresh.addEventListener('click', refresh);
await refresh();
}
