/* ZYNOXIFY THEME SWITCH: remembers the look ("brass" = Brass & Ink, "clay" = the old look).
   Load it in <head> (not deferred) so the theme is set before the first paint. */
(function () {
  "use strict";
  var KEY = "zynoxify:theme";
  var META = { brass: "#0a0c12", clay: "#0d0f14" };
  var NAMES = { brass: "Brass & Ink", clay: "Classic clay" };
  function current() {
    var m = /[?&]theme=(brass|clay)(?:&|$)/.exec(location.search);
    if (m) { try { localStorage.setItem(KEY, m[1]); } catch (_) {} return m[1]; }
    try { var v = localStorage.getItem(KEY); if (v === "clay" || v === "brass") return v; } catch (_) {}
    return "brass";
  }
  function apply(t) {
    document.documentElement.setAttribute("data-zyx-theme", t);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", META[t]);
    try { localStorage.setItem(KEY, t); } catch (_) {}
  }
  apply(current());

  function say(text) {
    var live = document.getElementById("zyx-live");
    if (!live) return;
    live.textContent = "";
    setTimeout(function () { live.textContent = text; }, 40);
  }
  function addRow(card) {
    if (card.querySelector(".zyx-theme-row")) return;
    var row = document.createElement("div");
    row.className = "zyx-theme-row";
    var label = document.createElement("span");
    label.textContent = "Look";
    row.appendChild(label);
    var box = document.createElement("div");
    box.setAttribute("role", "group");
    box.setAttribute("aria-label", "App look");
    ["brass", "clay"].forEach(function (t) {
      var b = document.createElement("button");
      b.type = "button";
      b.textContent = NAMES[t];
      b.setAttribute("aria-pressed", String(document.documentElement.getAttribute("data-zyx-theme") === t));
      b.addEventListener("click", function () {
        apply(t);
        box.querySelectorAll("button").forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); });
        say("Look changed to " + NAMES[t]);
      });
      box.appendChild(b);
    });
    row.appendChild(box);
    card.insertBefore(row, card.querySelector(".zyx-acctmenu-stats") ? card.querySelector(".zyx-acctmenu-stats").nextSibling : null);
  }
  document.addEventListener("DOMContentLoaded", function () {
    apply(current());
    var root = document.getElementById("zyx-root");
    if (!root) return;
    new MutationObserver(function () {
      var card = root.querySelector(".zyx-acctmenu-card");
      if (card) addRow(card);
    }).observe(root, { childList: true, subtree: true });
  });
})();
