// ==UserScript==
// @name         MacroDeck launch test
// @namespace    https://github.com/kilohertz021/owrx-macrodeck
// @version      0.1.1
// @description  Temporary launch diagnostic on the YO2MRS receiver; no radio controls.
// @include      http://yo2mrs.dyndns.org:8073/*
// @run-at       document-end
// @grant        none
// @noframes
// ==/UserScript==

console.warn("[MacroDeck TEST] Tampermonkey executed the diagnostic");
const macrodeckLaunchBanner = document.createElement("div");
macrodeckLaunchBanner.textContent = "MacroDeck TEST: Tampermonkey is running scripts";
macrodeckLaunchBanner.style.cssText = "position:fixed;top:0;left:0;z-index:2147483647;background:#ffeb3b;color:#000;padding:16px;font:20px sans-serif;pointer-events:none";
document.body.appendChild(macrodeckLaunchBanner);
