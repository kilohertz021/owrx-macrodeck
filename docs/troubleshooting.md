# Troubleshooting

## MacroDeck ON does not appear

Open OpenWebRX+ with:

`?macrodeck=1`

Example:

`https://your-openwebrx.example/?macrodeck=1`

Then check that the plugin file is reachable:

`https://your-openwebrx.example/static/plugins/receiver/macrodeck/macrodeck.js`

If the file is not found, check that `macrodeck.js` was copied to:

`/usr/lib/python3/dist-packages/htdocs/plugins/receiver/macrodeck/macrodeck.js`

Also check that the loader snippet was added to:

`/usr/lib/python3/dist-packages/htdocs/plugins/receiver/init.js`

Restart OpenWebRX+ after changing files:

`sudo systemctl restart openwebrx`

## Buttons do nothing

Click inside the OpenWebRX+ browser page and try again.

The macro pad works as a USB keyboard. The browser must have focus.

Also check that the macro pad was flashed with:

`mappings/owrx-macrodeck-full-v1.yaml`

## Rotary encoders do nothing

Check the key events in browser DevTools.

The expected encoder keys are:

- Encoder 1: F13 / F14 / F15
- Encoder 2: F16 / F17 / F18
- Encoder 3: F19 / F20 / F21
- Big encoder: F22 / F23 / F24

If these keys are not detected, the macro pad mapping was not flashed correctly.

## Some OpenWebRX+ controls do not work

This plugin uses OpenWebRX+ browser UI elements and JavaScript APIs.

If OpenWebRX+ changes its internal UI, some controls may need updates in `macrodeck.js`.

Check browser DevTools console for messages starting with:

`[MacroDeck]`

## ch57x-keyboard-tool does not detect the macro pad

Check the original `ch57x-keyboard-tool` documentation.

Make sure your device is supported by that tool.

Try another USB cable or USB port.

On Windows, run PowerShell as Administrator if device access fails.

## Plugin stopped working after OpenWebRX+ update

OpenWebRX+ updates may overwrite or change:

`/usr/lib/python3/dist-packages/htdocs/plugins/receiver/init.js`

Check that the loader snippet from:

`install/init-snippet.js`

is still present in `init.js`.

Then restart OpenWebRX+.
