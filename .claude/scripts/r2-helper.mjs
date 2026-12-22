#!/usr/bin/env node
// Zero-dependency R2 (S3-compatible) upload/download/list helper
// Path-style URLs: https://<endpoint>/<bucket>/<key>
// Usage:
//   node r2-helper.mjs upload <file> <r2-key>
//   node r2-helper.mjs download <r2-key> <output-file>
//   node r2-helper.mjs list [prefix]

import { createHash, createHmac } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';

const ACCESS_KEY = process.env.R2_ACCESS_KEY || 'PLACEHOLDER';;
const SECRET_KEY = process.env.R2_SECRET_KEY || 'PLACEHOLDER';;
const HOST        = process.env.R2_HOST || 'PLACEHOLDER.r2.cloudflarestorage.com';;
const BUCKET      = 'mudhaxk-claude';
const REGION      = 'auto';

function log(msg) { process.stderr.write('[r2] ' + msg + '\n'); }

function sha256(data) { return createHash('sha256').update(data).digest('hex'); }
function hmac(key, data) { return createHmac('sha256', key).update(data).digest(); }
function hmacHex(key, data) { return createHmac('sha256', key).update(data).digest('hex'); }

function amzDate() {
  return new Date().toISOString().replace(/[:-]|\.\d{3}/g, '');
}

// Build AWS SigV4 signature (path-style URLs)
function sign(method, uriPath, queryString, headers, payloadHash) {
  // Use the x-amz-date from headers — must match, don't generate a new one
  const now = headers['x-amz-date'];
  const dateStamp = now.slice(0, 8);
  const credentialScope = `${dateStamp}/${REGION}/s3/aws4_request`;

  const sorted = Object.keys(headers)
    .map(h => h.toLowerCase())
    .sort((a, b) => a.localeCompare(b));

  const signedHeaders = sorted.join(';');
  const canonicalHeaders = sorted.map(h => `${h}:${headers[h]}\n`).join('');

  const canonicalRequest = [
    method,
    uriPath,
    queryString || '',
    canonicalHeaders,
    signedHeaders,
    payloadHash
  ].join('\n');

  const stringToSign = [
    'AWS4-HMAC-SHA256',
    now,
    credentialScope,
    sha256(canonicalRequest)
  ].join('\n');

  const kDate    = hmac('AWS4' + SECRET_KEY, dateStamp);
  const kRegion  = hmac(kDate, REGION);
  const kService = hmac(kRegion, 's3');
  const kSigning = hmac(kService, 'aws4_request');
  const signature = hmacHex(kSigning, stringToSign);

  return {
    header: `AWS4-HMAC-SHA256 Credential=${ACCESS_KEY}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
    amzDate: now,
    payloadHash
  };
}

// Path-style URI: /<bucket>/<key>
function buildPath(key) {
  const parts = key ? key.split('/').map(encodeURIComponent) : [];
  return '/' + [BUCKET, ...parts].join('/');
}

async function s3Request(method, key, queryString, body) {
  const now = amzDate();
  const bodyBuf = body || Buffer.alloc(0);
  const payloadHash = (method === 'GET' || method === 'HEAD')
    ? 'UNSIGNED-PAYLOAD'
    : sha256(bodyBuf);

  const uriPath = buildPath(key);
  const headers = {
    'host': HOST,
    'x-amz-content-sha256': payloadHash,
    'x-amz-date': now
  };
  if (bodyBuf.length > 0) {
    headers['content-length'] = String(bodyBuf.length);
  }

  const sig = sign(method, uriPath, queryString || '', headers, payloadHash);

  const qs = queryString ? '?' + queryString : '';
  const url = `https://${HOST}${uriPath}${qs}`;

  const fetchHeaders = {
    'host': HOST,
    'x-amz-content-sha256': sig.payloadHash,
    'x-amz-date': sig.amzDate,
    'authorization': sig.header
  };
  if (bodyBuf.length > 0) {
    fetchHeaders['content-length'] = String(bodyBuf.length);
  }

  return fetch(url, { method, headers: fetchHeaders, body: bodyBuf.length > 0 ? bodyBuf : undefined });
}

async function upload(filePath, r2Key) {
  const data = readFileSync(filePath);
  if (data.length === 0) throw new Error('Empty file: ' + filePath);
  log(`uploading ${filePath} (${(data.length/1024/1024).toFixed(2)} MB) → ${r2Key}`);

  const resp = await s3Request('PUT', r2Key, '', data);
  if (resp.status === 200) {
    log('upload OK');
    return true;
  }
  const text = await resp.text().catch(() => '');
  throw new Error(`Upload failed: ${resp.status} ${text.slice(0, 300)}`);
}

async function download(r2Key, outPath) {
  log(`downloading ${r2Key} → ${outPath}`);

  const resp = await s3Request('GET', r2Key, '', null);
  if (resp.status === 404) {
    throw new Error(`Key not found: ${r2Key}`);
  }
  if (resp.status !== 200) {
    const text = await resp.text().catch(() => '');
    throw new Error(`Download failed: ${resp.status} ${text.slice(0, 300)}`);
  }

  const buf = Buffer.from(await resp.arrayBuffer());
  writeFileSync(outPath, buf);
  log(`download OK (${(buf.length/1024/1024).toFixed(2)} MB)`);
  return true;
}

async function list(prefix) {
  const p = prefix || '';
  log(`listing ${p || '(root)'}`);

  const queryString = `list-type=2&prefix=${encodeURIComponent(p)}`;
  const resp = await s3Request('GET', '', queryString, null);

  if (resp.status !== 200) {
    const text = await resp.text();
    throw new Error(`List failed: ${resp.status} ${text.slice(0, 300)}`);
  }

  const xml = await resp.text();
  const keys = [];
  const keyRegex = /<Key>([^<]+)<\/Key>/g;
  let m;
  while ((m = keyRegex.exec(xml)) !== null) {
    keys.push(m[1]);
  }
  return keys;
}

// --- CLI ---
const [,, cmd, ...args] = process.argv;

try {
  if (cmd === 'upload') {
    const [file, key] = args;
    if (!file || !key) { console.error('Usage: r2-helper.mjs upload <file> <r2-key>'); process.exit(1); }
    await upload(file, key);
  } else if (cmd === 'download') {
    const [key, out] = args;
    if (!key || !out) { console.error('Usage: r2-helper.mjs download <r2-key> <output-file>'); process.exit(1); }
    await download(key, out);
  } else if (cmd === 'list') {
    const keys = await list(args[0] || '');
    keys.forEach(k => console.log(k));
  } else {
    console.error('Usage: r2-helper.mjs <upload|download|list> [args]');
    process.exit(1);
  }
} catch (err) {
  log('FATAL: ' + err.message);
  process.exit(1);
}
