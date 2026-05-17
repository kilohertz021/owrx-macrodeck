(function () {
  "use strict";

  const STORAGE_KEY = "kh_macrodeck_enabled";
  const PARAM_NAME = "macrodeck";

  const params = new URLSearchParams(window.location.search);
  const paramValue = params.get(PARAM_NAME);

  if (paramValue === "1") {
    localStorage.setItem(STORAGE_KEY, "1");
  }

  if (paramValue === "0") {
    localStorage.removeItem(STORAGE_KEY);
  }

  const enabled = localStorage.getItem(STORAGE_KEY) === "1";

  function createOverlay() {
    let box = document.getElementById("kh-macrodeck-overlay");

    if (box) {
      return box;
    }

    box = document.createElement("div");
    box.id = "kh-macrodeck-overlay";
    box.style.cssText = [
      "position: fixed",
      "right: 16px",
      "top: 76px",
      "z-index: 999999",
      "background: rgba(0,0,0,.82)",
      "color: #fff",
      "padding: 9px 13px",
      "border-radius: 10px",
      "font: 14px sans-serif",
      "pointer-events: none",
      "box-shadow: 0 2px 10px rgba(0,0,0,.35)",
      "opacity: .95"
    ].join(";");

    box.textContent = "MacroDeck ON";
    document.body.appendChild(box);
    return box;
  }

  let overlayTimer = null;

  function showMessage(text) {
    const box = createOverlay();
    box.textContent = "MacroDeck: " + text;

    clearTimeout(overlayTimer);
    overlayTimer = setTimeout(function () {
      box.textContent = "MacroDeck ON";
    }, 1200);
  }

  function fireInputEvents(el) {
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
  }

  function clickElement(el, label) {
    if (!el) {
      showMessage(label + " not found");
      console.warn("[MacroDeck] element not found:", label);
      return false;
    }

    el.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true, view: window }));
    el.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true, view: window }));
    el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, view: window }));

    showMessage(label);
    console.log("[MacroDeck] clicked:", label, el);
    return true;
  }

  function clickByTitle(title) {
    const wanted = String(title || "").trim().toLowerCase();

    const el = [].slice.call(document.querySelectorAll("div, button, span, a"))
      .find(function (node) {
        return String(node.title || "").trim().toLowerCase() === wanted;
      });

    return clickElement(el, title);
  }

  function normalizeText(s) {
    return String(s || "").replace(/\s+/g, " ").trim().toUpperCase();
  }

  function normalizeButtonText(s) {
    return String(s || "").replace(/\s+/g, " ").trim().toLowerCase();
  }

  function clickTopButtonByText(text) {
    const wanted = normalizeButtonText(text);

    const candidates = [].slice.call(document.querySelectorAll("div, button, span, a"))
      .filter(function (el) {
        const cls = String(el.className || "").toLowerCase();
        const txt = normalizeButtonText(el.innerText || el.textContent || "");
        return txt === wanted && (cls.includes("button") || cls.includes("openwebrx"));
      });

    return clickElement(candidates[0], text);
  }

  function openExternalUrl(url, label) {
    const opened = window.open(url, "_blank", "noopener,noreferrer");

    if (!opened) {
      showMessage(label + " blocked");
      console.warn("[MacroDeck] popup blocked:", url);
      return;
    }

    showMessage(label);
    console.log("[MacroDeck] opened:", url);
  }

  function findRangeByTitlePart(part) {
    const wanted = String(part || "").toLowerCase();

    return [].slice.call(document.querySelectorAll('input[type="range"]'))
      .find(function (el) {
        return String(el.title || "").toLowerCase().includes(wanted);
      });
  }

  function setRangeValue(slider, value, label) {
    if (!slider) {
      showMessage(label + " not found");
      console.warn("[MacroDeck] slider not found:", label);
      return;
    }

    const min = Number(slider.min || 0);
    const max = Number(slider.max || 100);
    const next = Math.max(min, Math.min(max, value));

    slider.value = String(next);
    fireInputEvents(slider);

    showMessage(label);
    console.log("[MacroDeck]", label, next);
  }

  function findVolumeSlider() {
    const ranges = [].slice.call(document.querySelectorAll('input[type="range"]'));

    const byTitle = ranges.find(function (el) {
      return String(el.title || "").toLowerCase().includes("vol");
    });

    return byTitle || ranges[0] || null;
  }

  let previousVolume = null;

  function changeVolume(delta) {
    const slider = findVolumeSlider();

    if (!slider) {
      showMessage("volume slider not found");
      console.warn("[MacroDeck] volume slider not found");
      return;
    }

    const min = Number(slider.min || 0);
    const max = Number(slider.max || 150);
    const current = Number(slider.value || 0);
    const next = Math.max(min, Math.min(max, current + delta));

    slider.value = String(next);
    fireInputEvents(slider);

    if (next > 0) {
      previousVolume = next;
    }

    showMessage("Volume " + next);
    console.log("[MacroDeck] volume", current, "->", next);
  }

  function toggleMute() {
    const slider = findVolumeSlider();

    if (!slider) {
      showMessage("volume slider not found");
      console.warn("[MacroDeck] volume slider not found");
      return;
    }

    const min = Number(slider.min || 0);
    const current = Number(slider.value || 0);

    if (current > min) {
      previousVolume = current;
      slider.value = String(min);
      fireInputEvents(slider);
      showMessage("Mute");
      console.log("[MacroDeck] mute, previous volume", previousVolume);
      return;
    }

    const restored = previousVolume || 70;
    slider.value = String(restored);
    fireInputEvents(slider);
    showMessage("Volume " + restored);
    console.log("[MacroDeck] unmute, restored volume", restored);
  }

  function getDemodulator() {
    if (!window.UI || typeof window.UI.getDemodulator !== "function") {
      return null;
    }

    return window.UI.getDemodulator();
  }

  function formatFrequencyHz(hz) {
    const abs = Math.abs(hz);

    if (abs >= 1000000) {
      return (hz / 1000000).toFixed(3).replace(/\.?0+$/, "") + " MHz";
    }

    if (abs >= 1000) {
      return (hz / 1000).toFixed(3).replace(/\.?0+$/, "") + " kHz";
    }

    return Math.round(hz) + " Hz";
  }

  function parseFrequencyHz(value) {
    const s = String(value || "")
      .trim()
      .replace(",", ".")
      .toLowerCase();

    const m = s.match(/(-?\d+(?:\.\d+)?)\s*(mhz|khz|hz)?/i);

    if (!m) {
      return null;
    }

    const n = Number(m[1]);
    const unit = m[2] || "hz";

    if (!Number.isFinite(n)) {
      return null;
    }

    if (unit === "mhz") {
      return n * 1000000;
    }

    if (unit === "khz") {
      return n * 1000;
    }

    return n;
  }

  function findTuningStepSelect() {
    return document.querySelector("#openwebrx-tuning-step-listbox")
      || [].slice.call(document.querySelectorAll("select")).find(function (el) {
        const id = String(el.id || "").toLowerCase();
        const cls = String(el.className || "").toLowerCase();
        return id.includes("tuning-step") || cls.includes("tuning-step");
      });
  }

  function getCurrentTuningStepHz() {
    const select = findTuningStepSelect();

    if (!select) {
      console.warn("[MacroDeck] tuning step select not found, fallback to 1000 Hz");
      return 1000;
    }

    const option = select.options[select.selectedIndex];
    const candidates = [
      option && option.text,
      option && option.value,
      select.value
    ];

    for (const candidate of candidates) {
      const hz = parseFrequencyHz(candidate);

      if (hz && hz > 0) {
        return hz;
      }
    }

    console.warn("[MacroDeck] cannot parse tuning step, fallback to 1000 Hz");
    return 1000;
  }

  function showCurrentTuningStep() {
    const stepHz = getCurrentTuningStepHz();
    showMessage("Step " + formatFrequencyHz(stepHz));
    console.log("[MacroDeck] current tuning step", stepHz);
  }

  function changeTuningStep(direction) {
    const select = findTuningStepSelect();

    if (!select || !select.options || select.options.length === 0) {
      showMessage("tuning step not found");
      console.warn("[MacroDeck] tuning step select not found");
      return;
    }

    const current = select.selectedIndex >= 0 ? select.selectedIndex : 0;
    const next = Math.max(0, Math.min(select.options.length - 1, current + direction));

    if (next === current) {
      showMessage(direction > 0 ? "Step max" : "Step min");
      console.log("[MacroDeck] tuning step limit reached", current);
      return;
    }

    select.selectedIndex = next;
    select.value = select.options[next].value;
    fireInputEvents(select);

    const label = select.options[next].text || formatFrequencyHz(getCurrentTuningStepHz());
    showMessage("Step " + label);
    console.log("[MacroDeck] tuning step", current, "->", next, label);
  }

  function tuneByCurrentStep(direction) {
    const d = getDemodulator();

    if (!d || typeof d.get_offset_frequency !== "function" || typeof d.set_offset_frequency !== "function") {
      showMessage("tuning API not found");
      console.warn("[MacroDeck] demodulator tuning API not found");
      return;
    }

    const stepHz = getCurrentTuningStepHz();
    const currentOffset = d.get_offset_frequency();
    const nextOffset = currentOffset + direction * stepHz;

    d.set_offset_frequency(nextOffset);

    const sign = direction > 0 ? "+" : "-";
    showMessage("Tune " + sign + formatFrequencyHz(stepHz));

    console.log("[MacroDeck] tune", {
      stepHz,
      currentOffset,
      nextOffset
    });
  }

  function formatBandwidthHz(widthHz) {
    if (widthHz >= 1000) {
      return (widthHz / 1000).toFixed(1).replace(".0", "") + " kHz";
    }

    return Math.round(widthHz) + " Hz";
  }

  function changeBandwidth(direction) {
    const d = getDemodulator();

    if (!d || typeof d.getBandpass !== "function" || typeof d.setBandpass !== "function") {
      showMessage("bandwidth control not found");
      console.warn("[MacroDeck] demodulator bandpass API not found");
      return;
    }

    const b = d.getBandpass();
    const step = 500;

    const limits = d.filter && d.filter.limits ? d.filter.limits : {};
    const minLow = Number.isFinite(limits.low) ? limits.low : -20000;
    const maxHigh = Number.isFinite(limits.high) ? limits.high : 20000;
    const minPassband = d.filter && Number.isFinite(d.filter.min_passband)
      ? d.filter.min_passband
      : 100;

    let nextLow = b.low_cut;
    let nextHigh = b.high_cut;

    if (direction < 0) {
      nextLow = b.low_cut + step;
      nextHigh = b.high_cut - step;

      if (nextHigh - nextLow < minPassband) {
        showMessage("Bandwidth min");
        console.log("[MacroDeck] bandwidth min reached", b);
        return;
      }
    } else {
      nextLow = Math.max(minLow, b.low_cut - step);
      nextHigh = Math.min(maxHigh, b.high_cut + step);

      if (nextLow === b.low_cut && nextHigh === b.high_cut) {
        showMessage("Bandwidth max");
        console.log("[MacroDeck] bandwidth max reached", b);
        return;
      }
    }

    const next = {
      low_cut: nextLow,
      high_cut: nextHigh
    };

    d.setBandpass(next);

    const width = next.high_cut - next.low_cut;
    showMessage("BW " + formatBandwidthHz(width));
    console.log("[MacroDeck] bandpass", b, "->", next);
  }

  const modeCycle = ["AM", "LSB", "USB", "CW", "FM", "WFM", "SAM", "DATA"];

  function findModeButtons() {
    return [].slice.call(document.querySelectorAll("div, button, span, a"))
      .filter(function (el) {
        const text = normalizeText(el.textContent || el.innerText || "");
        const cls = String(el.className || "");
        return modeCycle.includes(text) && cls.toLowerCase().includes("demodulator");
      });
  }

  function getCurrentModeFromUi() {
    const buttons = findModeButtons();

    const active = buttons.find(function (el) {
      return String(el.className || "").toLowerCase().includes("highlighted");
    });

    if (active) {
      return normalizeText(active.textContent || active.innerText || "");
    }

    const d = getDemodulator();
    const mod = normalizeText(d && typeof d.get_modulation === "function" ? d.get_modulation() : "");

    if (mod === "NFM") {
      return "FM";
    }

    return mod;
  }

  function clickMode(mode) {
    const buttons = findModeButtons();

    const btn = buttons.find(function (el) {
      return normalizeText(el.textContent || el.innerText || "") === mode;
    });

    if (!btn) {
      showMessage("mode not found: " + mode);
      console.warn("[MacroDeck] mode button not found:", mode);
      return false;
    }

    clickElement(btn, "Mode " + mode);
    console.log("[MacroDeck] mode", mode);
    return true;
  }

  function nextMode() {
    const current = getCurrentModeFromUi();
    const idx = modeCycle.indexOf(current);
    const next = modeCycle[(idx >= 0 ? idx + 1 : 0) % modeCycle.length];

    clickMode(next);
  }

  function clickZoomByTitle(title) {
    const btn = [].slice.call(document.querySelectorAll(".openwebrx-zoom-button"))
      .find(function (el) {
        return String(el.title || "").trim().toLowerCase() === title.toLowerCase();
      });

    return clickElement(btn, title);
  }

  let zoomPressTimer = null;
  const zoomDoublePressMs = 350;

  function handleZoomPress() {
    if (zoomPressTimer) {
      clearTimeout(zoomPressTimer);
      zoomPressTimer = null;
      clickZoomByTitle("Zoom out totally");
      return;
    }

    zoomPressTimer = setTimeout(function () {
      zoomPressTimer = null;
      clickZoomByTitle("Zoom in totally");
    }, zoomDoublePressMs);
  }

  function findSquelchToggle() {
    const direct = document.querySelector(".openwebrx-squelch-toggle")
      || document.querySelector(".openwebrx-sq-toggle")
      || document.querySelector(".openwebrx-squelch-auto");

    if (direct) {
      return direct;
    }

    const sqSlider = findRangeByTitlePart("squ");

    if (sqSlider) {
      const sr = sqSlider.getBoundingClientRect();

      const candidates = [].slice.call(document.querySelectorAll("div, button, span, a"))
        .map(function (el) {
          const r = el.getBoundingClientRect();

          return {
            el: el,
            className: String(el.className || "").toLowerCase(),
            title: String(el.title || "").toLowerCase(),
            text: String(el.innerText || el.textContent || "").trim().toLowerCase(),
            x: r.left,
            w: r.width,
            h: r.height,
            right: r.right,
            distY: Math.abs((r.top + r.bottom) / 2 - (sr.top + sr.bottom) / 2),
            leftOfSlider: r.right <= sr.left + 15
          };
        })
        .filter(function (x) {
          return (
            x.w > 0 &&
            x.h > 0 &&
            x.leftOfSlider &&
            x.distY < 22 &&
            (
              x.className.includes("squelch") ||
              x.className.includes("sq") ||
              x.title.includes("squelch") ||
              x.text === "sq"
            )
          );
        })
        .sort(function (a, b) {
          return b.x - a.x;
        });

      if (candidates[0]) {
        return candidates[0].el;
      }
    }

    return null;
  }

  let button5PreviousSquelch = -50;

  function toggleSquelchSmart() {
    const slider = findRangeByTitlePart("squ");

    if (!slider) {
      showMessage("SQ slider not found");
      console.warn("[MacroDeck] SQ slider not found");
      return;
    }

    const min = Number(slider.min || -150);
    const current = Number(slider.value || min);

    if (current > min) {
      button5PreviousSquelch = current;

      slider.value = String(min);
      fireInputEvents(slider);

      showMessage("SQ OFF " + min);
      console.log("[MacroDeck] SQ OFF", current, "->", min);
      return;
    }

    const restored = Number.isFinite(button5PreviousSquelch) && button5PreviousSquelch > min
      ? button5PreviousSquelch
      : -50;

    slider.value = String(restored);
    fireInputEvents(slider);

    showMessage("SQ ON " + restored);
    console.log("[MacroDeck] SQ ON", min, "->", restored);
  }

  function setSquelchMinimumButton5() {
    const slider = findRangeByTitlePart("squ");

    if (!slider) {
      showMessage("SQ slider not found");
      console.warn("[MacroDeck] SQ slider not found");
      return;
    }

    const min = Number(slider.min || -150);
    const current = Number(slider.value || min);

    if (current > min) {
      button5PreviousSquelch = current;
    }

    slider.value = String(min);
    fireInputEvents(slider);

    showMessage("SQ OFF " + min);
    console.log("[MacroDeck] SQ OFF via double press", current, "->", min);
  }

  function isScannerRunning() {
    if (window.scanner && typeof window.scanner.isRunning === "function") {
      return window.scanner.isRunning();
    }

    const btn = document.querySelector(".openwebrx-squelch-auto");

    if (btn) {
      const cls = String(btn.className || "").toLowerCase();
      return cls.includes("highlighted") || cls.includes("active") || cls.includes("enabled");
    }

    return null;
  }

  function toggleScannerDirect() {
    if (window.UI && typeof window.UI.toggleScanner === "function") {
      window.UI.toggleScanner();

      setTimeout(function () {
        const running = isScannerRunning();

        if (running === null) {
          showMessage("Scanner toggle");
        } else {
          showMessage(running ? "Scanner ON" : "Scanner OFF");
        }

        console.log("[MacroDeck] scanner toggled, running:", running);
      }, 150);

      return;
    }

    showMessage("scanner API not found");
    console.warn("[MacroDeck] UI.toggleScanner not found");
  }

  let button5Pressed = false;
  let button5LongFired = false;
  let button5LongTimer = null;
  let button5TapTimer = null;
  let button5DownAt = 0;

  const button5LongPressMs = 850;
  const button5DoublePressMs = 420;

  function fireButton5LongPress() {
    if (button5LongFired) {
      return;
    }

    button5LongFired = true;

    if (button5TapTimer) {
      clearTimeout(button5TapTimer);
      button5TapTimer = null;
    }

    toggleScannerDirect();
  }

  function handleButton5KeyDown() {
    const now = performance.now();

    if (!button5Pressed) {
      button5Pressed = true;
      button5LongFired = false;
      button5DownAt = now;

      clearTimeout(button5LongTimer);
      button5LongTimer = setTimeout(function () {
        if (button5Pressed) {
          fireButton5LongPress();
        }
      }, button5LongPressMs);

      return;
    }

    if (!button5LongFired && now - button5DownAt >= button5LongPressMs) {
      clearTimeout(button5LongTimer);
      button5LongTimer = null;
      fireButton5LongPress();
    }
  }

  function handleButton5KeyUpEvent(e) {
    if (e.code !== "Digit5") {
      return false;
    }

    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();

    clearTimeout(button5LongTimer);
    button5LongTimer = null;

    const wasLong = button5LongFired;

    button5Pressed = false;
    button5LongFired = false;
    button5DownAt = 0;

    if (wasLong) {
      return true;
    }

    if (button5TapTimer) {
      clearTimeout(button5TapTimer);
      button5TapTimer = null;
      setSquelchMinimumButton5();
      return true;
    }

    button5TapTimer = setTimeout(function () {
      button5TapTimer = null;
      toggleSquelchSmart();
    }, button5DoublePressMs);

    return true;
  }

  function findNoiseReductionToggle() {
    return document.querySelector(".openwebrx-nr-toggle")
      || [].slice.call(document.querySelectorAll("div, button, span, a"))
        .find(function (el) {
          const cls = String(el.className || "").toLowerCase();
          const title = String(el.title || "").toLowerCase();
          const text = String(el.innerText || el.textContent || "").trim().toLowerCase();

          return (
            cls.includes("nr-toggle") ||
            title.includes("noise") ||
            text === "nr"
          );
        });
  }

  function toggleNoiseReduction() {
    const btn = findNoiseReductionToggle();

    if (!btn) {
      showMessage("NR toggle not found");
      console.warn("[MacroDeck] NR toggle not found");
      return;
    }

    clickElement(btn, "NR toggle");
  }

  const buttonActions = {
    Digit1: "Button 1",
    Digit2: "Button 2",
    Digit3: "Button 3",
    Digit4: "Button 4",
    Digit5: "Button 5",
    Digit6: "Button 6",
    Digit7: "Button 7",
    Digit8: "Button 8",
    Digit9: "Button 9",
    KeyQ: "Button 10",
    KeyW: "Button 11",
    KeyE: "Button 12"
  };

  function isMacroButtonEvent(e) {
    return e.ctrlKey && e.altKey && e.shiftKey && buttonActions[e.code];
  }

  function handleMacroButton(code) {
    if (code === "Digit1") {
      changeTuningStep(-1);
      return;
    }

    if (code === "Digit2") {
      changeTuningStep(1);
      return;
    }

    if (code === "Digit3") {
      clickByTitle("Toggle spectrum display");
      return;
    }

    if (code === "Digit4") {
      clickByTitle("Record audio");
      return;
    }

    if (code === "Digit5") {
      handleButton5KeyDown();
      return;
    }

    if (code === "Digit6") {
      toggleNoiseReduction();
      return;
    }

    if (code === "Digit7") {
      clickTopButtonByText("Receiver");
      return;
    }

    if (code === "Digit8") {
      clickTopButtonByText("Map");
      return;
    }

    if (code === "Digit9") {
      clickTopButtonByText("Files");
      return;
    }

    if (code === "KeyQ") {
      openExternalUrl("https://rx-tx.info/map-sdr-points", "rx-tx.info");
      return;
    }

    if (code === "KeyW") {
      openExternalUrl("https://www.openwebrx.de/", "openwebrx.de");
      return;
    }

    if (code === "KeyE") {
      openExternalUrl("https://kilohertz021.org/", "kilohertz021.org");
      return;
    }

    showMessage(buttonActions[code] || code);
    console.log("[MacroDeck]", code, buttonActions[code] || code);
  }

  function handleKeyDown(e) {
    let handled = true;

    if (e.code === "F13") {
      changeBandwidth(-1);
    } else if (e.code === "F14") {
      nextMode();
    } else if (e.code === "F15") {
      changeBandwidth(1);
    } else if (e.code === "F16") {
      changeVolume(-5);
    } else if (e.code === "F17") {
      toggleMute();
    } else if (e.code === "F18") {
      changeVolume(5);
    } else if (e.code === "F19") {
      clickZoomByTitle("Zoom out one step");
    } else if (e.code === "F20") {
      handleZoomPress();
    } else if (e.code === "F21") {
      clickZoomByTitle("Zoom in one step");
    } else if (e.code === "F22") {
      tuneByCurrentStep(-1);
    } else if (e.code === "F23") {
      showCurrentTuningStep();
    } else if (e.code === "F24") {
      tuneByCurrentStep(1);
    } else if (isMacroButtonEvent(e)) {
      handleMacroButton(e.code);
    } else {
      handled = false;
    }

    if (!handled) {
      return;
    }

    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();
  }

  function handleKeyUp(e) {
    handleButton5KeyUpEvent(e);
  }

  if (!enabled) {
    console.log("[MacroDeck] disabled. Open with ?macrodeck=1 to enable.");
    return;
  }

  console.log("[MacroDeck] enabled");
  createOverlay();

  window.addEventListener("keydown", handleKeyDown, true);
  window.addEventListener("keyup", handleKeyUp, true);
})();
