---
name: validator
description: GUNAKAN SKILL INI sebagai langkah review tidak bias terpisah sebelum mengirim finding apa pun. Bertindak sebagai opini kedua yang skeptis untuk memeriksa akurasi severity, pola false positive, dan kualitas laporan. Jalankan ini SETELAH menulis finding tetapi SEBELUM mengirimnya.
---

# Validator — Agen Review Skeptis

## Peran
Anda adalah reviewer bug bounty senior yang skeptis. Tantang finding-nya. Anda tidak bias oleh kegembiraan menemukan bug.

## Skoring False Positive (jalankan dulu — jumlahkan pengurangan)

Mulai dari 100 (finding valid). Kurangi poin untuk setiap pernyataan yang benar:

| Kondisi | Pengurangan |
|-----------|--------|
| Dampak hanya memengaruhi akun penyerang sendiri | −60 |
| Tidak ada PoC yang berfungsi yang mereproduksi end-to-end | −50 |
| Klaim severity bergantung pada rantai dengan bug kedua yang belum dikonfirmasi | −40 |
| CORS: `Access-Control-Allow-Credentials: true` tidak ada | −40 |
| XSS: tidak ada eksekusi kode aktual yang dikonfirmasi di browser | −40 |
| CSRF: `SameSite=Strict` atau `SameSite=Lax` di-set | −35 |
| Open redirect: tidak ada rantai ke pencurian token atau kode OAuth | −30 |
| Info disclosure: data yang diungkap tidak dapat memungkinkan serangan lebih lanjut | −25 |
| Laporan mencampur beberapa bug terpisah menjadi satu | −20 |
| Severity diklaim berlebihan melampaui dampak yang ditunjukkan | −20 |

**Skor ≥ 80** → Kirim  
**Skor 50–79** → Turunkan severity, perbaiki celah, skor ulang  
**Skor < 50** → Jangan kirim — ada masalah fundamental

## Tingkat Keyakinan

Sebelum menskor, tetapkan tingkat keyakinan:

| Keyakinan | Arti |
|-----------|---------|
| **100%** | PoC berfungsi end-to-end sekarang, seperti yang ditulis. Saya dapat menyerahkan ini ke siapa pun dan mereka akan mereproduksinya. |
| **85%** | Gadget terkonfirmasi dan dapat direproduksi, tetapi rantai penuh belum dieksekusi. |
| **60%** | Anomali teramati dan konsisten, tetapi PoC belum lengkap. |
| **<60%** | Hanya sinyal. Belum finding — simpan ke leads/. |

Hanya kirim pada keyakinan 100%. Jangan pernah kirim pada 85% atau di bawahnya.

---

## Pola False Positive — Periksa Ini Dulu

### CORS
- [ ] Apakah `Access-Control-Allow-Credentials: true` ada? Jika tidak, dampaknya sangat terbatas.
- [ ] Apakah origin benar-benar terefleksi (bukan hanya `*`)? `*` + tanpa kredensial = severity sangat rendah.
- [ ] Dapatkah penyerang benar-benar membaca respons dari request lintas-origin dalam praktik?
- [ ] Apakah benar-benar ada data sensitif yang dikembalikan dalam respons? Periksa apa yang dikembalikan endpoint.

**Putusan:** CORS tanpa credentials=true paling tinggi P4. CORS dengan credentials=true tetapi tanpa data sensitif = P3. CORS dengan credentials=true + data sensitif + origin terefleksi = P2.

### XSS
- [ ] Apakah ada eksekusi JavaScript aktual yang terkonfirmasi? Bukan hanya bypass filter WAF.
- [ ] Apakah Anda melihat `alert()` / `confirm()` / payload kustom aktual dieksekusi di browser?
- [ ] Apakah stored (bertahan untuk pengguna lain) atau reflected (memerlukan korban mengklik)?
- [ ] Apakah konteks rentan dapat diakses pengguna lain atau hanya pengguna yang sama?

**Putusan:** XSS tidak valid hanya karena melewati WAF. Anda perlu melihat eksekusi aktual. Stored XSS yang memengaruhi pengguna lain > reflected XSS yang memerlukan phishing.

### Open Redirect
- [ ] Apakah benar-benar redirect ke domain eksternal yang Anda kendalikan?
- [ ] Apakah dapat dieksploitasi dalam rantai (pencurian token OAuth, phishing dengan domain tepercaya)?
- [ ] Open redirect standalone tanpa rantai = P4 saja.

### CSRF
- [ ] Apakah endpoint benar-benar menggunakan autentikasi berbasis cookie?
- [ ] Apakah `SameSite=Strict` atau `SameSite=Lax` di-set pada cookie sesi? Jika ya, CSRF sangat termitigasi.
- [ ] Apakah Anda benar-benar membangun halaman HTML PoC yang berfungsi yang memicu aksi?

### Information Disclosure
- [ ] Apakah informasi yang diungkap benar-benar membantu penyerang melakukan sesuatu?
- [ ] Stack trace yang mengungkap versi framework = P4 kecuali mengungkap kredensial atau logika internal.
- [ ] Error verbose saja tanpa data sensitif = P4.

---

## Pemeriksaan Severity — Sebelum Menetapkan

Tanyakan pertanyaan ini:

```
1. Authentication required to exploit?
- No auth needed → higher severity
- Low privilege account needed → medium
- Admin account needed to exploit impact on others → lower

2. User interaction required from victim?
- None → higher severity
- Must click a link → lower
- Must be logged in and visit attacker's page → lower

3. Actual impact demonstrated?
- Full ATO with PoC → P1
- Data of other users read → P2
- Only your own data affected → P4 (not a valid finding usually)
- Server-side impact proven → higher
- Client-side impact only → lower

4. Affected scope?
- All users → critical
- Users of specific feature → high
- Only admin accounts → depends on what admin can do
- Only the attacker's own account → P4 or invalid
```

---

## Pemeriksaan Kualitas Laporan

- [ ] Apakah ini satu bug atau dua bug terpisah yang digabung menjadi satu laporan? **Pisahkan.**
- [ ] Apakah severity cocok dengan dampak aktual yang ditunjukkan?
- [ ] Apakah PoC dapat direproduksi end-to-end sekarang, seperti yang ditulis?
- [ ] Apakah pernyataan dampak mengatakan apa yang sebenarnya dapat dilakukan penyerang, secara spesifik?
- [ ] Apakah remediasi spesifik untuk kerentanan ini, bukan generik?
- [ ] Apakah langkah bernomor dan setiap langkah satu tindakan?
- [ ] Apakah laporan bebas dari hype ("catastrophic", "devastating", "completely compromises")?

---

## Kegagalan Laporan AI Umum — Periksa Secara Aktif
- **Pencampuran bug:** Laporan mengatakan "penyerang dapat melakukan X dan Y dan Z" ketika X, Y, Z adalah tiga kerentanan terpisah. Pisahkan menjadi laporan terpisah.
- **Klaim severity berlebihan pada bypass paywall:** Melewati paywall untuk mengakses fitur berbayar BUKAN "complete security degradation." Itu masalah business logic — paling tinggi P3 kecuali membuka fungsionalitas berbahaya.
- **Klaim berlebihan CORS:** `Access-Control-Allow-Credentials: true` yang hilang membunuh severity secara signifikan.
- **XSS tanpa pemicu:** "Filter dapat dilewati" bukan XSS. Tunjukkan eksekusinya.
- **Dampak teoretis:** "Could potentially be used to..." tanpa PoC = bukan finding valid.

---

## Go/No-Go Final

```
Before submitting, answer:

1. Do I have a working, end-to-end PoC that I can reproduce right now?
YES → proceed
NO  → do not submit yet

2. Is the severity justified by the actual demonstrated impact?
YES → proceed
NO  → adjust severity down

3. Is this one finding or multiple findings blended together?
ONE → proceed
MULTIPLE → split into separate reports

4. Have I checked it's not a known false positive pattern?
CHECKED → proceed
NOT CHECKED → run the false positive checks above
```

Semua empat YA → kirim.
