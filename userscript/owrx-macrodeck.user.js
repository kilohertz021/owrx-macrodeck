// ==UserScript==
// @name         OpenWebRX MacroDeck (encoders)
// @namespace    https://github.com/kilohertz021/owrx-macrodeck
// @version      0.2.2
// @description  Full CH57x MacroDeck controls for OpenWebRX and OpenWebRX+.
// @match        http://*/*
// @match        https://*/*
// @run-at       document-idle
// @grant        none
// @sandbox      raw
// @inject-into  page
// @noframes
// @license      MIT
// ==/UserScript==
// Generated from src/macrodeck-controller.js.
(function () {
// Shared controller. Generate browser entrypoints with: node scripts/build-browser.mjs
function startMacrodeck(runtime) {
  "use strict";
  runtime = runtime || {};

  // Arbitrary receiver domains/ports are supported, but other pages are untouched.
  if (!document.querySelector("#openwebrx-panel-receiver") ||
      !document.querySelector("#webrx-canvas-container") || window.owrxMacrodeck) return;

  const VERSION = runtime.version || "0.2.2";
  const SOURCE = runtime.source || "userscript";
  const ENABLED_KEY = SOURCE === "extension" ? "owrx_macrodeck_extension_enabled" : "owrx_macrodeck_userscript_enabled";
  const STEP_KEY = "owrx_macrodeck_userscript_step";
  const STEPS = [1, 10, 20, 50, 100, 500, 1000, 2500, 5000, 8330, 9000, 10000, 12500, 25000, 50000, 100000];
  const storage = {
    get(key) { try { return localStorage.getItem(key); } catch { return null; } },
    set(key, value) { try { localStorage.setItem(key, String(value)); } catch { /* Session still works. */ } }
  };
  const parameter = new URLSearchParams(window.location.search).get("macrodeck");
  let enabled = storage.get(ENABLED_KEY) !== "0";
  if (SOURCE !== "extension" && (parameter === "0" || parameter === "1")) {
    enabled = parameter === "1";
    storage.set(ENABLED_KEY, parameter);
  }
  let fallbackStep = Number(storage.get(STEP_KEY)) || 1000;
  if (!STEPS.includes(fallbackStep)) fallbackStep = 1000;
  let previousVolume = 70;
  let lastKey = null;
  let lastMessage = null;
  let messageTimer = null;
  let zoomTimer = null;
  let squelchPrevious = -50;
  let button5Held = false;
  let button5LongFired = false;
  let button5LongTimer = null;
  let destroyed = false;

  function serverPluginActive() {
    return !!document.getElementById("kh-macrodeck-overlay");
  }

  function getPanel() {
    if (typeof window.UI?.getDemodulatorPanel === "function") return window.UI.getDemodulatorPanel();
    const jq = window.jQuery || window.$;
    if (typeof jq === "function" && typeof jq.fn?.demodulatorPanel === "function") {
      return jq("#openwebrx-panel-receiver").demodulatorPanel();
    }
    return null;
  }

  function getDemodulator() {
    if (typeof window.UI?.getDemodulator === "function") return window.UI.getDemodulator();
    return getPanel()?.getDemodulator?.() || null;
  }

  function needDemodulator() {
    const demodulator = getDemodulator();
    if (!demodulator) throw new Error("Receiver not ready / page API unavailable");
    return demodulator;
  }

  function formatHz(value) {
    if (Math.abs(value) >= 1000000) return +(value / 1000000).toFixed(6) + " MHz";
    if (Math.abs(value) >= 1000) return +(value / 1000).toFixed(3) + " kHz";
    return value + " Hz";
  }

  function nativeStepSelect() {
    return document.getElementById("openwebrx-tuning-step-listbox");
  }

  function currentStep() {
    const select = nativeStepSelect();
    const value = Number(select?.value);
    return value > 0 && Number.isFinite(value) ? value : fallbackStep;
  }

  function fireInputEvents(element) {
    element.dispatchEvent(new Event("input", { bubbles: true }));
    element.dispatchEvent(new Event("change", { bubbles: true }));
  }

  const overlay = document.createElement("div");
  overlay.id = "owrx-macrodeck-userscript-overlay";
  overlay.title = "MacroDeck " + SOURCE + " v" + VERSION;
  overlay.style.cssText = "position:fixed;right:16px;top:76px;z-index:999999;background:rgba(0,0,0,.85);color:white;padding:9px 12px;border-radius:8px;font:13px sans-serif;box-shadow:0 2px 10px #0006";
  const toggle = document.createElement("button");
  toggle.type = "button";
  toggle.style.cssText = "font:inherit;cursor:pointer;margin-right:8px";
  const status = document.createElement("span");
  const stepSelect = document.createElement("select");
  stepSelect.title = "Tuning step (buttons 1 / 2)";
  stepSelect.style.cssText = "font:inherit;margin-left:8px";
  for (const step of STEPS) {
    const option = document.createElement("option");
    option.value = String(step);
    option.textContent = formatHz(step);
    stepSelect.appendChild(option);
  }
  stepSelect.value = String(fallbackStep);
  overlay.append(toggle, status, stepSelect);
  document.body.appendChild(overlay);

  function render() {
    toggle.textContent = enabled ? "MacroDeck ON" : "MacroDeck OFF";
    toggle.setAttribute("aria-pressed", String(enabled));
    stepSelect.hidden = !!nativeStepSelect() || !enabled || serverPluginActive();
    status.textContent = serverPluginActive() ? "Server plugin active" :
      enabled ? "Step " + formatHz(currentStep()) : "Click to enable";
  }

  function showMessage(message) {
    lastMessage = message;
    status.textContent = message;
    clearTimeout(messageTimer);
    messageTimer = setTimeout(render, 1600);
  }

  function cancelZoomPress() {
    clearTimeout(zoomTimer);
    zoomTimer = null;
  }

  function canControl() {
    return !destroyed && enabled && !serverPluginActive() && !document.hidden;
  }

  function cancelPendingInput() {
    cancelZoomPress();
    clearTimeout(button5LongTimer);
    button5LongTimer = null;
    button5Held = button5LongFired = false;
    pressed.clear();
  }

  function setEnabled(value) {
    if (destroyed) return;
    enabled = !!value;
    storage.set(ENABLED_KEY, enabled ? "1" : "0");
    cancelPendingInput();
    clearTimeout(messageTimer);
    render();
  }
  toggle.addEventListener("click", () => setEnabled(!enabled));
  stepSelect.addEventListener("change", () => {
    fallbackStep = Number(stepSelect.value);
    storage.set(STEP_KEY, fallbackStep);
    render();
  });

  function changeStep(direction) {
    const select = nativeStepSelect();
    if (select?.options.length) {
      select.selectedIndex = Math.max(0, Math.min(select.options.length - 1, select.selectedIndex + direction));
      fireInputEvents(select);
    } else {
      const index = STEPS.indexOf(fallbackStep);
      fallbackStep = STEPS[Math.max(0, Math.min(STEPS.length - 1, index + direction))];
      storage.set(STEP_KEY, fallbackStep);
      stepSelect.value = String(fallbackStep);
    }
    showMessage("Step " + formatHz(currentStep()));
  }

  function tune(direction) {
    const demodulator = needDemodulator();
    if (typeof demodulator.get_offset_frequency !== "function" ||
        typeof demodulator.set_offset_frequency !== "function") throw new Error("Tuning API unavailable");
    // OpenWebRX+ implements grid snapping and the special airband step here.
    if (nativeStepSelect() && typeof window.tuneBySteps === "function") {
      window.tuneBySteps(direction);
    } else {
      const next = demodulator.get_offset_frequency() + direction * currentStep();
      if (Number.isFinite(window.bandwidth) && Math.abs(next) > window.bandwidth / 2) {
        showMessage("Receiver band edge");
        return;
      }
      demodulator.set_offset_frequency(next);
    }
    showMessage("Tune " + (direction > 0 ? "+" : "−") + formatHz(currentStep()));
  }

  function volumeSlider() {
    const slider = document.querySelector("#openwebrx-panel-volume");
    if (!slider) throw new Error("Volume control unavailable");
    return slider;
  }

  function toggleMute() {
    if (typeof window.UI?.toggleMute === "function") window.UI.toggleMute();
    else if (typeof window.toggleMute === "function") window.toggleMute();
    else {
      const slider = volumeSlider();
      if (Number(slider.value) > 0) {
        previousVolume = Number(slider.value);
        slider.value = "0";
      } else slider.value = String(previousVolume);
      fireInputEvents(slider);
    }
    showMessage("Volume " + volumeSlider().value);
  }

  function changeVolume(direction) {
    const slider = volumeSlider();
    // Use the native mute state so its button and disabled slider stay in sync.
    if (slider.disabled && document.querySelector(".openwebrx-mute-button.muted")) toggleMute();
    if (slider.disabled) throw new Error("Volume control disabled");
    const min = slider.min === "" ? 0 : Number(slider.min);
    const max = slider.max === "" ? 150 : Number(slider.max);
    slider.value = String(Math.max(min, Math.min(max, Number(slider.value) + direction * 5)));
    fireInputEvents(slider);
    showMessage("Volume " + slider.value);
  }

  const zoomActions = {
    out: ["zoomOutOneStep", "Zoom out one step"],
    in: ["zoomInOneStep", "Zoom in one step"],
    min: ["zoomOutTotal", "Zoom out totally"],
    max: ["zoomInTotal", "Zoom in totally"]
  };

  function zoom(action) {
    const [fn, title] = zoomActions[action];
    if (typeof window[fn] === "function") window[fn]();
    else {
      const button = Array.from(document.querySelectorAll(".openwebrx-zoom-button"))
        .find(element => element.title?.toLowerCase() === title.toLowerCase());
      if (!button) throw new Error("Zoom control unavailable");
      button.click();
    }
    showMessage(title);
  }

  function zoomPress() {
    if (zoomTimer !== null) {
      cancelZoomPress();
      zoom("min");
    } else zoomTimer = setTimeout(() => {
      zoomTimer = null;
      if (canControl()) run(() => zoom("max"));
    }, 350);
  }

  function changeBandwidth(direction) {
    const demodulator = needDemodulator();
    if (typeof demodulator.getBandpass !== "function" ||
        typeof demodulator.setBandpass !== "function") throw new Error("Bandwidth API unavailable");
    const bandpass = demodulator.getBandpass();
    if (!Number.isFinite(bandpass.low_cut) || !Number.isFinite(bandpass.high_cut)) {
      throw new Error("Bandwidth fixed in this mode");
    }
    const filter = demodulator.filter;
    const limits = typeof filter?.getLimits === "function" ? filter.getLimits() : filter?.limits;
    if (!Number.isFinite(limits?.low) || !Number.isFinite(limits?.high)) {
      throw new Error("Filter limits unavailable");
    }
    const minimum = filter.min_passband || 100;
    let low = bandpass.low_cut;
    let high = bandpass.high_cut;
    // Keep the carrier-side edge fixed for SSB rather than widening across it.
    if (low >= 0) high += direction * 500;
    else if (high <= 0) low -= direction * 500;
    else { low -= direction * 500; high += direction * 500; }
    low = Math.max(limits.low, low);
    high = Math.min(limits.high, high);
    if (high - low < minimum || high <= low) {
      showMessage("Bandwidth min");
      return;
    }
    if (low === bandpass.low_cut && high === bandpass.high_cut) {
      showMessage("Bandwidth max");
      return;
    }
    demodulator.setBandpass({ low_cut: low, high_cut: high });
    showMessage("BW " + formatHz(high - low));
  }

  function nextMode() {
    const order = ["am", "lsb", "usb", "cw", "fm", "wfm", "sam", "data"];
    const modeName = value => {
      const mode = String(value || "").toLowerCase();
      return mode === "nfm" ? "fm" : mode;
    };
    const buttons = Array.from(document.querySelectorAll(".openwebrx-demodulator-button[data-modulation]"))
      .filter(button => !button.hidden && !button.classList.contains("disabled") && button.getClientRects().length)
      .filter(button => order.includes(modeName(button.getAttribute("data-modulation"))))
      .sort((a, b) => order.indexOf(modeName(a.getAttribute("data-modulation"))) - order.indexOf(modeName(b.getAttribute("data-modulation"))));
    if (!buttons.length) throw new Error("Mode controls unavailable");
    const current = modeName(needDemodulator().get_modulation?.());
    const index = buttons.findIndex(button => modeName(button.getAttribute("data-modulation")) === current);
    const next = buttons[(index + 1) % buttons.length];
    next.click();
    showMessage("Mode " + next.textContent.trim());
  }

  function clickControl(selector, label) {
    const button = document.querySelector(selector);
    if (!button || button.disabled || button.classList.contains("disabled")) {
      throw new Error(label + " unavailable on this receiver");
    }
    button.click();
    showMessage(label);
  }

  function toggleSpectrum() {
    if (typeof window.UI?.toggleSpectrum === "function") {
      window.UI.toggleSpectrum();
      showMessage(typeof window.UI.spectrum === "boolean" ? "Spectrum " + (window.UI.spectrum ? "ON" : "OFF") : "Spectrum toggle");
    } else clickControl('[title="Toggle spectrum display"]', "Spectrum toggle");
  }

  function toggleRecording() {
    // The server may disallow recording, in which case it hides this control.
    const button = document.querySelector(".openwebrx-record-button");
    if (!button || button.disabled || button.classList.contains("disabled") || !button.getClientRects().length) {
      throw new Error("Recording unavailable (control hidden or disabled)");
    }
    if (typeof window.UI?.toggleRecording === "function") window.UI.toggleRecording();
    else button.click();
    const recording = window.audioEngine?.recording;
    showMessage(typeof recording === "boolean" ? "Recording " + (recording ? "ON" : "OFF") : "Recording toggle");
  }

  function squelchSlider() {
    const slider = document.querySelector(".openwebrx-squelch-slider");
    if (!slider || slider.disabled || getPanel()?.squelchAvailable?.() === false) {
      throw new Error("Squelch unavailable in this mode");
    }
    return slider;
  }

  function setSquelchMinimum() {
    const slider = squelchSlider();
    const min = slider.min === "" ? -150 : Number(slider.min);
    if (Number(slider.value) > min) squelchPrevious = Number(slider.value);
    slider.value = String(min);
    fireInputEvents(slider);
    showMessage("SQ OFF " + min + " dB");
  }

  function toggleSquelch() {
    const slider = squelchSlider();
    const min = slider.min === "" ? -150 : Number(slider.min);
    if (Number(slider.value) > min) return setSquelchMinimum();
    const max = slider.max === "" ? 0 : Number(slider.max);
    const restored = squelchPrevious > min ? squelchPrevious : min + (Number(slider.step) || 1);
    slider.value = String(Math.max(min, Math.min(max, restored)));
    fireInputEvents(slider);
    showMessage("SQ ON " + slider.value + " dB");
  }

  function toggleScanner() {
    if (typeof window.UI?.toggleScanner !== "function" || typeof window.scanner?.isRunning !== "function") {
      throw new Error("Scanner unavailable on this receiver");
    }
    needDemodulator();
    window.UI.toggleScanner();
    showMessage("Scanner " + (window.scanner.isRunning() ? "ON" : "OFF"));
  }

  function button5Down() {
    button5Held = true;
    button5LongFired = false;
    button5LongTimer = setTimeout(() => {
      button5LongTimer = null;
      if (!button5Held || !canControl()) return;
      button5LongFired = true;
      run(toggleScanner);
    }, 850);
  }

  function button5Up() {
    clearTimeout(button5LongTimer);
    button5LongTimer = null;
    button5Held = false;
    if (button5LongFired) { button5LongFired = false; return; }
    // Toggle immediately on release; a completed hold only controls the scanner.
    run(toggleSquelch);
  }

  function toggleNoiseReduction() {
    if (typeof window.UI?.toggleNR === "function") {
      needDemodulator();
      window.UI.toggleNR();
      showMessage(typeof window.UI.nrEnabled === "boolean" ? "NR " + (window.UI.nrEnabled ? "ON" : "OFF") : "NR toggle");
    } else clickControl(".openwebrx-nr-toggle", "NR toggle");
  }

  function navigationLink(name) {
    // Use the server's own link to preserve reverse-proxy prefixes and targets.
    return Array.from(document.querySelectorAll(".openwebrx-main-buttons a[href]"))
      .find(link => String(link.textContent).trim().toLowerCase() === name.toLowerCase() ||
        new RegExp("(?:^|/)" + name.toLowerCase() + "(?:[/?#-]|$)").test(link.getAttribute("href") || ""));
  }

  function openNavigation(name) {
    const link = navigationLink(name);
    if (!link) throw new Error(name + " unavailable on this receiver");
    link.click();
    showMessage("Open " + name);
  }

  function openExternal(url, label) {
    // noopener makes window.open() return null even on success. A native link
    // avoids incorrectly reporting successful openings as blocked popups.
    const link = document.createElement("a");
    link.href = url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    document.body.appendChild(link);
    try { link.click(); } finally { link.remove(); }
    showMessage("Open " + label);
  }

  function run(action) {
    try { action(); }
    catch (error) {
      showMessage(error.message || "Control unavailable");
      console.warn("[MacroDeck " + SOURCE + "]", error);
    }
  }

  const actions = {
    F13: () => changeBandwidth(-1), F14: nextMode, F15: () => changeBandwidth(1),
    F16: () => changeVolume(-1), F17: toggleMute, F18: () => changeVolume(1),
    F19: () => zoom("out"), F20: zoomPress, F21: () => zoom("in"),
    F22: () => tune(-1), F23: () => showMessage("Step " + formatHz(currentStep())), F24: () => tune(1)
  };
  const buttonActions = {
    Digit1: () => changeStep(-1), Digit2: () => changeStep(1),
    Digit3: toggleSpectrum, Digit4: toggleRecording, Digit5: button5Down,
    Digit6: toggleNoiseReduction,
    Digit7: () => clickControl('[data-toggle-panel="openwebrx-panel-receiver"]', "Receiver panel toggle"),
    Digit8: () => openNavigation("Map"), Digit9: () => openNavigation("Files"),
    KeyQ: () => openExternal("https://rx-tx.info/map-sdr-points", "rx-tx.info"),
    KeyW: () => openExternal("https://www.openwebrx.de/", "openwebrx.de"),
    KeyE: () => openExternal("https://kilohertz021.org/", "kilohertz021.org")
  };
  const pressKeys = new Set(["F14", "F17", "F20", "F23", ...Object.keys(buttonActions)]);
  const pressed = new Set();

  function actionFor(event) {
    if (actions[event.code]) return actions[event.code];
    if (event.ctrlKey && event.altKey && event.shiftKey && !event.metaKey) {
      return buttonActions[event.code] || null;
    }
    return null;
  }

  const handleKeyDown = event => {
    const action = actionFor(event);
    if (!action || !enabled || document.hidden) return;
    // An older server plugin has no cooperation API. Give it priority to avoid
    // applying each detent twice, regardless of listener registration order.
    if (serverPluginActive()) { render(); return; }
    const target = event.composedPath?.()[0] || event.target;
    if (target?.closest?.("input, textarea, select, [contenteditable]:not([contenteditable='false'])")) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    lastKey = event.code;
    if (pressKeys.has(event.code)) {
      if (event.repeat || pressed.has(event.code)) return;
      pressed.add(event.code);
    }
    run(action);
  };
  const handleKeyUp = event => {
    const wasPressed = pressed.delete(event.code);
    if (wasPressed && canControl()) {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (event.code === "Digit5") button5Up();
    }
  };
  const handleVisibilityChange = () => { if (document.hidden) cancelPendingInput(); };
  const handleStorage = event => {
    if (SOURCE === "extension" && event.key === ENABLED_KEY) setEnabled(event.newValue !== "0");
  };
  window.addEventListener("keydown", handleKeyDown, true);
  window.addEventListener("keyup", handleKeyUp, true);
  window.addEventListener("blur", cancelPendingInput);
  window.addEventListener("storage", handleStorage);
  document.addEventListener("visibilitychange", handleVisibilityChange);
  const observedStepSelect = nativeStepSelect();
  observedStepSelect?.addEventListener("change", render);

  // Diagnostics and an enable switch, without dumping page state.
  const controller = {
    version: VERSION,
    source: SOURCE,
    setEnabled,
    destroy() {
      if (destroyed) return;
      setEnabled(false);
      destroyed = true;
      window.removeEventListener("keydown", handleKeyDown, true);
      window.removeEventListener("keyup", handleKeyUp, true);
      window.removeEventListener("blur", cancelPendingInput);
      window.removeEventListener("storage", handleStorage);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      observedStepSelect?.removeEventListener("change", render);
      overlay.remove();
      if (window.owrxMacrodeck === controller) delete window.owrxMacrodeck;
    },
    getStatus() {
      let demodulator = null;
      try { demodulator = getDemodulator(); } catch { /* Receiver still starting. */ }
      const recording = document.querySelector(".openwebrx-record-button");
      return {
        version: VERSION, source: SOURCE, enabled, serverPluginActive: serverPluginActive(),
        backend: typeof window.UI?.getDemodulator === "function" ? "OpenWebRX+ UI" : "OpenWebRX jQuery panel",
        demodulatorReady: !!demodulator, stepHz: currentStep(),
        nativeStep: !!nativeStepSelect(), lastKey, lastMessage,
        controls: {
          spectrum: typeof window.UI?.toggleSpectrum === "function" || !!document.querySelector('[title="Toggle spectrum display"]'),
          recording: !!recording && !recording.disabled && !recording.classList.contains("disabled") && !!recording.getClientRects().length,
          squelch: !!document.querySelector(".openwebrx-squelch-slider") && !document.querySelector(".openwebrx-squelch-slider").disabled,
          scanner: typeof window.UI?.toggleScanner === "function" && typeof window.scanner?.isRunning === "function",
          noiseReduction: typeof window.UI?.toggleNR === "function" || !!document.querySelector(".openwebrx-nr-toggle"),
          receiverPanel: !!document.querySelector('[data-toggle-panel="openwebrx-panel-receiver"]'),
          map: !!navigationLink("Map"), files: !!navigationLink("Files")
        }
      };
    }
  };
  window.owrxMacrodeck = controller;
  render();
  console.info("[MacroDeck " + SOURCE + "]", VERSION, "loaded; diagnostics: owrxMacrodeck.getStatus()");
}

startMacrodeck();
})();
