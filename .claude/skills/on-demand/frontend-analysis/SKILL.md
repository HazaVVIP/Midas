```markdown
---
name: frontend-analysis
description: Daftar periksa analisis front-end WAJIB. Jalankan SEMUA lima fase pada setiap target, setiap sesi. Jangan pernah lewati fase. Mencakup enumerasi source map, penemuan chunk lazy-loaded, beautifikasi JS, grep kata kunci untuk endpoint/token/role, dan rekonstruksi replay Caido. Jalankan sebelum sapuan auth atau IDOR apa pun.
---

# Analisis Front-End — Daftar Periksa Wajib Peretasan Sisi Klien

## ATURAN WAJIB
Keenam fase di bawah ini tidak dapat ditawar. Jangan lewati, singkat, atau tunda fase apa pun. Jika suatu fase tidak menghasilkan output, catat sebagai "selesai, nol hit" dan lanjut ke berikutnya. Jangan pernah menandai skill ini selesai sampai keenam fase telah berjalan.

Tulis satu baris progres per fase:
```
[PHASE-N]: [what ran] → [hits count] → [highest signal found or "zero"] → [escalated? y/n]
```

---

## Pra-Penerbangan: Pemeriksaan Cache
Sebelum mengunduh apa pun, periksa apa yang sudah di-cache:
```bash
ls targets/[slug]/cache/js/ 2>/dev/null
ls targets/[slug]/cache/endpoints/ 2>/dev/null
```
Jika file JS ada DAN berumur < 24 jam → lewati unduhan Fase 1, langsung ke Fase 2 (source map mungkin masih belum diuji). Jangan pernah mengunduh ulang file yang sudah di-cache.

Juga tarik file JS apa pun yang sudah ditangkap di Caido selama browsing:
```
caido_list_requests → filter by .js extension → export response bodies to cache/js/
```

---

## Fase 1 — Temukan dan Unduh SEMUA File JS

**Fase ini wajib. Cakupan JS parsial = endpoint yang terlewat.**

### Langkah 1a — Temukan JS entry-point dari source halaman
```bash
# Fetch the app's HTML and extract all script src= references
curl -s "https://target.com" | grep -Eo 'src="[^"]*\.js[^"]*"' | sed 's/src="//;s/"//'
# Also check: /app, /dashboard, /login — SPAs may serve different HTML per route
curl -s "https://target.com/app" | grep -Eo 'src="[^"]*\.js[^"]*"' | sed 's/src="//;s/"//'
```

### Langkah 1b — Unduh semua file JS yang ditemukan
```bash
# For each JS URL found:
curl -s "https://target.com/static/js/main.abc123.js" -o "targets/[slug]/cache/js/main.abc123.js"

# Batch download with wget (follow all chunks referenced in the HTML):
wget -q -r -l 1 -A "*.js" -P targets/[slug]/cache/js/ "https://target.com/app"
```

### Langkah 1c — Ekstrak referensi chunk webpack/vite dari bundle utama
SPA webpack mereferensikan semua chunk di dalam bundle utama. Tarik semuanya:
```bash
# Find chunk filenames referenced inside the bundle
grep -Eo '"[0-9a-f]{8,}\.(chunk\.)?js"' targets/[slug]/cache/js/main.*.js | sort -u

# Vite/Rollup pattern (hash in filename):
grep -Eo '"[a-zA-Z0-9_-]+\.[a-f0-9]{8}\.js"' targets/[slug]/cache/js/main.*.js | sort -u

# Also scan for webpack chunk loading pattern:
grep -Eo 'e\.p\+"[^"]+\.js"' targets/[slug]/cache/js/main.*.js
# The e.p is the public path (e.g. /static/js/) — prepend it to each chunk name

# Download every chunk found:
# for chunk in $(grep -Eo '"[0-9a-f]{8,}\.chunk\.js"' targets/[slug]/cache/js/main.*.js | tr -d '"'); do
#   curl -s "https://target.com/static/js/${chunk}" -o "targets/[slug]/cache/js/${chunk}"
# done
```

### Langkah 1d — Periksa rute lazy-loaded dengan menavigasi aplikasi
Di Caido atau DevTools (F12 → Network → filter JS): klik melalui SETIAP rute — profil, pengaturan, admin, billing, undangan, laporan. Setiap fitur spesifik halaman memuat chunk-nya sendiri secara lazy. Unduh `.js` apa pun yang muncul yang tidak ada di source HTML.

**Catat:** jumlah file JS total dan ukuran total yang diunduh.

---

## Fase 2 — Enumerasi Source Map

**Fase ini wajib. Source map mengungkap source asli penuh termasuk komentar, secret, dan definisi rute internal.**

### Langkah 2a — Uji setiap file JS untuk file .map yang sesuai
```bash
# For each JS file in cache/js/:
for f in targets/[slug]/cache/js/*.js; do
  fname=$(basename "$f")
  mapurl="https://target.com/static/js/${fname}.map"
  status=$(curl -s -o /dev/null -w "%{http_code}" "$mapurl")
  echo "${fname}.map → ${status}"
  if [ "$status" = "200" ]; then
    curl -s "$mapurl" -o "targets/[slug]/cache/js/${fname}.map"
    echo "[HIT] Source map downloaded: ${fname}.map"
    fi
    done
    ```
    
    ### Langkah 2b — Periksa komentar sourceMappingURL di dalam JS
    ```bash
    # Source map URL embedded at end of file:
    grep -h "sourceMappingURL" targets/[slug]/cache/js/*.js | sort -u
    # If it says: //# sourceMappingURL=main.abc.js.map → that path is the map location
    # If it says: //# sourceMappingURL=data:application/... → inline source map (extract directly)
    ```
    
    ### Langkah 2c — Periksa header response X-SourceMap
    Di Caido: untuk setiap request JS di riwayat, periksa header response untuk `X-SourceMap:` atau `SourceMap:` — ini menunjuk ke path file map.
    
    ### Langkah 2d — Ekstrak source penuh dari file map
    ```bash
    # Install sourcemapper (one-time):
    pip install sourcemapper
    
    # Extract reconstructed source tree:
    sourcemapper -url "https://target.com/static/js/main.abc123.js.map" -output "targets/[slug]/cache/js/sourcemap-output/"
    
    # OR from local file:
    sourcemapper -file "targets/[slug]/cache/js/main.abc123.js.map" -output "targets/[slug]/cache/js/sourcemap-output/"
    ```
    
    **Apa yang dicari di source yang diekstrak:**
    - Definisi rute (`router.get('/api/...')`, path React Router)
    - Logika auth middleware (kondisi yang dapat dilewati)
    - Pemeriksaan role/permission (`if user.role !== 'admin'`)
    - Secret hardcoded di komentar atau file config
    - Referensi domain internal dan URL staging
    - Nama paket di referensi `node_modules` → kandidat dependency confusion
    
    ### Langkah 2e — Pemeriksaan dependency confusion dari source map
    ```bash
    # Source maps include module paths like: webpack://./node_modules/@company/internal-package/...
    # Any @company-scoped package that isn't on the public npm registry = dependency confusion candidate
    grep -rh 'webpack://' targets/[slug]/cache/js/sourcemap-output/ | grep 'node_modules/@' | grep -Eo '@[a-z0-9_-]+/[a-z0-9_-]+' | sort -u
    # Check each found package: npm info @company/package-name → if 404, register it → RCE on install
    ```
    
    ---
    
    ## Fase 3 — Beautifikasi JavaScript
    
    **Fase ini wajib. Grep pada JS terminifikasi menghasilkan false negative pada token terpecah dan konteks salah.**
    
    ```bash
    # Install once: npm install -g js-beautify prettier
    # js-beautify is more reliable for minified output; prettier is better for readable files
    
    # Beautify all minified JS in cache:
    for f in targets/[slug]/cache/js/*.js; do
      # Skip already-beautified files
      [[ "$f" == *".beautiful.js" ]] && continue
      [[ "$f" == *".chunk.js" ]] && outname="${f%.chunk.js}.beautiful.js" || outname="${f%.js}.beautiful.js"
      js-beautify "$f" > "$outname"
      echo "Beautified: $outname"
      done
      
      # Verify beautification worked (minified = one long line; beautiful = many short lines):
      wc -l targets/[slug]/cache/js/*.beautiful.js | sort -n
      # If a .beautiful.js still shows 1 line, the file may be already readable or use a different format
      ```
      
      **Jalankan SEMUA grep berikutnya pada file `.beautiful.js`, bukan yang asli.**
      
      ---
      
      ## Fase 4 — Pencarian Kata Kunci (Endpoint, Token, Role)
      
      **Fase ini wajib. Jalankan setiap kategori grep. Catat jumlah hit per kategori.**
      
      Semua grep berjalan terhadap: `targets/[slug]/cache/js/` pada `*.beautiful.js` dan `sourcemap-output/` jika tersedia.
      
      ### 4a — Endpoint API
      ```bash
      # All HTTP call sites:
      rg -i "(fetch\(|axios\.|\.get\(|\.post\(|\.put\(|\.patch\(|\.delete\(|http\.request|XMLHttpRequest)" targets/[slug]/cache/js/ -A2 | grep -E '"/.{3,}"'
      
      # Path string literals:
      rg -o '"/[a-zA-Z0-9/_-]{4,60}"' targets/[slug]/cache/js/ | sort -u | grep -v '^\"\/'$
      
      # Versioned API paths:
      rg -o '"(/v[0-9]+/[^"]{3,60}|/api/[^"]{3,60})"' targets/[slug]/cache/js/ | sort -u
      
      # Template literals with ID parameters (IDOR candidates):
      rg '`/[^`]*\$\{[^}]+\}[^`]*`' targets/[slug]/cache/js/ | grep -i "api\|v[0-9]"
      
      # GraphQL operations embedded in JS:
      rg -i "(query|mutation|subscription)\s+\w+\s*[\{\(]" targets/[slug]/cache/js/ -A5
        rg "gql\`" targets/[slug]/cache/js/ -A10
        ```
        
        ### 4b — Secret dan API Key
        ```bash
        # Generic secret patterns:
        rg -i "(api[_-]?key|api[_-]?secret|access[_-]?token|secret[_-]?key|client[_-]?secret|private[_-]?key)" targets/[slug]/cache/js/
        
        # Specific provider patterns:
        rg "AKIA[0-9A-Z]{16}" targets/[slug]/cache/js/                     # AWS Access Key
        rg "sk_live_[0-9a-zA-Z]{24}" targets/[slug]/cache/js/              # Stripe live key
        rg "sk_test_[0-9a-zA-Z]{24}" targets/[slug]/cache/js/              # Stripe test key
        rg "AIza[0-9A-Za-z_-]{35}" targets/[slug]/cache/js/                # Google API key
        rg "(ghp_|ghs_|github_pat_)[A-Za-z0-9_]{36,}" targets/[slug]/cache/js/  # GitHub tokens
        rg "eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}" targets/[slug]/cache/js/  # JWT
        rg "re_[a-zA-Z0-9]{32}" targets/[slug]/cache/js/                   # Resend API key
        rg "xapp-[0-9]+-[A-Za-z0-9]+" targets/[slug]/cache/js/             # Slack token
        rg "Bearer [A-Za-z0-9._~+/-]+=*" targets/[slug]/cache/js/          # Bearer tokens
        
        # Environment variable exposure (process.env in browser bundle):
        rg "process\.env\." targets/[slug]/cache/js/ | sort -u
        
        # Internal/staging URLs hardcoded:
        rg -i "(localhost:[0-9]+|127\.0\.0\.1|staging\.|dev\.|internal\.|\.local[:/])" targets/[slug]/cache/js/
        ```
        
        ### 4b+ — Sidik Jari Backend BaaS (KRITIS — sering menjadi attack surface sebenarnya)
        Klien mungkin berbicara LANGSUNG ke Backend-as-a-Service dengan key publik. Jika ya, database dapat dijangkau dari mesin Anda dan keamanan sepenuhnya bergantung pada RLS / Security Rules — **uji ini SEBELUM menggiling front end atau brute-force auth.** UI "Live"/realtime adalah petunjuk jelas, dan SDK sering ada di chunk lazy-loaded, BUKAN bundle entry.
        ```bash
        # Supabase (anon key = legacy eyJ.. OR new sb_publishable_ format) — grep ALL chunks:
        rg -o 'https?://[a-z0-9-]+\.supabase\.(co|in)[a-z0-9/._-]*' targets/[slug]/cache/js/ | sort -u
        rg -o 'sb_(publishable|secret)_[A-Za-z0-9_-]{10,}' targets/[slug]/cache/js/ | sort -u
        rg -o '(createClient|supabaseUrl|\.from\(|\.channel\(|\.rpc\(|service_role|NEXT_PUBLIC_SUPABASE)' targets/[slug]/cache/js/ | sort -u
        # Firebase / Firestore / RTDB:
        rg -o '([a-z0-9-]+\.firebaseio\.com|[a-z0-9-]+\.firebaseapp\.com|initializeApp|databaseURL|firestore\.googleapis)' targets/[slug]/cache/js/ | sort -u
        # Others: appwrite.io / nhost.run / convex.cloud / pocketbase
        ```
        **Jika ada hit → BERHENTI dan muat skill `baas-rls`.** Ekstrak URL + anon key dan uji setiap tabel/operasi untuk celah RLS (baca DAN tulis — perhatikan false-negative `*/0`), bypass RPC/edge-function, dan eskalasi open-signup→`authenticated`. Di sinilah aplikasi buatan AI yang "terkunci" sebenarnya jatuh.
        
        ### 4c — Role, Permission, dan Vektor Eskalasi Privilege
        ```bash
        # Role string literals:
        rg -i '"(admin|superuser|super_admin|staff|internal|root|operator|moderator|owner|manager|privileged|elevated)"' targets/[slug]/cache/js/
        
        # Permission check logic (client-side guards):
        rg -i "(isAdmin|is_admin|hasRole|hasPermission|canAccess|checkRole|userRole|role ===|role !==|permission\.|\.role)" targets/[slug]/cache/js/ -A2
        
        # Feature flags (toggle to unlock features):
        rg -i "(featureFlag|feature_flag|isEnabled|enabledFeatures|FEATURE_|flags\.|enabled:)" targets/[slug]/cache/js/ -A1
        
        # Mass assignment candidates (request body field names):
        rg -i "(isAdmin|is_staff|role:|privilege|verified:|approved:)" targets/[slug]/cache/js/ -B2 -A2
        
        # Client-side route guards (check if server enforces same rules):
        rg -i "(navigate\(|redirect\(|router\.push|history\.push)" targets/[slug]/cache/js/ -B3
        # These are client-side redirects — the underlying route may be accessible without the guard firing
        ```
        
        ### 4d — Endpoint Tersembunyi/Internal
        ```bash
        # Admin and internal paths:
        rg -i "(/admin|/internal|/superuser|/staff|/manage|/backoffice|/ops|/debug|/config|/health|/metrics|/status|/env)" targets/[slug]/cache/js/
        
        # Swagger/OpenAPI docs (often forgotten on prod):
        rg -i "(/swagger|/api-docs|/openapi|/redoc|/graphiql|/graphql-playground)" targets/[slug]/cache/js/
        
        # Webhook and callback paths:
        rg -i "(/webhook|/callback|/hook|/notify)" targets/[slug]/cache/js/
        
        # Upload endpoints:
        rg -i "(/upload|/import|/ingest|/file|/attachment|/media)" targets/[slug]/cache/js/
        ```
        
        **Simpan semua output:** `targets/[slug]/cache/endpoints/js-grep-[YYYY-MM-DD].txt`
        
        ---
        
        ## Fase 5 — Rekonstruksi Request sebagai Sesi Replay Caido
        
        **Fase ini wajib. Setiap endpoint menarik yang ditemukan di Fase 4 harus memiliki request baseline yang berfungsi di Caido sebelum pengujian dimulai.**
        
        ### Langkah 5a — Rekonstruksi request dari kode JS
        Untuk setiap endpoint kandidat IDOR atau bernilai tinggi yang ditemukan, baca konteks JS di sekitarnya:
        ```bash
        # Get full context around an interesting path:
        rg -i "/api/user/\$\{" targets/[slug]/cache/js/ -B5 -A10
          # Look for:
          #   - HTTP method (fetch with method: 'POST' or axios.post)
          #   - Required headers (Authorization, X-CSRF-Token, Content-Type, custom headers)
          #   - Request body structure (JSON keys and value types)
          #   - Query parameters (URL construction pattern)
          ```
          
          ### Langkah 5b — Bangun request di Caido
          Untuk setiap endpoint yang ditemukan, buat sesi replay via MCP:
          ```
          mcp__caido__caido_send_request → with reconstructed request
          Label: [endpoint-slug]-[test-type]-baseline
          ```
          
          Konvensi penamaan untuk sesi replay:
          ```
          [target]-[endpoint]-baseline        ← initial working request with own credentials
          [target]-[endpoint]-idor-victim     ← same request with victim's ID substituted
          [target]-[endpoint]-noauth          ← same request with Authorization header removed
          [target]-[endpoint]-priv-[role]     ← same request testing access to higher-privilege action
          ```
          
          ### Langkah 5c — Verifikasi baseline berfungsi sebelum mutasi
          Baseline yang mengembalikan 401/403/404 bukan baseline — itu request rusak. Perbaiki sebelum menguji:
          - Periksa semua header yang diperlukan ada (Authorization, Content-Type, header kustom dari JS)
          - Periksa token CSRF jika diperlukan (cari X-CSRFToken atau serupa di panggilan fetch JS)
          - Periksa format body request cocok dengan yang dikirim JS (JSON vs form-encoded vs multipart)
          
          ### Langkah 5d — Enumerasi endpoint yang ditemukan untuk state auth
          Untuk setiap endpoint yang ditemukan, uji tiga state auth sebelum IDOR apa pun:
          1. **Tanpa auth** (hapus header Authorization) → harapkan 401/403 atau tak terduga 200
          2. **Auth sendiri + ID sendiri** → baseline (harapkan 200)
          3. **Auth sendiri + ID korban** → uji IDOR (harapkan 403 atau data — jika data, eskalasi)
          
          Endpoint apa pun yang mengembalikan 200 tanpa auth adalah **finding langsung** (P2-P3 tergantung sensitivitas data).
          
          ---
          
          ## Fase 6 — Analisis Sink Sisi Klien (DOM XSS, postMessage, Prototype Pollution, CSTI)
          
          **Fase ini wajib. Jangan pernah lewati. Jalankan pada setiap file `.beautiful.js` dan setiap output source map.**
          
          Tulis satu baris progres per sub-fase:
          ```
          [PHASE-6a]: [sink type] → [hit count] → [highest risk sink found or "zero"] → [escalated? y/n]
          ```
          
          ---
          
          ### 6a — DOM XSS: Sink Berbahaya
          Setiap hit adalah kandidat triage. Baca 10 baris di sekitarnya untuk memeriksa apakah input yang dikendalikan pengguna mencapai sink.
          
          ```bash
          # Primary sinks — directly execute or render arbitrary content:
          rg -n "(innerHTML|outerHTML|insertAdjacentHTML|document\.write|document\.writeln)" targets/[slug]/cache/js/ -A3
          
          # jQuery sinks:
          rg -n "(\.html\(|\.append\(|\.prepend\(|\.after\(|\.before\(|\.replaceWith\()" targets/[slug]/cache/js/ -A3
          
          # Eval-family sinks — execute strings as code:
          rg -n "(eval\(|setTimeout\(['\"\`][^)]+\)|setInterval\(['\"\`][^)]+\)|new Function\(|execScript\()" targets/[slug]/cache/js/ -A3
          
          # React-specific sink:
          rg -n "dangerouslySetInnerHTML" targets/[slug]/cache/js/ -A3
          
          # Dynamic script creation:
          rg -n "(createElement\(['\"]script|src\s*=\s*[a-zA-Z_\$])" targets/[slug]/cache/js/ -A3
          
          # Href/src assignment (javascript: URI injection):
          rg -n "(\.href\s*=|\.src\s*=|\.action\s*=|\.formAction\s*=|location\s*=)" targets/[slug]/cache/js/ -A3
          ```
          
          **Untuk setiap hit sink:** periksa 10 baris SEBELUM sink untuk source yang dikendalikan pengguna (lihat 6b). Jika source mencapai sink tanpa sanitasi → triage sebagai kandidat DOM XSS.
          
          ---
          
          ### 6b — DOM XSS: Source yang Dikendalikan Pengguna
          Ini adalah nilai yang dapat dikendalikan penyerang via URL, fragment, atau pesan. Source saja bukan bug — harus mencapai sink.
          
          ```bash
          # URL-based sources (most common):
          rg -n "(location\.hash|location\.search|location\.href|location\.pathname|document\.URL|document\.documentURI|document\.baseURI)" targets/[slug]/cache/js/ -A5
          
          # Referrer source:
          rg -n "document\.referrer" targets/[slug]/cache/js/ -A5
          
          # window.name source (survives cross-origin navigation):
          rg -n "window\.name" targets/[slug]/cache/js/ -A5
          
          # URLSearchParams (common modern pattern):
          rg -n "URLSearchParams\|searchParams\.get\|searchParams\.getAll" targets/[slug]/cache/js/ -A5
          
          # postMessage source (covered in detail in 6c):
          rg -n "event\.data\b" targets/[slug]/cache/js/ -A5
          ```
          
          **Triage source-to-sink:**
          1. Temukan source → catat nama variabel tempat ia disimpan
          2. Cari nama variabel itu di dekat sink: `rg -n "[variable_name]" targets/[slug]/cache/js/ -A10`
          3. Jika variabel mengalir ke sink tanpa sanitasi di antaranya → kandidat DOM XSS, eskalasi ke `xss/SKILL.md`
          
          ---
          
          ### 6c — postMessage: Validasi Origin dan Pemeriksaan Sink Data
          Bug postMessage jatuh ke dua kategori: (1) handler menerima pesan dari origin mana pun dan bertindak atas `event.data` secara berbahaya, (2) pengirim menggunakan `targetOrigin: '*'` dan membocorkan data sensitif.
          
          ```bash
          # Find all message event listeners:
          rg -n "addEventListener\(['\"]message" targets/[slug]/cache/js/ -A20
          # For each hit, read the handler body and check:
          #   - Does it validate event.origin? (look for: event.origin ===, event.origin !==, .includes(, .startsWith()
          #   - If NO origin check → any page can send messages → check what the handler does with event.data
          #   - If origin check is weak (substring match, startsWith) → bypass via: evil.expected-origin.com
          
          # Find postMessage senders:
          rg -n "\.postMessage\(" targets/[slug]/cache/js/ -A3
          # Check the second argument (targetOrigin):
          #   postMessage(data, '*')     → leaks data to any cross-origin receiver
          #   postMessage(data, origin)  → check if origin is user-controlled
          
          # Check if event.data flows into dangerous sinks:
          rg -n "event\.data" targets/[slug]/cache/js/ -A10 | grep -E "(innerHTML|eval|location|\.src)"
          ```
          
          **Pohon keputusan triage:**
          - Handler ada + tidak ada cek `event.origin` + `event.data` digunakan di sink DOM → **DOM XSS via postMessage** → 85%, primitives/
          - Handler ada + tidak ada cek `event.origin` + `event.data` memicu aksi aplikasi (navigate, auth, panggilan API) → **Cacat logika via postMessage** → 80%, primitives/
          - `postMessage(data, '*')` mengirim data sensitif → **Kebocoran data ke lintas-origin** → 70%, leads/
          - Cek origin lemah (bypass startsWith/includes) → **Guard postMessage dapat dilewati** → 75%, leads/
          
          ---
          
          ### 6d — Source dan Sink Prototype Pollution
          Prototype pollution memungkinkan penyerang menetapkan properti pada `Object.prototype`, merusak semua objek di halaman. Source biasanya param query URL atau body JSON; sink biasanya fungsi deep merge/extend.
          
          ```bash
          # Pollution sources — functions that recursively set keys from user input:
          rg -n "(__proto__|constructor\.prototype|Object\.prototype)" targets/[slug]/cache/js/ -A5
          
          # Deep merge/extend patterns (common implementation of vulnerable functions):
          rg -n "(merge\(|extend\(|deepExtend\(|assign\(|defaults\(|cloneDeep\()" targets/[slug]/cache/js/ -B2 -A8
          # Read the implementation: if it sets target[key] = source[key] without key sanitization → vulnerable
          
          # Common gadgets (things pollution enables):
          rg -n "(isAdmin|template\(|innerHTML|eval\(|html\()" targets/[slug]/cache/js/ -B5
          # If any of these read from Object.prototype (no own-property check) → pollution → XSS/RCE gadget
          
          # URL parameter pollution test (if merge function uses query params):
          # Test: ?__proto__[polluted]=1 and check if ({}).polluted === '1' in console
          # Test: ?constructor[prototype][polluted]=1
          ```
          
          **Triage:**
          - Deep merge + key `__proto__` atau `constructor` dapat dijangkau dari param URL → **Prototype pollution** → 75%, leads/
          - Pollution + gadget XSS (innerHTML membaca properti terpolusi) → **rantai PP → DOM XSS** → 85%, primitives/
          - Pollution + gadget `isAdmin` → **PP → eskalasi privilege** → 90%, primitives/
          
          ---
          
          ### 6e — Client-Side Template Injection (CSTI)
          CSTI terjadi ketika input pengguna dievaluasi di dalam template engine JS. Dapat dieskalasi ke eksekusi JS.
          
          ```bash
          # Angular (AngularJS 1.x — most exploitable):
          rg -n "(ng-bind-html|\$sce\.trustAsHtml|\$compile\(|\$eval\(|\$parse\()" targets/[slug]/cache/js/ -A5
          rg -n "angular\." targets/[slug]/cache/js/ | head -5   # confirm AngularJS present
          
          # Vue:
          rg -n "(v-html|dangerouslySetInnerHTML|\$compile|Vue\.compile)" targets/[slug]/cache/js/ -A5
          
          # Handlebars / Mustache / Underscore:
          rg -n "(Handlebars\.compile|\.template\(|_\.template\(|Mustache\.render)" targets/[slug]/cache/js/ -A5
          
          # Generic template eval:
          rg -n "new Function\(['\"\`]" targets/[slug]/cache/js/ -A3
          ```
          
          **Uji canary:** suntikkan `{{7*7}}` → jika halaman menampilkan `49` → CSTI terkonfirmasi → muat `xss/SKILL.md` untuk eksploitasi.
          Bypass sandbox AngularJS (1.x): `{{constructor.constructor('alert(document.domain)')()}}`
          
          ---
          
          ### 6f — Open Redirect JavaScript
          Redirect yang dikendalikan JS yang menggunakan parameter URL tanpa validasi.
          
          ```bash
          # Location assignment from variable:
          rg -n "(window\.location\s*=|location\.href\s*=|location\.replace\(|location\.assign\()" targets/[slug]/cache/js/ -B5 -A3
          
          # Router-level redirects using URL input:
          rg -n "(router\.push\(|history\.push\(|navigate\()" targets/[slug]/cache/js/ -B3 -A3
          # Check if any of these use location.search, URLSearchParams, or other URL-sourced values
          
          # Common redirect parameter names (check these in live app):
          # ?redirect=, ?next=, ?return=, ?returnTo=, ?url=, ?target=, ?to=, ?destination=
          rg -i "(redirect|returnUrl|returnTo|next|return_url|callback_url)" targets/[slug]/cache/js/ -A3
          ```
          
          **Triage:** redirect JS dengan URL yang dikendalikan pengguna dari param query + tanpa validasi origin → Open Redirect. Hanya eskalasi jika dalam scope dan mengarah ke rantai phishing/kebocoran token.
          
          ---
          
          ### 6g — Data Sensitif di localStorage / sessionStorage
          Aplikasi sering menyimpan token, PII, atau data sesi di sisi klien tanpa enkripsi.
          
          ```bash
          # What gets written to storage:
          rg -n "(localStorage\.setItem|sessionStorage\.setItem)" targets/[slug]/cache/js/ -A2
          
          # What gets read from storage (shows what's expected to be there):
          rg -n "(localStorage\.getItem|sessionStorage\.getItem)" targets/[slug]/cache/js/ -A2
          
          # Direct property access:
          rg -n "(localStorage\[|sessionStorage\[)" targets/[slug]/cache/js/ -A2
          ```
          
          **Pemeriksaan manual:** Buka target di browser → DevTools → Application → Storage → baca apa yang sebenarnya disimpan. Cari: token JWT, ID pengguna, PII, info pembayaran, identifier sesi. Jika data sensitif ditemukan: itu dapat diakses oleh XSS apa pun pada origin yang sama → menaikkan severity XSS apa pun yang ditemukan pada target ini.
          
          ---
          
          ### 6h — Service Worker dan Permukaan Cache Poisoning
          Service worker mencegat semua request dan dapat disalahgunakan untuk XSS persisten atau cache poisoning.
          
          ```bash
          # Service worker registration:
          rg -n "(navigator\.serviceWorker\.register|ServiceWorker)" targets/[slug]/cache/js/ -A5
          
          # Fetch event handler (intercepts requests):
          rg -n "self\.addEventListener\(['\"]fetch" targets/[slug]/cache/js/ -A10
          
          # Cache API usage (can be poisoned if cache key is attacker-influenced):
          rg -n "(caches\.open|cache\.put|cache\.add)" targets/[slug]/cache/js/ -A5
          ```
          
          **Triage:** Jika handler `fetch` service worker menyimpan response berdasarkan URL tanpa cek origin → kandidat cache poisoning.
          
          ---
          
          ### Output Fase 6: Peta Sink
          Tambahkan bagian **Sinks** ke `cache/endpoints/[slug]-js-surface-[date].md`:
          
          ```markdown
          ## DOM Sinks Found
          | Sink Type | Location (file:line) | Source Reaching It | Risk |
          |-----------|---------------------|-------------------|------|
          
          ## postMessage Handlers
          | Handler Location | Origin Check? | event.data Used In Sink? | Risk |
          |-----------------|--------------|------------------------|------|
          
          ## Prototype Pollution Vectors
          | Function | Reachable From | Gadget Found? | Risk |
          |----------|---------------|--------------|------|
          
          ## CSTI Surfaces
          | Framework | Location | User Input Reaches Template? | Risk |
          |-----------|----------|------------------------------|------|
          
          ## Storage Sensitive Data
          | Storage Type | Key | Value Type | XSS Impact Level |
          |-------------|-----|-----------|-----------------|
          ```
          
          ---
          
          ## Output: Tabel Klasifikasi Endpoint
          Setelah keenam fase, tulis ke `cache/endpoints/[slug]-js-surface-[date].md`:
          
          ```markdown
          # JS Surface Map — [target] — [date]
          
          ## IDOR Candidates (template literals with ID param)
          | Endpoint | ID Type | Method | Phase Found |
          |----------|---------|--------|-------------|
          
          ## Auth Endpoints
          | Endpoint | Method | Notes |
          |----------|--------|-------|
          
          ## Admin/Internal (needs unauthenticated access test)
          | Endpoint | Method | Notes |
          |----------|--------|-------|
          
          ## Secrets Found
          | Type | Value (masked) | File | Line |
          |------|---------------|------|------|
          
          ## Source Maps
          | JS File | Map Found? | Full Source Extracted? |
          |---------|-----------|----------------------|
          
          ## Feature Flags
          | Flag Name | Default Value | Test: Toggle to unlock? |
          |-----------|--------------|------------------------|
          ```
          
          ---
          
          ## Panduan Skoring untuk Temuan JS
          | Temuan | Keyakinan Awal | Tindakan |
          |---------|-------------------|--------|
          | API key live hardcoded (Stripe, AWS, dll.) | 95% | findings/ segera + Discord |
          | Source map dengan definisi rute sisi server penuh | 80% | primitives/ — gunakan untuk pengujian tertarget |
          | Endpoint admin/internal dapat diakses tanpa auth | 90% | findings/ setelah konfirmasi tunggal |
          | Endpoint admin dapat diakses dengan token berhak istimewa rendah | 85% | primitives/ |
          | URL berpola IDOR dengan param ID yang dikendalikan pengguna | 70% | leads/ + jalankan idor-sweep |
          | Guard role sisi klien (tanpa penegakan sisi server) | 75% | leads/ + uji penegakan server |
          | Nama paket dependency confusion | 70% | leads/ + verifikasi paket tidak ada di registry |
          | Endpoint baru tidak di dokumen scope | 60% | leads/ + tambahkan ke attack surface |
          | URL staging/internal terekspos | 60% | leads/ + probe untuk auth berkurang |
          | Token JWT atau Bearer hardcoded | 85% | primitives/ — gunakan untuk impersonasi |
          | Sink DOM dapat dijangkau dari source URL (belum terkonfirmasi) | 70% | leads/ + muat xss/SKILL.md untuk konfirmasi |
          | DOM XSS terkonfirmasi (alert menyala) | 95% | findings/ + Discord — nilai chain dulu |
          | Handler postMessage: tanpa cek origin + sink DOM | 85% | primitives/ + muat xss/SKILL.md |
          | Pengirim postMessage: targetOrigin `'*'` + data sensitif | 70% | leads/ — periksa data apa yang dikirim |
          | Source prototype pollution dapat dijangkau dari URL | 75% | leads/ + cari gadget |
          | Prototype pollution + gadget XSS/privesc | 90% | primitives/ + Discord |
          | CSTI: `{{7*7}}` → 49 terkonfirmasi | 90% | primitives/ + muat xss/SKILL.md untuk payload |
          | JWT/token sensitif di localStorage | 70% | leads/ — menaikkan severity XSS apa pun di domain |
          | Open redirect JS via param URL | 65% | leads/ — hanya eskalasi jika chain ke ATO/phishing |
          
          ---
          
          ## False Positive Umum — Pemeriksaan Skeptis
          Sebelum eskalasi temuan JS apa pun, verifikasi:
          1. **Artefak minifikasi**: Apakah "API key" sebenarnya hash chunk webpack atau kode warna CSS?
          2. **Data contoh/uji**: Apakah endpoint ada dalam konteks `__tests__` atau `*.test.js` di source map?
          3. **Kode mati**: Apakah endpoint direferensikan tetapi tidak pernah dipanggil? Periksa apakah ada di blok `if (process.env.NODE_ENV === 'development')`.
          4. **Input terefleksi**: Apakah "secret" sebenarnya nilai yang dipasok pengguna yang dipantulkan kembali?
          5. **Hanya sisi klien**: Apakah guard rute sisi klien juga memiliki cek sisi server? Selalu verifikasi server menegakkan secara independen.
          
          ---
          
          ## Integrasi dengan Skill Lain
          - Setelah Fase 4 menghasilkan endpoint kandidat IDOR → muat `idor-sweep/SKILL.md`
          - Setelah Fase 4 menghasilkan endpoint admin → muat `privesc/SKILL.md`
          - Setelah Fase 4 menghasilkan query GraphQL → muat `graphql-recon/SKILL.md`
          - Setelah Fase 2 menghasilkan source code penuh → jalankan ulang auth-sweep menargetkan logika auth spesifik yang ditemukan
          - Setelah Fase 6a/6b menghasilkan jalur source → sink terkonfirmasi → muat `xss/SKILL.md` untuk payload dan chain
          - Setelah Fase 6c menghasilkan handler postMessage tanpa cek origin → muat `xss/SKILL.md` untuk eksploitasi DOM XSS via postMessage
          - Setelah Fase 6d menghasilkan prototype pollution + gadget → muat `xss/SKILL.md` atau `privesc/SKILL.md` tergantung tipe gadget
          - Setelah Fase 6e menghasilkan CSTI → muat `xss/SKILL.md` — payload CSTI berbeda per framework, lihat tabel konteks XSS skill
          - Hit dependency confusion → riset paket, coba pendaftaran, laporkan segera
          
          ---
          
          ## Teknik terbukti dari sesi 2026-04 / 2026-05 (desjardins, airfrance, channable, doku)
          
          Ini adalah POLA yang membayar (setiap baris menunjuk ke finding/lead yang memvalidasinya).
          
          ### Sapuan source-map — teknik hasil tertinggi tunggal
          
          **Selalu uji subdomain saudara secara paralel.** Ketika satu SPA `*.shopping.airfrance.com` memiliki sourcemap publik, semua 4 subdomain saudara memiliki miliknya sendiri — pipeline build yang sama. Sama pada `*.disnat.com` (accountopening EN + ouverturedecompte FR), dan pada pasangan desjardins `payment.lifeinsurance` / `detailcontratvieparticulier.assurancevie`.
          
          ```bash
          # Multi-host parallel probe — N×.map URLs in parallel via xargs
          for h in shopping.airfrance.com care.shopping.airfrance.com retailer.shopping.airfrance.com saf.shopping.airfrance.com; do
            curl -sk "https://${h}/" | grep -oE 'src="[^"]*\.js[^"]*"' | sed 's/src="//;s/"//' | while read js; do
            map="${js}.map"
            code=$(curl -sk -o "_tmp/${h}-$(basename $js).map" -w "%{http_code} %{size_download}" "https://${h}${map}")
            echo "${h}${map} → ${code}"
            done
            done
            ```
            
            Untuk sourcemap 5+MB (disnat-main 9.8MB), parsing node dengan `require()` akan OOM secara default:
            ```bash
            node --max-old-space-size=4096 _tmp/extract-maps.js   # always pass flag for >2MB maps
            ```
            
            **Apa yang di-grep dari source yang diekstrak PERTAMA** (diperingkat berdasarkan kepadatan sinyal, dipelajari dari desjardins r1):
            1. file `*.enum.ts` — enum endpoint (mis. `api-endpoints.enum.ts` mengungkap 36 pasangan endpoint External/Internal pada disnat ODC)
            2. `permissions.ts` / `roles.ts` — tabel permission yang dapat Anda diff terhadap penegakan server (omniscient: bundle mendeklarasikan perm `setting.getAll`; server tidak menegakkannya)
            3. `BaseClient.ts` / `api-client.ts` — token Bearer hardcoded yang digunakan sebagai auth statis (airfrance shopping: `Authorization: Bearer [REDACTED]` terkonfirmasi via sourcemap)
            4. `SessionService.ts` / `auth.service.ts` — penanganan JWT, penyimpanan, logika refresh
            5. Route guard (Empowerment, Habile, Gpnet pada airfrance) — mengonfirmasi rute khusus staff yang ada di sisi server
            
            ### Diff tabel permission-vs-penegakan-server
            
            Setelah Anda memiliki source map, bandingkan apa yang tabel permission bundle KATAKAN diperlukan vs apa yang server sebenarnya tegakkan tanpa auth.
            
            Pola:
            ```bash
            # 1. Extract permission map from bundle source (look for objects with .getAll/.update/.delete keys)
            grep -hE '"[a-z]+\.(getAll|get|update|delete|new|create)"' targets/[t]/cache/js/sourcemaps/extracted/ | sort -u
            # 2. Probe each /<verb>/<id> endpoint unauth
            # 3. If most return 401 EXCEPT one specific slug → that's the misconfig (omniscient setting/get-all pattern)
            ```
            
            Nilai diagnostiknya: **jika 14 slug saudara semuanya 401 dengan benar dan 1 mengembalikan 200, itu bug registrasi auth-middleware satu-rute, BUKAN masalah default-allow sistemik**. Triager menerima framing ini sebagai P4 firm.
            
            ### Pasangan endpoint External/Internal → hipotesis downgrade prefix path
            
            Ketika enum.ts mengungkap pasangan konstanta seperti:
            ```typescript
            ExternalSaveForm = 'api/save'
          InternalSaveForm = 'api/internal/save'
          ExternalRecover = 'api/recover'
          InternalRecover = 'api/internal/recover'
          // ... 16 more pairs
          ```
          Hipotesis yang SELALU layak diuji: **dengan sesi klien External yang valid, dapatkah path dibalik ke `/api/internal/...` untuk memicu perilaku handler yang dielevasi role?** Lapisan edge (Akamai) biasanya menolak `/api/internal/*` tanpa auth dengan 301; ini membuktikan penegakan di edge tetapi tidak mengatakan apa pun tentang kepercayaan server origin diberikan cookie sesi yang valid. Kelas P2 jika terkonfirmasi.
          
          ### Penemuan chunk lazy-loaded (chunk tingkat rute tidak di bundle utama)
          
          Ronde 4 desjardins: chunk lazy omniscient `omni-767.<hash>.js` berisi primitive JWT-di-URL (`window.open("/file/show/"+uuid+"?jwt="+localStorage.getItem("access_token"))`) yang TIDAK terlihat di main.js karena hanya dimuat ketika rute file-show dinavigasi.
          
          ```bash
          # Webpack chunk references inside the main bundle:
          grep -hEoi '"[a-zA-Z0-9_/-]+\.[a-f0-9]{8,16}\.(chunk\.)?js"' targets/[t]/cache/js/*-main.js | sort -u
          grep -hEoi 'import\(["'"'"'][^)]+\.js[^)]*["'"'"']\)' targets/[t]/cache/js/*-main.js | sort -u
          grep -hEoi 'loadChildren[^,}]{1,80}' targets/[t]/cache/js/*-main.js | sort -u
          # Then download each from the same dist path as parent bundle.
          ```
          
          TERUTAMA periksa chunk yang dinamai setelah rute admin: `admin.module.js`, `internal-*.chunk.js`, `caisse.*.js`, `staff.*.js`, `manage-*.js` — ini berisi endpoint yang tidak terlihat di main.
          
          ### Panen CSP `connect-src` untuk penemuan host in-scope
          
          Header CSP menamai host backend yang dihubungi SPA. Diff terhadap inventaris scope Anda.
          
          ```bash
          for h in [list of covered hosts]; do
            curl -sk -m 8 -I "https://${h}/" | grep -iE "content-security-policy"
            done | grep -hEoi "[a-z0-9][a-z0-9.-]*\.(target-tld)\.[a-z]+" | sort -u
            ```
            
            Berguna ketika CSP menamai host API internal atau host staging vendor yang tidak ada di record CT (omniscient ronde 5: `dev.omniscient.aws.penega.com` bocor via config API, bukan CSP — tetapi tekniknya menggeneralisasi).
            
            ### Ekstraksi manifest mobile (`.well-known/assetlinks.json` + `apple-app-site-association`)
            
            Aplikasi mobile menerbitkan pola path + bundle ID / TeamID. Sering mengungkap:
            - Skema URL kustom (target open-redirect)
            - Pola path yang ditangani aplikasi mobile (berbeda dari SPA web)
            - TeamID / fingerprint sertifikat SHA256 (untuk pivot mobile-RE)
            
            ```bash
            for h in [primary hosts]; do
              for p in /.well-known/assetlinks.json /.well-known/apple-app-site-association /apple-app-site-association; do
                curl -sk -m 5 "https://${h}${p}" -o "_tmp/well-known-${h}$(echo $p | tr '/' '_').json"
                done
                done
                ```
                
                ### Brute slug CDN PaaS (`/paas/<system>/<component>/<version>/`)
                
                Ketika Anda menemukan path PaaS bergaya CDN (mis. `static.mouv.desjardins.com/paas/accesdc-securite-org/authentification-presentation/1.0.7/`), setiap varian slug adalah permukaan aplikasi terpisah yang potensial. Versi lama yang basi (1.0.1–1.0.6) biasanya dibiarkan dapat dijangkau — **wilayah kandidat regresi** (bundle lama memiliki bug, baru diperbaiki; muat bundle lama via URL absolut).
                
                ### Ekstraksi source service worker
                
                ```bash
                for h in [SPA hosts]; do
                  for sw in /service-worker.js /sw.js /firebase-messaging-sw.js /workbox-sw.js /precache-manifest.js; do
                    curl -sk -m 5 "https://${h}${sw}" -o "_tmp/sw-${h}-$(basename $sw)"
                    done
                    done
                    ```
                    
                    Source SW sering mengekspos config Firebase (apiKey/projectId/databaseURL/storageBucket) yang terpisah dari bundle utama. Uji masing-masing: RTDB `https://<projectId>.firebaseio.com/.json`, Firestore `https://firestore.googleapis.com/v1/projects/<projectId>/databases/(default)/documents`. Bahkan proyek yang "dinonaktifkan" kadang memiliki aturan yatim.
                    
                    ### Token Hygraph / CMS di meta HTML
                    
                    Pola dari channable: `<meta name="frontend/config/environment" content="<URL-encoded JSON>">` di HTML entry. Decode dan cari key `*_token`, `hygraph_*`, `cms_*` apa pun. Token Hygraph tanpa klaim `exp` bersifat abadi; periksa 1.337 mutation yang tersedia di `/v2/<projectId>/master`.
                    
                    ### Oracle 404-vs-400 untuk keketatan format pada endpoint lookup
                    
                    Ketika endpoint lookup menerima identifier yang divalidasi server (UUID, kode alfanumerik, nomor akun), probe dengan mutasi format yang disengaja dan amati variasi response:
                    - **Status sama, body berbeda** → server mengembalikan error kalengan tetapi memproses secara berbeda
                    - **Status berbeda (400 vs 404)** → cek format di satu lapisan, cek keberadaan di lapisan lain → pembeda enumerasi
                    - Desjardins `noDemande` (alfanumerik 13 karakter): all-A dan all-Z mengembalikan 404; 13 karakter campuran charset mengembalikan 400. Pembedaan 404/400 ini sendiri adalah side-channel yang mengungkap validator sisi server lebih ketat daripada regex SPA.
                    
                    ### Penutupan ruang negatif sebagai output yang valid
                    
                    Setelah 6 ronde terhadap desjardins, SETIAP permukaan yang berdekatan (sapuan dotfile pada 15 host × 50 path, brute endpoint tersembunyi pada 5 host API Azure-dev, diff versi bundle PaaS pada 7 versi, JS service worker, panen CSP, manifest mobile) mengembalikan 0 temuan yang dapat ditindaklanjuti. Ini adalah **output frontend-analysis yang valid** — tulis ke file ronde dengan deklarasi kelelahan. Menyelamatkan sesi berikutnya dari menjalankan ulang probe yang sama.
                    
                    ### Framing forward-path pada akhir sesi
                    
                    Pola: "Forward path is X-blocked, not Y-blocked." Contoh:
                    - "Frontend-analysis exhausted; forward path is AUTHENTICATED-SESSION-DRIVEN" (desjardins r6)
                    - "Surface mapped; forward path is REAL-CUSTOMER-ARTIFACT-DRIVEN" (desjardins payment lifeinsurance — butuh noDemande nyata)
                    
                    Framing ini memberi tahu sesi berikutnya apa penghalang sebenarnya dan mencegah menjalankan ulang siklus enumerasi yang sama.
                    ```
