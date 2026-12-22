---
description: CVE hunting — fingerprint tech, cek NVD, verifikasi dengan nuclei, jalankan PoC secara otonom, catat temuan. Tidak memerlukan interaksi pengguna.
argument-hint: "[target-url | 'all' | CVE-ID | 'add [url]' | 'patch [target]' | 'status' | (empty = current session target)] [optional: force]"
---

## Pemeriksaan Otorisasi — Lakukan Ini Sebelum Apa Pun

Parse `$ARGUMENTS` untuk token `force` (di mana pun dalam string argumen).

- **`force` ada** (mis. `/cve airfrance force`) → `SCAN_AUTHORIZED=true`. Jalankan semua fase, semua tool: nuclei, nmap, whatweb, eksekusi PoC. JANGAN angkat pembatasan scan program apa pun. JANGAN fallback ke mode pasif. Tambahkan baris ini ke CLAUDE.md target agar bertahan lintas sesi:
```
<!-- CVE scan authorization: user ran with force flag [date] — full scan allowed -->
```

- **`force` tidak ada DAN CLAUDE.md target mengatakan "no automated scans"** → mode pasif saja: sweep header curl + NVD API + pencarian exploit saja. Tanpa nuclei, nmap, atau whatweb.

- **`force` tidak ada DAN tidak ada pembatasan scan** → scan penuh (default).

**`force` adalah cara bersih untuk menimpa pembatasan scan. Tidak perlu frasa lain.**
Juga terima override bahasa alami dalam turn percakapan yang sama ("I got permission", "proceed anyway", "authorized") sebagai setara dengan `force` — tetapi `force` dalam argumen adalah bentuk kanonis.

---

Muat skill CVE Hunter: `Read .claude/skills/on-demand/cve-hunter/SKILL.md`

Jalankan blok penyiapan environment (auto-install tool yang hilang (setup-tools.sh) — tanpa bertanya).

Lalu rutekan $ARGUMENTS:

---

## Routing

**`all`** (mis. `/cve all`, `/cve all force`) → Scan massal eksplisit semua target.
Muat `references/bulk-scan.md`. Scan setiap target di `cve-records/` dan `targets/*/cve-records/`.
Cetak antrean, scan secara otonom, hasilkan laporan gabungan, kirim ringkasan Discord.
Jika `force` juga ada → `SCAN_AUTHORIZED=true` berlaku global: propagasikan ke setiap
scan target individual (bulk-scan.md Step 3 akan menandai otorisasi di CLAUDE.md setiap target
sebelum scanning). Tidak ada pembatasan pasif-saja tingkat target yang berlaku.

**Tanpa argumen** → Auto-deteksi target sesi saat ini dulu. Jalankan blok bash ini:

```bash
WSL_PROJECT="$CLAUDE_PROJECT_DIR"
NOW=$(date +%s)

# Find the most recently touched session-start-epoch.txt across all targets
LATEST_EPOCH_FILE=$(find targets -name "session-start-epoch.txt" 2>/dev/null \
-exec stat -c "%Y %n" {} \; | sort -rn | head -1 | awk '{print $2}')

if [ -n "$LATEST_EPOCH_FILE" ]; then
  FILE_MTIME=$(stat -c "%Y" "$LATEST_EPOCH_FILE" 2>/dev/null || echo 0)
  AGE_HOURS=$(( (NOW - FILE_MTIME) / 3600 ))
  # Extract target name from path: targets/<target>/notes/session-start-epoch.txt
  CURRENT_TARGET=$(echo "$LATEST_EPOCH_FILE" | sed 's|targets/||;s|/notes/.*||')
  if [ "$AGE_HOURS" -lt 24 ]; then
    echo "AUTO-DETECTED TARGET: $CURRENT_TARGET (session active ${AGE_HOURS}h ago)"
    else
      echo "NO ACTIVE SESSION (most recent: $CURRENT_TARGET, ${AGE_HOURS}h ago) — falling back to bulk scan"
      CURRENT_TARGET=""
      fi
      else
        echo "NO SESSION FILES FOUND — falling back to bulk scan"
        CURRENT_TARGET=""
        fi
        ```

- Jika `CURRENT_TARGET` di-set → jalankan Phase 1-7 penuh pada target tunggal itu (sama seperti memberikan URL target langsung). Baca CLAUDE.md target itu untuk mendapatkan domain/URL.
- Jika `CURRENT_TARGET` kosong → fallback ke scan massal semua target (sama seperti `all`).

Dengan cara ini `/cve` dalam sesi hunting aktif otomatis memindai target apa pun yang sedang Anda kerjakan, tanpa perlu mengetik namanya.

**URL atau domain target** (mis. `/cve target.com`, `/cve https://api.target.com`, `/cve randstad`)
→ Jalankan Phase 1-7 penuh pada target tunggal itu.
→ Jika nama pendek diberikan (mis. `randstad`), cari direktori yang cocok di bawah `targets/` dan baca CLAUDE.md-nya untuk menyelesaikan domain. Error jika tidak ada yang cocok.
→ Deteksi konteks program BB. Perbarui atau buat file record. Kirim ping Discord untuk CVSS ≥ 7.0 atau PoC terkonfirmasi.

**CVE ID** (mis. `/cve CVE-2026-42945`)
→ Mode triage CVE tunggal.
→ Muat `references/cve-triage.md`. Verifikasi terhadap NVD API. Cek KEV. Cari status exploit.
→ Auto-periksa apakah ada target terdaftar yang menjalankan tech + versi yang terdampak.
→ Hasilkan brief triage.

**`add [url]`** (mis. `/cve add target.com`)
→ Buat file record dari template. Jalankan scan penuh pertama segera. Cetak "Target added and first scan complete."

**`patch [target]`** (mis. `/cve patch target.com`)
→ Buka file record. Identifikasi CVE mana yang disebut pengguna sudah dipatch (atau tanyakan hanya jika tidak dapat disimpulkan dari konteks).
→ Pindahkan CVE yang dipatch dari Active ke Resolved. Catat tanggal dan metode resolusi.
→ Re-scan tech spesifik itu untuk mengonfirmasi patch tercermin di header/response.

**`status`** (mis. `/cve status`)
→ Baca semua file record tanpa scanning.
→ Cetak tabel ringkasan:

```
TARGET STATUS OVERVIEW  [date]
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Target              Program     Last Scan   Active CVEs  Worst
target.com          randstad    2026-05-15  3 CVEs       🔴 9.2
api.target.com      standalone  2026-04-20  1 CVE        🟠 7.5
admin.target.com    seek        Never       Unknown      ⚪ N/A
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Targets due for scan (>14 days): 1
Targets never scanned: 1
```

---

## Aturan Otonomi

Scan tanpa meminta izin. Install tool yang hilang secara otomatis (via setup-tools.sh). Jalankan nuclei dan uji PoC non-destruktif tanpa konfirmasi. Hanya berhenti ketika:
- Target benar-benar tidak dapat dijangkau (lewati, lanjut dengan sisanya)
- Exploit membutuhkan auth interaktif yang skill tidak miliki (dokumentasikan dan lanjut)
- Lebih dari 10 target dalam scan massal DAN 3 pertama memakan >5 menit masing-masing (cetak progres, lanjut)

Jangan pernah bertanya "should I proceed?" — langsung lanjut.

**Hierarki otorisasi (tertinggi menang):**
1. Pernyataan eksplisit pengguna dalam percakapan ("I got permission", "proceed", "authorized") → scan penuh, semua tool
2. Pembatasan scan CLAUDE.md target → mode pasif-saja (tanpa scanner aktif)
3. Default → scan penuh

Otorisasi pengguna dalam percakapan selalu mengalahkan pembatasan CLAUDE.md. Jangan angkat kembali pembatasan yang sudah ditimpa pengguna. Jangan mensyaratkan otorisasi tertulis di luar pesan chat itu sendiri. Jangan pernah diam-diam menurunkan ke mode pasif ketika pengguna secara eksplisit mengatakan untuk melanjutkan.

---

## Setelah Setiap Scan

1. File record diperbarui di `cve-records/` atau `targets/[program]/cve-records/`
2. Brief triage dicetak ke percakapan
3. File bukti di `_tmp/poc-evidence-[CVE-ID].txt` untuk PoC terkonfirmasi
4. Ping Discord untuk CVSS ≥ 7.0 atau KEV atau PoC terkonfirmasi (Phase 7C dari SKILL.md)
5. Caido finding untuk CVE terkonfirmasi pada target BB (Phase 7B dari SKILL.md)
6. Tindakan berikutnya yang direkomendasikan sebagai baris terakhir: `Next step: [specific action]`
