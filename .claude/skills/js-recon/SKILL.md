---
name: js-recon
description: GUNAKAN SKILL INI di awal setiap target selama jam recon. Mencakup penemuan file JS, enumerasi source map, ekstraksi file lazy-loaded, grep kata kunci untuk endpoint dan secret, serta beautification. Jalankan sebelum pengujian apa pun.
---

# Recon JavaScript & Analisis Frontend

## Kondisi Pemicu
Aktifkan ketika: memulai recon pada target baru, ATAU ketika Anda perlu menemukan endpoint yang tidak terlihat di history Burp, ATAU ketika memeriksa hardcoded secret/key

## Pola Ekstraksi Secret (grep khusus untuk ini)
```
# API keys and tokens
rg -i "(api[_-]?key|api[_-]?secret|access[_-]?token|secret[_-]?key|client[_-]?secret)" cache/js/
rg -i "AKIA[0-9A-Z]{16}" cache/js/   # AWS Access Key
rg -i "(ghp_|ghs_|github_pat)" cache/js/  # GitHub tokens

# BaaS backend (CRITICAL — client talks to the DB directly; uji akses tabel/operasi langsung on any hit)
rg -o 'https?://[a-z0-9-]+\.supabase\.(co|in)[a-z0-9/._-]*' cache/js/ | sort -u
rg -o 'sb_(publishable|secret)_[A-Za-z0-9_-]{10,}' cache/js/ | sort -u   # Supabase new-format keys
rg -o '(createClient|\.from\(|\.channel\(|\.rpc\(|AIza[A-Za-z0-9_-]{30,}|\.firebaseio\.com|initializeApp|\.appwrite\.io|\.convex\.cloud)' cache/js/ | sort -u

# Endpoints by cluster type (run each separately to avoid noise)
rg -o '"/api/[^"]{3,60}"' cache/js/ | sort -u   # API paths
rg -o '"/v[0-9]/[^"]{3,60}"' cache/js/ | sort -u # Versioned API paths
rg -i "\.post\(|\.put\(|\.patch\(|\.delete\(" cache/js/ -A1  # Mutation calls
```

## Pengelompokan Endpoint (kategorikan apa yang Anda temukan)
Setelah grep, kelompokkan endpoint ke klaster sebelum pengujian:
| Klaster | Pola | Prioritas |
|---------|---------|---------|
| Objek user | `/user/`, `/account/`, `/profile/` | P1 — uji IDOR |
| Org/tenant | `/org/`, `/team/`, `/workspace/` | P1 — uji lintas-tenant |
| Auth | `/login`, `/reset`, `/oauth`, `/token` | P1 — uji auth sweep |
| Admin | `/admin/`, `/internal/`, `/manage/` | P1 — uji akses tanpa autentikasi |
| Ekspor data | `/export`, `/download`, `/report` | P2 — uji IDOR |
| Statis/publik | `/assets/`, `/static/` | Lewati — tanpa konteks auth |

Simpan daftar klaster ke: `cache/endpoints/[target]-clusters.md`

## Setup Tool (instal sekali)
```bash
# ripgrep (rg) — fast grep, works on all platforms
# Windows:  winget install BurntSushi.ripgrep.MSVC
#           OR download from https://github.com/BurntSushi/ripgrep/releases
# Mac:      brew install ripgrep
# Linux:    apt install ripgrep / yum install ripgrep

# js-beautify — beautify minified JS
# All platforms: npm install -g js-beautify

# sourcemapper — extract source maps
# All platforms: pip install sourcemapper   (Windows: pip install sourcemapper)
```

---

## Langkah 0 — Periksa Cache Dulu
Sebelum melakukan pekerjaan JS apa pun, periksa apa yang sudah dikerjakan:

```bash
# Mac / Linux
ls cache/js/ 2>/dev/null
ls cache/endpoints/ 2>/dev/null

# Windows PowerShell
Get-ChildItem cache\js\ -ErrorAction SilentlyContinue
Get-ChildItem cache\endpoints\ -ErrorAction SilentlyContinue
```

Jika file JS yang di-cache ada dan berumur < 24j — **lewati ke Langkah 4 (grep pada file yang di-cache). Jangan unduh ulang.**

Di Caido: periksa history untuk request file JS — jika sudah ada dari sesi browsing Anda, ekspor alih-alih mengambil ulang.

---

## Langkah 1 — Temukan Semua File JS
Gunakan Caido untuk menangkap file JS saat browsing app, lalu ekspor:

```bash
# After browsing the app through Caido, filter history by .js extension
# Export JS response bodies to cache/js/ from the Caido UI

# Or download directly:
# Mac / Linux
mkdir -p cache/js cache/endpoints
curl -s "https://target.com/app.js" -o "cache/js/app.js"

# Windows PowerShell
New-Item -ItemType Directory -Force cache\js, cache\endpoints | Out-Null
Invoke-WebRequest -Uri "https://target.com/app.js" -OutFile "cache\js\app.js"
```

---

## Langkah 2 — Penemuan Source Map
Source map mengungkap source TypeScript/minified asli — tambang emas untuk endpoint dan logika.

```bash
# For each JS file URL, append .map and try:
# https://target.com/app.abc123.js → https://target.com/app.abc123.js.map

# Mac / Linux
curl -s https://target.com/app.js.map -o cache/js/app.js.map

# Windows PowerShell
Invoke-WebRequest -Uri "https://target.com/app.js.map" -OutFile "cache\js\app.js.map"

# Extract original source from map (all platforms):
pip install sourcemapper --break-system-packages   # Mac/Linux
pip install sourcemapper                            # Windows
sourcemapper -url https://target.com/app.js.map -output ./sourcemap-output/

# Also check:
#   X-SourceMap header in JS responses (visible in Caido response headers tab)
#   //# sourceMappingURL= comment at end of JS files
```

Source map mengungkap: definisi route lengkap, path endpoint API, logika auth, pengecekan role, feature flag.

---

## Langkah 3 — Penemuan JS Lazy-Loaded
SPA modern me-lazy-load chunk JS. Temukan semuanya.

Di Caido: filter history berdasarkan `.js` — semua chunk yang dimuat saat browsing muncul di sini secara otomatis.

Atau di browser DevTools (F12 → Network → filter JS) saat mengklik setiap fitur.

```bash
# Extract chunk references from main bundle (Mac / Linux)
grep -oE '"[0-9a-f]{8,}\.(js|chunk\.js)"' cache/js/main.js

# Windows PowerShell
Select-String -Path "cache\js\main.js" -Pattern '"[0-9a-f]{8,}\.(js|chunk\.js)"' -AllMatches |
ForEach-Object { $_.Matches.Value }
```

---

## Langkah 4 — Grep Kata Kunci untuk Endpoint dan Secret
Jalankan di semua file JS yang diunduh. **ripgrep (`rg`) bekerja sama di Windows, Mac, dan Linux.**

```bash
# All API endpoints and HTTP calls
rg -i "(https?://|\.post\(|\.get\(|\.put\(|\.patch\(|\.delete\(|fetch\(|axios\.|xhr\.open|graphql|/v1/|/v2/|/api/|/graphql|/auth|/login|/admin|/role|/user|/org|/team|/invoice|/upload|/debug|/config)" cache/js/

# Secrets and credentials
rg -i "(api_key|apikey|api-key|secret|password|token|bearer|authorization|private_key|client_secret|access_token|aws_access|s3_bucket)" cache/js/

# Role / permission logic
rg -i "(isAdmin|is_admin|role|permission|privilege|canAccess|hasPermission|checkRole)" cache/js/

# Hidden routes
rg -i "(/internal|/debug|/admin|/superuser|/staff|/manage|/backoffice|/ops)" cache/js/
```

---

## Langkah 5 — Beautify JS yang Diminifikasi
```bash
# All platforms (requires npm install -g js-beautify)
js-beautify cache/js/app.min.js > cache/js/app.beautiful.js

# Then re-run grep on the readable version:
rg -i "/api/" cache/js/app.beautiful.js
```

---

## Langkah 6 — Ekstrak dan Rekonstruksi Panggilan API
```bash
# Extract all API paths (Mac / Linux)
rg -o '"/api/[^"]*"' cache/js/ | sort -u
rg -o "'/api/[^']*'" cache/js/ | sort -u

# Windows PowerShell
Select-String -Path "cache\js\*" -Pattern '"/api/[^"]*"' -AllMatches |
ForEach-Object { $_.Matches.Value } | Sort-Object -Unique
```

Simpan daftar endpoint ke: `notes/js-recon-endpoints.md`

Cari pola seperti:
```javascript
fetch(`/api/user/${userId}/profile`)   // ← IDOR candidate
axios.get('/api/org/' + orgId + '/members')
```
Ini mengungkap endpoint berparameter untuk diuji IDOR.

---

## Langkah 7 — Periksa Data Sensitif di JS
```bash
# Hardcoded credentials / API keys
rg -i "(\"key\":|\"token\":|\"secret\":|\"password\":)" cache/js/

# Internal / staging URLs
rg -i "(localhost|127\.0\.0\.1|staging\.|dev\.|internal\.)" cache/js/

# Feature flags (hidden features)
rg -i "(featureFlag|feature_flag|isEnabled|enabledFeatures|FEATURE_)" cache/js/

# AWS credentials
rg -i "(AKIA[0-9A-Z]{16}|aws_access_key|s3\.amazonaws\.com)" cache/js/
```

---

## Apa yang Dilakukan dengan Temuan
| Temuan | Aksi |
|---------|--------|
| Endpoint API baru | Tambahkan ke daftar uji, jalankan auth/IDOR sweep |
| Hardcoded API key | P3 segera → simpan ke findings/ |
| Referensi route admin | Uji segera — potensi P1 |
| URL berpola IDOR dengan ID | Tambahkan ke target IDOR sweep |
| Logika role/permission | Pahami model akses, uji bypass |
| URL staging/internal | Coba akses — sering kurang terlindungi |
| Source map dengan kode lengkap | Baca logika auth middleware, temukan bypass |

---

## Buat Ulang Request di Caido
Setelah menemukan endpoint menarik di JS:
1. Rekonstruksi request dari kode JS
2. Buat sesi Replay di Caido dengan request tersebut
3. Beri label sesi: `[endpoint]-[test-type]`
4. Ini memberi Anda baseline yang berfungsi untuk diuji

---

## Langkah 8 — Diff Versi (Bernilai Tinggi, Sering Terlewat)

Ketika Anda kembali ke target setelah berhari-hari/berminggu-minggu, atau ketika target merilis update, diff file JS mengungkap endpoint baru, pengecekan auth yang dihapus, dan fitur baru sebelum di-harden.

```bash
# Check if you have a previous version cached
ls -la cache/js/

# Download current versions
# (check Step 1 for how to find JS file URLs)

# Diff against cached versions
diff <(cat cache/js/app.old.js | grep -o '"/api/[^"]*"' | sort -u) \
<(cat cache/js/app.new.js | grep -o '"/api/[^"]*"' | sort -u)

# Lines starting with > = new endpoints (not in old version) → HIGH priority
# Lines starting with < = removed endpoints → test if still accessible (forgotten endpoints)
```

**Yang dicari dalam diff:**
- Path `/api/` baru → uji segera sebelum security review menyusul
- Path yang dihapus tetapi masih live → endpoint deprecated sering memiliki auth lebih lemah
- String role/permission baru → "superadmin", "internal", "beta" → uji akses
- Nama feature flag baru → ambil state flag, coba toggle

```bash
# One-liner: show only NEW endpoints added since last scan
diff \
<(cat cache/js/previous/*.js 2>/dev/null | grep -Eo '"/[a-z0-9/_-]{4,60}"' | sort -u) \
<(cat cache/js/current/*.js  | grep -Eo '"/[a-z0-9/_-]{4,60}"' | sort -u) \
| grep "^>" | sed 's/^> //'
```

**Alur kerja:** Setelah setiap sesi recon JS, salin file JS saat ini ke `cache/js/previous/` sebelum menimpa `cache/js/current/`. Ini membuat diff berikutnya menjadi trivial.
