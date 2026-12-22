#!/usr/bin/env node
// mimo-proxy.mjs — makes MiMo's Anthropic-compatible gateway fully Anthropic-API-shaped.
// MiMo implements POST /anthropic/v1/messages but NOT GET /anthropic/v1/models.
// Claude Code validates the model via GET {base}/models -> 404 -> "model error".
// This proxy:
//   POST /v1/messages*        -> MiMo /anthropic/v1/messages*   (streaming passthrough)
//   GET  /v1/models           -> MiMo /v1/models (OpenAI-style) -> converted to Anthropic format
//   POST /v1/messages/count_tokens -> simple local tokenizer estimate (never rejects)
//
// Stream hardening (issue #24: "streaming response ended before any complete
// data was received" on long thinking phases):
//   - upstream retry: if the upstream stream dies/truncates before ANY byte
//     reached the client, re-fetch upstream (3 attempts). Partial delivery
//     is passed through so Claude Code's own non-streaming fallback kicks in.
//   - SSE keepalives: ': keepalive' comments every 15s during pre-token
//     silence so the client side never gives up on a quiet stream.
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { execSync } from 'node:child_process';

// Load config: env vars first, fall back to sourcing env.sh for fresh values
function envOr(key, fallback) {
  return process.env[key] || fallback;
}

// Try to source env.sh values if not in process env (tmux server env may be stale)
function getFromEnvSh(key) {
  try {
    const out = execSync(`bash -c 'source ~/hacking/.claude/env.sh 2>/dev/null && echo $${key}'`, { timeout: 5000 }).toString().trim();
    if (out && !out.startsWith('$')) return out;
  } catch {}
  return null;
}

const MIMO_TOKEN = envOr('MIMO_AUTH_TOKEN', getFromEnvSh('MIMO_AUTH_TOKEN')) || 'PLACEHOLDER_MIMO_TOKEN';

// Build upstream URL with /v1 guaranteed
let base = envOr('MIMO_BASE_URL', getFromEnvSh('MIMO_BASE_URL')) || 'https://token-plan-sgp.xiaomimimo.com/anthropic/v1';
if (!base.endsWith('/v1')) base = base.replace(/\/$/, '') + '/v1';
const MIMO_UPSTREAM = base;

// OpenAI-style models endpoint at the root of the same host
const ROOT = new URL(MIMO_UPSTREAM).origin;
const OPENAI_MODELS = ROOT + '/v1/models';

const PORT = Number(process.env.MIMO_PROXY_PORT || 8787);
let MODELS_CACHE = { data: null, ts: 0 };

async function fetchModels() {
  if (MODELS_CACHE.data && Date.now() - MODELS_CACHE.ts < 300000) return MODELS_CACHE.data;
  const r = await fetch(OPENAI_MODELS, { headers: { Authorization: `Bearer ${MIMO_TOKEN}` } });
  if (!r.ok) throw new Error('models upstream ' + r.status + ' ' + OPENAI_MODELS);
  const j = await r.json();
  const converted = {
    object: 'list',
    data: (j.data || []).map(m => ({
      type: 'model',
      id: m.id,
      display_name: m.id,
      created_at: new Date().toISOString(),
    })),
    first_id: j.data?.[0]?.id ?? null,
    last_id: j.data?.[j.data.length - 1]?.id ?? null,
    has_more: false,
  };
  MODELS_CACHE = { data: converted, ts: Date.now() };
  return converted;
}

function simpleCount(str) {
  return Math.ceil(str.length / 4);
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);

  try {
    // HEAD requests (/, /v1, /v1/messages) -> Claude Code startup health check.
    // MiMo's gateway 404s on HEAD; respond 200 so the model check passes.
    if (req.method === 'HEAD') {
      console.log(`[REQ] HEAD ${url.pathname} -> local 200 (health check)`);
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end();
      return;
    }

    // GET /v1/models -> converted Anthropic model list
    if (req.method === 'GET' && url.pathname.endsWith('/models')) {
      const body = await fetchModels();
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(body));
      return;
    }

    // POST /v1/messages/count_tokens -> local estimate (never 404s)
    if (req.method === 'POST' && url.pathname.endsWith('/count_tokens')) {
      const chunks = [];
      for await (const c of req) chunks.push(c);
      const j = JSON.parse(Buffer.concat(chunks).toString() || '{}');
      const text = JSON.stringify(j.messages || '');
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ input_tokens: simpleCount(text) }));
      return;
    }

    // Everything else -> passthrough to MiMo (streaming-aware, self-healing)
    const target = MIMO_UPSTREAM + url.pathname.replace(/^\/v1/, '') + url.search;
    const bodyChunks = [];
    for await (const c of req) bodyChunks.push(c);
    const body = Buffer.concat(bodyChunks);
    const wantStream = body.toString('utf8').includes('"stream":true');

    const headers = {
      'x-api-key': MIMO_TOKEN,
      'anthropic-version': req.headers['anthropic-version'] || '2023-06-01',
      'content-type': 'application/json',
    };
    if (body.length) headers['content-length'] = String(body.length);

    const MAX_ATTEMPTS = 3;
    let clientBytes = 0;
    let sawStop = false;
    let up = null;

    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      try {
        console.log(`[REQ] ${req.method} ${url.pathname} -> ${target} (body ${body.length}B, attempt ${attempt}/${MAX_ATTEMPTS})`);
        up = await fetch(target, { method: req.method, headers, body: body.length ? body : undefined });
      } catch (e) {
        console.log(`[UPSTREAM-FETCH-ERR] attempt ${attempt}: ${String(e.message || e)}`);
        if (clientBytes > 0) break;
        continue; // nothing delivered yet — safe to retry
      }
      console.log(`[RES] ${req.method} ${url.pathname} = ${up.status}`);
      if (up.status >= 400) {
        const errText = await up.clone().text();
        console.log(`[ERR] ${errText.slice(0, 400)}`);
      }

      if (!res.headersSent) {
        res.writeHead(up.status, {
          'content-type': up.headers.get('content-type') || 'application/json',
          'cache-control': 'no-cache',
          'connection': 'keep-alive',
        });
      }

      if (!up.body) break;
      const reader = up.body.getReader();

      // SSE keepalive during pre-token silence (thinking can last minutes)
      const keepalive = setInterval(() => {
        if (!res.writableEnded && clientBytes === 0) {
          try { res.write(': keepalive\n\n'); } catch {}
        }
      }, 15000);

      let premature = false;
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value && value.length) {
            if (!res.writableEnded) { res.write(value); clientBytes += value.length; }
            if (!sawStop && Buffer.from(value).toString('utf8').includes('message_stop')) sawStop = true;
          }
        }
      } catch (streamErr) {
        premature = true;
        console.log(`[STREAM-ABORT] attempt ${attempt}: ${String(streamErr.message || streamErr)} (client disconnect — OK)`);
      } finally {
        clearInterval(keepalive);
      }

      if (!premature && wantStream && !sawStop) {
        premature = true;
        console.log(`[STREAM-TRUNCATED] attempt ${attempt}: ended without message_stop (${clientBytes}B delivered)`);
      }

      if (premature && clientBytes === 0 && up.status < 400) {
        console.log(`[UPSTREAM-RETRY] 0 bytes delivered — retrying upstream (attempt ${attempt})`);
        sawStop = false;
        continue;
      }
      break;
    }
    if (!res.writableEnded) res.end();
  } catch (e) {
    console.log(`[PROXY-ERR] ${req.method} ${url.pathname}: ${String(e.message || e)}`);
    if (!res.headersSent) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ type: 'error', error: { type: 'proxy_error', message: String(e.message || e) } }));
    } else if (!res.writableEnded) {
      res.end();
    }
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`mimo-proxy listening on 127.0.0.1:${PORT}`);
  console.log(`  /v1/messages -> ${MIMO_UPSTREAM}/messages`);
  console.log(`  /v1/models   -> ${OPENAI_MODELS} (converted)`);
});
