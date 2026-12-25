---
name: attack-surface-expansion
description: GUNAKAN SKILL INI setiap kali penemuan endpoint yang digerakkan JS telah plateau — yaitu /hunt telah menghasilkan ≥5 hipotesis NEG pada endpoint hasil inventaris JS di target yang sama. Memperluas attack surface DI LUAR call-site SPA: bundle JS Wayback yang diarsipkan (endpoint lama yang sejak itu deprecated), file .well-known, analisis statis aplikasi mobile/desktop, ekstensi browser, koleksi docs/Postman/Swagger publik, analisis cookie, HTTP/2 + request-smuggling, WebSockets/SSE, kebocoran file backup/config, varian content-negotiation, enumerasi API-versioning, pengambilalihan aset cloud, kebocoran crash-reporter DSN, infra email (DMARC/SPF/DKIM), riwayat DNS, dan pengambilan source-map historis. Pivot wajib per gerbang kelelahan CLAUDE.md.
---

# Ekspansi attack-surface — di luar penemuan endpoint JS

## Mengapa skill ini ada
Recon call-site JS menemukan apa yang SPA beri tahu untuk ditemukan. Attack surface nyata mencakup semua yang SPA *tidak* tunjuk:
- Endpoint yang dihapus sejak deploy frontend terakhir tetapi masih hidup di backend (legacy / deprecated)
- Endpoint yang tidak pernah dipanggil SPA (admin, ops, debug, internal)
- Permukaan yang bukan HTTP-API sama sekali (mobile, extensions, websockets, SMTP)
- Permukaan yang tidak berada di hostname in-scope (aset cloud, integrasi pihak ketiga yang dikendalikan perusahaan)

Skill ini adalah **ekspansi catch-all** ketika loop recon → /hunt kanonis plateau.

## Kapan memuat
- /hunt telah plateau: ≥5 hipotesis NEG berturut-turut pada endpoint hasil inventaris JS di target yang sama.
- Recon → frontend-analysis → /hunt menghasilkan lead tetapi Anda ingin merantainya (butuh permukaan tersembunyi yang berdekatan).
- Target bounty besar di mana permukaan publik sudah sering diinjak — perlu menemukan apa yang dilewatkan hunter lain.

## Output
- `cache/expansion/[slug]-surface-[date].md` — tabel permukaan baru yang ditemukan, state-nya, dan sinyal awal apa pun.
- Satu baris progres per fase ke catatan akhir sesi.

---

## Fase 1 — Bundle JS Wayback Machine yang diarsipkan

Wayback Machine memiliki snapshot SPA dari berbulan-bulan/tahun lalu. Bundle lama mereferensikan endpoint yang sejak itu deprecated tetapi sering masih hidup di backend.

```bash
mkdir -p cache/expansion/wayback

# Wayback CDX API direct fetch is harness-blocked; use Wayback's `__wb` URL pattern via WebFetch
# Or use waymore (already in MISSING list — fallback below)

# Fallback: query archive.org's CDX via curl
curl -s "https://web.archive.org/cdx/search/cdx?url=<host>/static/*.js&output=json&limit=500" -o cache/expansion/wayback/cdx.json 2>&1
node -e "const d=require('./cache/expansion/wayback/cdx.json'); d.slice(1).forEach(r=>console.log(r[1],'|',r[2]))" | head -50

# Pull each archived JS that's not already in cache/js/
# Each Wayback URL: https://web.archive.org/web/<TIMESTAMP>id_/<original_url>
# id_ flag = no Wayback toolbar wrapper, raw bundle
```

**Apa yang di-grep di JS yang dipulihkan**: pola Fase 4 yang sama dengan `frontend-analysis/SKILL.md` — path, endpoint, secret — tetapi bandingkan terhadap bundle saat ini. Endpoint di JS terarsip tetapi tidak ada di saat ini = **rute deprecated yang masih hidup**. Ini kandidat hasil tertinggi karena memiliki auth lebih lemah daripada rute saat ini.

---

## Fase 2 — `.well-known/` dan file metadata root

Setiap situs memiliki daftar tetap path metadata — sebagian besar tidak pernah di-probe:

```bash
HOST="dashboard.example.com"
for p in /robots.txt /sitemap.xml /sitemap_index.xml /humans.txt /security.txt /ads.txt /app-ads.txt \
  /.well-known/security.txt /.well-known/openid-configuration /.well-known/oauth-authorization-server \
  /.well-known/assetlinks.json /.well-known/apple-app-site-association /.well-known/jwks.json \
  /.well-known/change-password [REDACTED] /.well-known/host-meta.json \
  /.well-known/openpgpkey /.well-known/dnt-policy.txt /.well-known/idn-policy.txt \
  /.well-known/dnt /.well-known/ai.txt /.well-known/llms.txt \
  /favicon.ico /crossdomain.xml /clientaccesspolicy.xml \
  /BingSiteAuth.xml /pinterest-* /google* /yandex* /facebook-domain-verification.txt; do
  code=$(curl -sk -o /dev/null -w "%{http_code} %{size_download}" "https://$HOST$p" --max-time 8)
  echo "$code  $p"
  done
  ```
  
  **Temuan bernilai tinggi:**
  - `/sitemap.xml` mencantumkan setiap rute publik — termasuk yang disembunyikan SPA
  - `/.well-known/openid-configuration` mengungkap endpoint OIDC, grant yang diizinkan, scope (sering menunjukkan `password` atau grant kustom yang dapat disalahgunakan penyerang)
  - `/.well-known/assetlinks.json` (Android) dan `/apple-app-site-association` (iOS) memetakan aplikasi mobile perusahaan — penunjuk langsung ke fase berikutnya
  - `/security.txt` mengungkap kontak untuk pengiriman VDP + kadang kunci PGP tim (informasional)
  
  ---
  
  ## Fase 3 — Analisis statis aplikasi mobile + desktop
  
  Jika `apple-app-site-association` atau `assetlinks.json` mengungkap aplikasi mobile, bundle aplikasi SEMUA endpoint API yang tertanam di file config — biasanya set endpoint jauh lebih kaya daripada SPA.
  
  **Android** (gratis, berjalan lokal):
  ```bash
  # Pull the APK from Google Play (use apkpure / aptoide mirror, NOT a paid service)
  # https://apkpure.com/<app-name>/<package> → "Download APK"
  
  # Tools:
  #   jadx         — decompile to readable Java/Kotlin (single binary, github.com/skylot/jadx)
  #   apktool      — repack/unpack resources (single jar)
  #   MobSF        — automated mobile security scan (Docker; nice-to-have)
  
  jadx -d _tmp/apk-decompiled <pulled.apk>
  grep -rnE 'https?://[a-zA-Z0-9.-]+\.<TARGET-DOMAIN>[^\"]*' _tmp/apk-decompiled/ | head -40   # endpoint list
  grep -rnE 'api[._-]?key|secret|token|client[._-]?id' _tmp/apk-decompiled/ -i | head -40     # bundled creds
  ```
  
  **iOS** (Mac diperlukan untuk dekripsi IPA — tunda jika Anda tidak di Mac):
  - Gunakan perangkat jailbroken + `frida-ios-dump` untuk mengekstrak IPA terdekripsi, atau tarik dari `https://armconverter.com/decryptedappstore/`
  - Class-dump untuk Objective-C, Hopper / Ghidra untuk analisis biner.
  
  **Aplikasi desktop (Electron)** — hasil sangat tinggi karena aplikasi Electron mengirim seluruh codebase frontend sebagai `app.asar`:
  ```bash
  npm i -g asar
  asar extract <App>.app/Contents/Resources/app.asar _tmp/electron-app/
  # Now grep the unpacked codebase like any Node project — full source, not minified
  ```
  
  ---
  
  ## Fase 4 — Review ekstensi browser
  
  Pola yang sama: ekstensi browser perusahaan mengungkap endpoint API + kadang kredensial tertanam.
  
  ```bash
  # Pull the .crx from Chrome Web Store mirror
  curl -L "https://clients2.google.com/service/update2/crx?response=redirect&prodversion=110&acceptformat=crx2,crx3&x=id%3D<EXT_ID>%26uc" -o _tmp/ext.crx
  unzip _tmp/ext.crx -d _tmp/extension/ 2>/dev/null
  grep -rnE '"(https?://|/api/)' _tmp/extension/ | head -50
  ```
  
  `permissions` dan `host_permissions` di `manifest.json` menunjukkan setiap host yang disentuh ekstensi — sering membocorkan layanan pihak ketiga + host internal.
  
  ---
  
  ## Fase 5 — Koleksi Postman / Swagger / GraphQL publik
  
  Banyak perusahaan menerbitkan koleksi API untuk meng-onboard developer. Ini adalah **ground truth** inventaris rute.
  
  ```bash
  # Search for public collections
  # Postman: https://www.postman.com/search?q=<COMPANY>&type=collection
  # SwaggerHub: https://app.swaggerhub.com/search?query=<COMPANY>
  # GitHub: gh search code "<COMPANY>" "openapi" OR "swagger"
  
  # Common in-repo paths (ketika source repo in-scope tersedia):
  find . -maxdepth 5 -iname '*postman*' -o -iname '*openapi*' -o -iname 'swagger.json' -o -iname 'swagger.yaml' -o -iname 'schema.graphql'
  
  # Try GraphQL introspection on every /graphql, /api/graphql, /query endpoint:
  curl -X POST "https://$HOST/graphql" -H "Content-Type: application/json" \
  -d '{"query":"{__schema{types{name fields{name args{name type{name}}}}}}"}' --max-time 10
  ```
  
  Introspeksi GraphQL saja sering mengungkap 10× rute yang ditunjukkan inventaris REST.
  
  ---
  
  ## Fase 6 — Analisis forensik cookie + CSP
  
  ```bash
  # Capture every Set-Cookie + CSP header from a normal browse
  curl -skI "https://$HOST/" -A "Mozilla/5.0" | grep -iE '^(set-cookie|content-security-policy|strict-transport-security|x-frame-options|x-permitted-cross-domain|x-content-type-options|cross-origin)'
  ```
  
  Cari:
  - Cookie dengan `Domain=.parent.tld` (kebocoran scope cookie — subdomain anak dapat membaca/menulis)
  - Cookie dengan `SameSite=None` tanpa flag `Secure`
  - Prefix `__Host-` / `__Secure-` hilang pada cookie sesi
  - `connect-src` CSP mencantumkan setiap host yang diajak bicara SPA → **peta attack surface same-origin / cross-origin**
  - `script-src` CSP dengan `'unsafe-eval'` atau wildcard → gadget DOM XSS berfungsi
  - `frame-src` CSP menyertakan host ramah penyerang (iframe pihak ketiga, serangan postMessage lintas frame)
  
  ---
  
  ## Fase 7 — Enumerasi file backup + config pada host in-scope
  
  ```bash
  HOST="example.com"
  for p in /.git/HEAD /.git/config /.svn/entries /.hg/store \
    /.env /.env.local /.env.production /.env.development /env.local \
    /web.config /.htaccess /.htpasswd \
    /backup.sql /backup.tar /backup.zip /db.sql /database.sql /dump.sql \
    /config.json /config.yaml /config.yml /settings.json \
    /docker-compose.yml /docker-compose.yaml /Dockerfile \
    /package.json /yarn.lock /composer.json /Gemfile /Gemfile.lock /go.sum /go.mod \
    /WEB-INF/web.xml /WEB-INF/applicationContext.xml \
    /server-status /server-info /phpinfo.php /info.php \
    /aws-credentials /id_rsa /id_dsa /authorized_keys \
    /.DS_Store /Thumbs.db /desktop.ini \
    /.well-known/traffic-advice ; do
    code=$(curl -sk -o /dev/null -w "%{http_code} %{size_download}" "https://$HOST$p" --max-time 8)
    [ "$code" != "000 0" ] && [ "${code%% *}" -lt 400 ] && echo "$code  $p"
    done
    ```
    
    `/.git/HEAD` mengembalikan 200 = **riwayat git penuh dapat diunduh** via tool gaya dirsearch (`git-dumper`).
    
    ---
    
    ## Fase 8 — Varian content-negotiation + method-override
    
    ```bash
    # Same endpoint, different Accept header — JSON vs XML can hit different parsers
    for accept in 'application/json' 'application/xml' 'text/xml' 'application/yaml' 'application/x-www-form-urlencoded' 'application/msgpack' 'application/cbor'; do
      curl -sk -X GET "https://$HOST/api/users/whoami" -H "Accept: $accept" --max-time 6 -w "\n[$accept] HTTP=%{http_code} size=%{size_download}\n"
      done
      
      # Method-override headers (bypass auth-on-write middleware that only checks the actual verb)
      for hdr in 'X-HTTP-Method-Override: PUT' 'X-Method-Override: PUT' 'X-HTTP-Method: PUT'; do
        curl -sk -X POST "https://$HOST/api/some-endpoint" -H "$hdr" -H "Content-Type: application/json" -d '{}' -w "\n[$hdr] HTTP=%{http_code}\n"
        done
        
        # Verb tunneling via _method body param (Rails / Laravel idiom)
        curl -sk -X POST "https://$HOST/api/some-endpoint" -d '_method=PUT&...' -w "\nHTTP=%{http_code}\n"
        
        # Trailing-slash + double-slash + URL-encode variants
        for path in '/api/users//whoami' '/api//users/whoami' '/api/users/whoami/' '/api/users/whoami%20' '/api/users/whoami..' '/api/users/whoami;a=b'; do
          curl -sk -o /dev/null -w "%{http_code}  $path\n" "https://$HOST$path"
          done
          ```
          
          Setiap perbedaan baris vs request kanonis adalah petunjuk.
          
          ---
          
          ## Fase 9 — HTTP/2 + request-smuggling
          
          ```bash
          # Curl with HTTP/2 explicit
          curl --http2-prior-knowledge -sk "https://$HOST/" --max-time 8
          
          # Smuggling probes need a tool (Burp Repeater is best); fallback CLI tool: smuggler.py from defparam/smuggler
          # pip install — but skip if not Burp-available. This phase is depth-of-edge-stack inspection.
          ```
          
          Jika target in-scope di depan Cloudflare → nginx → backend (kami mengidentifikasi ini pada Tyk) — request smuggling antar lapisan ADALAH vektor serangan terdokumentasi.
          
          ---
          
          ## Fase 10 — WebSockets + SSE
          
          ```bash
          # Find WS endpoints in JS:
          grep -rnE 'new WebSocket|WebSocket\(|ws://|wss://' cache/js-beautified/ | head -20
          grep -rnE 'EventSource\(|text/event-stream' cache/js-beautified/ | head -20
          
          # Probe with curl:
          curl -sk -i -N -H "Connection: Upgrade" -H "Upgrade: websocket" -H "Sec-WebSocket-Key: x" -H "Sec-WebSocket-Version: 13" "https://$HOST/api/ws" --max-time 5
          ```
          
          Auth WebSocket sering lebih lemah daripada auth HTTP pada origin yang sama — auth terjadi sekali saat connect, tanpa cek per-pesan. Langganan lintas-tenant via manipulasi parameter umum terjadi.
          
          ---
          
          ## Fase 11 — Perburuan pengambilalihan aset cloud
          
          Nama perusahaan + suffix bucket yang jelas:
          
          ```bash
          SLUG="example"
          for region in us-east-1 us-west-2 eu-west-1 eu-central-1 ap-southeast-1; do
            for suffix in '' '-prod' '-staging' '-dev' '-uploads' '-public' '-private' '-cdn' '-assets' '-backups' '-data' '-logs'; do
              for bucket in "$SLUG$suffix" "$SLUG.$suffix"; do
                code=$(curl -sk -o /dev/null -w "%{http_code}" "https://$bucket.s3.$region.amazonaws.com/" --max-time 5)
                [ "$code" != "404" ] && [ "$code" != "000" ] && echo "$code  s3://$bucket  region=$region"
                done
                done
                done
                
                # Azure Blob + GCP buckets
                for suffix in '' '-prod' '-staging' '-uploads' '-cdn'; do
                  curl -sk -o /dev/null -w "%{http_code}  $SLUG$suffix.blob.core.windows.net\n" "https://$SLUG$suffix.blob.core.windows.net/" --max-time 5
                  curl -sk -o /dev/null -w "%{http_code}  $SLUG$suffix.storage.googleapis.com\n" "https://$SLUG$suffix.storage.googleapis.com/" --max-time 5
                  done
                  ```
                  
                  ---
                  
                  ## Fase 12 — Kebocoran crash-reporter + telemetry DSN
                  
                  Bundle JS sering men-hardcode DSN Sentry / Bugsnag / DataDog. DSN adalah **URL ingest publik** — tetapi project ID + key di dalamnya kadang memungkinkan Anda membaca laporan crash (`/api/projects/{org}/{project}/events/` Sentry) jika proyek mereka publik.
                  
                  ```bash
                  grep -rnE 'sentry\.io.*://[a-f0-9]+@|bugsnag\.com|browser-intake-datadoghq|amplitude\.com|segment\.com' cache/js-beautified/ | head -20
                  
                  # Sentry DSN has shape: https://<key>@<org>.ingest.sentry.io/<project>
                  # If the org's project is left public (rare but seen), event browsing API works
                  ```
                  
                  ---
                  
                  ## Fase 13 — Infra email: DMARC / SPF / DKIM / spoofing
                  
                  ```bash
                  HOST="example.com"
                  nslookup -type=TXT "_dmarc.$HOST"
                  nslookup -type=TXT "$HOST" | grep -i spf
                  nslookup -type=TXT "default._domainkey.$HOST"
                  
                  # Common DKIM selectors to enumerate:
                  for sel in default google s1 s2 selector1 selector2 mail dkim k1 k2; do
                    out=$(nslookup -type=TXT "$sel._domainkey.$HOST" 2>&1 | grep -i 'k=rsa')
                    [ -n "$out" ] && echo "$sel: $out"
                    done
                    ```
                    
                    DMARC `p=reject` hilang + SPF terbuka + DKIM hilang = PoC spoofing email. Banyak program TIDAK membayar ini; periksa policy dulu. Berguna sebagai primitive berantai (email reset palsu → ATO).
                    
                    ---
                    
                    ## Fase 14 — Riwayat DNS + riwayat subdomain
                    
                    Resolusi DNS saat ini mungkin telah berubah. Resolusi lama menunjuk IP yang pernah digunakan perusahaan — kadang masih dapat ditunjuk.
                    
                    Sumber tier gratis:
                    - `crt.sh` (CT logs) — sudah ada di skill `ct-enum`
                    - `securitytrails.com` — riwayat DNS (berbayar untuk query besar; gratis hingga 50/bulan)
                    - `dnshistory.org` — lookup historis gratis
                    - `viewdns.info/iphistory/` — riwayat gratis cepat
                    - `Wayback CDX` — juga mengindeks record A seiring waktu (`?url=*.host&output=json` lalu filter)
                    
                    ```bash
                    # Free DNS history via dnshistory.org (HTML scrape)
                    curl -sk "https://dnshistory.org/historical-dns-records/a/$HOST" -o _tmp/dns-history.html
                    grep -oE '[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+' _tmp/dns-history.html | sort -u
                    ```
                    
                    ---
                    
                    ## Fase 15 — Enumerasi API-version (jika belum dilakukan di recon sebelumnya)
                    
                    ```bash
                    for v in v0 v1 v1.0 v1.1 v2 v2.0 v3 v4 v5 alpha beta legacy internal admin private; do
                      for prefix in /api /api/$v $v /rest /rest/$v; do
                        code=$(curl -sk -o /dev/null -w "%{http_code}" "https://$HOST$prefix/users/whoami" --max-time 6)
                        echo "$code  $prefix/users/whoami"
                        done
                        done
                        ```
                        
                        Versi API lama sering memiliki auth lebih lemah atau endpoint basi.
                        
                        ---
                        
                        ## Output: peta permukaan
                        
                        `cache/expansion/[slug]-surface-[date].md`:
                        
                        ```markdown
                        # Attack-surface expansion — [target] — [date]
                        
                        ## Phases run
                        | Phase | What ran | New surfaces found | Lead-eligible |
                        |-------|----------|--------------------|----------------|
                        | 1 Wayback JS | N archived bundles fetched | M deprecated endpoints | yes/no |
                        | 2 .well-known | N paths probed | which returned 200 | yes/no |
                        | ... | | | |
                        
                        ## New surfaces queued for /hunt
                        1. <e.g. "/v0/users/{id} returns 200 unauth — legacy endpoint missing the auth middleware">
                        2. ...
                        ```
                        
                        ## Aturan berhenti
                        - Batas 90 menit per sesi — fase 11–15 cenderung berisik, mudah terjebak rabbit-hole.
                        - Jika 0 permukaan baru setelah Fase 1–6 → target MEMANG terinventarisasi menyeluruh; pivot ke source review manual atau nyatakan permukaan habis.
                        - Jika suatu Fase menghasilkan permukaan yang TIDAK in-scope (mis. domain berbeda yang ditemukan via perburuan aset cloud yang tidak ada di allowlist program) — catat tetapi jangan probe.
                        
                        ## Integrasi dengan skill lain
                        - Setelah plateau /hunt (≥5 hipotesis NEG) → muat skill ini ATAU lakukan source review manual. Source-review menang ketika target memiliki source publik.
                        - Setelah skill ini menghasilkan ≥3 permukaan baru → unload, jalankan /hunt terhadapnya.
                        - Permukaan 11–14 (cloud-asset / DNS-history / email-infra) sering mengungkap **finding yang dapat dikirim terpisah** (S3 takeover, subdomain dangling, DMARC) — jangan gabungkan ke writeup sesi utama; kirim sebagai finding sendiri.
