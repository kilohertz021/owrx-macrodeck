# OpenWebRX+ MacroDeck for CH57x

A browser-side MacroDeck controller for OpenWebRX+ using a CH57x USB HID macro pad with 12 keys and 4 rotary encoders.

The macro pad is programmed as a normal USB keyboard. This plugin listens for those key events in the browser and maps them to OpenWebRX+ receiver controls.

<p align="center">
  <img src="assets/macrodeck.jpg" alt="CH57x macro pad used with OpenWebRX+ MacroDeck" width="650">
</p>

## What is this?

This project lets you control OpenWebRX+ with a small CH57x-based USB macro pad:

- tune frequency with a rotary encoder
- change tuning step
- change volume and mute audio
- change demodulator bandwidth
- cycle modulation modes
- control waterfall zoom
- toggle squelch, scanner and noise reduction
- open Receiver / Map / Files panels
- open useful external links

The plugin does not talk to the macro pad directly. After flashing, the macro pad behaves like a regular USB keyboard.

## Supported setup

Tested with:

- OpenWebRX+
- Chromium/Chrome-based browser
- CH57x USB HID macro pad with:
  - 12 buttons
  - 4 rotary encoders with press
- Keyboard mapping from `mappings/owrx-macrodeck-full-v1.yaml`

The current version is made for this exact key layout.

## How it works

There are two parts:

1. Flash the CH57x macro pad with the YAML mapping.
2. Install `macrodeck.js` into OpenWebRX+ receiver plugins.

After that, open OpenWebRX+ in your browser and enable MacroDeck with:

```text
?macrodeck=1
```

Example:

```text
https://your-openwebrx.example/?macrodeck=1
```

To disable it in the same browser:

```text
?macrodeck=0
```

The setting is stored in browser `localStorage`.

## Quick start

### 1. Get ch57x-keyboard-tool

This repository does not include `ch57x-keyboard-tool.exe`.

Download, build or install it from the original project:

```text
https://github.com/kriomant/ch57x-keyboard-tool
```

This tool is only needed to flash the macro pad. It does not need to run while using OpenWebRX+.

### 2. Flash the macro pad

Use the mapping file from this repository:

```text
mappings/owrx-macrodeck-full-v1.yaml
```

Windows PowerShell example:

```powershell
Get-Content .\mappings\owrx-macrodeck-full-v1.yaml -Raw | .\ch57x-keyboard-tool.exe validate
Get-Content .\mappings\owrx-macrodeck-full-v1.yaml -Raw | .\ch57x-keyboard-tool.exe upload
```

Linux example:

```bash
ch57x-keyboard-tool validate < mappings/owrx-macrodeck-full-v1.yaml
ch57x-keyboard-tool upload < mappings/owrx-macrodeck-full-v1.yaml
```

After flashing, the device should work as a regular USB keyboard.

### 3. Install the OpenWebRX+ plugin

From the repository root directory, you can install the plugin file with:

`sudo ./install/install-openwebrx-plugin.sh`

This script copies `macrodeck.js` to the OpenWebRX+ receiver plugin directory.

You still need to add the loader snippet from `install/init-snippet.js` to OpenWebRX+ `init.js` manually.

Or copy `macrodeck.js` manually to the OpenWebRX+ receiver plugin directory:

```bash
sudo mkdir -p /usr/lib/python3/dist-packages/htdocs/plugins/receiver/macrodeck
sudo cp macrodeck.js /usr/lib/python3/dist-packages/htdocs/plugins/receiver/macrodeck/macrodeck.js
```

Then edit:

```text
/usr/lib/python3/dist-packages/htdocs/plugins/receiver/init.js
```

Add this loader snippet:

```js
(function () {
  const script = document.createElement('script');
  script.src = '/static/plugins/receiver/macrodeck/macrodeck.js?v=20';

  script.onload = function () {
    console.log('[MacroDeck] script tag loaded');
  };

  script.onerror = function () {
    console.error('[MacroDeck] script tag load failed');
  };

  document.head.appendChild(script);
})();
```

The same snippet is also available in:

```text
install/init-snippet.js
```

### 4. Restart OpenWebRX+

```bash
sudo systemctl restart openwebrx
```

### 5. Enable MacroDeck in browser

Open your OpenWebRX+ page with:

```text
?macrodeck=1
```

You should see a small `MacroDeck ON` overlay.

## Key layout

### Rotary encoders

| Control | Counter-clockwise | Press | Clockwise |
|---|---|---|---|
| Encoder 1 | Bandwidth narrower | Mode cycle | Bandwidth wider |
| Encoder 2 | Volume down | Mute / unmute | Volume up |
| Encoder 3 | Waterfall zoom out | Zoom in totally / double press: zoom out totally | Waterfall zoom in |
| Big encoder | Tune down | Show current tuning step | Tune up |

### Buttons

| Button | Action |
|---|---|
| 1 | Tuning step down |
| 2 | Tuning step up |
| 3 | Toggle spectrum display |
| 4 | Record audio |
| 5 | Short press: SQ ON/OFF; double press: SQ minimum; long press: Scanner ON/OFF |
| 6 | NR ON/OFF |
| 7 | Open Receiver panel |
| 8 | Open Map |
| 9 | Open Files |
| 10 | Open rx-tx.info SDR map |
| 11 | Open openwebrx.de |
| 12 | Open kilohertz021.org |

## Troubleshooting

### MacroDeck ON does not appear

Check that the script is reachable:

```text
https://your-openwebrx.example/static/plugins/receiver/macrodeck/macrodeck.js
```

Also check browser DevTools console for messages starting with:

```text
[MacroDeck]
```

### Buttons do nothing

Make sure MacroDeck is enabled in this browser:

```text
?macrodeck=1
```

Then click inside the OpenWebRX+ page and try the macro pad again.

### Some controls do not work

This plugin depends on OpenWebRX+ browser UI elements and JavaScript APIs. If OpenWebRX+ changes its internal UI, some controls may need adjustment.

### ch57x-keyboard-tool does not see the device

Check the original `ch57x-keyboard-tool` documentation and make sure your macro pad is supported by that tool.

## Documentation

More details:

- `docs/flashing-ch57x.md`
- `docs/install-openwebrx-plugin.md`
- `docs/layout.md`
- `docs/troubleshooting.md`

## Limitations

- This project was developed with AI assistance and manually tested by the author on a real OpenWebRX+ setup and CH57x macro pad.
- This is an early working version.
- The current mapping is made for a 12-button + 4-encoder CH57x macro pad.
- The plugin is tested mainly with one OpenWebRX+ setup.
- OpenWebRX+ updates may require re-applying the `init.js` loader snippet.
- The plugin is disabled by default and must be enabled per browser with `?macrodeck=1`.

## Credits

- OpenWebRX+ project and community
- `ch57x-keyboard-tool` by kriomant
- CH57x macro pad community

## License

MIT License.
