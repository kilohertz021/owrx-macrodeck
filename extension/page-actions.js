// These functions execute in the receiver's MAIN world. Keep them self-contained:
// chrome.scripting serializes the function, without its module closure.
export function inspectReceiver() {
  const controller = window.owrxMacrodeck;
  return {
    isReceiver: !!document.querySelector('#openwebrx-panel-receiver') && !!document.querySelector('#webrx-canvas-container'),
    source: controller ? controller.source || 'userscript' : null,
    serverPluginActive: !!document.getElementById('kh-macrodeck-overlay'),
    status: typeof controller?.getStatus === 'function' ? controller.getStatus() : null
  };
}

export function controlReceiver(operation) {
  const controller = window.owrxMacrodeck;
  if (controller?.source !== 'extension') return null;
  if (operation === 'destroy') { controller.destroy(); return null; }
  if (operation === 'enable') controller.setEnabled(true);
  return controller.getStatus();
}
