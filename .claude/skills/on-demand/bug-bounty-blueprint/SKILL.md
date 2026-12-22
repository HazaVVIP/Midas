---
name: bug-bounty-blueprint
description: GUNAKAN SKILL INI saat memilih prioritas kelas bug, merencanakan dorongan target 1-2 minggu, memutuskan fokus berbobot payout, atau menyelaraskan perburuan dengan blueprint Mudhaxk.
---

# Blueprint Bug Bounty

## Tujuan
Skill ini mengkodekan blueprint Mudhaxk sebagai lapisan perencanaan praktis.

Gunakan ini untuk menjawab:
- Kelas bug mana yang layak mendapat waktu lebih dulu pada target ini?
- Apa yang harus diburu sekarang versus nanti?
- Apakah target ini lebih baik untuk access control, auth, GraphQL, atau business logic?
- Apa jalur berbobot payout alih-alih jalur yang paling nyaman?

## Tangga Prioritas
Urutan prioritas default:
1. Access control / IDOR
2. Privilege escalation
3. Authentication bypass / cacat siklus hidup auth
4. CSRF pada aksi yang mengubah state
5. CORS dengan penyalahgunaan kredensial
6. GraphQL over-permission dan akses objek tersembunyi
7. Information disclosure hanya ketika dapat di-chain
8. Business logic ketika memengaruhi uang, akses, atau state admin

## Heuristik Berbobot Aset
- Produk SaaS atau multi-tenant: prioritaskan IDOR, pelanggaran batas org, eskalasi role.
- Fintech atau pembayaran: prioritaskan siklus hidup auth, penyalahgunaan transaksi/state, business logic dengan pergerakan dana.
- Back office berat-admin: prioritaskan missing function-level access control dan rute admin tersembunyi.
- Frontend berat-GraphQL: prioritaskan field tersembunyi, mutation yang terlalu luas, akses objek bersarang, dan batching.

## Rutinitas Awal
Untuk setiap target baru:
1. Konfirmasi scope dan profil reward.
2. Identifikasi model auth: JWT, cookie, OAuth, OTP, magic link, alur invite.
3. Identifikasi identifier objek: user, org, account, team, merchant, invoice, order.
4. Identifikasi batas role: guest, user, manager, admin, owner, support.
5. Identifikasi aksi bernilai tinggi: activation, reset, invite, billing, shared keys, exports, perubahan admin.

## Fokus Recon
Mulai dengan:
- Endpoint API
- GraphQL
- Alur auth
- Path admin atau internal
- Request yang mengubah state
- Surface debug atau metadata

## Kontrak Output
Saat digunakan, akhiri dengan:
```text
PRIORITY_TARGET: <surface>
PRIMARY_CLASS: <bug class>
WHY_NOW: <short payout-weighted reason>
NEXT_3_MOVES:
- <move 1>
- <move 2>
- <move 3>
DEFER:
- <classes/surfaces to intentionally postpone>
```
