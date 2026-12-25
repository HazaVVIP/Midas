---
name: browser-setup
description: Penyediaan browser sekali jalan untuk env anggota — instal Playwright (chromium + webkit) dan daftarkan server MCP browser. Jalankan sekali setelah bootstrapping jika pekerjaan yang bergantung pada browser (OAuth capture, auth flow, DOM/postMessage) tidak dapat menjalankan browser karena belum ada browser MCP yang dikonfigurasi.
---

# Penyiapan Browser

## Alasan
Skills rail menyertakan **metodologi** browser (foxhound + skill workflow) tetapi tidak menyertakan **engine** browser — Playwright adalah paket npm berat + server MCP, yang sengaja tidak didistribusikan oleh rail. Helper ini menyediakan engine tersebut agar env yang tidak memiliki browser MCP dapat melakukan OAuth capture, auth flow, DOM/postMessage, dan screenshot.

## Kapan
Jalankan **sekali per environment**, jika tool browser (`mcp__playwright-chromium__*` / `mcp__playwright-webkit__*`) tidak tersedia atau pekerjaan yang bergantung pada browser tidak dapat meluncurkan browser.

## Perintah
```bash
node .claude/tools/setup-browser.mjs
```
Jalankan dari root env (tempat `.mcp.json` berada). Perintah ini:
1. Menginstal engine **chromium + webkit** milik Playwright (`npx playwright install`).
2. Mendaftarkan tiga server MCP portabel di `.mcp.json` lokal — `playwright-chromium`, `playwright-chromium-b` (dua instance chromium terisolasi) dan `playwright-webkit` — **tanpa mengganggu** server yang sudah ada (mis. caido) atau entri browser apa pun yang telah Anda sesuaikan.

## Setelahnya
- **Mulai ulang Claude Code** agar server MCP baru dimuat, lalu setujui sekali.
- Tool browser menjadi tersedia: `mcp__playwright-chromium__*`, `mcp__playwright-chromium-b__*`, `mcp__playwright-webkit__*`.
- **Caido capture:** jika Anda menjalankan Caido di `127.0.0.1:8080`, tambahkan `"--proxy-server","http://127.0.0.1:8080"` ke args browser yang diinginkan agar trafiknya tertangkap (lihat `.claude/examples/playwright-caido.json.example`).

## Catatan
- **Lintas platform** (macOS/Linux/Windows) — murni Node + npx, tanpa path khusus OS.
- **Idempoten** — aman dijalankan ulang; tidak akan menimpa entri browser yang telah disesuaikan.
- **Google OAuth:** Google memblokir browser headless/bot — gunakan browser headed lokal (Foxhound atau playwright-chromium headed) untuk login Google, lalu serahkan token ke sesi hunting. `playwright-chromium` terisolasi juga dapat melewati langkah identifier. Semua hal lain (auth WebKit/Chromium, DOM, postMessage) berfungsi di sini.
- **Tangkap token, lalu tinggalkan browser** — aturan biasa masih berlaku: setelah Anda memegang session token, uji API secara langsung.
