---
name: historical-recon
description: GUNAKAN SKILL INI di awal recon setiap target untuk menarik URL historis/pasif dari Wayback Machine, Common Crawl, OTX, URLScan, dan crawler live. Jalankan SEBELUM recon JS — memberi cluster endpoint tanpa fingerprinting aktif. MEMBUTUHKAN TOOL GO (gau / waybackurls) — API langsung Wayback CDX diblokir harness.
---

# Recon URL Historis & Pasif

## ⚠ Prasyarat — Urutan Resolusi Tool

**Jangan langsung melompat ke fallback.** Selalu ikuti urutan ini:

**1. Periksa Windows PATH:**
```bash
where gau waybackurls waymore katana hakrawler uro anew 2>&1
```

**2. Jika hilang, periksa PATH (sertakan `~/go/bin`):**
```bash
which gau waybackurls waymore katana hakrawler uro anew 2>/dev/null
```
Tool di PATH dapat digunakan — panggil langsung: `gau ...`, `waybackurls ...`, dll.

**3. Jika hilang, instal — jangan lewati ke fallback dulu:**
```bash
# Go tools (gau, waybackurls, katana, hakrawler, anew) — land in ~/go/bin
go install github.com/lc/gau/v2/cmd/gau@latest
go install github.com/tomnomnom/waybackurls@latest
go install github.com/projectdiscovery/katana/cmd/katana@latest
go install github.com/hakluke/hakrawler@latest
go install github.com/tomnomnom/anew@latest

# Python tools (waymore, uro)
python3 -m pip install --user waymore uro   # or: pipx install waymore && pipx install uro
```
Setelah instal, verifikasi: `which gau` (pastikan `~/go/bin` ada di PATH) — lalu lanjutkan.

**4. Hanya fallback ke ct-enum / crt.sh jika instal gagal** (mis. go tidak terinstal, pip tidak tersedia). Jangan mencoba ulang Wayback CDX langsung — diblokir harness.

Jika `go` hilang: `brew install go` (atau jalankan `bash setup-tools.sh` untuk seluruh toolchain), lalu jalankan ulang instal go. Hook `tools-precheck` melaporkan ketersediaan tool di awal sesi.

## Kapan Dijalankan
Jalankan sebelum recon JS. Pasif / low-noise.

## Pola Invokasi

Tool berjalan native di macOS. `$CLAUDE_PROJECT_DIR` menunjuk ke root proyek hacking:

```bash
PROJECT="$CLAUDE_PROJECT_DIR"

# gau — output lands in the project cache
echo 'target.com' | gau --subs --threads 5 -o "${PROJECT}/targets/[target]/cache/historical/gau-raw.txt"

# waybackurls
echo 'target.com' | waybackurls > "${PROJECT}/targets/[target]/cache/historical/wayback-raw.txt"

# uro (dedup)
cat "${PROJECT}/targets/[target]/cache/historical/gau-raw.txt" | uro > "${PROJECT}/targets/[target]/cache/historical/gau-clean.txt"

# katana
katana -u https://target.com -d 3 -jc -o "${PROJECT}/targets/[target]/cache/historical/katana-raw.txt"
```

Variabel `WSL_PROJECT` adalah satu-satunya hal yang perlu diubah per-mesin. File output muncul di path proyek Windows biasa segera.

---

## Langkah 0 — Periksa Cache Dulu

```bash
ls cache/historical/ 2>/dev/null                   # Mac/Linux
Get-ChildItem cache\historical -ErrorAction SilentlyContinue  # Windows PS
```

Jika file ada dan berumur < 48j — **lewati langsung ke Langkah 5 (grep pada URL yang di-cache). Jangan ambil ulang.**

```bash
mkdir -p cache/historical cache/endpoints
```

---

## Langkah 0.5 — Triage TLD (lewati gau pada TLD zona mati)

**gau gagal total pada TLD tertentu** — terkonfirmasi empiris di beberapa target:
- `.nl` (Pathé, Nedap Healthcare, SDB Groep — semuanya mengembalikan 0 URL dari gau)
- (Tambahkan lainnya di sini saat ditemukan.)

**Aturan**: Jika domain utama dalam scope berakhiran TLD zona mati, **lewati Langkah 1 (gau)** sepenuhnya dan langsung ke Langkah 3 (URLScan), Langkah 4 (waymore), dan **Langkah 4.5 (crt.sh subdomain CT enum)** yang baru di bawah. Jangan buang dua tugas background per domain.

```bash
DOMAIN="target.com"   # set this once
TLD="${DOMAIN##*.}"
DEAD_GAU_TLDS="nl"    # extend as needed
case " $DEAD_GAU_TLDS " in *" $TLD "*) SKIP_GAU=1 ;; *) SKIP_GAU=0 ;; esac
echo "SKIP_GAU=$SKIP_GAU for $DOMAIN"
```

---

## Langkah 1 — gau (Sumber Tunggal Terbaik: 4 sumber sekaligus) — LEWATI JIKA SKIP_GAU=1

gau meng-query Wayback Machine, Common Crawl, OTX, dan URLScan dalam satu panggilan.

```bash
WSL_PROJECT="$CLAUDE_PROJECT_DIR"

# Native (if gau is on PATH — preferred)
[ "$SKIP_GAU" = "1" ] || echo "target.com" | gau --subs --threads 5 --o cache/historical/gau-raw.txt

# (native — gau on PATH)
[ "$SKIP_GAU" = "1" ] || bash -c "echo 'target.com' | gau --subs --threads 5 -o ${WSL_PROJECT}/targets/[target]/cache/historical/gau-raw.txt"

# Deduplicate and normalise (uro)
cat cache/historical/gau-raw.txt | uro > cache/historical/gau-clean.txt 2>/dev/null || \
bash -c "cat ${WSL_PROJECT}/targets/[target]/cache/historical/gau-raw.txt | uro > ${WSL_PROJECT}/targets/[target]/cache/historical/gau-clean.txt"

wc -l cache/historical/gau-raw.txt cache/historical/gau-clean.txt 2>/dev/null
```

---

## Langkah 2 — waybackurls (Wayback Machine langsung)

```bash
WSL_PROJECT="$CLAUDE_PROJECT_DIR"

# Native
echo "target.com" | waybackurls > cache/historical/wayback-raw.txt
echo "*.target.com" | waybackurls >> cache/historical/wayback-raw.txt

# (native)
bash -c "echo 'target.com' | waybackurls > ${WSL_PROJECT}/targets/[target]/cache/historical/wayback-raw.txt"
bash -c "echo '*.target.com' | waybackurls >> ${WSL_PROJECT}/targets/[target]/cache/historical/wayback-raw.txt"

# Deduplicate
cat cache/historical/wayback-raw.txt | sort -u > cache/historical/wayback-clean.txt
```

---

## Langkah 3 — URLScan.io API (menemukan URL dari passive browser scan)

```bash
# Mac / Linux (no API key needed for basic search)
curl -s "https://urlscan.io/api/v1/search/?q=domain:target.com&size=10000" \
| python3 -c "
import sys, json
data = json.load(sys.stdin)
for r in data.get('results', []):
  print(r['task']['url'])
  " > cache/historical/urlscan-raw.txt
  
  # Windows PowerShell
  $resp = Invoke-RestMethod "https://urlscan.io/api/v1/search/?q=domain:target.com&size=10000"
  $resp.results | ForEach-Object { $_.task.url } | Out-File cache\historical\urlscan-raw.txt
  ```
  
  ---
  
  ## Langkah 4 — waymore (Wayback + body response penuh)
  
  Gunakan waymore ketika Anda menginginkan konten response aktual (response API lama, data bocor):
  
  ```bash
  # Fetch URLs only (fast mode — no downloading responses)
  waymore -i target.com -mode U -oU cache/historical/waymore-urls.txt
  
  # Fetch URLs + responses for interesting paths (slow — use selectively)
  waymore -i target.com -mode R -oR cache/historical/waymore-responses/ \
  --filter-url "/(api|admin|config|backup|debug|export|internal)"
  ```
  
  ---
  
  ## Langkah 4.5 — crt.sh Subdomain CT-log Enum (wajib untuk target SaaS)
  
  Log Certificate Transparency memunculkan **subdomain per-tenant** yang tidak ditangkap sumber URL historis mana pun. Kritis untuk SaaS multi-tenant (mis. pada Nedap Healthcare ini memunculkan `kamino-staging`, `kamino-development`, `api-docs.ons.io`, `*.kamino.ons.io` — semuanya adalah attack surface sebenarnya).
  
  ```bash
  # Per-domain CT-log query — keep parsing tolerant
  for d in nedap-ons.nl ons.io; do
    curl -sk "https://crt.sh/?q=%25.$d&output=json" 2>/dev/null | py -c "
    import sys, json
    try:
    data = json.load(sys.stdin)
    for r in data:
      for n in r.get('name_value','').split('\n'):
        n = n.strip().lower().lstrip('*.')
        if n: print(n)
          except Exception:
          pass
          "
          done | sort -u > cache/historical/subdomains-crtsh.txt
          wc -l cache/historical/subdomains-crtsh.txt
          ```
          
          `crt.sh` terkena rate-limit dan intermiten — ulangi dengan jeda jika output kosong. Jika Anda butuh volume lebih tinggi, gunakan `chaos-client` (projectdiscovery) dengan API key gratis.
          
          ---
          
          ## Langkah 5 — Gabungkan dan Deduplikasi Semua Sumber
          
          ```bash
          # Mac / Linux — merge all into one master list
          cat cache/historical/gau-clean.txt \
          cache/historical/wayback-clean.txt \
          cache/historical/urlscan-raw.txt \
          cache/historical/waymore-urls.txt 2>/dev/null \
          | uro \
          | sort -u > cache/historical/all-urls.txt
          
          wc -l cache/historical/all-urls.txt
          echo "Unique URLs collected"
          
          # Windows PowerShell
          $files = @("cache\historical\gau-clean.txt","cache\historical\wayback-clean.txt",
                     "cache\historical\urlscan-raw.txt","cache\historical\waymore-urls.txt")
          $all = $files | Where-Object { Test-Path $_ } | ForEach-Object { Get-Content $_ }
          $all | Sort-Object -Unique | Out-File cache\historical\all-urls.txt
          ```
          
          ---
          
          ## Langkah 6 — Ekstrak Path Bernilai Tinggi
          
          Jalankan ini terhadap daftar URL gabungan. Setiap grep menargetkan kelas bug spesifik.
          
          ```bash
          # ── Auth / session endpoints ──
          rg -i "(login|logout|signin|signup|register|auth|oauth|token|session|sso|saml|reset|forgot|verify|confirm|2fa|mfa|otp)" \
          cache/historical/all-urls.txt > cache/historical/cluster-auth.txt
          
          # ── Admin / internal panels ──
          rg -i "(/admin|/superuser|/staff|/internal|/manage|/backoffice|/ops|/console|/dashboard)" \
          cache/historical/all-urls.txt > cache/historical/cluster-admin.txt
          
          # ── API endpoints ──
          rg -i "(/api/|/v[0-9]/|/v[0-9]\.[0-9]/|/rest/|/graphql|/rpc)" \
          cache/historical/all-urls.txt > cache/historical/cluster-api.txt
          
          # ── IDOR candidates (numeric / UUID IDs in path) ──
          rg -P "/(user|account|org|team|member|invoice|order|project|workspace)/[0-9a-f-]{4,}" \
          cache/historical/all-urls.txt > cache/historical/cluster-idor.txt
          
          # ── Backup / config / debug files ──
          rg -i "\.(bak|backup|old|orig|config|conf|env|sql|dump|gz|zip|tar|log|swp|tmp)(\?|$)" \
          cache/historical/all-urls.txt > cache/historical/cluster-files.txt
          
          # ── Export / download endpoints ──
          rg -i "(/export|/download|/report|/csv|/pdf|/dump|/backup)" \
          cache/historical/all-urls.txt > cache/historical/cluster-export.txt
          
          # ── Parameters carrying IDs (IDOR via query string) ──
          rg -P "[?&](user_id|userId|account_id|org_id|team_id|id|uid)=[0-9a-zA-Z-]+" \
          cache/historical/all-urls.txt > cache/historical/cluster-param-idor.txt
          
          # Summary counts
          for f in cache/historical/cluster-*.txt; do echo "$f: $(wc -l < $f)"; done
            ```
            
            ---
            
            ## Langkah 7 — Temukan Endpoint Deprecated / Dihapus
            
            Endpoint ini ada di data historis tetapi mungkin tidak lagi muncul di JS saat ini — sering kurang di-harden.
            
            ```bash
            # Extract path-only from historical URLs
            cat cache/historical/all-urls.txt \
            | python3 -c "
            from urllib.parse import urlparse
            import sys
            seen = set()
            for line in sys.stdin:
              p = urlparse(line.strip()).path
              if p and p not in seen:
                seen.add(p)
                print(p)
                " | sort -u > cache/historical/paths-only.txt
                
                # Compare against current endpoint clusters (if available)
                # Lines in historical but NOT in current JS = deprecated / forgotten
                comm -23 \
                <(sort cache/historical/paths-only.txt) \
                <(sort cache/endpoints/*-clusters.md 2>/dev/null | grep -oP '`/[^`]+`' | tr -d '`') \
                > cache/historical/paths-not-in-js.txt
                
                echo "Deprecated endpoints not in current JS:"
                wc -l cache/historical/paths-not-in-js.txt
                ```
                
                ---
                
                ## Langkah 8 — Live Crawl dengan Katana (Aktif — Butuh Auth)
                
                Jalankan setelah Anda memiliki session cookie/token valid. Katana menemukan endpoint yang terlewat oleh recon JS.
                
                ```bash
                # Unauthenticated crawl
                katana -u https://target.com -d 3 -jc -o cache/historical/katana-raw.txt
                
                # Authenticated crawl (pass your session cookie)
                katana -u https://target.com -d 3 -jc \
                -H "Cookie: session=YOUR_SESSION_COOKIE" \
                -o cache/historical/katana-auth.txt
                
                # Headless mode (renders JS, finds dynamically loaded paths)
                katana -u https://target.com -d 3 -jc -headless \
                -H "Cookie: session=YOUR_SESSION_COOKIE" \
                -o cache/historical/katana-headless.txt
                
                # Merge katana output into master list
                cat cache/historical/katana-*.txt | anew cache/historical/all-urls.txt
                ```
                
                ---
                
                ## Langkah 9 — Penemuan Parameter dari URL Historis
                
                URL historis mengekspos nama parameter yang digunakan target — masukkan ini ke fuzzing.
                
                ```bash
                # Extract all unique parameter names
                cat cache/historical/all-urls.txt \
                | python3 -c "
                from urllib.parse import urlparse, parse_qs
                import sys
                params = set()
                for line in sys.stdin:
                  q = parse_qs(urlparse(line.strip()).query)
                  params.update(q.keys())
                  for p in sorted(params):
                    print(p)
                    " > cache/historical/param-names.txt
                    
                    echo "Unique parameter names found: $(wc -l < cache/historical/param-names.txt)"
                    
                    # High-value params (IDOR / injection candidates)
                    rg -i "(id|uid|user|account|org|team|token|key|secret|hash|ref|redirect|url|next|return|callback)" \
                    cache/historical/param-names.txt
                    ```
                    
                    ---
                    
                    ## Langkah 10 — Filter Scope (Simpan Hanya Dalam Scope)
                    
                    Buang domain di luar scope sebelum menambahkan ke cluster endpoint.
                    
                    ```bash
                    # Replace with actual in-scope domains
                    DOMAINS="target.com app.target.com api.target.com"
                    
                    for domain in $DOMAINS; do
                      grep "$domain" cache/historical/all-urls.txt
                      done | sort -u > cache/historical/in-scope-urls.txt
                      
                      echo "In-scope URLs: $(wc -l < cache/historical/in-scope-urls.txt)"
                      ```
                      
                      ---
                      
                      ## Output — Perbarui Cluster Endpoint
                      
                      Setelah recon historis, gabungkan temuan ke file cluster utama:
                      
                      ```bash
                      # Append historical clusters to the main endpoint cluster file
                      cat cache/historical/cluster-auth.txt cache/historical/cluster-api.txt \
                      cache/historical/cluster-admin.txt cache/historical/cluster-idor.txt \
                      | anew cache/endpoints/[target]-clusters.md
                      
                      echo "Cluster update complete"
                      ```
                      
                      ---
                      
                      ## Tabel Triage Prioritas
                      
                      | File cluster | Isinya | Uji pertama |
                      |---|---|---|
                      | `cluster-admin.txt` | Panel admin, route internal | Uji akses unauth segera |
                      | `cluster-idor.txt` | ID numerik/UUID di path | IDOR sweep — tukar ID victim |
                      | `cluster-auth.txt` | Alur auth | Auth sweep — replay, race, OTP |
                      | `cluster-files.txt` | File backup/config | GET langsung — sering tanpa auth |
                      | `cluster-api.txt` | Endpoint API | Auth sweep + IDOR |
                      | `cluster-param-idor.txt` | Parameter ID query-string | IDOR via substitusi param |
                      | `paths-not-in-js.txt` | Endpoint deprecated | Akses unauth + pengecekan auth lebih lemah |
                      
                      ---
                      
                      ## Output Notes
                      
                      Tulis catatan satu baris setelah langkah ini:
                      ```
                      notes/recon-[date].md  →  "Historical: [N] URLs, [N] admin, [N] IDOR candidates, [N] deprecated"
                      ```
