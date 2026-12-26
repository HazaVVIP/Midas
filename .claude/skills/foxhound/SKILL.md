---
name: foxhound
description: GUNAKAN SKILL INI ketika Anda perlu menggerakkan browser Firefox nyata — menavigasi halaman, mengisi form, mengklik tombol, menangkap trafik HTTP, mengelola cookie dan storage, serta mengambil screenshot. Ini adalah bypass CAPTCHA dan bot-wall. Curl diblokir oleh Akamai, Cloudflare, dan hCaptcha. Foxhound menggerakkan browser nyata dengan fingerprint TLS asli.
---

# Otomasi Browser Foxhound

## Setup

- `foxhound-mcp` terinstal via npm (`npm install -g foxhound-mcp`) — di mesin Midas saat ini paket ada di `~/.local/lib/foxhound/node_modules/foxhound-mcp` (v1.0.4), dipanggil `node ~/.local/lib/foxhound/node_modules/foxhound-mcp/dist/foxhound.cjs`.
- Ekstensi Firefox terinstal dan terhubung (localhost:9339) — addon `foxhound@amrelsagaei.com` (XPI dari AMO) ada di profil Firefox khusus `~/.foxhound-profile` (headless, terpisah dari Firefox user).
- Secret key dikonfigurasi di `.mcp.json` / env MCP — disimpan di `~/.foxhound/foxhound.env` (chmod 600) dan `~/.hermes/.env` sebagai `FOXHOUND_SECRET` (+ `FOXHOUND_PORT=9339`). Ambil dari popup/options addon (storage key `foxhound_secret`); jika profil dibuat ulang, secret baru di-generate.
- Daemon (systemd --user): `midas-foxhound-firefox` (Firefox headless profil `~/.foxhound-profile`) dan `midas-foxhound-hub` (hub WebSocket `[::1]:9339`). Cek: `systemctl --user status midas-foxhound-firefox midas-foxhound-hub`. Jika `mcp__foxhound__*` bilang "Extension not connected", restart kedua service dan tunggu ~3 detik.
- Provisioning dari nol: `bash .claude/tools/setup-mcp.sh` (menginstal paket npm, XPI addon, profil, unit systemd, dan menulis `.mcp.json`).

## Kapan menggunakan Foxhound alih-alih curl/Caido

| Skenario | Gunakan |
|----------|-----|
| Target memiliki CAPTCHA (hCaptcha/reCAPTCHA) | Foxhound — browser nyata, tanpa blok captcha |
| Bot wall Akamai/Cloudflare memblokir curl | Foxhound — fingerprint TLS asli |
| Perlu mendaftarkan akun (form signup) | Foxhound — isi form, submit, tangkap response |
| Login Google OAuth (Brave/CDP diblokir Google) | Foxhound — terbukti end-to-end; `playwright-chromium` terisolasi juga melewati tembok Google (coba itu dulu) |
| OAuth/sosial non-Google (Facebook/Discord/dll.) | Browser Chromium dulu (`playwright-chromium`/`chrome-devtools`); Foxhound sebagai fallback |
| Pengujian API reguler, replay, intercept | Caido — lebih cepat, sudah ada di history |
| Verifikasi email / polling OTP | skill email-inbox — bukan Foxhound |

## Tool inti

### Navigasi
- `mcp__foxhound__navigate` — buka URL di tab baru
- `mcp__foxhound__switch_tab` — fokus ke tab tertentu
- `mcp__foxhound__list_tabs` — daftar semua tab terbuka

### Interaksi
- `mcp__foxhound__fill_form` — isi field form dan opsional submit
- `mcp__foxhound__click` — klik elemen DOM
- `mcp__foxhound__execute_js` — jalankan JavaScript di tab
- `mcp__foxhound__wait_for` — tunggu state elemen
- `mcp__foxhound__wait_for_navigation` — tunggu page load

### Penangkapan trafik
- `mcp__foxhound__list_requests` — cari trafik HTTP yang ditangkap
- `mcp__foxhound__get_request` — baca request/response yang ditangkap
- `mcp__foxhound__replay_request` — putar ulang request yang ditangkap

### Storage
- `mcp__foxhound__get_cookies` — baca cookie
- `mcp__foxhound__set_cookie` — set cookie

### Capture
- `mcp__foxhound__screenshot` — tangkap tab yang terlihat
- `mcp__foxhound__screenshot_full_page` — screenshot halaman penuh
- `mcp__foxhound__get_dom` — baca DOM
- `mcp__foxhound__get_console` — baca output console

## Higiene Tab (WAJIB — baterai + CPU)

Tab live yang menumpuk adalah penguras baterai/CPU #1 yang dapat dikendalikan di mesin ini — 14 tab yang dibiarkan terbuka terukur mematok **~2.5–3 core (≈8–12 W)** pada M2 Air fanless. Foxhound **tidak punya tool close-tab**, jadi aturannya adalah pencegahan + teardown eksplisit — dengan satu guardrail keras di atas segalanya: **kepemilikan**.

1. **JANGAN PERNAH menutup tab yang tidak dibuka sesi ini.** Di awal sesi, jalankan `list_tabs` dan perlakukan setiap tab yang sudah terbuka sebagai milik pengguna — **TERLARANG**. Catat `tab_id` yang dikembalikan oleh setiap `navigate` yang Anda lakukan; *hanya ID yang dibuka sesi itu yang pernah layak ditutup.* Tab *yang sudah ada sebelumnya* yang berat (bahkan peta Mapillary yang mematok core) **dilaporkan ke pengguna**, tidak pernah ditutup otomatis. Jika tidak yakin siapa yang membuka tab, biarkan dan tanya.
2. **Gunakan ulang, jangan menumpuk.** Satu tab kerja per identitas/alur. Untuk pindah, `switch_tab` ke tab yang sudah Anda buka dan `navigate` di sana — jangan spawn tab baru untuk setiap langkah.
3. **Batasi ≤ 3–4 tab MILIK ANDA** per browser. Saat mencapai batas, teardown tab sesi-lama yang sudah tidak terpakai sebelum membuka tab lain.
4. **Tutup segera setelah tugas tab yang dibuka sesi selesai** — cookie / kode OAuth / token tertangkap, DOM/console dibaca, alur terverifikasi. Jangan pernah membiarkannya tetap ada "untuk jaga-jaga."
5. **Cara menutup salah satu tab Anda** (tanpa tool native): `execute_js` → `window.close()` pada tab yang Anda buka via `navigate`; jika diblokir, biarkan dan catat. **JANGAN restart Firefox sebagai auto-cleanup** — itu juga membunuh tab pengguna; hanya dengan persetujuan eksplisit. (Sisi Chrome-devtools: gunakan `close_page`.)
6. **SPA berat yang Anda buka mati segera** — peta (Mapillary), feed sosial (Threads), dashboard (Rewards/Bing) terus merender di background; tutup saat Anda sudah menangkap yang dibutuhkan.
7. **Audit di setiap batas fase dan sebelum `/compact`:** jalankan `list_tabs` dan tutup apa pun *yang Anda buka* yang tidak lagi direferensikan oleh pengujian aktif.

## Kasus penggunaan prioritas

### 1. Registrasi akun (bypass CAPTCHA)
Ketika target memblokir registrasi otomatis dengan CAPTCHA:
1. `mcp__foxhound__navigate` ke halaman signup
2. `mcp__foxhound__fill_form` dengan field registrasi
3. `mcp__foxhound__click` tombol submit
4. `mcp__foxhound__wait_for_navigation` untuk halaman pasca-signup
5. `mcp__foxhound__get_cookies` untuk mengekstrak session cookie
6. Gunakan cookie yang ditangkap di Caido untuk pengujian API berikutnya

### 2. OAuth / login sosial
Ketika target mensyaratkan Google, Facebook, Discord, atau OAuth lain:

> **Pilihan browser:** Foxhound bukan satu-satunya opsi di sini. Untuk OAuth **Google**, Brave/Chrome DevTools MCP diblokir keras — gunakan Foxhound (terbukti end-to-end) atau `playwright-chromium` terisolasi (terverifikasi melewati langkah identifier Google; coba itu dulu). Untuk OAuth **non-Google**, browser Chromium (`playwright-chromium`/`chrome-devtools`) adalah default dan Foxhound adalah fallback.

1. `mcp__foxhound__navigate` ke URL inisiasi OAuth
2. `mcp__foxhound__fill_form` di halaman login penyedia
3. `mcp__foxhound__click` melalui layar consent
4. `mcp__foxhound__wait_for_navigation` kembali ke callback
5. `mcp__foxhound__get_cookies` untuk menangkap sesi

### 3. Bypass bot wall
Ketika curl/Caido mendapat 403/000/System Error dari Akamai/Cloudflare:
1. `mcp__foxhound__navigate` ke URL yang diblokir
2. `mcp__foxhound__get_dom` untuk memverifikasi konten nyata dimuat
3. `mcp__foxhound__list_requests` untuk menangkap semua trafik HTTP
4. Ekstrak endpoint API dan token auth dari trafik yang ditangkap

## Anti-penyalahgunaan

- Foxhound menggerakkan profil Firefox nyata. Target melihat perilaku browser nyata.
- JANGAN gunakan Foxhound untuk otomasi massal, scraping, atau DoS. Ini untuk bypass autentikasi dan pengujian request tunggal yang tidak bisa dilakukan curl.
- Setelah menangkap session cookie via Foxhound, kembali ke Caido untuk pengujian API normal — cookie berpindah antar keduanya.
