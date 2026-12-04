# MacroDeck extension v0.1.1 — Chrome / Chromium

Control OpenWebRX+ with the same CH57x mapping as the userscript: 12 buttons and
4 rotary encoders. A short press of button 5 toggles squelch immediately on
release; holding it for 850 ms toggles the scanner. Only the zoom encoder uses
a separate double-press action.

## Install from a folder

1. Disable **OpenWebRX MacroDeck (encoders)** in Tampermonkey and reload the
   receiver. The extension will warn you if a userscript is still running.
2. Open `chrome://extensions` and enable **Developer mode**.
3. Click **Load unpacked** and select the `extension` folder from this checkout.
   For example, `C:\path\to\owrx-macrodeck\extension` on Windows.
4. Open an OpenWebRX+ receiver. From Chrome's extensions menu, select
   **OpenWebRX+ MacroDeck**. Pin its orange dial icon for easier access.
5. Click **Enable for this server** and grant access to that host if prompted.
6. Close the popup, start audio on the receiver page, and click the waterfall.
   **MacroDeck ON** appears on the page; the macro pad mapping is unchanged.

See Chrome's [unpacked extension instructions](https://developer.chrome.com/docs/extensions/get-started/tutorial/hello-world#load-unpacked).
This is a locally loaded extension, not a Chrome Web Store release.
Requires Chrome/Chromium 102+. Firefox has not been tested.

## What is the popup?

`extension/popup.html` is part of the extension package. Everyone installing
this extension gets the same popup through the MacroDeck toolbar icon. It is
a browser interface, not a page installed on a receiver server.

Opening `popup.html` directly as a local file only shows its HTML layout.
Chrome extension APIs are available when Chrome opens it as an installed
extension popup. Use the toolbar icon on a receiver tab to access the controls.

## Saved receivers and permissions

Enabled receivers are stored by **origin: protocol + hostname + port**.
`http://radio.example:8073` and `http://radio.example:8074` are separate entries.
On saved origins, MacroDeck starts after the page loads, including after a
browser restart. Map, Files and other pages without a receiver interface do not
activate radio controls.

Host access is requested when you first enable a server. Chrome host permissions
cover all ports, but the saved-origin list restricts automatic activation to the
ports you enabled. There is no mandatory access to all websites at installation.

The **MacroDeck ON/OFF button on the receiver page** pauses control and remembers
that state for the origin. The saved-origin entry remains. Click **Enable for
this server** in the popup to resume.

**Disable for this server in the popup** forgets the origin and stops control in
its open tabs. Unused host access is revoked. Access is retained if another
configured receiver uses the same host on a different port. If a tab could not
be stopped, the popup asks you to reload that server's tabs.

If you revoke access manually in Chrome, or disable/remove the extension itself,
reload open receivers: code already executed in the page can remain active until
reload. Use **Disable for this server** in the popup for immediate cleanup.
Origins without host permission are removed from the extension's saved settings.

## Migrating from the userscript or server plugin

You may keep the userscript installed but disabled. Turn it off in Tampermonkey
and reload the receiver before enabling the extension. The popup detects an
existing userscript and prevents duplicate handling.

If the old server plugin is active, open the receiver with `?macrodeck=0`
(preserving any other parameters), reload, then enable MacroDeck in the popup.
The extension ignores this URL switch for its own activation, so it only disables
the server plugin here. The standalone userscript still honors the switch.

## Hardware verification

1. Check the [complete controls and hardware checklist](install-userscript.md#hardware-checklist-on-openwebrx).
2. Reload the receiver: control should return automatically.
3. Open the same server in another tab: MacroDeck should activate there too.
4. Disable it in the popup: both tabs should stop responding, including after reload.
5. Enable another server and confirm that it is remembered separately.

Check the popup status when troubleshooting. In the receiver's console,
`owrxMacrodeck.getStatus()` reports `source: "extension"` and version `0.1.1`.
Initial Chrome/CH57x operation was manually confirmed on OpenWebRX+. Automated
coverage models the browser APIs; individual server features still need hardware
verification as described above.

## Updates and development

After changing files, reload the extension at `chrome://extensions` and then
reload the receiver. You do not need to select the folder again. Reloading the
receiver replaces code already running in that page.

Edit `src/macrodeck-controller.js` for shared radio controls, then run:

```powershell
node scripts/build-browser.mjs
```

This generates standalone `userscript/owrx-macrodeck.user.js` and
`extension/controller.js`. The userscript version is in
`src/userscript-header.txt`; the extension version is in `extension/manifest.json`.
`scripts/build-icons.mjs` supplies the shared vector model for the popup SVG and
16/32/48/128 px PNG icons. The build and icon generation have no dependencies.

Checks with Node 24:

```powershell
node scripts/build-browser.mjs --check
node --test --test-isolation=none tests/userscript.test.cjs tests/extension.test.mjs
```

The controller checks run against both generated entrypoints. Extension tests
also cover saved origins, worker restart, permissions, ports, shutdown and the
popup. Code is bundled locally; navigation buttons open the same pages as the
userscript. No remote code is downloaded.
