---
name: browser-setup
description: Penyediaan browser sekali jalan untuk env anggota — instal Playwright (chromium + webkit) dan daftarkan server MCP browser. Jalankan sekali setelah bootstrapping jika pekerjaan yang bergantung pada browser (OAuth capture, auth flow, DOM/postMessage) tidak dapat menjalankan browser karena belum ada browser MCP yang dikonfigurasi.
---

# Penyiapan Browser

## Alasan
Skills rail menyertakan **metodologi** browser (foxhound + skill workflow) tetapi tidak menyertakan **engine** browser — Playwright adalah paket npm berat + server MCP, yang sengaja tidak didistribusikan oleh rail. Helper ini menyediakan engine tersebut agar env yang tidak memiliki browser MCP dapat melakukan OAuth capture, auth flow, DOM/postMessage, dan screenshot.

## Kapan
Jalankan **sekali per environment**, jika tool browser (`mcp__playwright-chromium__*` / `mcp__playwright-webkit__*` / `mcp__chrome-devtools__*` / `mcp__foxhound__*`) atau `mcp__caido__*` tidak tersedia atau pekerjaan yang bergantung pada browser tidak dapat meluncurkan browser.

## Perintah: provisioning lengkap MCP (disarankan)

```bash
bash .claude/tools/setup-mcp.sh
```

Idempoten. Script ini melakukan provisioning penuh — lebih dari `setup-browser.mjs`:
1. Menautkan binary `caido-mcp-server` yang dibundel di `.claude/tools/bin/caido-mcp-server` (v4.8.0, MIT) ke `~/.local/bin/` (fallback: unduh release upstream).
2. Menginstal engine **chromium + webkit** via `npx @playwright/mcp install-browser`. Jika host bukan Ubuntu 24.04 (libicu74 / libjpeg.so.8 tidak ada), script mengekstrak deb Ubuntu ke `~/.local/lib/webkit-deps` dan menyalin lib ke bundle `minibrowser-wpe`/`minibrowser-gtk`; `playwright-webkit` dijalankan dengan env `PLAYWRIGHT_SKIP_VALIDATE_HOST_REQUIREMENTS=1`.
3. Menginstal `foxhound-mcp@1.0.4` ke `~/.local/lib/foxhound`, addon XPI ke profil Firefox khusus `~/.foxhound-profile`, menulis `user.js` (autoDisableScopes=0, userContext aktif).
4. Menulis & enable unit **systemd --user**: `midas-caido` (127.0.0.1:8080), `midas-foxhound-firefox` (headless profil `~/.foxhound-profile`), `midas-foxhound-hub` (ws 9339, butuh `~/.foxhound/foxhound.env`).
5. Menulis `.mcp.json` (Claude Code) berisi `caido`, `playwright-chromium`, `playwright-chromium-b`, `playwright-webkit`, `chrome-devtools`, `foxhound`. Untuk Hermes, server yang sama didaftarkan di `~/.hermes/config.yaml` (`mcp_servers`).

Sisa manual sekali (dicetak script): login OAuth Caido (`caido-mcp-server login -u http://127.0.0.1:8080` → consent di dashboard.caido.io; guest mode tidak cukup) dan simpan `FOXHOUND_SECRET` dari popup addon ke `~/.foxhound/foxhound.env` (chmod 600) + env MCP.

## Perintah: hanya browser Playwright (legacy)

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
