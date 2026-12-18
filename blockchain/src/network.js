'use strict';
const cfg = require('../consortium.json');

function baseUrl(member) { return `http://127.0.0.1:${member.port}`; }

async function request(member, route, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4500);
  try {
    const response = await fetch(`${baseUrl(member)}${route}`, {
      method: options.method || 'GET',
      headers: { 'Content-Type': 'application/json' },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: controller.signal
    });
    const text = await response.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch { data = { error: text }; }
    if (!response.ok) throw new Error(data && data.error ? data.error : `HTTP ${response.status}`);
    return data;
  } finally {
    clearTimeout(timer);
  }
}

function peersOf(nodeId) {
  return cfg.members.filter((m) => m.id !== nodeId);
}

async function broadcast(nodes, route, body) {
  return Promise.allSettled(nodes.map((m) => request(m, route, { method: 'POST', body })));
}

module.exports = { cfg, baseUrl, request, peersOf, broadcast };
