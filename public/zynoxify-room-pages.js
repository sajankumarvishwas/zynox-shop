/* ZYNOXIFY MUSIC - Mehfil pages: the room panel as swipeable pages (Room, Queue, Chat, Settings),
   plus a hard fix for the invite link. It only moves existing elements around, so nothing else has to change. */
(function () {
  "use strict";
  var root = document.getElementById("zyx-root");
  if (!root) return;
  var TABS = [["room", "Room"], ["queue", "Queue"], ["chat", "Chat"], ["settings", "Settings"]];
  var SKEY = "zynoxify:room";
  var built = false, tries = 0, pager = null, ind = null, badge = null, panel = null, pages = [], tabBtns = [], active = 0, unread = 0, warm = false;

  function $(id) { return document.getElementById(id); }
  function make(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; }
  function say(text) { var l = $("zyx-live"); if (!l) return; l.textContent = ""; setTimeout(function () { l.textContent = text; }, 40); }
  function creds() { try { var c = JSON.parse(sessionStorage.getItem(SKEY)); return c && c.code && c.id && c.token ? c : null; } catch (_) { return null; } }
  function isLocalHost() { return ["localhost", "127.0.0.1", "::1"].indexOf(location.hostname) >= 0; }

  /* ---------- the invite link: always the address this page was opened from ---------- */
  function goodUrl() {
    var c = creds();
    if (!c || isLocalHost()) return "";
    return location.origin + "/zynoxify.html?room=" + c.code;
  }
  function copyText(t) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(t);
    return new Promise(function (ok, bad) {
      try {
        var a = document.createElement("textarea");
        a.value = t; a.setAttribute("readonly", ""); a.style.position = "fixed"; a.style.opacity = "0";
        document.body.appendChild(a); a.select();
        var done = document.execCommand("copy");
        a.remove();
        done ? ok() : bad();
      } catch (e) { bad(e); }
    });
  }
  var copyHooked = false;
  function fixInvite() {
    var u = goodUrl();
    if (!u) return;
    var copy = $("zyx-room-copyurl");
    if (!copy) return;
    var card = copy.closest(".zyx-room-card") || copy.parentNode;
    var all = card.querySelectorAll("*");
    for (var i = 0; i < all.length; i++) {
      var el = all[i];
      if (!el.children.length && /^https?:\/\/\S+room=\d{4}$/.test((el.textContent || "").trim()) && el.textContent.trim() !== u) el.textContent = u;
    }
    if (!copyHooked) {
      copyHooked = true;
      copy.addEventListener("click", function (e) {
        var link = goodUrl();
        if (!link) return;
        e.stopImmediatePropagation();
        e.preventDefault();
        copyText(link).then(function () { say("Invite link copied"); }, function () { say("Could not copy. Hold the link to copy it."); });
      }, true);
    }
  }

  /* ---------- pages ---------- */
  function classify(el, prev) {
    var has = function (sel) { return el.matches(sel) || !!el.querySelector(sel); };
    var t = (el.textContent || "").trim();
    if (has("#zyx-room-now, #zyx-room-load, #zyx-room-react, #zyx-room-members, #zyx-room-copyurl")) return 0;
    if (has("#zyx-x-chat-h, #zyx-x-list") || (el.tagName === "FORM" && el.previousElementSibling && el.previousElementSibling.id === "zyx-x-list")) return 2;
    if (has("#zyx-x-save, #zyx-room-requests, #zyx-room-queue")) return 1;
    if (has("#zyx-room-t-wait, #zyx-room-t-open, #zyx-room-resync, .zyx-room-actions")) return 3;
    if (el.tagName === "H3") {
      if (/in this room/i.test(t)) return 0;
      if (/suggestion|queue/i.test(t)) return 1;
      if (/^chat/i.test(t)) return 2;
    }
    return prev;
  }
  function setActive(i) {
    if (i === active) return;
    active = i;
    tabBtns.forEach(function (b, n) { b.setAttribute("aria-selected", String(n === i)); b.tabIndex = n === i ? 0 : -1; });
    if (i === 2) { unread = 0; renderBadge(); var l = $("zyx-x-list"); if (l) l.scrollTop = l.scrollHeight; }
  }
  function renderBadge() {
    if (!badge) return;
    badge.textContent = unread > 9 ? "9+" : String(unread);
    badge.hidden = unread === 0;
  }
  function go(i) {
    if (!pager) return;
    pager.scrollTo({ left: i * pager.clientWidth, behavior: "smooth" });
  }
  function build() {
    if (built) return;
    var scroll = document.querySelector(".zyx-room .zyx-room-scroll");
    panel = document.querySelector(".zyx-room");
    if (!scroll || !panel || !scroll.querySelector(".zyx-room-actions")) return;
    tries += 1;
    if (!$("zyx-x-list") && tries < 7) return;          /* give the chat a moment to appear */
    built = true;
    var kids = Array.prototype.slice.call(scroll.children);
    pages = TABS.map(function (t) { var p = make("section", "zyx-rp-page zyx-rp-page--" + t[0]); p.id = "zyx-rp-" + t[0]; p.setAttribute("role", "tabpanel"); return p; });
    var prev = 0;
    kids.forEach(function (k) { prev = classify(k, prev); pages[prev].appendChild(k); });

    var tabs = make("div", "zyx-rp-tabs");
    tabs.setAttribute("role", "tablist");
    tabs.setAttribute("aria-label", "Room sections");
    TABS.forEach(function (t, n) {
      var b = make("button", "zyx-rp-tab", t[1]);
      b.type = "button"; b.setAttribute("role", "tab"); b.setAttribute("aria-selected", String(n === 0)); b.tabIndex = n === 0 ? 0 : -1;
      b.addEventListener("click", function () { go(n); });
      if (t[0] === "chat") { badge = make("b", "zyx-rp-badge", "0"); badge.hidden = true; b.appendChild(badge); }
      tabs.appendChild(b); tabBtns.push(b);
    });
    ind = make("i", "zyx-rp-ind");
    tabs.appendChild(ind);

    pager = make("div", "zyx-rp-pager");
    pages.forEach(function (p) { pager.appendChild(p); });
    scroll.appendChild(tabs);
    scroll.appendChild(pager);
    panel.classList.add("zyx-rp-on");
    var h = $("zyx-x-chat-h");
    if (h) h.hidden = true;
    if (!$("zyx-x-list")) pages[2].appendChild(make("p", "zyx-rp-empty", "Chat is not available right now."));

    var raf = 0;
    pager.addEventListener("scroll", function () {
      if (raf) return;
      raf = requestAnimationFrame(function () {
        raf = 0;
        var w = pager.clientWidth || 1;
        ind.style.transform = "translateX(" + (pager.scrollLeft / w * 100) + "%)";
        setActive(Math.max(0, Math.min(3, Math.round(pager.scrollLeft / w))));
      });
    }, { passive: true });
    window.addEventListener("resize", function () { pager.scrollLeft = active * pager.clientWidth; });

    /* unread badge: new messages from others while the Chat page is not open */
    var list = $("zyx-x-list");
    setTimeout(function () { warm = true; }, 4500);
    if (list) {
      new MutationObserver(function (muts) {
        if (!warm || active === 2) return;
        muts.forEach(function (m) {
          m.addedNodes.forEach(function (n) { if (n.classList && n.classList.contains("zyx-x-msg") && !n.classList.contains("mine")) unread += 1; });
        });
        renderBadge();
      }).observe(list, { childList: true });
      /* keep the input above the on-screen keyboard */
      var form = list.nextElementSibling;
      var input = form && form.querySelector("input");
      var vv = window.visualViewport;
      if (input && vv) {
        var typing = false;
        var fit = function () {
          if (!typing) return;
          panel.style.height = vv.height + "px";
          panel.style.top = vv.offsetTop + "px";
          panel.style.bottom = "auto";
          list.scrollTop = list.scrollHeight;
        };
        var reset = function () { panel.style.height = ""; panel.style.top = ""; panel.style.bottom = ""; };
        input.addEventListener("focus", function () { typing = true; setTimeout(fit, 120); });
        input.addEventListener("blur", function () { typing = false; reset(); });
        vv.addEventListener("resize", fit);
        vv.addEventListener("scroll", fit);
      }
    }
    window.ZynoxifyRoomPages = { go: go, count: function () { return unread; } };
  }
  setInterval(function () { build(); fixInvite(); }, 700);
})();
