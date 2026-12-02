"use strict";

const express = require("express");
const room = require("./zynoxify-room-route");
const router = express.Router();
const I = room.internals;

if (!I || !I.rooms || typeof I.findMember !== "function") {
  throw new Error("Mehfil room internals are unavailable");
}

const MAX_CHAT = 60;
const MAX_HISTORY = 100;
const hits = new Map();

function send(res, status, body) {
  return res.status(status)
    .set("Cache-Control", "no-store")
    .set("X-Content-Type-Options", "nosniff")
    .type("application/json")
    .send(JSON.stringify(body));
}
function fail(res, status, code, message) {
  return send(res, status, { error: { code, message } });
}
function clip(value, max) {
  return String(value == null ? "" : value)
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ").trim().slice(0, max);
}
function allow(key, max, windowMs) {
  const now = Date.now();
  if (hits.size > 5000) hits.clear();
  const list = (hits.get(key) || []).filter(t => now - t < windowMs);
  if (list.length >= max) {
    hits.set(key, list);
    return false;
  }
  list.push(now);
  hits.set(key, list);
  return true;
}

router.use((req, res, next) => {
  if (req.method === "GET" || req.method === "HEAD") return next();
  const origin = req.headers.origin;
  if (origin) {
    let ok = false;
    try { ok = new URL(origin).host === req.headers.host; } catch (_) {}
    if (!ok) return fail(res, 403, "bad_origin", "Request blocked.");
  }
  if (!req.is("application/json")) {
    return fail(res, 415, "json_required", "Send JSON.");
  }
  next();
});

function auth(req, res, mid, token) {
  const r = I.rooms.get(String(req.params.code));
  if (!r) {
    fail(res, 404, "not_found", "Room not found.");
    return null;
  }
  const m = I.findMember(r, mid, token);
  if (!m) {
    fail(res, 401, "not_member", "You are not in this room.");
    return null;
  }
  m.lastSeen = Date.now();
  return { r, m };
}

router.get("/:code/chat", (req, res) => {
  const a = auth(req, res, req.query.mid, req.query.tok);
  if (!a) return;
  const after = Math.max(0, Number(req.query.after) || 0);
  const messages = (a.r.chat || [])
    .filter(x => x.id > after).slice(-MAX_CHAT);
  send(res, 200, { messages });
});

router.post("/:code/chat", (req, res) => {
  const b = req.body || {};
  const a = auth(req, res, b.mid, b.token);
  if (!a) return;
  if (!allow("chat|" + a.m.id, 6, 10000)) {
    return fail(res, 429, "rate_limited", "Slow down a little.");
  }
  const text = clip(b.text, 200);
  if (!text) return fail(res, 400, "empty", "Type a message first.");

  const r = a.r;
  r.chat = r.chat || [];
  r.chatSeq = (r.chatSeq || 0) + 1;
  const msg = {
    id: r.chatSeq, by: a.m.name, byId: a.m.id,
    text, at: Date.now()
  };
  r.chat.push(msg);
  if (r.chat.length > MAX_CHAT) {
    r.chat.splice(0, r.chat.length - MAX_CHAT);
  }
  send(res, 200, { ok: true, id: msg.id });
});

router.post("/:code/chat-clear", (req, res) => {
  const b = req.body || {};
  const a = auth(req, res, b.mid, b.token);
  if (!a) return;
  if (a.m.role !== "admin") {
    return fail(res, 403, "admins_only", "Only admins can clear the chat.");
  }
  a.r.chat = [];
  send(res, 200, { ok: true });
});

router.get("/:code/history", (req, res) => {
  const a = auth(req, res, req.query.mid, req.query.tok);
  if (!a) return;
  send(res, 200, { tracks: a.r.history || [] });
});

const watcher = setInterval(() => {
  I.rooms.forEach(r => {
    const s = r.state;
    if (!s || !s.track || r.histRev === s.trackRev) return;

    r.histRev = s.trackRev;
    r.history = r.history || [];
    const key = s.track.kind === "local"
      ? "local:" + s.track.file
      : "yt:" + s.track.id;

    if (r.history.some(t =>
      (t.kind === "local" ? "local:" + t.file : "yt:" + t.id) === key
    )) return;

    r.history.push(s.track);
    if (r.history.length > MAX_HISTORY) r.history.shift();
  });
}, 3000);
if (watcher.unref) watcher.unref();

module.exports = router;
