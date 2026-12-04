# MacroDeck userscript v0.2.2 — OpenWebRX+

Use a CH57x macro pad on third-party receivers without installing anything on
the server. **OpenWebRX+ is the primary target.** Compatible functions also work
on standard OpenWebRX; missing features display an `unavailable` message.
The existing macro pad firmware and key mapping are unchanged.

## Installation

1. Install **Tampermonkey** or **Violentmonkey** in your browser.
2. Create a new userscript in the extension dashboard.
3. Replace the template with the complete contents of
   [`owrx-macrodeck.user.js`](../userscript/owrx-macrodeck.user.js), including
   its `==UserScript==` metadata block, and save.
4. Open or reload an OpenWebRX+ receiver. **MacroDeck ON** appears at the top right.
5. Start audio, click the waterfall, and try the encoders.

A userscript manager may also offer installation from the
[raw file](https://raw.githubusercontent.com/kilohertz021/owrx-macrodeck/main/userscript/owrx-macrodeck.user.js).
Use the local file when testing a version that has not been merged into `main`.

Chromium may require **Allow User Scripts** in the manager's extension settings,
or Developer mode depending on the browser version. Follow the manager's prompt,
then reload. See the [Tampermonkey permission guide](https://www.tampermonkey.net/faq.php?locale=en&q=Q209).

## Controls

| Encoder | Counter-clockwise | Press | Clockwise |
|---|---|---|---|
| 1 | Narrower bandwidth | Next available mode | Wider bandwidth |
| 2 | Volume −5 | Mute / restore | Volume +5 |
| 3 | Zoom out | Maximum zoom; double press: minimum zoom | Zoom in |
| Main | Tune down by current step | Show current step | Tune up by current step |

| Button | Action |
|---|---|
| 1 | Smaller tuning step |
| 2 | Larger tuning step |
| 3 | Toggle spectrum |
| 4 | Start / stop audio recording |
| 5 | Short press: SQ ON/OFF; hold: scanner ON/OFF |
| 6 | Toggle noise reduction |
| 7 | Show / hide the Receiver panel |
| 8 | Open this server's Map |
| 9 | Open this server's Files |
| 10 | Open the rx-tx.info SDR map |
| 11 | Open openwebrx.de |
| 12 | Open kilohertz021.org |

Uses the existing F13–F24 and Ctrl+Alt+Shift+1…9/Q/W/E mapping.
After updating the saved script, reload the receiver. The version is shown in
the manager, the overlay tooltip and `owrxMacrodeck.getStatus()`.

Button 5 toggles SQ **immediately on short release**, restoring the previous
threshold when enabled again. Two quick presses are two independent toggles,
returning to the starting state. Hold for **850 ms** to toggle scanning; releasing
a completed hold does not also toggle SQ. Unfinished presses are cancelled when
MacroDeck is disabled, the tab is hidden or the page loses focus. Other buttons
ignore autorepeat; encoder rotations continue to process each key event.

The first SQ activation uses −50 dB, constrained to the receiver slider's range.
Mode cycling follows AM → LSB → USB → CW → FM → WFM → SAM → DATA, skipping
missing or unavailable modes. Digital decoders are not included in this cycle.

Recording requires a visible, enabled REC control. Expand Display/the Receiver
panel first if needed. Map and Files use the server's native links, preserving
reverse-proxy paths and link targets. Your browser may require popup permission
to open new tabs. `Open …` reports the opening command, not a confirmed page load.

OpenWebRX+ uses its native tuning-step list and, where available, its native
tuning helper including airband stepping. Standard OpenWebRX gets a separate
step selector beside the overlay, initially **1 kHz**. This changes the macro
pad's step, not the mouse wheel. It is remembered per origin (protocol + host + port).

Bandwidth stays within the receiver filter limits. In USB/LSB, the edge nearest
the carrier stays fixed. Fixed-bandwidth modes report that the control is unavailable.

## Activation and server-plugin coexistence

The script is enabled by default on recognized receiver pages. The overlay's
**MacroDeck ON/OFF** button remembers your choice for the current origin.
`?macrodeck=1` and `?macrodeck=0` apply when the page loads; without the parameter,
the previous setting is retained.

An active old server plugin takes priority: the userscript displays **Server
plugin active** and leaves events to it to avoid double handling. To test the
userscript on a server with that plugin:

1. Open the receiver with `?macrodeck=0`, preserving other URL parameters.
2. After loading, click **MacroDeck OFF** to enable the userscript.
3. Remove the parameter before reloading again; otherwise it disables the script
   at the next load. The server plugin stays disabled in its separate setting.

Control requires the receiver tab to have focus. Events in input fields,
selectors and editors are left alone. Click the waterfall after choosing a step.
If using the [browser extension](install-extension.md), disable this userscript
and reload first.

## Troubleshooting

### Tampermonkey says the script has not run

A missing startup alert can mean the manager is not injecting the script, or a
syntax error elsewhere prevents the saved script from executing at all. Try
turning the Tampermonkey extension off and back on at `chrome://extensions`,
then reload the receiver. [Similar injection failures](https://github.com/Tampermonkey/tampermonkey/issues/2878)
have occurred even with permissions enabled; this is a possible cause, not a
confirmed diagnosis for every installation.

For an independent check, create a separate script using
[`macrodeck-launch-test.user.js`](../userscript/macrodeck-launch-test.user.js).
It targets `http://yo2mrs.dyndns.org:8073/` and shows a yellow **MacroDeck TEST:
Tampermonkey is running scripts** banner. It does not use receiver APIs or
change radio settings. Disable it after testing. If it runs while the main
script does not, compare the complete saved script with the repository file.

### Other symptoms

- **No overlay:** verify site access, the complete metadata block and that this
  is the receiver page.
- **No response:** click the waterfall, check F13–F24 events, and read the overlay message.
- **Receiver not ready / page API unavailable:** wait for startup. If it persists,
  page JavaScript may be inaccessible or the receiver uses a different API.
  Keep `@sandbox raw` and `@inject-into page`: see
  [Tampermonkey sandbox](https://www.tampermonkey.net/documentation.php#meta:sandbox)
  and [Violentmonkey injection](https://violentmonkey.github.io/api/metadata-block/#inject-into).
- **Diagnostics:** run `owrxMacrodeck.getStatus()` in the page console. It reports
  the version, backend, readiness, tuning step, last command and control
  availability. Include that result, the server address and browser/manager
  when reporting a problem.

The script is self-contained and does not download code from GitHub. Arbitrary
receiver addresses use `@match http://*/*` and `https://*/*`; execution stops on
pages without the receiver panel and waterfall container. You can narrow these
patterns to your own receiver hosts. Frames are excluded: open an embedded
receiver at its direct address.

## Development

Since v0.2.2, the userscript shares a controller with the browser extension.
Edit `src/macrodeck-controller.js` and `src/userscript-header.txt`, then run:

```powershell
node scripts/build-browser.mjs
node scripts/build-browser.mjs --check
node --test --test-isolation=none tests/userscript.test.cjs tests/extension.test.mjs
```

The generated `.user.js` stays standalone; users do not need the source files.
The v0.2.1 controls are preserved, with source identification and handler cleanup
added for coexistence. Tests model both API variants and both generated entrypoints.
They cover all buttons/encoders, limits, gesture timing, cancellation, modifier
release order and duplicate handling. Hardware checks remain necessary for
individual server features.

## Hardware checklist on OpenWebRX+

Check that the active controller is the intended one. **Server plugin active**
means the old server plugin is handling events instead.

1. **Frequency and step:** choose AM/USB and 1 kHz. One main-encoder detent in
   each direction should change frequency by 1 kHz and return it. Change the
   step with buttons 1/2 and confirm it with the main encoder press.
2. **Bandwidth and modes:** narrow/widen in AM, USB and LSB. The carrier-side
   edge should stay fixed in SSB. Test mode cycling.
3. **Volume and zoom:** test both directions, mute/restore, and single/double zoom presses.
4. **Buttons 3/4/6:** test spectrum, start and then stop recording, and NR.
   Keep REC visible. Holding a button must not repeatedly toggle its function.
5. **Button 5:** set SQ to −70 dB with the mouse. Toggle off/on with short
   presses; the threshold should restore immediately. Hold to start and then
   stop scanning. Scanning needs suitable bookmarks/frequencies on the server.
6. **Buttons 7–12:** test Receiver, Map, Files and the three external links.
   Map and Files must belong to the current server.
7. **Cancellation:** start holding button 5, then switch tabs before it fires.
   Returning must not trigger a delayed action.

Report the server, version and any checklist items that behave differently.
The overlay or `getStatus()` helps identify the accepted command.
Adapters were checked against the source of
[OpenWebRX](https://github.com/jketterl/openwebrx/tree/develop/htdocs) and
[OpenWebRX+](https://github.com/luarvique/openwebrx/tree/master/htdocs).
