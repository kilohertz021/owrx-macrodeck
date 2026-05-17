# OpenWebRX+ MacroDeck for CH57x

A browser-side MacroDeck controller for OpenWebRX+ using a CH57x USB HID macro pad with 12 keys and 4 rotary encoders.

The macro pad is programmed as a normal USB keyboard. The OpenWebRX+ plugin listens for those key events and maps them to OpenWebRX+ receiver controls.

## Current features

- Frequency tuning with the big encoder using the current OpenWebRX+ tuning step
- Tuning step down/up buttons
- Volume control and mute
- Bandwidth narrower/wider
- Modulation mode cycling
- Waterfall zoom controls
- Squelch ON/OFF, SQ minimum, scanner toggle
- NR toggle
- Spectrum display toggle
- Audio recording button
- Receiver / Map / Files buttons
- External links

## Safety model

The plugin is disabled by default.

Enable it only in your browser:

    https://your-openwebrx.example/?macrodeck=1

Disable it:

    https://your-openwebrx.example/?macrodeck=0

This means normal OpenWebRX+ visitors are not affected.

## Hardware

Tested with a CH57x-based macro pad:

- 12 keys
- 4 rotary encoders
- each encoder also has a push action

## Repository layout

    macrodeck.js                         OpenWebRX+ receiver plugin
    mappings/owrx-macrodeck-full-v1.yaml CH57x keyboard mapping
    docs/flashing-ch57x.md               How to flash the macro pad
    docs/install-openwebrx-plugin.md     How to install the OpenWebRX+ plugin
    docs/layout.md                       Current key and encoder layout

## Status

Experimental but working on OpenWebRX+ with a CH57x HID macro pad.
