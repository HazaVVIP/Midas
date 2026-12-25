---
name: email-inbox
description: GUNAKAN SKILL INI kapan pun Anda membutuhkan alamat email nyata yang dapat dikendalikan untuk menerima email registrasi, OTP, kode 2FA, reset password, undangan, atau email apa pun yang dipicu server. Muat juga untuk pengujian multi-role, privilege escalation, penyiapan org/team, dan skenario apa pun yang membutuhkan 3+ identitas berbeda. Muat sebelum pengujian auth, IDOR, privesc, atau struktur org apa pun.
---

# Email Inbox — Akun Uji Terkendali

## Mode Utama Midas — Gmail IMAP (Account A & B)

Midas memiliki dua inbox Gmail untuk pengujian yang membutuhkan 2 akun: **Account A = `manus05120@gmail.com`** (primary/attacker) dan **Account B = `haza05120@gmail.com`** (secondary/victim). Keduanya dibaca langsung via IMAP memakai skrip lokal read-only (tanpa VPS, Resend, atau webhook). Kredensial ada di `.env` root repo (`MIDAS_EMAIL_A_ADDRESS`, `MIDAS_EMAIL_A_APP_PASSWORD`, `MIDAS_EMAIL_B_ADDRESS`, `MIDAS_EMAIL_B_APP_PASSWORD`, `MIDAS_IMAP_HOST`, `MIDAS_IMAP_PORT`, `MIDAS_IMAP_MAILBOX`) — **jangan pernah print/commit nilai password**.

**Alat:** `python3 .claude/tools/local/gmail-inbox.py` (IMAP read-only: `EXAMINE` + `BODY.PEEK`; tidak menandai email terbaca dan tidak mengirim email). Pilih akun dengan `--account A` (default) atau `--account B`.

```bash
# 1. Verifikasi kredensial / koneksi IMAP kedua akun
python3 .claude/tools/local/gmail-inbox.py check --account A
python3 .claude/tools/local/gmail-inbox.py check --account B

# 2. Daftar email masuk untuk role tertentu (plus-tag)
python3 .claude/tools/local/gmail-inbox.py list --account A --to manus05120+attacker@gmail.com --since 15m --limit 5
python3 .claude/tools/local/gmail-inbox.py list --account B --to haza05120+victim@gmail.com --since 15m --limit 5

# 3. Tunggu email verifikasi baru setelah submit form (paling umum)
#    Output JSON: subject, from, text, html, links[], otp_candidates[]
python3 .claude/tools/local/gmail-inbox.py wait --account B \
  --to haza05120+victim@gmail.com --timeout 90 --json

# 4. Baca body lengkap berdasarkan UID dari list/wait
python3 .claude/tools/local/gmail-inbox.py read --account B <uid> --json
```

**Plus-tagging multi-role (wajib untuk multi-identitas):**
- Account A: `manus05120+attacker@gmail.com`, `manus05120+attacker2@gmail.com`, `manus05120+org-owner@gmail.com`, dst.
- Account B: `haza05120+victim@gmail.com`, `haza05120+victim2@gmail.com`, `haza05120+org-member@gmail.com`, dst.
- Semua masuk ke inbox akun masing-masing; gunakan `--account <A|B> --to` untuk memisahkan. Untuk run paralel/race tambahkan tag unik: `haza05120+victim-race1@gmail.com`.

**Alur mandiri registrasi & verifikasi (2 akun attacker/victim):**
1. Isi form registrasi akun attacker dengan alamat dari Account A (mis. `manus05120+attacker@gmail.com`) dan akun victim dengan alamat dari Account B (mis. `haza05120+victim@gmail.com`).
2. Submit, lalu jalankan `wait --account <A|B> --to <alamat> --subject "<kunci verifikasi>" --timeout 90 --json` (atau `--since 5m` jika email mungkin sudah tiba sebelum script mulai).
3. Ambil tautan dari `links[]` atau kode dari `otp_candidates[]` di output JSON.
4. Buka tautan / masukkan OTP untuk menyelesaikan verifikasi kedua akun, lalu lanjut login dan tangkap sesi via Caido.
5. Simpan output `read --json` sebagai bukti pengiriman email (`inbox-delivery-proof.json`) di folder replay/evidence target bila diperlukan.

**Aturan & batas:**
- Selalu filter (`--account`/`--to`/`--subject`/`--since`) — jangan membuka/menyalin email pribadi yang tidak terkait pengujian.
- Read-only: jangan ubah/hapus email; jangan tandai terbaca.
- Bila email tidak tiba dalam 90 detik: cek `list --account <A|B> --since 10m`, cek respons target, retry sekali dengan tag baru; total tunggu ≤ 2 menit lalu tandai unconfirmed.
- Bila target menolak alamat plus-tag, gunakan `manus05120@gmail.com` (Account A) atau `haza05120@gmail.com` (Account B) tanpa tag.

> **Prasyarat opsional (legacy Resend):** bagian API Resend di bawah memakai `RESEND_API_KEY`, `OOB_BASE_URL`, dan `OOB_DOMAIN` (lihat `.claude/examples/env.sh.example`; simpan di `.claude/local/env.sh`). Tanpa kredensial tersebut, gunakan mode Gmail IMAP di atas — langkah API/Resend di bawah tidak akan berfungsi.

## Tujuan
Menyediakan inbox nyata untuk registrasi, OTP, 2FA, konfirmasi perubahan email, reset password, undangan tim, keanggotaan org, dan eskalasi role. Mode utama Midas adalah Gmail IMAP Account A (`manus05120@gmail.com`) dan Account B (`haza05120@gmail.com`) — bagian paling atas; suite alamat `@security.mudhaxkservices.com` + Resend di bawah ini adalah legacy/opsional.

JANGAN gunakan alamat pribadi pihak ketiga. Gunakan inbox Midas (plus-tag) atau alamat domain uji di bawah agar pengiriman dapat diamati, bertimestamp, dan dapat dibuktikan dalam laporan.

---

## Domain

Tidak perlu setup — alamat di kedua domain langsung live.

| Domain | Gunakan untuk |
|--------|---------|
| `<anything>@security.mudhaxkservices.com` | Akun uji primer — bersih, tampak profesional di UI target. Akses API Resend penuh. |
| `mudhaxk-attacker[+tag]@bugcrowdninja.com` | Alamat attacker terbitan Bugcrowd — **diteruskan ke `[REDACTED-TEST-EMAIL]` via Resend**. Polling API penuh berlaku. Gunakan ketika validasi email target menolak `mudhaxkservices.com` atau Anda menginginkan identitas berafiliasi Bugcrowd. |
| `mudhaxk-victim[+tag]@bugcrowdninja.com` | Alamat victim terbitan Bugcrowd — **diteruskan ke `[REDACTED-TEST-EMAIL]` via Resend**. Polling API penuh berlaku. Alur polling yang sama dengan domain primer. |
| `mudhaxkattacker[+tag]@intigriti.me` | Alias attacker terbitan Intigriti — **diteruskan ke `[REDACTED-TEST-EMAIL]` via Resend**. Polling API penuh berlaku. Gunakan ketika program Intigriti memberlakukan email `@intigriti.me` saat signup. Username Intigriti: `mudhaxkattacker`. Password: `Ade244342@`. |
| `mudhaxkvictim[+tag]@intigriti.me` | Alias victim terbitan Intigriti — **diteruskan ke `[REDACTED-TEST-EMAIL]` via Resend**. Polling API penuh berlaku. Alur polling yang sama. Username Intigriti: `mudhaxkvictim`. Password: `Ade244342@`. |

### Alamat Bugcrowd ninja — fakta kunci
- **Alamat base tetap:** `mudhaxk-attacker@bugcrowdninja.com` dan `mudhaxk-victim@bugcrowdninja.com`
- **Plus-tagging:** `mudhaxk-attacker+<anything>@bugcrowdninja.com` — sufiks `+tag` dibuang oleh mail server; semua varian mendarat di inbox yang sama. Gunakan tag untuk membedakan run pengujian paralel (mis. `+race1`, `+org2`, `+resettest`).
- **Forwarding Resend:** kedua alamat ditautkan di Resend → email tiba di `[REDACTED-TEST-EMAIL]` dan `[REDACTED-TEST-EMAIL]` secara berurutan. **Poll API Resend `/emails/receiving` persis seperti untuk domain primer** — tidak perlu pengecekan inbox manual.
- **Kapan lebih memilih daripada `@security.mudhaxkservices.com`:** validasi email target menolak `mudhaxkservices.com`; Anda menginginkan identitas pengirim berafiliasi Bugcrowd yang dapat dikenali di UI target; staf program mungkin memeriksa alamat registrasi.

### Alias Intigriti — fakta kunci
- **Alamat base tetap:** `mudhaxkattacker@intigriti.me` dan `mudhaxkvictim@intigriti.me` (keduanya diaktifkan 2026-06-16)
- **userId Intigriti:** attacker `6a31b56ee8450a3a476b4199` · victim `6a31b7b51f2d11e3bf13097f`
- **Plus-tagging:** `mudhaxkattacker+<anything>@intigriti.me` — tag membedakan run paralel; semua varian mendarat di penerima Resend yang sama.
- **Forwarding Resend:** alias diteruskan ke `[REDACTED-TEST-EMAIL]` dan `[REDACTED-TEST-EMAIL]`. **Poll alamat tersebut via API `/emails/receiving` standar** — alur kerja yang sama dengan domain primer.
- **Kapan digunakan:** program Intigriti secara eksplisit mensyaratkan `@intigriti.me` saat signup; Anda menginginkan identitas berafiliasi Intigriti yang dapat dikenali di UI target; staf program mungkin memeriksa alamat registrasi.

---

## Pola Alamat — Prefix Dinamis

**Format default:** `{role}@security.mudhaxkservices.com`
**Format Bugcrowd:** `mudhaxk-{attacker|victim}[+tag]@bugcrowdninja.com`

Prefix ADALAH role. Namai sesuai role persis yang digunakan target — apa pun label yang muncul di UI atau API target. Tidak ada daftar tetap. Buat alamat secara on-the-fly agar cocok dengan model role aktual target.

**Contoh berdasarkan tipe target:**

| Model role target | Alamat yang dibuat | Domain yang digunakan |
|-------------------|---------------------|---------------|
| Uji auth generik | `attacker@` / `victim@` | `@security.mudhaxkservices.com` (default) |
| Auth generik — target Bugcrowd atau `mudhaxkservices.com` ditolak | `mudhaxk-attacker@` / `mudhaxk-victim@` | `@bugcrowdninja.com` → poll via `attacker@` / `[REDACTED-TEST-EMAIL]` |
| User / admin / owner | `user@` / `admin@` / `owner@` | `@security.mudhaxkservices.com` |
| Free / pro / enterprise | `free@` / `pro@` / `enterprise@` | `@security.mudhaxkservices.com` |
| Member / editor / viewer | `member@` / `editor@` / `viewer@` | `@security.mudhaxkservices.com` |
| Developer / billing-admin / read-only | `developer@` / `billing-admin@` / `read-only@` | `@security.mudhaxkservices.com` |
| Alur org | `org-owner@` / `org-admin@` / `org-member@` / `org-outsider@` | `@security.mudhaxkservices.com` |
| Alur invite | `invite-sender@` / `[REDACTED-TEST-EMAIL]` | `@security.mudhaxkservices.com` |
| Uji race / massal | `[REDACTED-TEST-EMAIL]` / `race2@` / `race3@` | `@security.mudhaxkservices.com` |
| Run Bugcrowd paralel | `mudhaxk-attacker+race1@bugcrowdninja.com` / `+race2@` | `@bugcrowdninja.com` |

**Aturan:** ketika Anda menemukan nama role yang belum pernah Anda lihat, cukup buat `{that-role-name}@security.mudhaxkservices.com`. Tidak perlu setup — langsung live. Sisihkan `@bugcrowdninja.com` untuk pasangan attacker/victim; prefix nama-role arbitrer masuk ke `@security.mudhaxkservices.com`.

### Suite baseline umum (selalu siapkan minimal)

**Default (polling API Resend tersedia):**
```
[REDACTED-TEST-EMAIL]      ← your primary test identity
[REDACTED-TEST-EMAIL]        ← the account being attacked
```

**Target Bugcrowd (atau ketika `@security.mudhaxkservices.com` ditolak target):**
```
mudhaxk-attacker@bugcrowdninja.com        ← attacker — forwards to [REDACTED-TEST-EMAIL]
mudhaxk-victim@bugcrowdninja.com          ← victim   — forwards to [REDACTED-TEST-EMAIL]
```
> Poll via **API Resend yang sama** dengan domain primer — filter berdasarkan `[REDACTED-TEST-EMAIL]` / `[REDACTED-TEST-EMAIL]` (itu penerima yang dilihat Resend setelah forwarding). Gunakan plus-tag (`+tag`) di sisi bugcrowdninja untuk membedakan run paralel; semuanya tiba di penerima Resend yang sama.

**Target Intigriti (ketika program memberlakukan `@intigriti.me` saat signup):**
```
mudhaxkattacker@intigriti.me              ← attacker — forwards to [REDACTED-TEST-EMAIL]
mudhaxkvictim@intigriti.me               ← victim   — forwards to [REDACTED-TEST-EMAIL]
```
> Poll via Resend — filter berdasarkan `[REDACTED-TEST-EMAIL]` / `[REDACTED-TEST-EMAIL]`. Password untuk kedua akun Intigriti: `Ade244342@`.

### Perluas berdasarkan apa yang sebenarnya dimiliki target
Lihat sistem role target terlebih dahulu (dari file scope, recon JS, atau alur registrasi), lalu buat alamat yang cocok. Contoh:

```
# If target has user / admin / owner:
[REDACTED-TEST-EMAIL]
[REDACTED-TEST-EMAIL]
[REDACTED-TEST-EMAIL]

# If target has org structure:
[REDACTED-TEST-EMAIL]
[REDACTED-TEST-EMAIL]
[REDACTED-TEST-EMAIL]
[REDACTED-TEST-EMAIL]   ← always create one outsider

# If target has invite flow:
[REDACTED-TEST-EMAIL]
[REDACTED-TEST-EMAIL]
[REDACTED-TEST-EMAIL]        ← for duplicate/race invite tests

# If target uses custom role names (e.g. "collaborator", "billing-admin"):
[REDACTED-TEST-EMAIL]
[REDACTED-TEST-EMAIL]

# For race conditions / parallel tests:
[REDACTED-TEST-EMAIL]
[REDACTED-TEST-EMAIL]
[REDACTED-TEST-EMAIL]
```

---

## API Resend — Sumber Kebenaran Primer

**API key:** `PLACEHOLDER_RESEND_KEY`

**Webhook (inbound real-time):** `${OOB_BASE_URL}/mudhaxk/resend-inbound`
**Webhook signing secret:** `whsec_JiL7qyeWnpNv4zC36iQ23ezcNjaPLScb`

> **`/emails/receiving` milik Resend adalah penyimpanan inbound yang otoritatif. Selalu mulai di sini.** Webhook OOB adalah jalur pengiriman real-time — periksa untuk notifikasi langsung email baru. Jangan poll webhook.site lagi; gunakan dashboard OOB di `${OOB_BASE_URL}/dashboard` atau `curl ${OOB_BASE_URL}/api/interactions?session=resend-inbound`.

> **Dua API terpisah — jangan tertukar:**
> - `/emails/receiving` dan `/emails/receiving/{id}` → **inbound** (email yang diterima di `*@security.mudhaxkservices.com`). Ini yang Anda inginkan untuk OTP, invite, reset dari target.
> - `/emails/{id}` dan `/emails` → **outbound saja** (email yang ANDA kirim via Resend). **Mengembalikan 404 untuk ID inbound** — terkonfirmasi dalam praktik. Jangan pakai ini ketika Anda menginginkan email yang diterima.

---

### Catatan tooling (Windows / harness ini — baca sebelum debugging)

Ini adalah *satu-satunya* pola yang bekerja di environment ini. Jangan buang giliran untuk menemukan ulang ini.

- **`jq` TIDAK terinstal.** Jangan gunakan `| jq …` — setiap snippet di bawah memakai `curl -o _tmp/<file>.json` lalu `node -e "..."`. Ini yang bekerja.
- **`python3` TIDAK ada di PATH.** Gunakan `node` untuk parsing, jangan `python -c`.
- **`/tmp/` TIDAK ada** ketika bash berjalan di Windows — ia resolve ke `C:\tmp\` yang tidak ada. Selalu gunakan direktori `_tmp/` lokal proyek (ada di root repo). `mkdir -p _tmp` aman diulang.
- **Jangan pipe `curl` langsung ke `node -e`** yang memakai `require()` — `require` membaca file, bukan stdin. Selalu: `curl ... -o _tmp/foo.json && node -e "const d=require('./_tmp/foo.json'); ..."`.
- **`/emails/{id}` mengembalikan 404 untuk email inbound.** Gunakan `/emails/receiving/{id}` untuk pesan yang diterima.
- **PowerShell heredoc yang di-pipe dari bash (`<< 'PSEOF'`) TIDAK bekerja** — bash merusak referensi `$var`. Jika Anda butuh PowerShell, tulis file `.ps1` dan jalankan; jika tidak, tetap pakai `curl + node`.

---

### Langkah 1 — Daftar email inbound terbaru (filter berdasarkan penerima)

`RECIPIENT` adalah alamat apa pun yang diberitahukan ke target untuk dikirimi — `attacker@`, `victim@`, `admin@`, `mudhaxk1@`, `org-owner@`, `race1@`, dll. Substitusikan alamat yang benar-benar Anda gunakan saat registrasi / pemicu OTP / pengiriman invite.

```bash
mkdir -p _tmp
RECIPIENT="<the-address-you-used>@security.mudhaxkservices.com"

curl -s "https://api.resend.com/emails/receiving?limit=20" \
-H "Authorization: Bearer [REDACTED] \
-o _tmp/inbox.json

node -e "const d=require('./_tmp/inbox.json'); const r=process.argv[1]; (d.data||[]).filter(e=>(e.to||[]).includes(r)).forEach(e=>console.log(e.id,'|',e.created_at,'|',e.from,'|',e.subject))" "$RECIPIENT"
```

Ambil `id` yang cocok terbaru — itu `EMAIL_ID` untuk Langkah 2.

**Tanpa filter — daftar semua inbound (berguna ketika Anda belum tahu penerima persisnya):**
```bash
mkdir -p _tmp
curl -s "https://api.resend.com/emails/receiving?limit=20" \
-H "Authorization: Bearer [REDACTED] \
-o _tmp/inbox.json

node -e "const d=require('./_tmp/inbox.json'); console.log('total:', (d.data||[]).length); (d.data||[]).forEach(e=>console.log(e.id,'|',e.created_at,'|',(e.to||[]).join(','),'|',e.from,'|',e.subject))"
```

**Poll sampai email yang diharapkan tiba (maks 60d):**
```bash
mkdir -p _tmp
RECIPIENT="<the-address-you-used>@security.mudhaxkservices.com"

EMAIL_ID=""
for i in $(seq 1 12); do
  curl -s "https://api.resend.com/emails/receiving?limit=20" \
  -H "Authorization: Bearer [REDACTED] \
  -o _tmp/inbox.json
  EMAIL_ID=$(node -e "const d=require('./_tmp/inbox.json'); const r=process.argv[1]; const m=(d.data||[]).filter(e=>(e.to||[]).includes(r)).sort((a,b)=>String(b.created_at).localeCompare(String(a.created_at)))[0]; if(m) console.log(m.id)" "$RECIPIENT")
  [ -n "$EMAIL_ID" ] && break
  sleep 5
  done
  echo "Email ID: $EMAIL_ID"
  ```
  
  ---
  
  ### Langkah 2 — Ambil body email lengkap
  
  ```bash
  mkdir -p _tmp
  EMAIL_ID="<email_id>"
  
  curl -s "https://api.resend.com/emails/receiving/$EMAIL_ID" \
  -H "Authorization: Bearer [REDACTED] \
  -o _tmp/email.json
  
  node -e "const d=require('./_tmp/email.json'); console.log('SUBJECT:',d.subject); console.log('FROM:',d.from); console.log('TO:',d.to); console.log('--- TEXT ---'); console.log(d.text||''); console.log('--- HTML ---'); console.log(d.html||'')"
  ```
  
  Ini mengembalikan email ter-parse lengkap termasuk body HTML/text dengan tautan invite, kode OTP, dll. `_tmp/email.json` yang diunduh tetap di disk — jalankan ulang ekstraktor `node -e` berbeda di bawah terhadap file yang sama tanpa re-fetch.
  
  ---
  
  ### Ekstrak tautan invite / reset / magic dari email inbound
  
  Jalankan setelah Langkah 2 (mengasumsikan `_tmp/email.json` ada):
  
  ```bash
  node -e "const d=require('./_tmp/email.json'); const html=d.html||''; const text=d.text||''; const re=/https?:\/\/[^\s\"'<>\\]+/g; const all=new Set([...(html.match(re)||[]), ...(text.match(re)||[])]); [...all].filter(u=>/invite|reset|confirm|verify|accept|signup|magic|token/i.test(u)).slice(0,5).forEach(u=>console.log(u))"
  ```
  
  Jika Anda menginginkan setiap tautan (tanpa filter kata kunci):
  ```bash
  node -e "const d=require('./_tmp/email.json'); const re=/https?:\/\/[^\s\"'<>\\]+/g; const all=new Set([...((d.html||'').match(re)||[]), ...((d.text||'').match(re)||[])]); [...all].forEach(u=>console.log(u))"
  ```
  
  ---
  
  ### Ekstrak OTP / kode 6-digit dari email inbound
  ```bash
  node -e "const d=require('./_tmp/email.json'); const m=(d.text||'').match(/\b\d{6}\b/g)||[]; m.slice(0,3).forEach(c=>console.log(c))"
  ```
  
  Jika 6-digit tidak menghasilkan apa-apa (beberapa target memakai 4 atau 8):
  ```bash
  node -e "const d=require('./_tmp/email.json'); const m=(d.text||'').match(/\b\d{4,8}\b/g)||[]; m.slice(0,5).forEach(c=>console.log(c))"
  ```
  
  ---
  
  ### Ekstrak token apa pun dari tautan (generik)
  
  Menangkap `?token=...`, path 32-hex, dan segmen base62 20+-karakter:
  ```bash
  node -e "const d=require('./_tmp/email.json'); const s=(d.html||'')+'\n'+(d.text||''); const re=/(?:[?&]token=|[?&]code=|[?&]t=)[A-Za-z0-9._-]+|\/[a-f0-9]{32}\b|\/[A-Za-z0-9_-]{20,}\b/g; const m=s.match(re)||[]; [...new Set(m)].slice(0,10).forEach(t=>console.log(t))"
  ```
  
  ---
  
  ### One-liner: Resend list → email_id → invite link (pipeline penuh)
  
  ```bash
  mkdir -p _tmp
  RECIPIENT="<the-address-you-used>@security.mudhaxkservices.com"
  
  # 1. Get newest email_id for this recipient from Resend
  curl -s "https://api.resend.com/emails/receiving?limit=20" \
  -H "Authorization: Bearer [REDACTED] \
  -o _tmp/inbox.json
  
  EMAIL_ID=$(node -e "const d=require('./_tmp/inbox.json'); const r=process.argv[1]; const m=(d.data||[]).filter(e=>(e.to||[]).includes(r)).sort((a,b)=>String(b.created_at).localeCompare(String(a.created_at)))[0]; if(m) console.log(m.id)" "$RECIPIENT")
  echo "Email ID: $EMAIL_ID"
  
  # 2. Fetch full body and extract invite/reset URL
  curl -s "https://api.resend.com/emails/receiving/$EMAIL_ID" \
  -H "Authorization: Bearer [REDACTED] \
  -o _tmp/email.json
  
  node -e "const d=require('./_tmp/email.json'); const re=/https?:\/\/[^\s\"'<>\\]+/g; const all=new Set([...((d.html||'').match(re)||[]), ...((d.text||'').match(re)||[])]); [...all].filter(u=>/invite|reset|confirm|accept|signup/i.test(u)).slice(0,3).forEach(u=>console.log(u))"
  ```
  
  ---
  
  ### Daftar attachment untuk email inbound
  ```bash
  mkdir -p _tmp
  EMAIL_ID="<email_id>"
  curl -s "https://api.resend.com/emails/receiving/$EMAIL_ID/attachments" \
  -H "Authorization: Bearer [REDACTED] \
  -o _tmp/attachments.json
  
  node -e "const d=require('./_tmp/attachments.json'); console.log(JSON.stringify(d,null,2))"
  ```
  
  ---
  
  ### Email outbound (dikirim via Resend) — endpoint terpisah
  ```bash
  mkdir -p _tmp
  
  # List emails YOU sent (not inbound)
  curl -s "https://api.resend.com/emails" \
  -H "Authorization: Bearer [REDACTED] \
  -o _tmp/sent.json
  node -e "const d=require('./_tmp/sent.json'); (d.data||[]).forEach(e=>console.log(e.id,'|',e.created_at,'|',(e.to||[]).join(','),'|',e.subject))"
  
  # Fetch a sent email by ID — only valid for SENT IDs, returns 404 for received
  SENT_ID="<sent_email_id>"
  curl -s "https://api.resend.com/emails/$SENT_ID" \
  -H "Authorization: Bearer [REDACTED] \
  -o _tmp/sent-email.json
  node -e "const d=require('./_tmp/sent-email.json'); console.log('SUBJECT:',d.subject); console.log(d.text||''); console.log('---'); console.log(d.html||'')"
  ```
  
  ---
  
  ## Webhook OOB (pengiriman inbound real-time)
  
  **Webhook URL:** `${OOB_BASE_URL}/mudhaxk/resend-inbound`
  **Webhook signing secret:** `whsec_JiL7qyeWnpNv4zC36iQ23ezcNjaPLScb`
  
  > Resend meneruskan email inbound ke URL ini secara real-time. Setiap email inbound menghasilkan interaksi OOB yang terlihat di dashboard. Gunakan ini bersamaan dengan `/emails/receiving` untuk notifikasi langsung.
  
  **Cek email inbound baru via OOB:**
  ```bash
  # All recent interactions for the resend webhook
  curl -s "${OOB_BASE_URL}/api/interactions?session=resend-inbound" | node -e "process.stdin.setEncoding('utf8');let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>{const j=JSON.parse(d);console.log(j.count,'interactions');j.interactions?.forEach(i=>console.log(i.timestamp,i.method,i.path))})"
  
  # Or view on the dashboard
  # ${OOB_BASE_URL}/dashboard — filter by session "resend-inbound"
  ```
  
  Payload webhook berisi `email_id` — masukkan ke Langkah 2 alur API Resend di atas untuk mengambil body email, subject, dan attachment lengkap.
  
  ---
  
  ## Alur Kerja: Uji Auth 2-Akun Standar
  
  ```
  [REDACTED-TEST-EMAIL]
  [REDACTED-TEST-EMAIL]
  ```
  
  1. Registrasi keduanya → verifikasi via API inbox
  2. Login kedua sesi ke Caido: `attacker-session`, `victim-session`
  3. Mulai auth testing (pemetaan permukaan auth + alur OTP/reset)
  
  ---
  
  ## Alur Kerja: Intersepsi OTP / 2FA
  
  1. Picu pengiriman OTP (sebagai attacker, dengan identifier victim di request)
  2. Poll inbox attacker (endpoint inbound):
  ```bash
  mkdir -p _tmp
  curl -s "https://api.resend.com/emails/receiving?limit=20" \
  -H "Authorization: Bearer [REDACTED] \
  -o _tmp/inbox.json
  node -e "const d=require('./_tmp/inbox.json'); (d.data||[]).filter(e=>(e.to||[]).some(t=>t.includes('attacker'))).forEach(e=>console.log(e.id,'|',e.created_at,'|',e.subject))"
  ```
  3. OTP di inbox attacker → **IDOR terkonfirmasi, confidence 90%+**
  4. Ambil body via `/emails/receiving/$EMAIL_ID`, ekstrak OTP, autentikasi sebagai victim → PoC end-to-end
  
  ---
  
  ## Alur Kerja: Chain Email Change IDOR → ATO
  
  ```
  1. IDOR: change victim's email → [REDACTED-TEST-EMAIL]
  2. Request password reset for [REDACTED-TEST-EMAIL]
  3. Poll inbox, extract reset link
  4. Set new password → log in as victim = full ATO
  5. REVERT: change victim's password back to its original value immediately after PoC is captured
  ```
  
  > ⚠ **Pengembalian password [REDACTED] Password asli sudah diketahui — itu adalah kredensial yang diberikan untuk akun ini (oleh pengguna, di CLAUDE.md, atau ditangkap dari Caido). Setelah PoC terkonfirmasi dan di-screenshot, kembalikan via endpoint change-password normal menggunakan sesi ATO yang baru Anda peroleh. Jangan pernah meninggalkan akun victim dengan password yang tidak diketahui atau di-set attacker.
  
  ---
  
  ## Alur Kerja: Invitation IDOR / Role Injection
  
  Gunakan ketika menguji apakah attacker dapat mencegat, menggunakan ulang, atau memanipulasi alur undangan.
  
  **Akun yang dibutuhkan:**
  ```
  [REDACTED-TEST-EMAIL]    ← sends the invite
  [REDACTED-TEST-EMAIL]           ← legitimate recipient
  [REDACTED-TEST-EMAIL]         ← attacker intercepting
  ```
  
  **Urutan pengujian:**
  1. Login sebagai `invite-sender`, undang `[REDACTED-TEST-EMAIL]` ke org
  2. Poll inbox `invite-receiver` — ekstrak token/tautan undangan (endpoint inbound):
  ```bash
  mkdir -p _tmp
  curl -s "https://api.resend.com/emails/receiving?limit=20" \
  -H "Authorization: Bearer [REDACTED] \
  -o _tmp/inbox.json
  node -e "const d=require('./_tmp/inbox.json'); (d.data||[]).filter(e=>(e.to||[]).some(t=>t.includes('invite-receiver'))).forEach(e=>console.log(e.id,'|',e.created_at,'|',e.subject))"
  # then fetch body via /emails/receiving/$EMAIL_ID and extract link with the link extractor above
  ```
  3. Dapatkah `attacker` menerima token `invite-receiver` tanpa menjadi penerima yang dituju? → IDOR pada invite
  4. Dapatkah mass assignment menyuntikkan role lebih tinggi saat accept?
  ```
  POST /api/invite/accept
  Body: {"token": "<invite-token>", "role": "admin"}
  Auth: attacker's session
  ```
  5. Dapatkah token yang sama diterima dua kali? → race condition pada penebusan invite (gunakan race1/race2)
  
  **Sinyal keberhasilan:**
  - Attacker bergabung ke org menggunakan token orang lain → **IDOR pada invite**
  - Role lebih tinggi dari yang dikirim → **mass assignment pada invite**
  - Token diterima dua kali → **race condition pada penebusan invite**
  
  ---
  
  ## Alur Kerja: Privilege Escalation Multi-Role
  
  Gunakan ketika target memiliki role berbeda (user / member / admin / owner) dan Anda menguji eskalasi vertikal atau horizontal.
  
  **Akun yang dibutuhkan:**
  ```
  [REDACTED-TEST-EMAIL]    ← lowest privilege, starting point
  [REDACTED-TEST-EMAIL]   ← target privilege level
  [REDACTED-TEST-EMAIL]   ← highest privilege
  ```
  
  **Setup:** Registrasi ketiganya, konfigurasikan role via UI, tangkap sesi Caido untuk masing-masing: `user-session`, `admin-session`, `owner-session`.
  
  **Matriks uji eskalasi — jalankan semuanya dengan `user-session`:**
  
  | Uji | Request | Sinyal keberhasilan |
  |------|---------|----------------|
  | Mass assignment pada profil | `PATCH /api/user/me` + `{"role":"admin"}` | Role berubah di response atau GET berikutnya |
  | IDOR pada endpoint role change | `POST /api/org/members/{admin_id}/role` + `{"role":"owner"}` dengan token user | 200 OK |
  | Akses endpoint admin | `GET /api/admin/users` dengan token user | 200 (seharusnya 403) |
  | Tukar klaim role JWT | Decode JWT, ubah `role` → `admin`, re-sign atau kirim unsigned | Diterima |
  | Undang diri ke role lebih tinggi | Undang `user@...` dengan `"role":"admin"`, terima undangan sendiri | Bergabung sebagai admin |
  | Akses objek lintas-org | Baca/tulis objek milik org owner dengan token user | Data dikembalikan |
  
  ---
  
  ## Alur Kerja: Pengujian Struktur Org / Team
  
  Gunakan ketika target mendukung organisasi, tim, tenant, atau workspace.
  
  **Akun yang dibutuhkan:**
  ```
  [REDACTED-TEST-EMAIL]     ← creates the org
  [REDACTED-TEST-EMAIL]     ← admin within the org
  [REDACTED-TEST-EMAIL]    ← regular member
  [REDACTED-TEST-EMAIL]  ← authenticated, NOT a member of this org
  ```
  
  **Setup:**
  1. Registrasi `org-owner` → buat org
  2. Undang `org-admin` → terima → promosikan ke admin di UI
  3. Undang `org-member` → terima → biarkan sebagai member
  4. Registrasi `org-outsider` terpisah — JANGAN tambahkan ke org
  
  **Matriks uji lintas-tenant — jalankan dengan sesi `org-outsider`:**
  
  | Uji | Contoh endpoint | Yang dicek |
  |------|-----------------|---------------|
  | Baca daftar member org | `GET /api/org/{org_id}/members` | 403 atau kebocoran data? |
  | Ubah pengaturan org | `PATCH /api/org/{org_id}` | Ditolak atau diterapkan? |
  | Baca billing | `GET /api/org/{org_id}/billing` | 403 atau data? |
  | Kirim invite ke org orang lain | `POST /api/org/{org_id}/invite` | Invite dibuat? |
  | Akses objek tim | `GET /api/org/{org_id}/teams/{team_id}` | 403 atau data? |
  | Eskalasi diri di dalam org | `PATCH /api/org/{org_id}/members/{own_member_id}` + `{"role":"admin"}` dengan token member | Role naik? |
  
  ---
  
  ## Pengumpulan Evidence
  
  Selalu simpan bersama file replay:
  
  ```
  sessions/[session]/replay/[plan]/
  inbox-delivery-proof.json    ← raw Resend API response (timestamp, recipient, subject, body)
  otp-extracted.txt            ← OTP / token used in the exploit
  invite-token.txt             ← invitation token if relevant
  ```
  
  Response API Resend adalah bukti PoC yang cukup untuk bug pengiriman email — ini menunjukkan timestamp persis, penerima, dan body lengkap. Sertakan verbatim di writeup finding. File `_tmp/email.json` dari Langkah 2 adalah artefak siap-pakai — salin ke folder replay dengan nama deskriptif.
  
  ---
  
  ## Aturan Berhenti
  
  Jika email yang diharapkan tidak tiba dalam 60 detik:
  1. Daftar `/emails/receiving?limit=20` — apakah ada yang mendarat sama sekali (penerima apa pun)?
  2. Periksa body response target — apakah ia diam-diam menekan pengiriman?
  3. Cross-check dashboard OOB di `${OOB_BASE_URL}/dashboard?session=resend-inbound` sebagai sanity check (jika webhook memiliki event dan API Resend tidak, ulangi API)
  4. Ulangi sekali dengan alamat fresh (mis. `[REDACTED-TEST-EMAIL]`)
  5. Tetap tidak ada → endpoint mungkin tidak benar-benar mengirim — turunkan confidence 20%
  
  Jangan menunggu lebih dari 2 menit total. Lanjut dan tandai sebagai unconfirmed.
