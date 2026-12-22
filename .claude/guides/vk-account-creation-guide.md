# Pembuatan Akun VK — Panduan Langkah demi Langkah

## Mengapa Akun VK?

VK ID adalah penyedia SSO dominan di seluruh platform Rusia/CIS — setara dengan "Sign in with Google" di Barat. Banyak target bug bounty RuStore, Standoff 365, dan `.ru` lainnya memerlukan atau lebih memilih autentikasi VK ID. Memiliki akun VK attacker + victim membuka pengujian auth/IDOR penuh pada platform-platform ini.

## Yang Anda Butuhkan

| Item | Detail |
|------|---------|
| **Akun SMS-activate.org** | Beli nomor virtual +7 (~$0.30-0.80 per aktivasi). Isi ulang minimal $2. |
| **IP bersih** | Proxy residential AS Anda sudah dikonfigurasi (`PROXY_CREDS` + `PROXY_IP`). VK memblokir IP datacenter. |
| **Browser dengan profil bersih** | Chrome/Firefox tanpa cookie VK yang sudah ada. Gunakan jendela incognito/private. |
| **Alamat email** | Kotak masuk `@security.mudhaxkservices.com` Anda untuk pengikatan pemulihan akun. |
| **Kesabaran** | Anti-spam VK agresif. Jangan terburu-buru. Tunggu di antara akun. |

---

## Langkah 1: Isi Ulang SMS-activate.org

1. Buka **https://sms-activate.org**
2. Klik **Sign Up** (kanan atas) — gunakan email + password untuk membuat akun
3. Klik **Top Up** (kanan atas setelah login)
4. Tambahkan **$2-3** minimum (mencakup 4-6 verifikasi SMS dengan margin)
5. Metode pembayaran: crypto, kartu (bervariasi menurut region), atau reseller pihak ketiga
6. Setelah isi ulang, saldo Anda muncul di kanan atas

> **Layanan alternatif** jika SMS-activate diblokir di region Anda:
> - **5sim.net** — harga serupa, kadang stok +7 lebih baik
> - **sms-act.net** — fokus Rusia, bagus untuk VK khususnya
> - **smspva.net** — stok lebih kecil tetapi kadang lebih murah

---

## Langkah 2: Siapkan Sesi Browser Bersih

### Opsi A: Firefox (Direkomendasikan — kompatibel Foxhound)

1. Buka Firefox
2. Tekan `Ctrl+Shift+P` untuk membuka **Private Window**
3. Di private window, konfigurasikan proxy:
- Buka `Settings` → `Network Settings` → `Manual proxy configuration`
- SOCKS Host: `[your PROXY_IP from env]`
- Port: `[your proxy port]`
- Centang **SOCKS v5**
- Centang **Proxy DNS when using SOCKS v5**
4. Verifikasi IP Anda berbasis AS: buka **https://whatismyipaddress.com**

### Opsi B: Chrome + Proxy SwitchyOmega

1. Buka Chrome dalam **Incognito Mode** (`Ctrl+Shift+N`)
2. Pasang ekstensi **Proxy SwitchyOmega**
3. Buat profil baru dengan proxy SOCKS5 Anda
4. Terapkan dan verifikasi IP di https://whatismyipaddress.com

### Opsi C: Gunakan Foxhound (Otomatis)

Jika saya yang mengemudikan: saya akan menggunakan tool `mcp__foxhound__navigate` yang memakai Firefox dengan fingerprint TLS asli — ini melewati sebagian besar deteksi bot. Proxy dikonfigurasi di sisi server.

---

## Langkah 3: Buat Akun #1 — Attacker

### 3a: Buka Signup VK

Navigasi ke: **https://vk.com/join**

Anda seharusnya melihat formulir signup dengan:
- Pemilih kode negara (default ke +7)
- Field nomor telepon
- Tombol "Get code"
- Widget CAPTCHA

Jika halaman kosong atau macet di "Загружается..." (Loading...):
- Refresh halaman
- Hapus cookie untuk vk.com
- Coba exit node proxy berbeda
- Tunggu 5 menit dan coba lagi

### 3b: Beli Nomor +7 dari SMS-activate

1. Di **tab terpisah**, buka **https://sms-activate.org**
2. Di sidebar kiri, pilih negara: **Russia (+7)**
3. Di pencarian layanan, ketik: **VK** atau **VKontakte**
4. Anda akan melihat ketersediaan dan harga (biasanya 30-80 RUB / $0.30-0.80)
5. Klik **ikon keranjang/beli** di samping VK
6. Anda akan menerima nomor telepon seperti `+7 (999) 123-45-67`
7. **Salin nomor ini segera** — aktivasi kedaluwarsa setelah 15-20 menit

### 3c: Kirim Nomor ke VK

1. Kembali ke tab signup VK:
- Kode negara: **+7** (seharusnya default)
- Nomor telepon: masukkan **nomor 10 digit** dari SMS-activate (hilangkan +7)
- Contoh: untuk `+7 999 1234567`, masukkan `9991234567`
2. Selesaikan **CAPTCHA** (klik objek atau teka-teki slider)
3. Klik **Get code** (Получить код)

### 3d: Ambil Kode SMS

1. VK akan mengatakan "Code sent to +7 999 123-45-67"
2. Kembali ke tab **SMS-activate**
3. Halaman aktivasi auto-refresh — Anda akan melihat **kode 6 digit** muncul
4. Jika tidak ada kode setelah 60 detik:
- Klik **"Request another code"** di SMS-activate (jika tersedia)
- ATAU di VK, klik tautan **"Call me"** (Позвонить мне)
- VK akan menelepon nomor — **JANGAN jawab**
- Catat **4-6 digit terakhir nomor penelepon**
- Masukkan digit itu sebagai kode verifikasi

### 3e: Selesaikan Registrasi

Setelah verifikasi kode, VK akan menampilkan formulir pembuatan profil:

| Field | Nilai Akun Attacker |
|-------|----------------------|
| **First Name** | `Mudhaxk` |
| **Last Name** | `Test-Attacker` |
| **Birth Date** | `01.01.1995` (harus 18+) |
| **Gender** | Male atau Female (tidak masalah) |
| **Password** | `Ade244342@` (gunakan password standar dari akun uji Anda yang lain) |

Klik **Sign Up** (Зарегистрироваться).

### 3f: Ikat Email (Penting untuk Pemulihan)

1. Setelah pembuatan akun, VK akan meminta menambahkan email
2. Masukkan: `[REDACTED-TEST-EMAIL]`
3. Periksa kotak masuk Resend Anda untuk tautan konfirmasi
4. Klik tautan untuk verifikasi

### 3g: Lewati Sisanya

- **Lewati** menambahkan teman
- **Lewati** menambahkan minat
- **Lewati** foto profil (tambahkan nanti jika mau, tidak masalah untuk pengujian)
- **Lewati** prompt unduh aplikasi mobile

### 3h: Catat Akun

Catat:
```
VK Attacker Account:
- VK ID URL: vk.com/id[your-numeric-id]
- Phone (virtual): +7 999 XXX-XXXX (disposable, don't rely on for recovery)
- Email: [REDACTED-TEST-EMAIL]
- Password: [REDACTED]
- Date created: [today's date]
```

---

## Langkah 4: Tunggu 2-4 Jam (Kritis)

**JANGAN langsung membuat akun kedua.** Sistem anti-spam VK melacak:
- IP yang sama membuat beberapa akun dalam jendela singkat
- Fingerprint browser yang sama
- Pola perangkat/bahasa/zona waktu yang sama

Tindakan yang harus diambil selama menunggu:
- Login dan **browsing secara normal** pada akun attacker selama 5-10 menit
- Gabung satu atau dua komunitas publik
- Suka beberapa post
- Ini "menua" akun dan mengurangi risiko ban

---

## Langkah 5: Buat Akun #2 — Victim

### Persiapan:
1. **Ganti exit node proxy** Anda jika memungkinkan (rotasi ke IP baru)
2. **Tutup dan buka kembali** jendela private/incognito Anda (sesi segar)
3. **Hapus semua data browser** (cookie, cache, local storage)
4. Verifikasi IP Anda berbeda di https://whatismyipaddress.com

### Ulangi Langkah 3 dengan detail Victim:

| Field | Nilai Akun Victim |
|-------|---------------------|
| **First Name** | `Mudhaxk` |
| **Last Name** | `Test-Victim` |
| **Phone** | Nomor baru dari SMS-activate |
| **Birth Date** | `15.06.1996` |
| **Password** | `Ade244342@` |

### Ikat:
- Email: `[REDACTED-TEST-EMAIL]`

### Catat:
```
VK Victim Account:
- VK ID URL: vk.com/id[your-numeric-id]
- Email: [REDACTED-TEST-EMAIL]
- Password: [REDACTED]
- Date created: [today's date]
```

---

## Langkah 6: Tambahkan ke CLAUDE.md

Setelah kedua akun ada, saya akan menambahkannya ke daftar akun uji di `.claude/CLAUDE.md` bersama akun Google/Microsoft yang ada:

```
| `Mudhaxk.Test.Attacker` | `Ade244342@` | VK ID — attacker identity |
| `Mudhaxk.Test.Victim` | `Ade244342@` | VK ID — victim identity |
```

---

## Langkah 7: Verifikasi SSO Berfungsi

Untuk mengonfirmasi akun berfungsi untuk pengujian SSO:

1. Pilih target yang mendukung VK ID (mis. RuStore — `console.rustore.ru`)
2. Klik **"Sign in with VK ID"**
3. Masukkan kredensial VK attacker
4. Konfirmasi Anda dapat login dan mengakses aplikasi
5. Logout dan ulangi dengan akun victim

---

## Pemecahan Masalah

### "Phone number already registered"
Nomor SMS-activate sebelumnya pernah digunakan untuk VK. Minta **refund** di SMS-activate dan beli nomor berbeda.

### "Too many attempts"
VK membatasi rate IP Anda. Ganti exit node proxy, bersihkan browser, tunggu 15 menit.

### Kode SMS tidak pernah datang
- Tunggu penuh 60 detik dulu
- Klik **"Call me"** di VK — panggilan suara sering berhasil saat SMS gagal
- Jika panggilan juga gagal, minta refund di SMS-activate, coba nomor/layanan berbeda

### Akun langsung di-ban setelah pembuatan
- IP ditandai. Ganti node proxy.
- Fingerprint browser cocok dengan pola yang di-ban. Gunakan browser berbeda atau reset profil.
- Anda membuat akun terlalu cepat. Tunggu 24 jam sebelum percobaan berikutnya.

### CAPTCHA loop (tidak pernah lolos)
- CAPTCHA VK dilayani pihak ketiga yang mungkin memblokir proxy Anda
- Coba exit node proxy berbeda
- Coba gunakan mobile hotspot alih-alih proxy
- Selesaikan CAPTCHA perlahan dan sengaja (kecepatan mirip bot memicu loop)

### Halaman signup VK tidak mau dimuat (kosong/berputar)
- VK adalah SPA berat-JS. Pastikan JavaScript aktif.
- Beberapa ad-blocker memblokir CDN VK. Nonaktifkan sementara uBlock Origin.
- Coba URL langsung: `https://vk.com/join?act=email`
- Coba versi mobile: `https://m.vk.com/join`

---

## Daftar Periksa Pasca-Pembuatan

- [ ] Akun attacker dibuat dan email terverifikasi
- [ ] Akun victim dibuat dan email terverifikasi
- [ ] Kedua password dicatat dan diuji (login/logout)
- [ ] Kedua akun bertahan 24 jam (tidak di-ban)
- [ ] Akun ditambahkan ke daftar akun uji CLAUDE.md
- [ ] Login SSO diuji pada setidaknya satu target Rusia
- [ ] Cookie sesi dapat diekspor ke Caido untuk pengujian API

---

## Referensi Cepat SMS-activate.org

| Tindakan | Cara |
|--------|-----|
| **Sign up** | https://sms-activate.org — email + password |
| **Top up** | Tombol Top Up → pilih jumlah ($2 min) → bayar |
| **Beli nomor** | Panel kiri → Country: Russia → Service: VK/VKontakte → klik ikon keranjang |
| **Ambil kode** | Halaman aktivasi auto-refresh dengan SMS yang diterima |
| **Refund** | Jika nomor tidak berfungsi, klik "Cancel activation" → dana dikembalikan |
| **API key** | Di pengaturan profil — digunakan untuk akses terprogram (opsional) |
