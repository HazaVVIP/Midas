---
name: chain-builder
description: Ketika Anda memiliki gadget terkonfirmasi (bug A), temukan bug B dan C di sekitarnya untuk membangun chain dengan severity lebih tinggi. Secara sistematis berburu endpoint sibling dan peluang chaining.
argument-hint: "[gadget-file or slug] OR [description of what you found]"
---

Bangun exploit chain mulai dari `$ARGUMENTS`.

## Aturan
- Hanya jalankan ini setelah Gadget 1 disimpan ke `primitives/` dengan langkah repro lengkap
- Jangan pernah chain atas asumsi — konfirmasi setiap gadget secara independen sebelum menggabungkan
- Aturan 48 jam: jika chain tidak tersambung dalam 48 jam, kirim Gadget 1 sebagai standalone P3/P4

## Langkah

1. **Muat Gadget 1** — baca file primitive. Pahami persis apa yang dilakukannya.

2. **Identifikasi kandidat chain** — menggunakan tabel routing `07-chain-protocol.md`, tentukan kandidat Gadget 2 yang paling mungkin berdasarkan kelas Gadget 1.

3. **Petakan endpoint sibling** — temukan semua endpoint dalam controller/module/grup API yang sama dengan Gadget 1:
- Prefix path yang sama
- Tipe objek yang sama
- Pola auth yang sama
Terapkan kelas bug Gadget 1 ke setiap sibling.

4. **Uji hipotesis chain** — pilih chain dengan probabilitas tertinggi dari tabel routing. Uji Gadget 2 dalam ISOLASI PENUH (sesi baru, state bersih, seolah Gadget 1 tidak ada).

5. **Eksekusi chain** jika kedua gadget terkonfirmasi:
- Ikuti log eksekusi chain `07-chain-protocol.md` Step 4
- Dokumentasikan setiap langkah secara real time
- Hitung dampak gabungan

6. **Pivot jika Gadget 2 gagal** — periksa tabel Adaptive Pivot `07-chain-protocol.md` untuk kandidat Gadget 2 alternatif.

7. **Keluarkan keputusan chain**:
- Chain terkonfirmasi → tulis ke `findings/` segera
- Chain tidak terkonfirmasi setelah 48h → kirim Gadget 1 standalone malam ini

## Chain A→B yang Diketahui (dari 07-chain-protocol.md)
| Gadget A | Cari B | Dampak Gabungan |
|----------|-----------|----------------|
| Email change IDOR | Password reset sends to current email | P1 ATO |
| Session not invalidated | XSS or CSRF to steal session | P1 ATO persistence |
| 2FA disable IDOR | Credential brute force | P1 ATO |
| Mass assignment (isAdmin) | Admin endpoints accessible | P1 full admin |
| State corruption → 500 | No Gadget 2 needed | P1 DoS |
| IDOR read | IDOR write on same endpoint | P1 mass ATO |
| Open redirect | OAuth redirect_uri accepts domain | P1 OAuth code theft |
| SSRF OOB confirmed | Cloud metadata endpoint | P1 credential exfil |

## Output
```
## Chain Analysis: [Gadget 1 name]

### Gadget 1 Summary
- Class: [bug class]
- Endpoint: [endpoint]
- Confidence: [100%]

### Recommended Chain Attempts (in priority order)
1. [Gadget 2 candidate] — [hypothesis] — [how to test independently]
2. [Alternative Gadget 2] — [hypothesis]

### Sibling Endpoints to Test
- [endpoint 1] — [why it may be vulnerable]
- [endpoint 2]

### Chain Execution Plan
[If chain confirmed: exact step sequence]

### 48-Hour Decision Point
If [Gadget 2 class] not confirmed by [date+48h]:
→ Submit Gadget 1 as [P3/P4] with chain potential note
```
