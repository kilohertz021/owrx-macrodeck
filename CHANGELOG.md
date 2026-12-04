# Changelog

## Unreleased

- Chrome/Chromium Manifest V3 extension v0.1.1 with a popup, optional per-host access and automatic activation on saved receiver origins.
- Shared controller source for the extension and standalone userscript v0.2.2; reproducible dependency-free build.
- Receiver-only activation, userscript/server-plugin conflict detection and immediate stop/cleanup on extension disable.
- Extension installation guide and tests for lifecycle, saved origins, permissions and ports.
- English interface, errors and installation guides; a bright orange dial icon in toolbar and management sizes.

## Userscript v0.2.1 - 2026-12-04

- Standalone userscript v0.2.1, prioritizing OpenWebRX+, without server installation.
- Frequency, bandwidth, mode cycling, volume/mute and single/double-press zoom controls.
- Native OpenWebRX+ tuning steps and a persistent fallback step selector for OpenWebRX.
- All 12 buttons: tuning step, spectrum, recording, SQ/scanner gestures, NR, receiver panel and navigation.
- Simplified userscript button 5: immediate SQ toggle on short release, scanner on hold; removed double-tap recognition and its 420 ms delay.
- Original analogue mode order, native link targets and reverse-proxy paths, repeat suppression and gesture cancellation on blur/disable.
- Server-plugin coexistence, control availability diagnostics and a manual hardware verification checklist.
- Installation guide and dependency-free adapter tests.

## v0.6 / v20 - 2026-05-17

Initial public-ready working version.

### Added

- CH57x macro pad support as a browser-side OpenWebRX+ controller
- Big encoder frequency tuning using the current OpenWebRX+ tuning step
- Tuning step down/up buttons
- Volume down/up and mute/unmute
- Bandwidth narrower/wider controls
- Modulation mode cycling
- Waterfall zoom controls
- Squelch ON/OFF, SQ minimum and scanner toggle
- NR ON/OFF toggle
- Receiver / Map / Files navigation buttons
- External quick links
- Local browser enable/disable switch using `?macrodeck=1` and `?macrodeck=0`
