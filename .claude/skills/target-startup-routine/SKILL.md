---
name: target-startup-routine
description: GUNAKAN SKILL INI di awal program baru atau saat meng-onboard file scope baru agar target mendapat pass startup yang bersih dan dapat diulang.
---

# Rutinitas Startup Target

## Tujuan
Skill ini menstandarkan 15-30 menit pertama pada target baru.

## Checklist
1. Konfirmasi scope, pengecualian, dan petunjuk hadiah.
2. Buat atau verifikasi folder notes, leads, primitives, findings, reports, dan cache target.
3. Identifikasi tipe auth dan siklus hidup sesi.
- **Decode + liveness-check kredensial tersimpan APA PUN SEBELUM re-auth.** Periksa `accounts.md` / `_tmp/` untuk token tersimpan; untuk setiap JWT decode `exp` — `T=$(cat tok); echo "${T#*.}" | cut -d. -f1 | tr '_-' '/+' | base64 -D 2>/dev/null | jq .exp` (atau python `base64.urlsafe_b64decode`). Banyak token hidup selama berminggu-minggu; beberapa TIDAK memiliki `exp` (tidak pernah kedaluwarsa). Token yang masih hidup berarti Anda MELEWATI re-login browser (yang sering diblokir bot) sepenuhnya dan menguji API langsung. Hanya re-auth jika setiap kredensial tersimpan kedaluwarsa/dicabut.
4. Identifikasi role bernilai tinggi dan transisi role.
5. Identifikasi semua identifier objek yang terlihat.
6. Identifikasi aksi berisiko tinggi:
- activation
- email change
- password reset
- OTP resend/verify
- invite / member add
- billing / shared keys / API keys
- exports / admin changes
7. Pilih mode utama pertama:
- `auth`
- `idor`
- `privesc`
- `graphql`
- `state`

## Output yang Diperlukan
```text
SCOPE_STATUS: <clear|unclear>
AUTH_MODEL: <jwt|cookie|oauth|otp|mixed>
ROLES: <list>
OBJECTS: <list>
HIGH_VALUE_ACTIONS: <list>
FIRST_MODE: <mode>
FIRST_REQUESTS_TO_CAPTURE:
- <request 1>
- <request 2>
- <request 3>
```

## Aturan Berhenti
Jangan pindah ke pengujian luas sampai tiga request pertama yang layak di-replay tertangkap dan terklasifikasi. Jangan buka browser untuk re-auth sampai Anda mengonfirmasi setiap kredensial tersimpan sudah mati (decode `exp` dulu — lihat langkah 3).
