const { test: nodeTest } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const vm = require("node:vm");
for (const entry of ["userscript/owrx-macrodeck.user.js", "extension/controller.js"]) {
const source = readFileSync(require("node:path").join(__dirname, "../" + entry), "utf8");
const test = (name, fn) => nodeTest(entry + ": " + name, fn);

// Receiver fixtures model the public UI/jQuery APIs of both upstream projects.
// No receiver, network connection, browser dependency or radio hardware is needed.
function receiver({ plus = false, nativeStep = plus, recognized = true, search = "", storageBlocked = false } = {}) {
  const listeners = new Map();
  const timers = new Map();
  const elements = new Map();
  const selectors = new Map();
  const saved = new Map();
  const calls = [];
  let timerId = 0;
  let now = 0;
  let modeButtons = [];
  let zoomButtons = [];
  let navigationLinks = [];
  class Element {
    constructor(tag = "div") {
      this.tagName = tag.toUpperCase();
      this.children = [];
      this.options = [];
      this.style = {};
      this.attributes = {};
      this.handlers = {};
      this.min = "";
      this.max = "";
      this.disabled = false;
      this.hidden = false;
      this.textContent = "";
      this._value = "";
      this.selectedIndex = 0;
      this.classes = new Set();
      this.classList = { contains: value => this.classes.has(value), add: value => this.classes.add(value), remove: value => this.classes.delete(value) };
    }
    get value() { return this.options.length ? this.options[this.selectedIndex]?.value : this._value; }
    set value(value) {
      this._value = value;
      if (this.options.length) this.selectedIndex = this.options.findIndex(option => option.value === value);
    }
    append(...children) { children.forEach(child => this.appendChild(child)); }
    appendChild(child) {
      this.children.push(child);
      child.parentNode = this;
      if (this.tagName === "SELECT") this.options.push(child);
      if (child.id) elements.set(child.id, child);
      return child;
    }
    setAttribute(name, value) { this.attributes[name] = value; }
    getAttribute(name) { return this.attributes[name]; }
    addEventListener(name, callback) { (this.handlers[name] ||= []).push(callback); }
    removeEventListener(name, callback) { this.handlers[name] = (this.handlers[name] || []).filter(fn => fn !== callback); }
    dispatchEvent(event) { (this.handlers[event.type] || []).forEach(fn => fn(event)); }
    click() { if (this.tagName === "A") calls.push(["link", this.href, this.target, this.rel]); this.dispatchEvent({ type: "click" }); }
    remove() { if (this.parentNode) this.parentNode.children = this.parentNode.children.filter(child => child !== this); if (this.id) elements.delete(this.id); }
    closest() { return this.editable ? this : null; }
    getClientRects() { return this.hidden ? [] : [{}]; }
  }
  const body = new Element("body");
  function add(id, tag) { const el = new Element(tag); el.id = id; body.appendChild(el); return el; }
  if (recognized) {
    add("openwebrx-panel-receiver");
    add("webrx-canvas-container");
  }
  const slider = add("openwebrx-panel-volume", "input");
  slider.value = "50";
  slider.min = "0";
  slider.max = "150";
  let muted = false;
  let savedVolume = 50;
  let demodulator;
  function makeDemodulator() {
    return {
      offset: 0,
      bandpass: { low_cut: -3000, high_cut: 3000 },
      filter: plus ? { limits: { low: -12000, high: 12000 }, min_passband: 100 } :
        { getLimits: () => ({ low: -12000, high: 12000 }), min_passband: 100 },
      get_offset_frequency() { return this.offset; },
      set_offset_frequency(value) { this.offset = value; calls.push(["tune", value]); },
      getBandpass() { return this.bandpass; },
      setBandpass(value) { this.bandpass = value; calls.push(["bandpass", value.low_cut, value.high_cut]); },
      get_modulation() { return "am"; }
    };
  }
  demodulator = makeDemodulator();
  const panel = { getDemodulator: () => demodulator };
  const jq = () => ({ demodulatorPanel: () => panel });
  jq.fn = { demodulatorPanel() {} };
  const context = {
    document: {
      body,
      getElementById: id => elements.get(id) || null,
      createElement: tag => new Element(tag),
      querySelector(selector) {
        if (selectors.has(selector)) return selectors.get(selector);
        if (selector.startsWith("#")) return elements.get(selector.slice(1)) || null;
        if (selector === ".openwebrx-mute-button.muted") return muted ? {} : null;
        return null;
      },
      querySelectorAll: selector => selector.includes("data-modulation") ? modeButtons :
        selector === ".openwebrx-zoom-button" ? zoomButtons :
        selector === ".openwebrx-main-buttons a[href]" ? navigationLinks : [],
      addEventListener(name, fn) { const handlers = listeners.get("document:" + name) || []; handlers.push(fn); listeners.set("document:" + name, handlers); },
      removeEventListener(name, fn) { const key = "document:" + name; listeners.set(key, (listeners.get(key) || []).filter(item => item !== fn)); }
    },
    location: { search },
    localStorage: {
      getItem(key) { if (storageBlocked) throw new Error("Storage blocked"); return saved.get(key) ?? null; },
      setItem(key, value) { if (storageBlocked) throw new Error("Storage blocked"); saved.set(key, value); }
    },
    jQuery: jq,
    bandwidth: 100000,
    URLSearchParams,
    Event: class { constructor(type) { this.type = type; } },
    console: { info() {}, warn() {} },
    setTimeout(fn, delay = 0) { const id = ++timerId; timers.set(id, { fn, at: now + delay }); return id; },
    clearTimeout(id) { timers.delete(id); },
    addEventListener(name, fn) { const handlers = listeners.get(name) || []; handlers.push(fn); listeners.set(name, handlers); },
    removeEventListener(name, fn) { listeners.set(name, (listeners.get(name) || []).filter(item => item !== fn)); }
  };
  const mute = () => {
    calls.push(["mute"]);
    if (muted) slider.value = String(savedVolume);
    else { savedVolume = Number(slider.value); slider.value = "0"; }
    muted = !muted;
    slider.disabled = muted;
  };
  if (plus) context.UI = { getDemodulator: () => demodulator, toggleMute: mute };
  else context.toggleMute = mute;
  for (const fn of ["zoomInOneStep", "zoomOutOneStep", "zoomInTotal", "zoomOutTotal"]) {
    context[fn] = () => calls.push([fn]);
  }
  if (nativeStep) {
    const select = add("openwebrx-tuning-step-listbox", "select");
    for (const value of [100, 1000, 8330]) {
      const option = new Element("option"); option.value = String(value); select.appendChild(option);
    }
    select.value = "1000";
    context.tuneBySteps = direction => calls.push(["nativeTune", direction, select.value]);
  }
  slider.addEventListener("input", () => calls.push(["volume", Number(slider.value)]));
  context.window = context;
  vm.createContext(context);
  vm.runInContext(source, context);
  function event(type, code, extra = {}) {
    const result = {
      code, target: new Element(), prevented: false, stopped: false,
      preventDefault() { this.prevented = true; },
      stopImmediatePropagation() { this.stopped = true; }, ...extra
    };
    (listeners.get(type) || []).forEach(fn => fn(result));
    return result;
  }
  function key(code, extra) { const e = event("keydown", code, extra); event("keyup", code, extra); return e; }
  function advance(ms) {
    const end = now + ms;
    for (;;) {
      const next = [...timers.entries()].filter(([, timer]) => timer.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
      if (!next) break;
      now = next[1].at;
      timers.delete(next[0]);
      next[1].fn();
    }
    now = end;
  }
  return {
    context, elements, slider, saved, calls, key, event, Element, advance, panel,
    button(code, extra = {}) { return key(code, { ctrlKey: true, altKey: true, shiftKey: true, ...extra }); },
    control(selector, tag = "div") { const control = new Element(tag); selectors.set(selector, control); return control; },
    navigation(values) { navigationLinks = values; },
    get demodulator() { return demodulator; },
    set demodulator(value) { demodulator = value; },
    makeDemodulator,
    zoomButtons(values) { zoomButtons = values; },
    modes(values) {
      modeButtons = values.map(value => {
        const button = new Element();
        button.setAttribute("data-modulation", value);
        button.textContent = value.toUpperCase();
        button.addEventListener("click", () => calls.push(["mode", value]));
        return button;
      });
    },
    flushTimers() { advance(2000); },
    status() { return context.owrxMacrodeck.getStatus(); }
  };
}

for (const plus of [false, true]) {
  test(`${plus ? "OpenWebRX+" : "OpenWebRX"}: all encoder directions and presses`, () => {
    const r = receiver({ plus });
    r.modes(["am", "usb", "lsb"]);
    for (const key of ["F13", "F14", "F15", "F16", "F17", "F17", "F18", "F19", "F21", "F22", "F23", "F24"]) {
      assert.equal(r.key(key).prevented, true, key);
    }
    assert.ok(r.calls.some(call => call[0] === "bandpass"));
    assert.ok(r.calls.some(call => call[0] === "mode" && call[1] === "lsb"));
    assert.ok(r.calls.some(call => call[0] === "volume" && call[1] === 45));
    assert.ok(r.calls.some(call => call[0] === "volume" && call[1] === 50));
    assert.equal(r.calls.filter(call => call[0] === "mute").length, 2);
    assert.ok(r.calls.some(call => call[0] === "zoomOutOneStep"));
    assert.ok(r.calls.some(call => call[0] === "zoomInOneStep"));
    assert.equal(r.calls.filter(call => call[0] === (plus ? "nativeTune" : "tune")).length, 2);
    assert.equal(r.demodulator.offset, 0);
    assert.equal(r.status().lastKey, "F24");
  });
}

test("does not activate on unrelated sites or run twice", () => {
  const unrelated = receiver({ recognized: false });
  assert.equal(unrelated.context.owrxMacrodeck, undefined);
  assert.equal(unrelated.key("F24").prevented, false);
  const r = receiver();
  vm.runInContext(source, r.context);
  r.key("F24");
  assert.deepEqual(r.calls, [["tune", 1000]]);
});

test("native step and airband tuning use the receiver's own helper", () => {
  const r = receiver({ plus: true });
  r.key("Digit2", { ctrlKey: true, altKey: true, shiftKey: true });
  r.key("F24");
  assert.equal(r.status().stepHz, 8330);
  assert.deepEqual(r.calls, [["nativeTune", 1, "8330"]]);
});

test("fallback step buttons and selector affect tuning and persist", () => {
  const r = receiver();
  r.key("Digit1", { ctrlKey: true, altKey: true, shiftKey: true });
  r.key("F24");
  assert.equal(r.demodulator.offset, 500);
  const select = r.elements.get("owrx-macrodeck-userscript-overlay").children[2];
  select.value = "10";
  select.dispatchEvent({ type: "change" });
  r.key("F22");
  assert.equal(r.demodulator.offset, 490);
  assert.equal(r.saved.get("owrx_macrodeck_userscript_step"), "10");
});

test("mute press ignores repeats, volume rotation unmutes and clamps", () => {
  const r = receiver({ plus: true });
  r.event("keydown", "F17");
  r.event("keydown", "F17", { repeat: true });
  r.event("keydown", "F17");
  r.event("keyup", "F17");
  assert.equal(r.calls.filter(call => call[0] === "mute").length, 1);
  r.key("F18");
  assert.equal(r.slider.disabled, false);
  assert.equal(r.slider.value, "55");
  r.slider.value = "149";
  r.key("F18");
  assert.equal(r.slider.value, "150");
  r.slider.value = "1";
  r.key("F16");
  assert.equal(r.slider.value, "0");
});

test("single/double zoom press and pending-action cancellation", () => {
  const r = receiver();
  r.key("F20"); r.flushTimers();
  assert.deepEqual(r.calls, [["zoomInTotal"]]);
  r.calls.length = 0;
  r.key("F20"); r.key("F20"); r.flushTimers();
  assert.deepEqual(r.calls, [["zoomOutTotal"]]);
  r.calls.length = 0;
  r.key("F20"); r.context.owrxMacrodeck.setEnabled(false); r.flushTimers();
  assert.deepEqual(r.calls, []);
  r.context.owrxMacrodeck.setEnabled(true);
  r.key("F20"); r.event("blur"); r.flushTimers();
  assert.deepEqual(r.calls, []);
});

test("zoom falls back to native buttons when global helpers are absent", () => {
  const r = receiver();
  delete r.context.zoomInOneStep;
  const button = new r.Element();
  button.title = "Zoom in one step";
  button.addEventListener("click", () => r.calls.push(["zoomButton"]));
  r.zoomButtons([button]);
  r.key("F21");
  assert.deepEqual(r.calls, [["zoomButton"]]);
});

test("encoder rotation repeats are retained and late server plugin cancels delayed zoom", () => {
  const r = receiver();
  r.event("keydown", "F24");
  r.event("keydown", "F24", { repeat: true });
  assert.equal(r.demodulator.offset, 2000);
  r.key("F20");
  r.elements.set("kh-macrodeck-overlay", new r.Element());
  r.flushTimers();
  assert.equal(r.calls.some(call => call[0] === "zoomInTotal"), false);
});

test("disabled, editing, unrelated buttons and existing server plugin leave keys alone", () => {
  const r = receiver();
  r.context.owrxMacrodeck.setEnabled(false);
  assert.equal(r.key("F24").prevented, false);
  r.context.owrxMacrodeck.setEnabled(true);
  const input = new r.Element("input"); input.editable = true;
  assert.equal(r.key("F24", { target: input }).prevented, false);
  assert.equal(r.key("Digit3").prevented, false);
  r.elements.set("kh-macrodeck-overlay", new r.Element());
  assert.equal(r.key("F24").prevented, false);
  assert.equal(r.status().serverPluginActive, true);
  assert.deepEqual(r.calls, []);
});

test("blocked storage still allows session controls and toggle", () => {
  const r = receiver({ storageBlocked: true });
  r.key("F24");
  assert.equal(r.demodulator.offset, 1000);
  r.context.owrxMacrodeck.setEnabled(false);
  assert.equal(r.key("F24").prevented, false);
});

test("demodulator is looked up again after startup and mode/profile changes", () => {
  const r = receiver();
  r.demodulator = null;
  r.key("F24");
  assert.match(r.status().lastMessage, /not ready/);
  r.demodulator = r.makeDemodulator();
  r.key("F24");
  assert.equal(r.demodulator.offset, 1000);
  r.demodulator = r.makeDemodulator();
  r.key("F24");
  assert.equal(r.demodulator.offset, 1000);
});

for (const plus of [false, true]) {
  test(`filter limits, fixed modes and SSB carrier edges (${plus ? "plus" : "standard"})`, () => {
    const r = receiver({ plus });
    r.demodulator.bandpass = { low_cut: 300, high_cut: 2700 };
    r.key("F15");
    assert.equal(r.demodulator.bandpass.low_cut, 300);
    assert.equal(r.demodulator.bandpass.high_cut, 3200);
    r.demodulator.bandpass = { low_cut: -2700, high_cut: -300 };
    r.key("F15");
    assert.equal(r.demodulator.bandpass.high_cut, -300);
    assert.equal(r.demodulator.bandpass.low_cut, -3200);
    r.demodulator.bandpass = { low_cut: -11900, high_cut: 11900 };
    r.key("F15");
    assert.equal(r.demodulator.bandpass.low_cut, -12000);
    assert.equal(r.demodulator.bandpass.high_cut, 12000);
    r.demodulator.bandpass = { low_cut: -100, high_cut: 100 };
    r.calls.length = 0;
    r.key("F13");
    assert.deepEqual(r.calls, []);
    r.demodulator.bandpass = { low_cut: null, high_cut: null };
    r.key("F15");
    assert.deepEqual(r.calls, []);
    assert.match(r.status().lastMessage, /fixed/);
  });
}

test("stops at receiver band edge and reports unavailable page APIs", () => {
  const r = receiver();
  r.demodulator.offset = 50000;
  r.key("F24");
  assert.deepEqual(r.calls, []);
  assert.match(r.status().lastMessage, /band edge/);
  delete r.context.jQuery;
  r.key("F24");
  assert.match(r.status().lastMessage, /API unavailable/);
});

function fullPlusReceiver() {
  const r = receiver({ plus: true });
  const sq = r.control(".openwebrx-squelch-slider", "input");
  sq.min = "-150"; sq.max = "0"; sq.value = "-150";
  sq.addEventListener("change", () => r.calls.push(["squelch", Number(sq.value)]));
  r.panel.squelchAvailable = () => true;
  r.control(".openwebrx-record-button");
  r.context.audioEngine = { recording: false };
  let scanning = false;
  Object.assign(r.context.UI, {
    spectrum: false, nrEnabled: false,
    toggleSpectrum() { this.spectrum = !this.spectrum; r.calls.push(["spectrum", this.spectrum]); },
    toggleNR() { this.nrEnabled = !this.nrEnabled; r.calls.push(["nr", this.nrEnabled]); },
    toggleRecording() { r.context.audioEngine.recording = !r.context.audioEngine.recording; r.calls.push(["recording", r.context.audioEngine.recording]); },
    toggleScanner() { scanning = !scanning; r.calls.push(["scanner", scanning]); }
  });
  r.context.scanner = { isRunning: () => scanning };
  return { r, sq };
}

const chord = { ctrlKey: true, altKey: true, shiftKey: true };

test("OpenWebRX+: spectrum, recording and NR buttons use native toggles and report states", () => {
  const { r } = fullPlusReceiver();
  for (const [key, action, label] of [["Digit3", "spectrum", "Spectrum"], ["Digit4", "recording", "Recording"], ["Digit6", "nr", "NR"]]) {
    r.button(key);
    assert.equal(r.status().lastMessage, label + " ON");
    r.button(key);
    assert.equal(r.status().lastMessage, label + " OFF");
    assert.deepEqual(r.calls.filter(call => call[0] === action), [[action, true], [action, false]]);
  }
  assert.equal(r.status().controls.scanner, true);
  assert.equal(r.status().controls.recording, true);
});

test("recording stays unavailable when hidden, disabled or absent", () => {
  const { r } = fullPlusReceiver();
  const button = r.context.document.querySelector(".openwebrx-record-button");
  button.hidden = true;
  r.button("Digit4");
  assert.equal(r.status().controls.recording, false);
  button.hidden = false;
  button.disabled = true;
  r.button("Digit4");
  assert.equal(r.status().controls.recording, false);
  assert.deepEqual(r.calls, []);
  assert.match(r.status().lastMessage, /unavailable/);
  const standard = receiver();
  standard.button("Digit4");
  assert.match(standard.status().lastMessage, /unavailable/);
});

test("SQ short press toggles on release without delay and restores the previous threshold", () => {
  const { r, sq } = fullPlusReceiver();
  r.event("keydown", "Digit5", chord);
  r.advance(100);
  assert.deepEqual(r.calls, []);
  r.event("keyup", "Digit5");
  assert.equal(sq.value, "-50");
  sq.value = "-83";
  r.button("Digit5");
  assert.equal(sq.value, "-150");
  r.button("Digit5");
  assert.equal(sq.value, "-83");
  assert.equal(r.calls.some(call => call[0] === "scanner"), false);
});

test("two quick SQ presses are independent toggles with no delayed action", () => {
  const { r, sq } = fullPlusReceiver();
  sq.value = "-72";
  r.button("Digit5"); r.advance(100); r.button("Digit5"); r.advance(1500);
  assert.deepEqual(r.calls, [["squelch", -150], ["squelch", -72]]);
  assert.equal(sq.value, "-72");
});

test("SQ hold toggles scanner once, ignores autorepeat and accepts modifier release order", () => {
  const { r, sq } = fullPlusReceiver();
  r.event("keydown", "Digit5", chord);
  r.advance(849);
  assert.deepEqual(r.calls, []);
  r.advance(1);
  r.event("keydown", "Digit5", { ...chord, repeat: true });
  r.advance(1000);
  const up = r.event("keyup", "Digit5");
  assert.equal(up.prevented, true);
  r.advance(1000);
  assert.deepEqual(r.calls, [["scanner", true]]);
  assert.equal(sq.value, "-150");
});

test("short tap followed by hold toggles SQ once and scanner once", () => {
  const { r } = fullPlusReceiver();
  r.button("Digit5"); r.advance(100);
  r.event("keydown", "Digit5", chord);
  r.advance(420);
  assert.deepEqual(r.calls, [["squelch", -50]]);
  r.advance(430);
  r.event("keyup", "Digit5"); r.advance(500);
  assert.deepEqual(r.calls, [["squelch", -50], ["scanner", true]]);
});

test("unrelated keyup/ordinary Digit5 do not create SQ gestures", () => {
  const { r } = fullPlusReceiver();
  assert.equal(r.event("keyup", "Digit5").prevented, false);
  assert.equal(r.key("Digit5").prevented, false);
  r.advance(1500);
  assert.deepEqual(r.calls, []);
});

for (const cancel of ["disable", "blur", "hidden", "serverPlugin"]) {
  test(`unfinished SQ short press and hold are cancelled by ${cancel}`, () => {
    for (const gesture of ["shortPress", "hold"]) {
      const { r } = fullPlusReceiver();
      r.event("keydown", "Digit5", chord);
      if (gesture === "shortPress") r.advance(100);
      if (cancel === "disable") r.context.owrxMacrodeck.setEnabled(false);
      if (cancel === "blur") r.event("blur");
      if (cancel === "hidden") { r.context.document.hidden = true; r.event("document:visibilitychange"); }
      if (cancel === "serverPlugin") r.elements.set("kh-macrodeck-overlay", new r.Element());
      r.advance(2000);
      r.event("keyup", "Digit5"); r.advance(500);
      assert.deepEqual(r.calls, [], gesture);
    }
  });
}

test("unavailable scanner/SQ/NR/spectrum report missing capabilities without changing controls", () => {
  const r = receiver();
  r.button("Digit3"); assert.match(r.status().lastMessage, /unavailable/);
  r.button("Digit6"); assert.match(r.status().lastMessage, /unavailable/);
  r.button("Digit5"); assert.match(r.status().lastMessage, /Squelch unavailable/);
  r.event("keydown", "Digit5", chord); r.advance(850); r.event("keyup", "Digit5");
  assert.match(r.status().lastMessage, /Scanner unavailable/);
  assert.equal(r.status().controls.scanner, false);
  assert.deepEqual(r.calls, []);
  const { r: plus, sq } = fullPlusReceiver();
  plus.panel.squelchAvailable = () => false;
  plus.button("Digit5");
  assert.equal(sq.value, "-150");
  assert.match(plus.status().lastMessage, /Squelch unavailable/);
});

test("SQ respects slider limits instead of restoring an out-of-range value", () => {
  const { r, sq } = fullPlusReceiver();
  sq.min = "-40"; sq.max = "-20"; sq.value = "-40";
  r.button("Digit5");
  assert.equal(sq.value, "-39");
});

test("receiver panel and navigation use native elements, preserving prefix, query and target", () => {
  const r = receiver({ plus: true });
  r.control('[data-toggle-panel="openwebrx-panel-receiver"]').addEventListener("click", () => r.calls.push(["receiver"]));
  const map = new r.Element("a"); map.href = "/radio/site/map?type=google"; map.target = "openwebrx-map"; map.textContent = "Map";
  map.setAttribute("href", map.href);
  const files = new r.Element("a"); files.href = "/radio/site/files"; files.target = "openwebrx-files"; files.textContent = "Files";
  files.setAttribute("href", files.href);
  r.navigation([map, files]);
  for (const key of ["Digit7", "Digit8", "Digit9"]) r.button(key);
  assert.deepEqual(r.calls, [["receiver"], ["link", map.href, map.target, undefined], ["link", files.href, files.target, undefined]]);
  assert.equal(r.status().controls.files, true);
  r.navigation([]);
  r.button("Digit9");
  assert.match(r.status().lastMessage, /Files unavailable/);
});

test("external buttons open exactly one safe link per press and clean up temporary anchors", () => {
  const r = receiver();
  const initialChildren = r.context.document.body.children.length;
  for (const key of ["KeyQ", "KeyW", "KeyE"]) {
    r.event("keydown", key, chord);
    r.event("keydown", key, { ...chord, repeat: true });
    r.event("keyup", key);
  }
  assert.deepEqual(r.calls, [
    ["link", "https://rx-tx.info/map-sdr-points", "_blank", "noopener noreferrer"],
    ["link", "https://www.openwebrx.de/", "_blank", "noopener noreferrer"],
    ["link", "https://kilohertz021.org/", "_blank", "noopener noreferrer"]
  ]);
  assert.equal(r.context.document.body.children.length, initialChildren);
});

test("button toggles ignore repeated keydown, wrong modifiers and events in editors", () => {
  const { r } = fullPlusReceiver();
  r.event("keydown", "Digit4", chord);
  r.event("keydown", "Digit4", { ...chord, repeat: true });
  r.event("keydown", "Digit4", chord);
  r.event("keyup", "Digit4");
  assert.deepEqual(r.calls, [["recording", true]]);
  assert.equal(r.button("Digit4", { metaKey: true }).prevented, false);
  assert.equal(r.button("Digit4", { altKey: false }).prevented, false);
  const input = new r.Element(); input.editable = true;
  assert.equal(r.button("Digit4", { target: input }).prevented, false);
});

test("mode cycle follows original analogue order, normalizes NFM and skips absent/digital modes", () => {
  const r = receiver({ plus: true });
  r.modes(["dmr", "nfm", "usb", "am", "cw"]);
  r.demodulator.get_modulation = () => "usb";
  r.key("F14");
  assert.deepEqual(r.calls, [["mode", "cw"]]);
  r.demodulator.get_modulation = () => "NFM";
  r.key("F14");
  assert.deepEqual(r.calls[1], ["mode", "am"]);
});

test("DOM fallbacks work when optional UI helpers are absent", () => {
  const r = receiver();
  for (const [selector, key, name] of [
    ['[title="Toggle spectrum display"]', "Digit3", "spectrum"],
    [".openwebrx-record-button", "Digit4", "recording"],
    [".openwebrx-nr-toggle", "Digit6", "nr"]
  ]) {
    r.control(selector).addEventListener("click", () => r.calls.push([name]));
    r.button(key);
  }
  assert.deepEqual(r.calls, [["spectrum"], ["recording"], ["nr"]]);
});

test("destroy removes listeners, cancels pending actions and allows clean reinjection", () => {
  const r = receiver();
  const previous = r.context.owrxMacrodeck;
  r.key("F20");
  previous.destroy();
  previous.destroy();
  r.advance(2000);
  assert.equal(r.context.owrxMacrodeck, undefined);
  assert.equal(r.key("F24").prevented, false);
  assert.deepEqual(r.calls, []);
  vm.runInContext(source, r.context);
  r.context.owrxMacrodeck.setEnabled(true);
  r.key("F24");
  assert.deepEqual(r.calls, [["tune", 1000]]);
  previous.setEnabled(true);
  r.key("F24");
  assert.deepEqual(r.calls, [["tune", 1000], ["tune", 2000]]);
});

test("extension ignores the server-plugin URL switch, userscript keeps its original behavior", () => {
  const r = receiver({ search: "?macrodeck=0" });
  assert.equal(r.status().enabled, entry.startsWith("extension/"));
  assert.equal(r.status().source, entry.startsWith("extension/") ? "extension" : "userscript");
});

test("extension pause state follows changes from another tab", () => {
  const r = receiver();
  r.event("storage", undefined, { key: "owrx_macrodeck_extension_enabled", newValue: "0" });
  assert.equal(r.key("F24").prevented, !entry.startsWith("extension/"));
});
}
