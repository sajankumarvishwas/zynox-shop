/* Mehfil extras: sharing, room chat and saved session history. */
(function () {
  "use strict";
  const root = document.getElementById("zyx-root");
  if (!root) return;

  const $ = id => document.getElementById(id);
  const make = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  };

  function say(text) {
    const live = $("zyx-live");
    if (!live) return;
    live.textContent = "";
    setTimeout(() => { live.textContent = text; }, 40);
  }

  const SKEY = "zynoxify:room";
  const creds = () => {
    try {
      const c = JSON.parse(sessionStorage.getItem(SKEY));
      return c && c.code && c.id && c.token ? c : null;
    } catch (_) { return null; }
  };
  const base = c => "/api/room-extras/" + encodeURIComponent(c.code);

  async function getJson(path, c) {
    try {
      const sep = path.includes("?") ? "&" : "?";
      const url = base(c) + path + sep +
        "mid=" + encodeURIComponent(c.id) +
        "&tok=" + encodeURIComponent(c.token);
      const r = await fetch(url, { cache: "no-store" });
      const d = await r.json().catch(() => ({}));
      return { ok: r.ok, status: r.status, data: d };
    } catch (_) {
      return { ok: false, status: 0, data: {} };
    }
  }

  async function postJson(path, body, c) {
    try {
      const r = await fetch(base(c) + path, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.assign({
          mid: c.id, token: c.token
        }, body || {}))
      });
      const d = await r.json().catch(() => ({}));
      return { ok: r.ok, status: r.status, data: d };
    } catch (_) {
      return { ok: false, status: 0, data: {} };
    }
  }

  const errText = r =>
    r && r.data && r.data.error && r.data.error.message
      ? r.data.error.message : "Something went wrong.";

  const isLocalHost = () =>
    ["localhost", "127.0.0.1", "::1"].includes(location.hostname);

  /* ---------- sharing ---------- */
  function shareText(c) {
    const url = location.origin + "/zynoxify.html?room=" + c.code;
    return {
      url,
      text: "Join my Mehfil on Zynoxify! Room code " +
        c.code + "\n" + url
    };
  }

  function buildShare(parent) {
    const row = make("div", "zyx-x-sharerow");
    row.id = "zyx-x-share";

    const wa = make("button", "zyx-ml-btn", "WhatsApp");
    wa.type = "button";
    wa.addEventListener("click", () => {
      const c = creds();
      if (!c) return;
      if (isLocalHost()) {
        say("Open the website address before sharing.");
        return;
      }
      window.open(
        "https://wa.me/?text=" +
        encodeURIComponent(shareText(c).text),
        "_blank", "noopener,noreferrer"
      );
    });
    row.appendChild(wa);

    if (navigator.share) {
      const sh = make("button", "zyx-ml-btn", "Share...");
      sh.type = "button";
      sh.addEventListener("click", () => {
        const c = creds();
        if (!c) return;
        if (isLocalHost()) {
          say("Open the website address before sharing.");
          return;
        }
        const s = shareText(c);
        navigator.share({
          title: "Mehfil", text: s.text, url: s.url
        }).catch(() => {});
      });
      row.appendChild(sh);
    }
    parent.appendChild(row);
  }

  /* ---------- chat ---------- */
  let lastId = 0, lastCode = "", listEl = null;
  let nearBottom = true;

  function addMessages(messages, mine) {
    if (!listEl) return;
    messages.forEach(m => {
      const own = m.byId === mine;
      const b = make("div", "zyx-x-msg" + (own ? " mine" : ""));
      if (!own) b.appendChild(make("small", "", m.by));
      b.appendChild(make("span", "", m.text));
      listEl.appendChild(b);
      lastId = Math.max(lastId, m.id);
    });
    while (listEl.children.length > 80) {
      listEl.removeChild(listEl.firstChild);
    }
    if (messages.length && nearBottom) {
      listEl.scrollTop = listEl.scrollHeight;
    }
  }

  async function pollChat() {
    const c = creds();
    if (!c || !listEl) return;

    if (c.code !== lastCode) {
      lastCode = c.code;
      lastId = 0;
      listEl.replaceChildren();
    }

    const r = await getJson("/chat?after=" + lastId, c);
    if (r.ok && Array.isArray(r.data.messages) &&
        r.data.messages.length) {
      addMessages(r.data.messages, c.id);
    }
  }

  function buildChat(parent) {
    const heading = make("h3", "zyx-room-h", "Chat");
    heading.id = "zyx-x-chat-h";

    listEl = make("div", "zyx-x-list");
    listEl.id = "zyx-x-list";
    listEl.setAttribute("aria-live", "polite");
    listEl.addEventListener("scroll", () => {
      nearBottom =
        listEl.scrollHeight - listEl.scrollTop -
        listEl.clientHeight < 40;
    });

    const form = make("form", "zyx-ml-form");
    form.noValidate = true;

    const input = make("input", "zyx-ml-input");
    input.type = "text";
    input.maxLength = 200;
    input.placeholder = "Say something to the room";
    input.autocomplete = "off";
    input.setAttribute("aria-label", "Chat message");

    const go = make("button", "zyx-ml-go", "Send");
    go.type = "submit";
    form.appendChild(input);
    form.appendChild(go);

    form.addEventListener("submit", async e => {
      e.preventDefault();
      const c = creds();
      const text = input.value.trim();
      if (!c || !text) return;
      input.value = "";
      nearBottom = true;
      const r = await postJson("/chat", { text }, c);
      if (!r.ok) say(errText(r));
      await pollChat();
    });

    parent.appendChild(heading);
    parent.appendChild(listEl);
    parent.appendChild(form);
  }

  /* ---------- save room history as a personal playlist ---------- */
  async function saveHistory(btn) {
    const acct = window.ZynoxifyAccount;
    const c = creds();
    if (!c) return;

    if (!acct) {
      say("Accounts are not available on this page.");
      return;
    }
    if (!acct.getUser()) {
      acct.requireLogin(
        "Log in to save this room's songs as a playlist.",
        () => saveHistory(btn)
      );
      return;
    }

    const h = await getJson("/history", c);
    if (!h.ok) {
      say(errText(h));
      return;
    }

    const tracks = Array.isArray(h.data.tracks)
      ? h.data.tracks.slice(0, 60) : [];
    if (!tracks.length) {
      say("Nothing has played in this room yet.");
      return;
    }

    btn.disabled = true;
    const label = btn.querySelector("span");
    const original = "Save as a playlist";
    const name = "Mehfil " + c.code + " - " +
      new Date().toLocaleDateString();

    const made = await acct.api("/playlists", { name });
    if (!made.ok || !made.data.playlist) {
      btn.disabled = false;
      if (label) label.textContent = original;
      say(errText(made));
      return;
    }

    let added = 0;
    let failed = 0;
    for (let i = 0; i < tracks.length; i++) {
      const t = tracks[i];
      const payload = t.kind === "local"
        ? { kind: "local", file: t.file }
        : {
            kind: "youtube", id: t.id,
            title: t.title || "", artist: t.artist || "",
            artworkUrl: t.artworkUrl || null
          };

      const x = await acct.api(
        "/playlists/" + made.data.playlist.id + "/tracks",
        { track: payload }
      );
      if (x.ok && x.data.added) added++;
      else if (!x.ok) failed++;
      if (label) {
        label.textContent = "Saving " + (i + 1) +
          "/" + tracks.length;
      }
    }

    if (label) label.textContent = original;
    btn.disabled = false;

    if (typeof acct.reloadLibrary === "function") {
      await acct.reloadLibrary();
    }
    say("Saved " + added + " songs" +
      (failed ? "; " + failed + " could not be saved." : ""));
  }

  function buildSave(parent) {
    const card = make("div", "zyx-room-card");
    card.id = "zyx-x-save";
    card.appendChild(make("strong", "", "Keep this session"));
    card.appendChild(make(
      "small", "",
      "Save songs played in this room to a playlist on your account."
    ));

    const b = make("button", "zyx-ml-btn");
    b.type = "button";
    b.appendChild(make("span", "", "Save as a playlist"));
    b.addEventListener("click", () => saveHistory(b));
    card.appendChild(b);
    parent.appendChild(card);
  }

  /* ---------- inject when the room panel is present ---------- */
  function inject() {
    const copy = $("zyx-room-copyurl");
    if (!copy || $("zyx-x-share")) return;

    buildShare(copy.parentNode);

    const actions = document.querySelector(".zyx-room-actions");
    if (!actions || !actions.parentNode) return;

    const parent = actions.parentNode;
    buildChat(parent);
    buildSave(parent);
    parent.appendChild(actions);
    pollChat();
  }

  setInterval(inject, 800);
  setInterval(pollChat, 3000);
})();
