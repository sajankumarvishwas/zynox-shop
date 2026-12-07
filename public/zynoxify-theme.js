/* ZYNOXIFY LOOK SWITCH: "atelier" = new layout + brass colours (default), "brass" = brass colours on the old layout, "clay" = the original look.
   Load it in <head> (not deferred) so the look is set before the first paint. */
(function () {
  "use strict";
  var KEY = "zynoxify:look";
  var LOOKS = { atelier: { theme: "brass", layout: "atelier", meta: "#0a0c12", name: "Atelier" }, brass: { theme: "brass", layout: "", meta: "#0a0c12", name: "Brass" }, clay: { theme: "clay", layout: "", meta: "#0d0f14", name: "Classic" } };
  function current() {
    var m = /[?&]theme=(atelier|brass|clay)(?:&|$)/.exec(location.search);
    if (m) { try { localStorage.setItem(KEY, m[1]); } catch (_) {} return m[1]; }
    try { var v = localStorage.getItem(KEY); if (LOOKS[v]) return v; } catch (_) {}
    return "atelier";
  }
  function apply(t) {
    var l = LOOKS[t] || LOOKS.atelier, h = document.documentElement;
    h.setAttribute("data-zyx-theme", l.theme);
    if (l.layout) h.setAttribute("data-zyx-layout", l.layout); else h.removeAttribute("data-zyx-layout");
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", l.meta);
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
    ["atelier", "brass", "clay"].forEach(function (t) {
      var b = document.createElement("button");
      b.type = "button";
      b.textContent = LOOKS[t].name;
      b.setAttribute("aria-pressed", String(current() === t));
      b.addEventListener("click", function () {
        apply(t);
        try { localStorage.setItem(KEY, t); } catch (_) {}
        box.querySelectorAll("button").forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); });
        say("Look changed to " + LOOKS[t].name);
      });
      box.appendChild(b);
    });
    row.appendChild(box);
    var stats = card.querySelector(".zyx-acctmenu-stats");
    card.insertBefore(row, stats ? stats.nextSibling : null);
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
