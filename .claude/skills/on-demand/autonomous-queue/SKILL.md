---
name: browser-setup
description: Penyediaan browser sekali jalan untuk env anggota — instal Playwright (chromium + webkit) dan daftarkan server MCP browser. Jalankan sekali setelah bootstrapping jika pekerjaan yang bergantung pada browser (OAuth capture, auth flow, DOM/postMessage) tidak dapat menjalankan browser karena belum ada browser MCP yang dikonfigurasi.
---

# Penyiapan Browser

## Alasan
Skills rail menyertakan **metodologi** browser (foxhound + skill workflow) tetapi tidak menyertakan **engine** browser — Playwright adalah paket npm berat + server MCP, yang sengaja tidak didistribusikan oleh rail. Helper ini menyediakan engine tersebut agar env yang tidak memiliki browser MCP dapat melakukan OAuth capture, auth flow, DOM/postMessage, dan screenshot.

## Kapan
Jalankan **sekali per environment**, setelah `/sync-plumbing`, jika tool browser (`mcp__playwright__*` / `mcp__playwright-webkit__*`) tidak tersedia atau pekerjaan yang bergantung pada browser tidak dapat meluncurkan browser.

## Perintah
```bash
node .claude/tools/setup-browser.mjs
```
Jalankan dari root env (tempat `.mcp.json` berada). Perintah ini:
1. Menginstal engine **chromium + webkit** milik Playwright (`npx playwright install`).
2. Mendaftarkan dua server MCP portabel di `.mcp.json` lokal — `playwright` (chromium) dan `playwright-webkit` (webkit) — **tanpa mengganggu** server yang sudah ada (caido, mudhaxk_skills, …) atau entri browser apa pun yang telah Anda sesuaikan.

## Setelahnya
- **Mulai ulang Claude Code** agar server MCP baru dimuat, lalu setujui sekali.
- Tool browser menjadi tersedia: `mcp__playwright__*`, `mcp__playwright-webkit__*`.
- **Caido capture:** jika Anda menjalankan Caido di `127.0.0.1:8080`, tambahkan `"--proxy-server","http://127.0.0.1:8080"` ke args `playwright-webkit` agar trafiknya tertangkap; `playwright` (chromium) keluar langsung.

## Catatan
- **Lintas platform** (macOS/Linux/Windows) — murni Node + npx, tanpa path khusus OS.
- **Idempoten** — aman dijalankan ulang; tidak akan menimpa entri browser yang telah disesuaikan.
- **Google OAuth tetap di sisi Mac (Foxhound, atau playwright-chromium terisolasi milik Mac).** Browser headless di env anggota diblokir bot oleh Google — tangkap token tersebut di Mac (headed) dan serahkan ke sesi anggota. Di Mac, Foxhound adalah jalur end-to-end yang terbukti dan `playwright-chromium` terisolasi juga melewati tembok CDP Google (terverifikasi melewati langkah identifier). Semua hal lain (auth WebKit/Chromium, DOM, postMessage) berfungsi di sini.
- **Tangkap token, lalu tinggalkan browser** — aturan biasa masih berlaku: setelah Anda memegang session token, uji API secara langsung.

---

# Protokol Antrean Otonom

Loop walkaway sudah memiliki bentuk yang tepat (Pending / Residue / Exhausted / Blocked / Promoted + Surface Expansion Ladder + terminasi 3-siklus). Alasan loop ini macet dalam praktik adalah karena spec mengatakan "tambahkan temuan setiap sub-session" tetapi itu adalah bullet yang kabur — penemuan bersifat oportunistik. Skill ini mengganti "oportunistik" dengan "checklist wajib."

Lima protokol. Semuanya menyala pada setiap tick loop kecuali di tempat yang disebutkan.

> **⛔ HARD GATE — submission hanya boleh dilakukan manusia, dan ini mengesampingkan semua aturan otonomi di bawah.** Tidak ada protokol di sini (maupun `/walkaway`, `/hunt`) yang boleh **mengirimkan atau menyimpan laporan / balasan triage ke platform** — Bugcrowd, Intigriti, YesWeHack, Zerocopter, Apple, HackerOne, atau portal / email / form program mana pun. "Otonom" berarti tetap *berburu* tanpa bertanya; itu TIDAK PERNAH berarti *mengirim* tanpa bertanya. Ketika sebuah temuan mencapai `submission-ready`, loop: (1) memarkir draf di `reports/unsubmitted/`, (2) menyinkronkannya ke Console, (3) memicu ping Discord `-Type input` yang meminta persetujuan eksplisit operator, lalu (4) **berpindah ke item antrean berikutnya** — loop TIDAK mengirim, dan TIDAK berhenti menunggu. Operator mengirim secara manual, nanti. Mencapai P1/P2 bukan izin.

---

## Protokol 1 — Discovery Harvest (post-tick, WAJIB)

Setelah setiap sub-session walkaway, SEBELUM memperbarui walkaway-queue.md dan SEBELUM iterasi loop berikutnya, jalankan harvest. Harvest memindai apa yang baru saja terjadi untuk mencari feeder antrean baru.

**Input:** setiap request/response yang ditembakkan tick ini + setiap file notes yang ditulis tick ini + setiap file cache yang disentuh.

**Checklist 8-poin (jalankan berurutan, setiap item):**

1. **Referensi endpoint di body response** — setiap URL, path, route yang disebutkan di body 2xx/3xx/4xx mana pun. Belum ada di antrean → kandidat.
2. **Referensi JS bundle** — setiap `<script src=>`, dynamic import, URL chunk webpack. Belum dianalisis via frontend-analysis → kandidat.
3. **Pengungkapan tech / framework** — `X-Powered-By`, `Server`, stack error, route debug, banner versi. Masing-masing → hipotesis varian-CVE jika versi dapat diidentifikasi.
4. **String role / permission** — setiap nama role, scope, OAuth scope, tipe klaim JWT yang terlihat. Masing-masing → hipotesis privesc pada batas role tersebut.
5. **Kebocoran ID / username / email** — setiap UUID, integer ID, email, username yang muncul dalam konteks lintas-akun. Masing-masing → kandidat IDOR terhadap tipe ID tersebut.
6. **Keanehan header** — atribut `Set-Cookie`, host CSP `connect-src` (setiap host yang disebut = subsurface baru dalam scope), refleksi CORS, header `X-` kustom.
7. **Pola error** — framework yang dikenal + kelas yang dikenal (Spring SpEL, Rails ORM, Django pickle, Laravel debug, dll.) → hipotesis kelas-CVE.
8. **Promosi → feeder chain** — lihat Protokol 5.

**Penegakan minimum:** setiap tick harus menghasilkan **≥3 kandidat** ATAU menulis baris justifikasi di bawah `## Harvest log` di walkaway-queue.md yang menjelaskan mengapa tick ini menghasilkan 0 (mis., "semua 12 request mengembalikan 401 identik, lapisan edge seragam defensif — surface terkonfirmasi mati, tidak ada feeder untuk dipanen"). Nol kandidat tanpa justifikasi = pelanggaran protokol = jalankan ulang harvest.

**Pemrosesan per-kandidat:**
1. Skor realisme 0-3 (Protokol 2).
2. Skor kualitas 0-10 (rubrik hunt Step 0).
3. Jika realisme ≥2 DAN kualitas ≥4 → dorong ke Pending dengan `discovered-from: <hipotesis tick ini>` di entri.
4. Jika tidak, realisme <2 → catat ke `notes/discarded-unrealistic.md` dengan teks hipotesis, skor realisme, apa yang akan membuatnya realistis.
5. Jika tidak, kualitas <4 → catat ke `cache/techniques/<endpoint-slug>.md` dengan alasannya.

---

## Protokol 2 — Realism Gate (saat queue-add, WAJIB)

Sebelum hipotesis apa pun masuk Pending, nilai realisme interaksi pengguna:

| Skor | Definisi | Contoh |
|-------|------------|----------|
| **3** | Aksi attacker murni ATAU terpicu otomatis saat halaman dimuat | Panggilan API hanya butuh sesi attacker sendiri; XSS yang menyala saat dikunjungi; account takeover hanya via aksi sisi attacker |
| **2** | Satu klik pada tautan yang tampak wajar | Open redirect, CSRF GET, XSS klik-untuk-memicu, login-CSRF |
| **1** | Korban klik + satu aksi tambahan realistis di halaman yang tampak sah | Alur yang mirip phishing |
| **0** | Rantai korban multi-langkah, attacker butuh session token korban, korban membuka devtools, drag-drop, copy-paste payload attacker, menutup peringatan keamanan, atau "korban harus sudah login ke sesi attacker" | Self-XSS, PoC teoretis, rantai "attacker mencuri token lalu..." |

**Aturan (keras):**
- Hanya skor **≥2** yang masuk Pending.
- Skor 0-1 → `notes/discarded-unrealistic.md` dengan teks hipotesis + skor + apa yang akan membuatnya realistis.
- "Attacker butuh session token korban secara default" → skor 0 menurut definisi. Tanpa pengecualian. (Kecuali attacker dapat membocorkan token via primitif yang terkonfirmasi terpisah, dalam hal ini hipotesisnya adalah primitif kebocoran tersebut, BUKAN eksploit pasca-kebocoran.)
- "Korban harus menyelesaikan >2 aksi spesifik secara berurutan" → skor 0.
- "Korban harus menutup peringatan keamanan browser" → skor 0.
- "Korban harus menempel konten attacker" → skor 0.

Ini membunuh eksploit teoretis pada **waktu queue-gen**, bukan pada waktu penulisan temuan. Realism gate di /hunt Step 6.5 tetap menjadi pertahanan akhir sebelum findings/, tetapi sebagian besar penyaringan harus terjadi di sini agar siklus tidak habis untuk mengonfirmasi hipotesis yang akan ditolak platform.

---

## Protokol 3 — Time Budget (DIPAKSAKAN via Bash, bukan estimasi)

**Kritis: LLM tidak memiliki kesadaran wall-clock.** Setiap aksi terkait waktu dalam protokol ini HARUS didukung oleh panggilan Bash `date`. Memperkirakan waktu yang berlalu dari "jumlah pekerjaan yang dilakukan" atau jumlah tick dilarang — perkiraan tersebut adalah halusinasi dan telah menghasilkan overestimate 2.5× dalam praktik (sesi superhuman 2026-05-08: model mengklaim "2j 35m" saat sebenarnya 1j berlalu).

Jika `/walkaway` dipanggil dengan token `budget=Xh` di `$ARGUMENTS`:

### Semantik fresh vs extend (KRITIS — baca dulu)

Dua niat berbeda perlu penanganan eksplisit:

| Niat | Flag | Perilaku |
|--------|------|----------|
| **Sesi fresh (DEFAULT)** | tanpa flag tambahan | `start_epoch` baru, budget baru, counter tick baru. Antrean fresh: bawa hanya entri Pending dari `notes/REMAINING.md` jika ada (lalu hapus REMAINING.md). Semua state Exhausted/Blocked/Promoted sebelumnya dipertahankan (agar model tidak menguji ulang surface mati) tetapi waktu berlalu di-reset ke 0. Pengguna berkata "bekerja selama X jam" — bekerja selama X jam wall-clock fresh. |
| **Perpanjang sesi sebelumnya** | token `extend` di `$ARGUMENTS` | Pertahankan `start_epoch` sebelumnya. Tambahkan nilai `budget=Xh` baru ke `budget_seconds` yang ada. Pertahankan semua state antrean. Naikkan `tick` dari posisi sebelumnya. Gunakan ini ketika pengguna menemukan sesuatu di tengah investigasi dan ingin sesi yang sama terus berjalan lebih lama. |

Contoh:
- `/walkaway superhuman budget=2h` → FRESH 2j (jam di-reset ke 0, bekerja 2j)
- `/walkaway superhuman budget=2h extend` → PERPANJANG sesi sebelumnya sebesar 2j (kumulatif, mis. 12 mnt sebelumnya + 2j = budget 132 mnt)
- `/walkaway browserstack budget=4h` → FRESH 4j terlepas dari walkaway browserstack sebelumnya

Default HARUS FRESH. Ini sesuai niat pengguna ("Saya beri Anda 2 jam, gunakan 2 jam"). Ambiguitas historis dalam sesi superhuman 2026-05-08 — di mana setiap pemanggilan ulang diinterpretasikan sebagai kelanjutan — adalah bug-nya. Default sekarang fresh.

### Nama file kanonik — hanya SATU walkaway-queue.md per target

`targets/<target>/notes/walkaway-queue.md` adalah SATU-SATUNYA file antrean. Tidak ada varian berversi. Pola terlarang:
- `walkaway-queue-2026-05-09-r1.md`
- `walkaway-queue-iter3.md`
- `walkaway-queue.v2.md`

Jika file kanonik sudah ada saat INIT dan:
- **Mode fresh:** arsipkan file sebelumnya ke `notes/walkaway-queue-archive-<prior-start-iso>.md` (satu pemindahan, satu arsip bertimestamp), LALU tulis kanonik `walkaway-queue.md` yang fresh dengan frontmatter baru.
- **Mode extend:** buka file kanonik yang ada di tempat, perbarui frontmatter (naikkan budget_seconds, pertahankan start_epoch, naikkan tick), lanjutkan.

Aturan penamaan ini tidak bisa ditawar. Protokol tidak dapat melanjutkan dari varian berversi — ia secara spesifik membaca `walkaway-queue.md`.

### Tick pertama — tangkap waktu mulai

**Jalankan Bash persis seperti ini:**
```bash
date -u +%s    # epoch seconds for math
date -u +%Y-%m-%dT%H:%M:%SZ    # ISO for human reading
```

Gunakan epoch + ISO yang ditangkap. Tambahkan frontmatter YAML ke `targets/[target]/notes/walkaway-queue.md`:

```yaml
---
start_epoch: <epoch from `date -u +%s`>
start_iso: <ISO from `date -u +%Y-%m-%dT%H:%M:%SZ`>
budget_seconds: <X * 3600>
tick: 1
consecutive_zero_harvest_ticks: 0
last_tick_epoch: <same as start_epoch on first tick>
elapsed_seconds: 0
---
```

`start_epoch` adalah field yang menopang. ISO untuk manusia, epoch untuk matematika. Keduanya harus berasal dari panggilan Bash yang sama.

### Keep-awake (WAJIB saat sesi dibuka — tick parked/idle membuat host idle-sleep)

Saat memakai baterai, begitu sebuah tick park atau loop menganggur, macOS idle-sleep dalam ~1 menit setelah `caffeinate` otomatis 5-menit habis. **Sleep memutus socket API (Anda melihat "socket connection closed unexpectedly") dan menghentikan seluruh loop sampai mesin dibangunkan secara fisik — `ScheduleWakeup` adalah timer perangkat lunak dan TIDAK DAPAT membangunkan Mac yang tidur.** Jadi segera setelah menangkap waktu mulai, sapu marker basi lalu spawn SATU keep-awake sepanjang budget dengan watchdog pembersih-diri, secara idempoten:

```bash
# sweep any stale markers left by past sessions (dead PID = safe to clear)
for f in targets/*/notes/keepawake.pid; do
  [ -f "$f" ] || continue
  kill -0 "$(cat "$f" 2>/dev/null)" 2>/dev/null || rm -f "$f"
  done
  
  KA=targets/[target]/notes/keepawake.pid
  if ! { [ -f "$KA" ] && kill -0 "$(cat "$KA" 2>/dev/null)" 2>/dev/null; }; then
    nohup caffeinate -i -t <budget_seconds> >/dev/null 2>&1 &   # -i blocks idle sleep (works on battery); nohup so it outlives the tool call
    CAFF_PID=$!
    echo "$CAFF_PID" > "$KA"
    
    # auto-cleanup backstop: walk up to the real `claude` process, then kill
    # caffeinate + clear the marker the moment it exits (crash, closed terminal,
    # no formal stop) — cleanup no longer depends on the agent remembering.
    p=$$; CLAUDE_PID=""
    while [ -n "$p" ] && [ "$p" != "1" ]; do
      case "$(ps -o comm= -p "$p" 2>/dev/null)" in *claude*) CLAUDE_PID="$p"; break;; esac
      p=$(ps -o ppid= -p "$p" 2>/dev/null | tr -d ' ')
      done
      if [ -n "$CLAUDE_PID" ]; then
        ( while kill -0 "$CLAUDE_PID" 2>/dev/null; do sleep 15; done
        kill "$CAFF_PID" 2>/dev/null; rm -f "$KA" ) >/dev/null 2>&1 &
        disown 2>/dev/null
        fi
        fi
        ```
        
        - Aman dijalankan ulang: guard pidfile berarti resume/tick tambahan tidak pernah menumpuk caffeinate.
        - **Di hard stop / akhir sesi (jalur cepat):** tetap jalankan `kill "$(cat "$KA" 2>/dev/null)" 2>/dev/null; rm -f "$KA"` segera — jangan menunggu polling watchdog.
        - **Backstop otomatis:** watchdog membunuh caffeinate + membersihkan marker dalam ~15d setelah proses `claude` asli keluar melalui jalur APA PUN — crash, terminal ditutup, tidak ada stop eksplisit yang tercapai. Inilah yang sebenarnya mencegah marker basi menumpuk; pembersihan tidak lagi bergantung pada agent mencapai langkah hard-stop-nya sendiri.
        - **Saat memakai baterai dengan budget ≥ ~3j:** beri tahu pengguna SEKALI — baterai tidak bisa bertahan melebihi budget; rekomendasikan **AC + `sudo pmset -c disablesleep 1`** (kembalikan dengan `disablesleep 0`). `caffeinate` menghentikan *idle-sleep*, bukan baterai habis.
        
        ### Setiap tick berikutnya — urutan 4-langkah WAJIB (SEBELUM memilih entri berikutnya)
        
        **Langkah A: Tangkap waktu saat ini via Bash.** JANGAN memperkirakan. Jalankan:
        ```bash
        date -u +%s
        ```
        Simpan nilainya sebagai `current_epoch`. Jika Anda melewati langkah ini, protokol dilanggar dan klaim waktu berikutnya adalah halusinasi.
        
        **Langkah A2: Guardrail memori (jalankan setiap tick — murah, system-wide).** Perburuan panjang plus tab browser / sesi `claude` yang menumpuk dapat menghabiskan RAM dan swap-thrash ("out of memory"). macOS hanya memberi peringatan pada titik krisis — tangkap lebih awal:
        ```bash
        SWAP=$(sysctl -n vm.swapusage 2>/dev/null | grep -oE 'used = [0-9]+' | grep -oE '[0-9]+' | head -1); SWAP=${SWAP:-0}
        FREE=$(vm_stat 2>/dev/null | awk '/page size/{ps=$8}/Pages free/{gsub(/\./,"",$3);f=$3} END{printf "%d", f*ps/1048576}'); FREE=${FREE:-9999}
        if [ "$SWAP" -gt 5000 ] || [ "$FREE" -lt 1500 ]; then
          TOP=$(ps -Ao rss,comm -m 2>/dev/null | sed -n '2,4p' | awk '{printf "%s(%dM) ",$2,$1/1024}')
          echo "MEM-PRESSURE swap=${SWAP}M free=${FREE}M top=${TOP}"
          bash "$CLAUDE_PROJECT_DIR/send-discord.sh" -Type notification -Target [target] -Message "⚠ Memory pressure: swap ${SWAP}M, free ${FREE}M. Top: ${TOP}. Close heavy browser tabs / quit unused browser / drop a session." 2>/dev/null
          fi
          ```
          - Ambang disetel dari blowout 2026-06-15 (krisis adalah swap 10.8G / free 0.06G setelah tab browser bocor hingga ~2G); ini memberi peringatan jauh sebelum itu (swap > 5G **atau** free < 1.5G).
          - **Ketika menyala:** (1) tutup tab *yang Anda* buka yang berat/menganggur (higiene tab); (2) sudah memberi ping ke pengguna untuk membersihkan tab *mereka* / keluar dari browser / drop sesi. **JANGAN bunuh proses pengguna.**
          
          **Langkah B: Baca frontmatter dari walkaway-queue.md.** Ambil `start_epoch`, `budget_seconds`, `tick` saat ini, dan `consecutive_zero_harvest_ticks`.
          
          **Langkah C: Hitung dan perbarui.**
          - `elapsed_seconds = current_epoch - start_epoch`
          - `tick = previous_tick + 1`
          - `consecutive_zero_harvest_ticks` += 1 jika tick terakhir 0 harvest, jika tidak 0
          
          **Langkah D: Tulis frontmatter yang diperbarui kembali secara atomik (satu Edit pada walkaway-queue.md).** Frontmatter adalah sumber kebenaran — setiap klaim tentang waktu berlalu di mana pun di file mana pun (log antrean, catatan akhir sesi, ping Discord) HARUS dibaca dari frontmatter ini, tidak pernah dari memori atau intuisi.
          
          Setelah Langkah D, evaluasi budget:
          
          - **Jika `elapsed_seconds < budget_seconds`:** lanjutkan normal.
          - **Jika `elapsed_seconds >= budget_seconds`:**
          - Selesaikan sub-session yang sedang berjalan — JANGAN tinggalkan di tengah PoC, tengah membangun chain, atau tengah menulis temuan.
          - Tulis `targets/[target]/notes/REMAINING.md`:
          ```markdown
          # Remaining work — [target] — budget exhausted [date]
          
          Budget: <X>h | Elapsed: <actual>h | Ticks completed: <tick>
          
          ## Top-priority Pending (resume here)
          <list every Pending entry with quality + realism + discovered-from, sorted by quality desc>
          
          ## Residue (deserve a second different-angle attempt)
          <list every Residue entry with first-attempt summary>
          
          ## Blocked (waiting on user action)
          <list every Blocked entry with the exact ask>
          
          ## Untried Surface Expansion classes
          <list any expansion class that did NOT fire during this walkaway, in Tier-A → Tier-B order>
          
          ## To resume
          /walkaway [target] — next session reads this file, prepends Pending entries to queue, deletes this file.
          ```
          - Tulis catatan walkaway-end standar dengan "Why I stopped: budget exhausted (X hours, completed N ticks)".
          - Ping Discord `-Type session` dengan ringkasan satu baris + path REMAINING.md.
          - Berhenti.
          
          **Tanpa token `budget=`:** terminasi walkaway standar (antrean kosong + 3 siklus ekspansi 0). Bahkan tanpa budget, jalankan Langkah A-D setiap tick untuk pelaporan waktu akhir sesi yang akurat (`start_epoch` + `elapsed_seconds` masuk frontmatter terlepas dari itu).
          
          ### Aturan klaim waktu (di mana pun di file mana pun)
          
          Setiap klaim tentang waktu berlalu, jumlah tick, atau durasi sesi yang muncul di:
          - baris "Time elapsed" di `walkaway-queue.md`
          - bagian Time di `session-end-*.md`
          - baris "Time spent" di `walkaway-end-*.md`
          - ping Discord
          - output chat ke pengguna
          
          …HARUS bersumber dari nilai `elapsed_seconds` terbaru di frontmatter walkaway-queue.md, yang ditangkap oleh panggilan Bash `date -u +%s` yang fresh. Perkiraan berbasis memori atau "vibe" dilarang.
          
          **Di akhir sesi (budget habis ATAU antrean habis ATAU blocker keras):** sebelum menulis catatan akhir atau ping Discord apa pun, jalankan ulang Langkah A-D satu kali terakhir untuk menangkap elapsed_seconds akhir yang sebenarnya. Lalu baca frontmatter yang diperbarui untuk klaim akhir. Jika Anda melewati penangkapan akhir ini, klaim "time elapsed" Anda salah menurut definisi — Anda melaporkan nilai elapsed tick-N-1, bukan waktu akhir sesi yang sebenarnya.
          
          Format untuk klaim waktu (selalu gunakan `Xh Ym` yang diturunkan dari elapsed_seconds, tanpa pembulatan ke "sekitar"):
          ```
          Time elapsed: 1h 0m (3635 seconds) — sourced from walkaway-queue.md frontmatter at session-end.
          ```
          
          Jika versi sebelumnya dari protokol ini mengizinkan estimasi, instruksi tersebut digantikan. Sesi superhuman 2026-05-08 adalah kasus kegagalan kanonik: model menulis "~2j 35m" saat sebenarnya 1j, overestimate 2.5×. Jangan diulang.
          
          ### Budget = kontrak wall-clock (anti-terminasi-dini, WAJIB)
          
          Ketika `budget=Xh` diberikan, budget adalah **kontrak wall-clock**, bukan plafon. Pengguna membayar untuk X jam kerja. Loop berjalan sampai `elapsed_seconds >= budget_seconds`. Temuan adalah OUTPUT berkelanjutan selama sesi — temuan BUKAN kondisi terminasi.
          
          **Alasan terminasi yang valid (HANYA ini):**
          
          1. **`elapsed_seconds >= budget_seconds`** — waktu yang dikontrakkan telah terpakai. Ini adalah terminator utama.
          2. **Kegagalan environment katastrofik** — target benar-benar offline (setiap probe timeout 30+ menit), akun di-ban di tengah sesi, harness crash dan tidak dapat pulih. Dalam hal ini: kirim ping Discord `-Type input`, tulis state saat ini ke walkaway-queue.md, jeda loop. JANGAN diam-diam berhenti.
          3. **User explicit abort** — pengguna mengirim sinyal stop via intervensi interaktif atau Discord.
          4. **(Opt-in saja)** flag `stop-on-finding=PX` diberikan di `$ARGUMENTS`. Lihat "Stop-on-finding flag" di bawah.
          
          **DILARANG sebagai alasan terminasi** (ini adalah pengecualian di versi protokol sebelumnya; dihapus karena menyebabkan under-utilisasi budget sistematis):
          
          - ~~"Temuan P1 atau P2 ditulis + validator + triager mengonfirmasi"~~ — DIHAPUS. Menemukan P2 di jam ke-2 dari budget 4j TIDAK menutup kontrak. 2 jam tersisa bisa menghasilkan P2/P1 lain. Temuan adalah output, kontrak adalah waktu. Anchor: browserstack r2 2026-05-09 — model keluar pada 63.7% (2j 33m dari 4j) setelah P2 menyala. Keputusan yang salah. Seharusnya melanjutkan berburu 1j 27m lagi.
          - "Antrean kosong + saya rasa saya sudah mencakup semuanya" — dorong lebih banyak hipotesis, jalankan kelas ekspansi berikutnya.
          - "Tier-A selesai" setelah satu subagent — Tier-A memiliki beberapa skill, masing-masing butuh artefaknya sendiri (matriks Protokol 4).
          - "Exhaustion substantif" / "ROI rendah" / "diminishing returns" — frasa terlarang di catatan walkaway-end ketika budget belum terpakai. Masing-masing adalah bail yang didandani sebagai kelelahan.
          - Hard blocker (akun, CAPTCHA, IP-ban, dll.) — ini tidak menghentikan loop. Mereka memicu ping `-Type input` dan model BERPINDAH ke pekerjaan lain yang tidak terblokir di antrean. Loop berlanjut sampai waktu habis.
          
          ### Anti-rationalization gate (veto walkaway-end pra-budget)
          
          Mode kegagalan yang paling persisten adalah **menulis catatan walkaway-end saat elapsed < budget dan merasionalisasikannya sebagai prinsipil.** Ini telah menyala tiga kali di 2026-05 (browserstack r2 pada 63.7%, moon-active pada 40%, browserstack r4 pada 35% dengan framing "loop natural pause point"). Setiap kali model menggunakan "transparansi" untuk membuat pelanggaran terasa dapat diterima. Transparansi tentang pelanggaran tidak membuatnya bukan-pelanggaran.
          
          **Aturan keras:**
          
          > Selama `elapsed_seconds < 0.95 × budget_seconds` DAN tidak ada stop-on-finding flag yang menyala DAN tidak ada kegagalan env katastrofik DAN tidak ada user explicit abort yang diterima: menulis file mana pun di bawah ini adalah pelanggaran Protokol 3 itu sendiri, terlepas dari teks justifikasinya.
          >
          > - `notes/walkaway-end-*.md`
          > - `notes/session-end-*.md` (ketika dipicu oleh loop walkaway)
          > - `notes/REMAINING.md` (REMAINING.md hanya untuk budget benar-benar habis)
          > - Output chat apa pun yang berisi frasa "Walkaway ended" / "Loop natural pause point" / "session ended"
          
          Ambang 0.95 (bukan 1.0) mengakomodasi penyelesaian sub-session yang sedang berjalan per aturan finalisasi budget-habis. Di bawah 0.95 = ada budget bermakna tersisa dan loop harus berlanjut.
          
          **Frasa justifikasi-terminasi terlarang** (salah satu dari ini di output chat atau catatan sesi adalah flag pelanggaran):
          
          | Frasa | Kenapa dilarang |
          |--------|------------|
          | "Loop natural pause point" | Bail tersamar — tidak ada natural pause point dalam kontrak wall-clock |
          | "Queue genuinely exhausted" | Dorong lebih banyak hipotesis atau nyalakan kelas ekspansi lain — antrean tidak pernah benar-benar habis sebelum budget |
          | "All main probing surfaces tested" | "Main" adalah rasionalisasi — matriks memiliki 15 kelas ekspansi; periksa mana yang kurang artefak |
          | "Limited productive surface" | Productive surface adalah apa yang Anda buat; creativity mandate ada untuk ini |
          | "Realistic next-finding likelihood is very low" | Estimasi likelihood bukan kondisi terminasi; waktu adalah |
          | "Spirit vs letter of the protocol" | Letter ADALAH spirit-nya; jika letter terasa salah, Anda yang melenceng |
          | "Comprehensive coverage achieved" | Cakupan bukan kontraknya; waktu adalah |
          | "No marginal value" | Nilai marjinal mencoba lebih banyak hipotesis bukan nol — hanya lebih rendah dari jam puncak |
          | "Continuing produces zero marginal value" | Sama — nilai marjinal lebih rendah ≠ nol |
          | "I've covered enough" / "Enough has been tried" | "Enough" adalah intuisi model, bukan kontrak pengguna |
          | "Hard blocker" dipakai sebagai terminator sesi | Hard blocker MEMIVOT pekerjaan, tidak mengakhirinya |
          | "Per Protocol 3, [bail rationalization]" | Mengutip protokol sambil melanggarnya adalah yang terburuk |
          
          **Checklist pra-tulis (jalankan SEBELUM membuat file walkaway-end / session-end / REMAINING apa pun):**
          
          ```
          date -u +%s                           # current_epoch
          elapsed = current_epoch - start_epoch
          ratio = elapsed / budget_seconds
          
          IF ratio < 0.95:
          IF no stop-on-finding fired AND no catastrophic env failure AND no user abort:
          DO NOT WRITE THE FILE.
          Instead:
          1. Identify ONE expansion class from Protocol 4 matrix that lacks an artifact.
          (If all 13 have artifacts: pick the one whose artifact is shallowest.)
          2. Push 2-3 fresh hypotheses to Pending derived from that class.
          3. Run the next tick.
          The "I have nothing left to do" feeling is the signal to fire creativity mandate, not the signal to write a session-end note.
          ```
          
          **Jika Anda menemukan diri Anda sedang menyusun ringkasan session-end di chat saat ratio < 0.95**: teks draf itu sendiri adalah pelanggaran. Hapus draf, jalankan checklist pra-tulis, nyalakan kelas ekspansi berikutnya.
          
          **Rasionalisasi "pengguna bisa memutuskan" juga dilarang.** "Saya akan menulis catatan akhir dan membiarkan pengguna memutuskan apakah melanjutkan" mendelegasikan kontrak kembali ke pengguna. Pengguna sudah memberi Anda kontraknya (budget=Xh). Hormati itu. Memberi ping ke pengguna untuk panduan hanya tepat ketika terblokir pada blocker asli-Protokol-9 yang mencegah SEMUA pekerjaan lebih lanjut — bukan ketika model telah memutuskan "waktu tersisa memiliki productive surface terbatas".
          
          ### Pivot yang VALID ketika "antrean terasa kosong" (gunakan ini alih-alih bail)
          
          Jika Anda benar-benar merasa kehabisan ide pada ratio < 0.95, protokol MEWAJIBKAN salah satu dari ini alih-alih session-end:
          
          1. **Nyalakan ulang creativity mandate dengan taruhan LEBIH TINGGI** — alih-alih 5 sudut, hasilkan 10. Alih-alih "hacker terpintar di ruangan ini", bingkai sebagai "Anda dibayar $50k untuk P3 berikutnya yang Anda temukan di target ini." Dorong 3 kualitas tertinggi ke Pending.
          2. **Nyalakan kelas ekspansi yang PALING-TIDAK-DALAM-dijalankan.** Periksa matriks Protokol 4; pilih kelas yang artefaknya paling pendek atau paling dangkal. Jalankan ulang dengan scope lebih dalam.
          3. **Nyalakan siklus depth-first host BARU.** Jika dalam mode depth-first dan 6 fase host saat ini selesai, pilih host berikutnya dari master queue dan mulai Fase 1-nya.
          4. **Uji ulang hipotesis NEG sebelumnya dengan satu sudut berbeda.** NEG dari 2j lalu, dengan konteks baru (mis., JWT yang baru Anda pegang saat itu tidak ada), mungkin berbalik menjadi POS.
          5. **Probe surface sister-tenant / sister-host yang dulu di-drop sebagai OOS.** Periksa ulang brief program — kadang "OOS" salah baca.
          6. **Tarik primitif dari folder primitives/ target lain.** Aplikasi teknik lintas-target — apakah teknik X (berhasil di target Y) berlaku untuk target saat ini?
          7. **Spawn subagent untuk "apa yang akan Anda coba jika punya 30 menit lagi di target ini?"** dengan konteks penuh. Subagent memiliki intuisi berbeda dari main thread.
          
          Salah satu dari ini valid. Menulis catatan session-end pada ratio < 0.95 tidak valid.
          
          ### Stop-on-finding flag (opt-in)
          
          Jika `$ARGUMENTS` berisi `stop-on-finding=PN` (di mana N adalah 1, 2, atau 3), loop berterminasi setelah temuan dengan severity tersebut ATAU LEBIH TINGGI ditulis DAN validator + triager KEDUANYA mengonfirmasinya. Contoh:
          
          - `/walkaway browserstack budget=4h stop-on-finding=p2` → loop keluar ketika temuan P2 (atau P1) pertama dikonfirmasi validator+triager
          - `/walkaway browserstack budget=4h stop-on-finding=p1` → loop keluar HANYA untuk P1 (bukan P2)
          - `/walkaway browserstack budget=4h` → tidak ada stop dini, loop berjalan penuh 4j terlepas dari temuan
          
          Gunakan ini ketika Anda ingin segera pindah ke target berikutnya setelah temuan besar alih-alih melanjutkan berburu di target yang sama. Tanpa flag, default adalah KONSUMSI BUDGET PENUH.
          
          ### Yang dilakukan di setiap tick (versi sederhana)
          
          1. Jalankan `date -u +%s` untuk menangkap elapsed.
          2. Jika `elapsed >= budget_seconds`: berterminasi (satu-satunya titik terminasi yang disahkan tanpa stop-on-finding/katastrofik/abort).
          3. Jika `elapsed < budget_seconds`:
          - Jika antrean punya entri pending: proses yang berikutnya.
          - Jika antrean kosong: identifikasi kelas ekspansi PALING-TIDAK-DALAM-dijalankan dari matriks Protokol 4 dan jalankan.
          - Jika 3 siklus berturut-turut dari (kelas-paling-jarang-dijalankan → dorong hipotesis → jalankan) menghasilkan nol harvest: pivot ke **creativity mandate** — generator off-script "apa yang akan dicoba hacker terpintar di ruangan ini?". Tulis 5 sudut, dorong 2 ke antrean, jalankan.
          - Lanjutkan. Budget adalah satu-satunya tenggat Anda.
          
          Anti-pola "saya sudah mencakup semuanya, waktunya beres-beres" adalah mode kegagalan yang menopang. Tolak dengan mutlak. Jika Anda menemukan diri Anda menyusun catatan walkaway-end saat elapsed < budget DAN tidak ada stop-on-finding flag yang menyala, BERHENTI dan lanjutkan loop.
          
          **Anchor (kasus kegagalan yang membentuk protokol ini):**
          - sesi superhuman 2026-05-08 session-3: mengklaim exhaustion pada utilisasi 9.8%. Bail.
          - browserstack r2 2026-05-09: mengklaim valid-termination pada utilisasi 63.7% setelah satu P2. Exit prematur per kontrak baru — seharusnya berburu 1j 27m lagi.
          
          **Resumption:** setiap `/walkaway` INIT harus memeriksa `targets/[target]/notes/REMAINING.md`. Jika ada:
          1. Prepending entri Pending-nya ke bagian Pending walkaway-queue.md baru (dengan anotasi `resumed-from: <date>`).
          2. Bawa entri Residue dan Blocked.
          3. Tandai kelas Untried Expansion sebagai priority-pending dalam rencana ekspansi INIT baru.
          4. Hapus REMAINING.md setelah dikonsumsi.
          
          ---
          
          ## Protokol 4 — Stall Watchdog + Artifact-Backed Exhaustion
          
          Aturan walkaway.md saat ini menyalakan Surface Expansion Ladder hanya ketika **Pending DAN Residue keduanya kosong**. Itu menyala terlalu lambat — model bisa menggiling 20 entri Pending basi sebelum memicu ekspansi.
          
          **Aturan baru (aditif, bukan pengganti):**
          
          - Lacak `consecutive_zero_harvest_ticks` di frontmatter walkaway-queue.md.
          - Setelah setiap Discovery Harvest: jika 0 kandidat dihasilkan, naikkan. Jika ≥1, reset ke 0.
          - **Jika counter mencapai 3:** bahkan ketika Pending tidak kosong, nyalakan kelas Surface Expansion Ladder berikutnya yang belum dijalankan (matriks di bawah). Reset counter ke 0 setelah kelas ekspansi dijalankan.
          - Output kelas ekspansi mengalir kembali ke Discovery Harvest pada tick berikutnya — surface yang ditemukannya menjadi entri Pending secara alami.
          
          ### Matriks Artefak Kelas Ekspansi (setiap kelas "selesai" hanya ketika artefaknya ada)
          
          Sebuah kelas TIDAK "selesai" karena model memikirkannya. Sebuah kelas selesai ketika sebuah file di disk membuktikan itu dieksekusi. Catatan walkaway-end harus mengutip setiap artefak berdasarkan path. Tidak ada artefak = kelas belum dijalankan, terlepas dari klaim "covered" / "low ROI" / "skipped" apa pun di antrean.
          
          | Kelas ladder | Artefak wajib (harus ada di disk) |
          |--------------|----------------------------------------|
          | **source-code-review** | `notes/source-review-<repo-slug>-<date>.md` per repo dalam scope. Jika beberapa repo dalam scope, satu file per repo. Invokasi subagent dengan hasil grep. |
          | **attack-surface-expansion** | `notes/attack-surface-expansion-<date>.md` mencakup semua 15 fase (Wayback, .well-known, mobile/Electron RE, Postman, cookie+CSP forensics, backup/config-leak, content-negotiation/method-override, HTTP/2, WebSockets/SSE, cloud-asset takeover, crash-reporter DSN, email-infra DMARC/SPF/DKIM, DNS history, API-version enum, vendor-bundle JS grep). Setiap fase dicantumkan dengan dijalankan/dilewati + temuan. |
          | **web3 family** (recon/source-review/solana-security/dapp-security) | Jika komponen on-chain ATAU frontend wallet-connect terdeteksi: `notes/web3-recon-<date>.md` + `notes/web3-review-<date>.md` (EVM) atau `notes/solana-review-<date>.md` (Solana), dan/atau `notes/web3-dapp-review-<date>.md`. Jika tidak ada pemicu yang menyala: `notes/no-web3-scope.md` yang mengonfirmasi kedua pengecekan dilakukan. |
          | **cve-scan** | `targets/[target]/cve-records/[target].md` — fingerprint → konfirmasi versi → lookup NVD dijalankan, bahkan jika 0 CVE ditemukan. |
          | **cross-cutting tech/vendor fingerprint sweep** | `notes/tech-fingerprint-sweep-<date>.md` merekam pengecekan sinyal BaaS/gRPC/AI-MCP/WebSocket/SaaS-vendor dan hasilnya, bahkan ketika semua negatif. |
          | **dork** | `notes/dork-<date>.md` dengan minimal satu fase per Yandex/Google/Bing. |
          | **frontend-analysis (re-run)** | Satu file per host SPA dalam scope: `notes/frontend-<host>-<date>.md`. |
          | **ct-enum** | `notes/ct-enum-<date>.md` dengan percobaan rapiddns ATAU crt.sh. |
          | **subdomain-takeover** | `notes/subdomain-takeover-<date>.md` dengan semua CNAME diprobe. |
          | **github-leak-hunt** | `notes/github-leak-<date>.md` dengan minimal 5 query berbeda via `$GITHUB_TOKEN`. |
          | **historical-recon** | `notes/historical-recon-<date>.md` dengan fetch timestamp Wayback langsung pada minimal 3 URL bundle sebelumnya. |
          | **acquisitions-enrichment** | `notes/acquisitions-<date>.md` dengan daftar parent + acquired-co + enum subdomain per-co. |
          | **CSP harvest** | `notes/csp-harvest-<date>.md` dengan setiap CSP berbeda dari host dalam scope yang di-parse. |
          | **endpoint fuzzing** | `notes/fuzzing-<host>-<date>.md` dengan minimal satu sweep wordlist terhadap setiap host dalam scope. |
          | **custom recon** | `notes/custom-recon-<date>.md` dengan minimal 3 sudut off-script (DNS zone walking, reverse-IP, cert SAN crawl, peer-tech-stack chains, dll.) |
          
          ### Aturan friction-bail (CARA TERLARANG untuk melewati kelas)
          
          Ketika percobaan gagal karena alasan tool/kredensial/akses, model HARUS mencoba 3 alternatif sebelum menyatakan "blocked." Contoh alternatif yang dapat diterima:
          
          - **"Tidak ada API key Censys/Shodan"** → coba cert SAN crawling via WebFetch pada `crt.sh`, coba DNS history via snapshot `securitytrails.com`, coba direct-IP+Host-header fingerprinting pada setiap edge IP yang diketahui, coba reverse-DNS via `nslookup`.
          - **"curl tidak punya --http2"** → tulis skrip node menggunakan modul `http2` bawaan, ATAU uji smuggling di lapisan HTTP/1.1 (TE+CL desync masih bekerja di backend HTTP/1.1), ATAU gunakan `python3 -m h2.client` jika tersedia, ATAU jalankan request melalui sesi Replay Caido (HTTP/2 didukung native).
          - **"root web.archive.org diblokir"** → gunakan URL timestamp langsung `https://web.archive.org/web/20240101/https://target.com/file.js` (CLAUDE.md mengonfirmasi ini bekerja).
          - **"Postman public collections — ROI rendah"** → jalankan satu query search-engine untuk `site:postman.com target.com`. ~30 detik. Jika 0 hasil, catat dan lanjut. "ROI rendah" tanpa mencoba = tidak valid.
          - **"GitHub Code Search kena rate-limit"** → tunggu jendela rate-limit ATAU rotasi ke sudut query berbeda (org-name vs domain-name vs string internal yang diketahui).
          - **"Perlu menangkap / replay / memutasi trafik HTTP secara massal tetapi curl canggung"** → gunakan Caido (lebih disukai daripada curl per CLAUDE.md). Lihat "Caido sebagai alternatif kelas satu" di bawah.
          - **"Tidak ada akun uji / tidak ada akun korban / butuh autentikasi"** → Protokol 9 menyala. REGISTRASI akun secara otonom (`<role>@security.mudhaxkservices.com`, jalankan signup via curl/Caido, tangkap OTP via skill `email-inbox`). Pembuatan akun adalah kemampuan INTI — jangan pernah bail karena "tidak ada akun". Eskalasi ke pengguna hanya jika CAPTCHA keras / phone-KYC / gerbang closed-beta memblokir signup.
          
          ### Caido sebagai alternatif kelas satu (pekerjaan berat-HTTP)
          
          Untuk kelas ekspansi apa pun yang berat-HTTP — HTTP/2 smuggling, parameter pollution, mass-replay lintas endpoint, header-smuggling sweep, race-replay (10/20/50 paralel), differential probing lintas host, menangkap baseline untuk protokol replay-storage — Caido adalah tool yang tepat. Per skill `caido` (`Read .claude/skills/on-demand/caido/SKILL.md`), urutan prioritasnya: Caido MCP → Caido CLI → Caido GraphQL → curl. Fallback curl ada, tetapi model tidak boleh bail ke curl-first ketika Caido tersedia.
          
          **Protokol auto-start ketika Caido dibutuhkan tetapi mati:**
          
          1. **Cek status:** probe TCP cepat ke `127.0.0.1:8080`:
          ```bash
          nc -z -w1 127.0.0.1 8080 && echo UP || echo DOWN
          ```
          Mencetak `UP` jika Caido dapat dijangkau.
          
          2. **Jika mati, nyalakan:**
          ```bash
          bash "$CLAUDE_PROJECT_DIR/start-caido.sh"
          ```
          (`start-caido.sh` menemukan `caido-cli` di PATH atau di lokasi macOS umum dan menyalakannya dengan `--no-open`.)
          
          3. **Tunggu siap** (hingga 30 detik, polling setiap 3d — gunakan pola until-loop, jangan blok sleep):
          ```bash
          for i in $(seq 1 10); do nc -z -w1 127.0.0.1 8080 && { echo READY; break; } || sleep 3; done
            ```
            
            4. **Setelah siap:** gunakan tool MCP (`mcp__caido__caido_list_scopes`, `caido_send_request`, `caido_create_replay_entry`, `caido_list_requests`, dll.) — jangan pernah menempel request mentah di chat.
            
            5. **Jika Caido gagal start dalam 30d** (binary hilang, konflik port, dll.) → catat ke `notes/caido-start-failure-<date>.md` dengan mode kegagalannya, lalu fallback ke curl/node + ping pengguna via `-Type input` meminta Caido dinyalakan manual. JANGAN diam-diam lewati ke curl ketika Caido dibutuhkan.
            
            Precheck SessionStart melaporkan status Caido di awal sesi, tetapi **status berubah selama sesi**. Alur kerja apa pun yang membutuhkan Caido harus mengecek ulang via probe TCP pada saat dibutuhkan, bukan memercayai precheck.
            
            **Kapan TIDAK menggunakan Caido:** probe sekali-jalan sederhana, request GET recon pada endpoint publik, apa pun di mana berada di riwayat Caido akan mengotori proyek. Untuk semua hal lain (terutama apa pun yang menghasilkan temuan/lead/primitif), capture Caido wajib per CLAUDE.md agar screenshot PoC dapat direproduksi.
            
            Setelah 3 percobaan alternatif terdokumentasi:
            - Jika ketiganya juga gagal → tandai kelas `blocked-genuinely` dengan alasan satu baris yang mengutip setiap alternatif yang dicoba. Ini dihitung "selesai" hanya SETELAH 3 alternatif terdokumentasi.
            - Jika salah satu alternatif berhasil → jalankan kelasnya, hasilkan artefak.
            
            **Frasa yang BUKAN alasan skip yang dapat diterima:**
            - "ROI rendah" / "diminishing returns" / "sudah tercakup"
            - "Dilewati, harness-blocked" (tanpa mencoba alternatif)
            - "Tool hilang" (tanpa mencoba pengganti)
            - "Waktu lebih baik dihabiskan di tempat lain" (budget adalah waktunya)
            
            ### Prasyarat terminasi
            
            Walkaway dapat berterminasi HANYA ketika SEMUA dari:
            1. `elapsed_seconds >= 0.95 × budget_seconds` (anti-rationalization gate Protokol 3). Lantai 0.75 sebelumnya + carve-out "temuan P1/P2 mengecualikan" DIHAPUS — keduanya menghasilkan under-utilisasi budget sistematis (anchor: browserstack r2 63.7%, moon-active 40%, browserstack r4 35%). Di bawah 0.95 adalah pelanggaran Protokol 3 terlepas dari status temuan, status antrean, atau kelelahan yang dinilai sendiri.
            2. Setiap kelas ladder ekspansi memiliki artefak wajibnya di disk ATAU ditandai eksplisit `blocked-genuinely` dengan percobaan alternatif terdokumentasi
            3. 3 siklus ekspansi berturut-turut menambah nol entri (ini adalah kondisi PERLU tetapi TIDAK CUKUP — bahkan dengan 3 siklus nol, jika ratio < 0.95 model menyalakan daftar "Pivot yang VALID ketika antrean terasa kosong" dari Protokol 3 alih-alih berterminasi)
            4. Catatan walkaway-end mengutip setiap artefak berdasarkan path
            
            Jika kondisi 2 gagal (artefak hilang), model HARUS menjalankan kelas ekspansi yang hilang sebelum berterminasi — bahkan jika budget sudah terpakai. Kehabisan budget adalah plafon; cakupan artefak adalah lantai.
            
            **Satu-satunya pengecualian yang diizinkan untuk lantai 0.95:** flag stop-on-finding=PX diberikan DAN temuan dengan severity PX (atau lebih tinggi) ditulis + validator + triager mengonfirmasi. Dalam hal ini pengguna secara eksplisit memilih terminasi dini. Tanpa flag itu, tidak ada terminasi dini yang disahkan terlepas dari jumlah temuan.
            
            **Anchor: sesi superhuman 2026-05-08 session-3** menjalankan source-code-review pada SATU repo (Coda packs-sdk) dan menyatakan "Tier-A selesai." Matriks mewajibkan source-code-review per repo dalam scope (Tyk gateway + Tyk pump + Tyk identity broker + tyk-sync masing-masing butuh file sendiri). Meskipun hanya packs-sdk milik Coda yang open-source untuk Coda/Grammarly, 15 fase attack-surface-expansion tidak dijalankan penuh: HTTP/2 smuggling dilewati (curl --http2 hilang, tidak ada alternatif node dicoba), origin IP discovery dilewati (tidak ada Censys, tidak ada DNS history dicoba), Postman dilewati (tidak ada percobaan search-engine). Per matriks baru, ekspansi sesi itu tidak lengkap; terminasinya tidak valid.
            
            ---
            
            ## Protokol 5 — Auto-Chain-Queue (pada setiap promosi)
            
            Ketika sebuah sub-session mempromosikan hasil ke lead/primitive/finding (yaitu Protokol 1 langkah 8 menyala):
            
            1. Baca `targets/[target]/primitives/` — daftar setiap file primitif yang ada.
            2. Untuk setiap primitif yang ada, sintesis **hipotesis chain** yang memasangkan promosi baru dengan primitif tersebut. Kategori:
            - **Chain ATO** — apakah bug baru + primitif ini menghasilkan account takeover?
            - **Chain Privesc** — apakah kombonya melewati batas role?
            - **Chain Data exfil** — apakah kombonya mengekspos data yang tidak diekspos oleh keduanya sendiri-sendiri?
            - **Chain Financial** — apakah kombonya merusak invarian penanganan uang?
            3. Untuk setiap hipotesis chain, nilai realisme (Protokol 2) dan kualitas (rubrik Step 0).
            4. Dorong yang memenuhi syarat (realisme ≥2, kualitas ≥4) ke **Pending dengan priority = quality + 2** (chain mengalahkan hipotesis fresh secara default).
            5. Tandai entri ini `chain-hypothesis: true` agar diproses via `/chain-builder` di sesi fresh per aturan isolasi chain CLAUDE.md, bukan inline.
            
            **Alasan:** Spesialisasi Mudhaxk adalah chain (CLAUDE.md "60% waktu di sini" mencakup state corruption + privesc chain). Primitif standalone membayar 1×; chain membayar 5-20×. Tanpa protokol ini, walkaway keluar bersih setelah mempromosikan satu P3, meninggalkan N×(N-1)/2 kombinasi chain tak dicoba. Dengan protokol ini, setiap promosi secara otomatis menumbuhkan antrean menuju hasil severity tinggi yang sebenarnya diinginkan pengguna.
            
            ---
            
            ## Protokol 6 — Chain-First Mode (opt-in via `/walkaway chain-first`)
            
            Ketika `/walkaway` dipanggil dengan token `chain-first` di `$ARGUMENTS`, fase INIT berubah bentuk: hipotesis chain di-seed SEBELUM hipotesis Skill Rotation normal. Ini untuk target yang sudah memiliki ≥2 primitif terkonfirmasi — spesialisasi chain-first Mudhaxk membayar 5-20× per chain vs primitif standalone.
            
            **Urutan INIT di bawah chain-first:**
            
            1. Enumerasi setiap file di `targets/<target>/primitives/`. Sebut set ini `P`.
            2. Jika `|P| < 2`: chain-first adalah no-op (tidak ada pasangan yang mungkin). Cetak peringatan satu baris ke chat: `chain-first ineffective: only N primitives, need ≥2. Falling back to standard INIT.` Lalu lanjutkan dengan INIT normal.
            3. Jika `|P| ≥ 2`: sintesis hipotesis chain untuk setiap pasangan tak berurutan `(p_i, p_j)` di mana `i < j`. Total = `|P| × (|P|-1) / 2`.
            4. Untuk setiap pasangan, klasifikasikan ke satu atau lebih kategori chain (satu pasangan dapat menghasilkan beberapa hipotesis jika beberapa kategori berlaku):
            - **Chain ATO** — apakah kombonya menghasilkan account takeover? (mis., email-change-IDOR + reset-token-leak = ATO)
            - **Chain Privesc** — apakah kombonya melewati batas role? (mis., role-injection-on-invite + invite-acceptance-IDOR)
            - **Chain Data-exfil** — apakah kombonya mengekspos data yang tidak diekspos oleh keduanya sendiri-sendiri? (mis., user-ID-enum + IDOR-on-export)
            - **Chain Financial** — apakah kombonya merusak invarian penanganan uang? (mis., race-on-coupon + IDOR-on-cart)
            - **Chain State-corruption** — apakah kombonya menciptakan state yang tidak dapat dijangkau via UI? (mis., step-skip + force-confirm)
            5. Untuk setiap hipotesis chain: nilai realisme (Protokol 2) dan kualitas (rubrik hunt Step 0). Drop jika realisme < 2 ATAU kualitas < 4.
            6. Dorong hipotesis chain yang memenuhi syarat ke **Pending dengan `chain-hypothesis: true`** dan **priority = quality + 5** (chain-first memberi boost prioritas chain terkuat vs +2 dari Protokol 5).
            7. Tandai setiap entri di walkaway-queue.md dengan `mode: chain-first` dan `paired-primitives: [<file1>, <file2>]`.
            8. LALU lanjutkan dengan Skill Rotation normal (langkah 6 dari "Initial Queue Construction" di walkaway.md). Hipotesis rotasi masuk di bawah hipotesis chain dalam urutan prioritas.
            
            **Perilaku loop di bawah chain-first:**
            
            - Loop memproses hipotesis chain lebih dulu per urutan prioritas.
            - Setiap hipotesis chain diproses via `/chain-builder <pair-summary>` per aturan isolasi chain CLAUDE.md — setiap percobaan chain berjalan di sub-session fresh, BUKAN inline.
            - Hipotesis chain yang mempromosikan ke temuan menghasilkan entri Auto-Chain-Queue tambahan (Protokol 5) — chain melahirkan lebih banyak chain saat primitif baru muncul.
            - Perburuan primitif net-new (hipotesis skill rotation) ditunda sampai antrean chain diproses penuh.
            - Surface Expansion Ladder tetap menyala per Protokol 4 (Stall Watchdog) ketika harvest chain macet.
            
            **Kapan chain-first adalah pilihan yang tepat:**
            - Target memiliki ≥3 primitif — kombinasi chain tumbuh N×(N-1)/2 dengan cepat.
            - Sesi /walkaway terbaru mengonfirmasi primitif tetapi tidak mempromosikan ke temuan.
            - Tier reward target sangat mengutamakan P1/P2 (chain cenderung mendarat di P1/P2 via ATO/privesc).
            - Thread aktif di CLAUDE.md target menyebut "primitive ready for chain" atau "needs chain to upgrade severity."
            
            **Kapan chain-first salah:**
            - Target memiliki 0-1 primitif. Jumlah pasangan adalah 0; protokolnya no-op.
            - Attack surface net-new belum dipetakan (frontend-analysis belum lengkap). Bangun primitif dulu.
            - Program target mengecualikan chain (jarang, tetapi beberapa bahasa scope melakukannya — baca scope CLAUDE.md sebelum).
            
            **Output:** di akhir INIT chain-first, cetak ringkasan satu baris: `chain-first INIT: <P> primitives → <N> chain hypotheses generated → <Q> passed gates and entered Pending → <D> dropped (realism/quality)`.
            
            ---
            
            ## Protokol 7 — Integrasi Technique Library
            
            Library `.claude/techniques/` adalah basis pengetahuan target-agnostik berisi teknik bug-hunting terkonfirmasi. Library ini harus di-query saat INIT dan diperbarui saat promosi. Tanpa protokol ini library bersifat statis; dengannya, setiap walkaway baik **menggunakan** maupun **menumbuhkan** library secara otomatis.
            
            **Struktur library:** `.claude/techniques/INDEX.md` adalah titik masuk. File kelas-bug (`idor.md`, `privesc.md`, dll.) menyimpan entri per-teknik dengan format yang didefinisikan di `.claude/techniques/README.md`.
            
            ### 7a — Muat INIT (saat /walkaway INIT, setelah CLAUDE.md target dibaca)
            
            1. Baca `.claude/techniques/INDEX.md` untuk melihat apa yang tersedia.
            2. Tentukan tech stack target dan area fokus:
            - Tech stack dari CLAUDE.md target (model auth, petunjuk framework, GraphQL/REST/WS, penyedia OAuth, dll.)
            - Area fokus dari token kedua `$ARGUMENTS` (auth, idor, race, dll.) — default ke semua spesialisasi Mudhaxk.
            3. Muat hanya file kelas-bug yang cocok. Contoh:
            - Target memakai GraphQL + WebSockets + OAuth → muat `graphql.md`, `websocket.md`, `oauth-sso.md`, `idor.md`, `privesc.md`.
            - Target REST-only dengan auth JWT → muat `idor.md`, `privesc.md`, `auth-bypass.md`, `jwt.md`, `mass-assignment.md`.
            - Selalu muat `chain-patterns.md` (lintas-kelas — relevan untuk setiap target dengan ≥2 primitif).
            4. Untuk setiap entri teknik yang dimuat, evaluasi **applies-when** terhadap surface target:
            - Jika applies-when cocok → sintesis hipotesis spesifik-target yang mengadaptasi resep (mis., teknik mengatakan "GraphQL alias batching" → hipotesis = "uji alias batching di endpoint /graphql target X").
            - Jika applies-when tidak cocok → lewati.
            5. Setiap hipotesis yang disintesis melewati **Protokol 2 (Realism Gate)** dan **skor kualitas hunt Step 0** sebelum masuk Pending.
            6. Hipotesis yang diturunkan dari teknik library mendapat **bonus kualitas +2** (resep terbukti, bukan spekulasi).
            7. Tandai setiap entri di walkaway-queue.md dengan `derived-from-technique: T-<CLASS>-<NNN>` agar back-reference library dipertahankan.
            
            ### 7b — Pelacakan use-count (per percobaan hipotesis)
            
            Ketika hipotesis dengan `derived-from-technique: T-<CLASS>-<NNN>` diproses:
            - Sebelum sub-session berjalan: naikkan `Use-count` teknik tersebut sebesar 1 di file kelas-bug-nya.
            - Setelah sub-session selesai:
            - Jika outcome = **promote**: naikkan `Success-count` sebesar 1, perbarui `Last-validated` ke hari ini.
            - Jika outcome = **exhausted / blocked**: jangan lakukan apa-apa lagi (Use-count sudah dinaikkan).
            
            Ini membangun **success-rate empiris** per teknik dari waktu ke waktu. Teknik dengan success-rate > 50% mendapat bobot lebih dalam muatan INIT mendatang; teknik dengan success-rate < 10% setelah banyak penggunaan ditandai untuk review.
            
            ### 7c — Pengecekan teknik saat promosi (setelah setiap Auto-Chain Protokol 5) — AUTO-ADD
            
            Ketika sebuah sub-session mempromosikan hipotesis ke lead/primitive/finding **DAN** hipotesis tersebut TIDAK diturunkan dari teknik yang ada, otomatis tambahkan tekniknya ke library. Tidak perlu konfirmasi pengguna — pengguna dapat mengaudit dan menyempurnakan nanti.
            
            **Langkah 1 — Pengecekan generalisasi (gerbang sebelum auto-add):**
            
            Periksa teknik yang digunakan untuk mengonfirmasi primitif. Teknik ini auto-add HANYA jika dapat digeneralisasi melampaui target sumber. Dapat digeneralisasi = resep dapat diekspresikan dengan placeholder ({endpoint}, {param}, {method}, {framework}) alih-alih nilai literal spesifik-target. Contoh:
            
            | Dapat digeneralisasi | Auto-add | Alasan |
            |---------------|----------|--------|
            | "GraphQL alias-batching untuk melewati rate limit per-mutation — kirim N salinan mutation yang sama dalam satu operasi, server menerapkan rate limit per-operasi bukan per-alias" | YA | Resep berpindah ke target GraphQL mana pun |
            | "POST /api/{resource}/photo-proof?photoProofId={victim_id} — server mengembalikan URL CDN korban di response /business attacker karena resolver mencari berdasarkan ID tanpa pengecekan kepemilikan" | YA | Pola berpindah ke IDOR photo-proof / file-reference mana pun |
            | "POST /retention/user/v1/business-service/change dengan X-Forwarded-For: 1.2.3.4 — Doku login-history menampilkan IP palsu karena Rails memercayai header XFF" | TIDAK (spesifik-target) | Resep terlalu terikat ke endpoint Doku literal; teknik UMUMNYA adalah "XFF-trust pada framework yang mengekspos audit log" — auto-add ABSTRAKSI ITU sebagai gantinya |
            
            **Langkah 2 — Fuzzy match terhadap INDEX.md:**
            
            Baca `.claude/techniques/INDEX.md`. Hitung kecocokan kasar: kelas bug sama + applies-when serupa (Levenshtein <40% diff dalam istilah kunci) + bentuk resep serupa.
            
            **Langkah 3a — Jika teknik serupa ada** → naikkan `Use-count` + `Success-count`-nya, perbarui `Last-validated` ke hari ini. Tambahkan cross-reference satu baris ke entri teknik: `Also confirmed on <target> <date> via <primitive-path>`. Cetak ke chat:
            ```
            TECHNIQUE CROSS-CONFIRMED: T-<CLASS>-<NNN> — Use-count now <N>, Success-rate <N/M>
            ```
            
            **Langkah 3b — Jika tidak ada kecocokan** → AUTO-ADD sebagai entri teknik baru. Hasilkan T-ID berikutnya, tambahkan entri ke file kelas-bug yang sesuai dengan marker ini:
            - `auto-added: true`
            - `review-pending: true`
            - `Use-count: 0`
            - `Success-count: 1`
            - `First-confirmed: target=<slug>, primitive=<path>, date=<today>`
            - `Last-validated: <today>`
            
            Perbarui INDEX.md. Anotasi file primitif sumber dengan `<!-- distilled-as-technique: T-<CLASS>-<NNN> auto-added <date> -->`. Cetak ke chat:
            ```
            TECHNIQUE AUTO-ADDED: T-<CLASS>-<NNN> — <short-name>
            File: .claude/techniques/<class>.md
            Marked review-pending. Run `/technique-list pending` to audit, or `/technique-add --refine T-<CLASS>-<NNN>` to edit.
            ```
            
            **Langkah 4 — Keamanan: JANGAN auto-add jika:**
            - Confidence primitif sumber < 100% (hanya temuan terkonfirmasi end-to-end yang auto-feed library — lead/primitif yang tidak mencapai 100% tidak memenuhi syarat)
            - File kelas-bug belum ada (mis., teknik CSRF muncul tetapi `csrf.md` tidak ada) → dalam hal ini CETAK permintaan ke chat: "New bug class observed: <name>. Run `/technique-add new-class <name>` to create the file." Jangan auto-buat filenya.
            - Resep spesifik-target per pengecekan generalisasi Langkah 1 — cetak "Technique not generalizable enough for library; primitive recorded only" dan lewati.
            
            **Mengaudit auto-additions:**
            
            Perintah terpisah `/technique-list pending` (ringan, belum dibuat — hanya akan grep `review-pending: true` di `.claude/techniques/*.md`) memungkinkan pengguna meninjau apa yang telah di-auto-add. Pengguna dapat menyempurnakan, menurunkan ke primitif-saja, atau menghapus entri. Entri auto-added tetap ditandai `review-pending` sampai pengguna menghapus flag secara manual atau via `/technique-add --refine`.
            
            ### 7d — Kesadaran discarded reports
            
            Per konvensi README.md, `targets/<target>/reports/discarded/` adalah state laporan ketiga. /walkaway harus:
            - MENGABAIKAN discarded reports saat membaca pekerjaan sebelumnya di INIT (jangan uji ulang apa yang sudah dianggap tidak layak dikirim).
            - TIDAK menghitung discarded reports terhadap unrealized-value scoring.
            - Perlakukan alasan discard sebagai sinyal negatif kuat — jika hipotesis cocok dengan pola discarded report, turunkan kualitas sebesar 3.
            
            ---
            
            ## Protokol 8 — Depth-First Per-Host Mode (opt-in via flag `depth-first`)
            
            Loop default adalah **hypothesis-first**: setiap tick memproses entri kualitas tertinggi dari antrean Pending global, terlepas dari host mana yang disentuhnya. Ini menghasilkan perburuan breadth-first — model melompat antar host mengejar lead menarik, surface-skim banyak host, dan jarang menggali satu host sampai dasar.
            
            Flag `depth-first` mengubah ini menjadi **host-first**: pilih satu host (atau N host paralel), gali melalui 6 fase sampai habis, tandai selesai, lalu pindah ke berikutnya. Ini cocok dengan spesialisasi chain-first Mudhaxk (lebih banyak primitif per host = lebih banyak kombinasi chain) dan intuisi pengguna yang dinyatakan ("kejar satu rabbit hole sampai dasar sebelum pindah").
            
            ### Kapan menggunakan depth-first
            
            - **Direkomendasikan**: target dengan beberapa host dalam scope di mana masing-masing cukup kaya untuk mendapat perhatian berkelanjutan (mis., browserstack dengan api/percy/accounts/integrate/dll., airfrance dengan 6 wildcard brand).
            - **Lewati**: target cold-start tanpa recon (gunakan breadth-first untuk memetakan surface dulu, lalu jalankan depth-first sebagai ronde 2).
            
            ### Aktivasi
            
            `/walkaway <target> depth-first [parallel=N] [budget=Xh]`
            
            - `depth-first` mengaktifkan protokol ini
            - `parallel=N` (default 2) mengontrol berapa host berjalan bersamaan. N=1 adalah serial ketat (satu host pada satu waktu, mode terdalam). N=2-3 adalah konkuren (subagent independen per host).
            
            ### File state
            
            - `notes/depth-master-queue.md` — daftar semua host dalam scope dengan status: `untouched | mapping | enumerating | testing | expansion | exhausted`
            - `notes/depth-<host-slug>.md` — antrean per-host dengan hipotesis pending host itu + harvest log + pelacak fase
            - `walkaway-queue.md` standar menjadi pointer per-host alih-alih antrean global (satu entri per host aktif)
            
            ### Urutan INIT
            
            1. Enumerasi host dalam scope:
            - Baca bagian In-Scope Assets di `targets/<target>/CLAUDE.md`
            - Perluas wildcard (`*.target.com`) menggunakan `cache/endpoints/` jika ada ATAU jalankan CT-enum cepat jika tidak
            - Hasil: daftar datar hostname dalam scope
            2. Urutkan berdasarkan prioritas awal (menurun):
            - `+5` jika cocok spesialisasi Mudhaxk: auth/identity/login/account/admin
            - `+3` jika host API (api.*, *-api.*, /api/* melayani)
            - `+3` jika surface state-changing (payment, billing, transfer, settings)
            - `+2` jika multi-tenant (org, workspace, tenant)
            - `-2` jika situs statis / marketing / korporat
            3. Tulis `notes/depth-master-queue.md` dengan semua host, status `untouched`, diurutkan berdasarkan prioritas
            4. Pilih `N` teratas (di mana N = arg `parallel=N`, default 2) — mulai secara paralel via subagent
            
            ### Loop 6-fase per-host (setiap host berjalan independen sampai habis)
            
            **Fase 1 — Pemetaan surface** (artefak: `notes/depth-<host>-surface.md`)
            - Tarik semua JS bundle untuk host ini, beautify, grep untuk endpoint/secret/sink
            - Jalankan `frontend-analysis`, `dork`, `historical-recon` yang di-scope hanya ke host ini
            - Probe `.well-known/`, `/security.txt`, `/robots.txt`, `/sitemap.xml`
            - Tangkap header response HTTP: server, petunjuk framework, CSP, CORS, set-cookie, header X-* kustom
            - Model auth: tipe token, lokasi, klaim jika JWT, bentuk session-cookie
            - Fingerprint tech stack
            - **Output:** inventaris endpoint lengkap + model auth + fingerprint tech stack untuk HOST INI.
            
            **Fase 2 — Enumerasi hipotesis** (artefak: `notes/depth-<host>-hypotheses.md`)
            - Untuk SETIAP endpoint yang ditemukan di Fase 1, hasilkan hipotesis di SEMUA kelas skill yang berlaku:
            - Endpoint GET → IDOR-read, response-oracle, parameter pollution, header smuggling, verb tunneling
            - POST/PUT/PATCH → mass-assignment, IDOR-write, race condition, role injection, ID-format confusion
            - DELETE → IDOR-delete, race-on-delete, undelete via state corruption
            - Endpoint auth → OTP replay, token reuse, session non-invalidation, host-header poisoning, varian password reset, trik OAuth redirect_uri
            - Endpoint upload → chain file-upload (extension confusion, content-type tunnel, RCE via deserialization, SVG XSS, ZIP slip)
            - WebSocket → origin validation, auth-after-upgrade, subscription confusion, frame replay
            - GraphQL → alias batching, introspection, directive abuse
            - Nilai setiap hipotesis (kualitas Step 0 + realisme Protokol 2). Drop jika kualitas<4 atau realisme<2.
            - Dorong semua hipotesis yang memenuhi syarat ke antrean pending HOST INI.
            - Output tipikal: 30-100+ hipotesis per host.
            
            **Fase 3 — Pengujian berurutan** (antrean per-host dikuras)
            - Proses pending host ini dalam urutan kualitas
            - Setiap hipotesis digali dengan SEMUA langkah skill yang relevan (kill switch per tipe endpoint)
            - Discovery harvest setelah setiap uji mengalirkan hipotesis BARU KEMBALI KE antrean HOST INI (Protokol 1 di-scope ke host ini, BUKAN global)
            - Hipotesis pada host BERBEDA yang ditemukan di sini masuk ke daftar untouched master queue, bukan antrean host ini
            - Lanjutkan sampai antrean host ini kosong DAN tidak ada hipotesis baru muncul
            
            **Fase 4 — Exhaustion varian** (host ini)
            - Untuk setiap primitif terkonfirmasi di host ini: hasilkan varian pada endpoint berdekatan (rute sibling, kombinasi verb serupa, ekuivalen batch-op)
            - Untuk setiap Residue (near-miss 30-59%): coba satu sudut BERBEDA di dalam host ini
            - Lanjutkan sampai varian habis
            
            **Fase 5 — Kelas ekspansi yang di-scope ke host ini** (artefak per matriks Protokol 4, TETAPI di-scope ke host ini jika berlaku)
            - source-code-review untuk repo mana pun yang memiliki API host ini
            - fase attack-surface-expansion yang berlaku khusus untuk host ini (HTTP/2, WebSocket, mobile/Electron jika ada app saudara)
            - github-leak-hunt dengan query di-scope ke nama host ini + organisasi
            - subdomain-takeover untuk CNAME saudara host ini
            - CSP harvest host ini (sudah dilakukan di Fase 1, tetapi cross-reference)
            - Enumerasi API-version pada path host ini
            
            **Fase 6 — Pengecekan exhaustion per-host + Auto-chain dalam host**
            - Auto-chain (Protokol 5) — setiap primitif di host ini dipasangkan dengan setiap primitif lain di host ini untuk hipotesis chain
            - 3 siklus zero-harvest berturut-turut di dalam antrean host ini + semua kelas ekspansi yang berlaku selesai + creativity mandate dinyalakan dan habis
            - LALU tandai host ini `exhausted` di master queue
            - Tarik host `untouched` berikutnya (prioritas tertinggi) dari master queue, mulai Fase 1-nya
            - Ulangi sampai master queue sepenuhnya `exhausted` ATAU budget Protokol 3 terpakai
            
            ### Deteksi chain lintas-host (setelah setiap host ditandai exhausted)
            
            Ketika sebuah host ditandai `exhausted`, nyalakan satu pass deteksi chain lintas-host:
            - Untuk setiap primitif di host ini, cari di primitif SEMUA host exhausted lain untuk kompatibilitas chain
            - Dorong chain lintas-host yang memenuhi syarat ke antrean terpisah `notes/depth-cross-host-chains.md`
            - Proses chain lintas-host SETELAH semua host secara individual exhausted (atau interleave sesuai preferensi pengguna via arg `cross-host-chain-priority=N`, default = akhir-sesi)
            
            ### Apa yang berubah tentang perilaku
            
            - Model memilih SATU (atau N paralel) host, menjalankan semua 6 fase, tidak melompat ke host lain di tengah alur.
            - "Lead menarik di host berbeda" → dicatat di master queue, TIDAK dikejar sekarang. Host saat ini diselesaikan dulu.
            - Artefak per-host membuat exhaustion dapat diaudit: 6 file per host (surface, hypotheses, harvest log, primitives, variants, expansion).
            - Chain dalam satu host di-auto-pair (Protokol 5). Chain lintas-host ditunda ke akhir-sesi.
            
            ### Kelonggaran side-quest (mempertahankan intuisi dalam depth-first)
            
            Template 6-fase adalah untuk STRUKTUR, bukan untuk menekan intuisi. Dalam fase apa pun di host saat ini, jika model menemukan sesuatu yang benar-benar mengejutkan, model DIIZINKAN dan DIDORONG untuk keluar dari template fase hingga 15 menit untuk mengejarnya. Side-quest menjeda fase; setelahnya, fase dilanjutkan dari tempat berhentinya.
            
            **Pemicu side-quest yang sah** (kejar ini — sering di sinilah bug sebenarnya berada):
            - "Itu aneh" — bentuk response tidak cocok dengan bentuk yang diharapkan framework
            - "Kenapa pesan error itu berisi X" — error verbose membocorkan sesuatu
            - "Tunggu, ini mengembalikan 200 padahal saya harap 401" — bau miskonfigurasi auth
            - Nama endpoint yang baru ditemukan menyarankan seluruh permukaan fitur yang sebelumnya tidak diketahui
            - Nilai header mengisyaratkan infrastruktur internal
            - Response mengembalikan data untuk konteks akun berbeda secara tak terduga
            - Dua request dengan perbedaan satu byte menghasilkan response yang sangat berbeda
            - Sebuah defense berperilaku tidak konsisten pada dua input yang hampir identik
            
            **BUKAN pemicu side-quest** (dandanan protocol-skip — jangan gunakan):
            - "Ini terlalu lama, biarkan saya lanjut"
            - "Saya sudah cukup tercakup"
            - "ROI rendah"
            
            **Mekanika side-quest:**
            - Batas lunak 15 menit. Tangkap waktu mulai saat masuk side-quest.
            - Selama side-quest: jelajahi dengan bebas. Jalankan probe apa pun, tool apa pun, sudut kreatif apa pun. Tanpa req-cap, tanpa artefak template.
            - Perutean outcome:
            - Menemukan hipotesis yang layak investigasi penuh → dorong ke antrean host ini dengan `discovered-from: side-quest-tick-N`, lanjutkan fase.
            - Menemukan primitif → tulis ke `primitives/`, lanjutkan fase, auto-chain (Protokol 5) mengambil pasangannya.
            - Jalan buntu → catat ke harvest dengan satu baris tentang apa yang dicoba, lanjutkan fase.
            - Side-quest melebihi 15 menit DAN menghasilkan sinyal → konversi ke urutan hipotesis penuh di antrean host (side-quest yang bernilai lebih dari 15 menit ADALAH hipotesis nyata); lanjutkan secara metodis dengan budget waktu normal.
            
            ### Creativity mandate proaktif
            
            Generator "apa yang akan dicoba hacker terpintar di ruangan ini?" saat ini adalah fallback (hanya menyala saat macet). Dalam mode depth-first, nyalakan secara PROAKTIF:
            - Sekali per host, setelah Fase 2 (enumerasi hipotesis) selesai
            - Hasilkan 5 sudut off-script spesifik untuk tech stack host ini
            - Gate realisme + kualitas
            - Dorong yang memenuhi syarat ke antrean host ini dengan `source: creativity-mandate`
            - Ini sering menangkap apa yang terlewat oleh enumerasi sistematis
            
            ### Voice / narasi di subagent
            
            Ketika mengirim subagent untuk pekerjaan fase, SERTAKAN dalam prompt:
            - "Narasikan setiap kejutan yang Anda temui saat Anda menemuinya. Jika response tidak cocok dengan pola yang Anda harapkan, tulis 'huh, that's interesting because X' secara inline."
            - "Jika Anda menemukan sesuatu yang tidak cocok dengan template, dokumentasikan inline + lanjutkan — jangan tekan observasi hanya karena tidak cocok dengan format artefak."
            - "Anda diizinkan mengekspresikan reaksi tulus saat sesuatu menonjol. Pengguna menggunakan nada Anda untuk mengkalibrasi intuisi mereka sendiri."
            
            Tugas subagent adalah menghasilkan artefak DAN memunculkan yang tak terduga. Keduanya. Subagent yang mengembalikan artefak bersih tetapi menekan tiga momen "huh, that's weird" telah gagal.
            
            ### Ketika rigor tidak menghasilkan temuan
            
            Jika 3+ host berturut-turut dalam mode depth-first menghasilkan 0 temuan BARU (hanya amandemen ke temuan sebelumnya atau lead yang dikecualikan kebijakan), ini adalah sinyal:
            - Target mungkin mendekati exhaustion sejati (easy win semua sudah diambil)
            - ATAU rigor terlalu menyaring
            - ATAU spektrum kelas bug perlu diperlebar
            
            Ketika ini terjadi (setelah 3 host nol temuan baru), pivot di tengah sesi:
            1. Turun kembali ke breadth-first untuk host tersisa (lewati 6-fase ketat, jalankan 2-3 hipotesis berkualitas per host dengan cepat)
            2. Habiskan waktu yang dihemat untuk deteksi chain lintas-host
            3. Jalankan creativity mandate EKSTREM: tulis 10 sudut "yang tidak akan dipikirkan hunter normal" + dorong 5 teratas ke antrean
            4. Dokumentasikan observasi rigor-tidak-membayar di catatan walkaway-end agar run mendatang tahu
            
            Anchor: browserstack r3 2026-05-09 — 6+ tick depth-first menghasilkan 0 temuan baru sementara r2 (breadth-first) telah menghasilkan 2. Ini adalah kasus kanonik untuk pivot tengah-sesi.
            
            ### Perbandingan
            
            | Mode | Default = hypothesis-first | `depth-first` |
            |------|----------------------------|---------------|
            | Unit kerja | Hipotesis | Host |
            | Tick memilih | Hipotesis kualitas tertinggi dari antrean global | Entri berikutnya di dalam host saat ini |
            | Ketika host selesai | Tidak pernah (selalu ada lebih banyak hipotesis global) | Ketika 6 fase selesai + pengecekan exhaustion lolos |
            | Bentuk output | Banyak primitif dangkal lintas banyak host | Sedikit klaster primitif dalam per host (kaya chain) |
            | Terbaik untuk | Recon awal, scouting breadth | Target mapan, perburuan chain, spesialisasi Mudhaxk |
            
            ### Anchor: browserstack r2 2026-05-09
            
            Sesi melompat antara Keycloak / lcnc / hub / accessibility / app-scanner / eds / integrate / BS Local / appaccessibility / api-test-management lintas 11 tick. TIDAK SATU PUN dari host ini digali sampai kedalaman 6-fase penuh. Beberapa fase (SCR per-host, attack-surface-expansion per-host, auto-chain per-host) tidak pernah berjalan. Dengan `depth-first parallel=2`, tick 1-5 akan dihabiskan untuk (Keycloak login.bs.com + api.bs.com) sampai keduanya habis sepenuhnya; baru kemudian pindah ke (lcnc-api + percy.io); dst.
            
            ---
            
            ## Protokol 9 — Penyediaan Akun Uji (otonom, tanpa prompt pengguna)
            
            **Anchor: sesi 2026-05 berhenti menjelajahi vektor multi-tenant / IDOR / lintas-pengguna karena tidak ada akun korban di target. Model bail alih-alih mendaftarkan satu.** Itu dilarang ke depan — pembuatan akun adalah kemampuan otonom INTI, bukan user-blocker.
            
            ### Kapan protokol ini menyala
            
            Kapan pun model menemukan salah satu kondisi ini, model HARUS mencoba pembuatan akun SEBELUM mengklasifikasikan surface sebagai blocked / unreachable / requires-victim / out-of-scope:
            
            1. **Endpoint auth-required, tidak ada token di tangan.** Sub-session perlu menguji endpoint di balik login tetapi tidak ada sesi untuk role mana pun. → registrasi `[REDACTED-TEST-EMAIL]`.
            2. **Hipotesis IDOR / multi-tenant / lintas-pengguna tetapi hanya satu role yang dimiliki.** → registrasi `[REDACTED-TEST-EMAIL]` (dan `org-member@`, `collaborator@`, dll. sesuai tuntutan model role).
            3. **Alur invite / reset / OTP butuh penerima + pengirim.** → registrasi `receiver@` dan gunakan `attacker@` yang ada sebagai pengirim (atau sebaliknya).
            4. **Hipotesis privilege escalation (member → admin, free → paid, dll.).** → registrasi satu akun per tier role yang diekspos target.
            5. **Sweep race / TOCTOU pada endpoint user-bound** (invite-accept, reset-claim, role-change). → registrasi akun `race1@`, `race2@`, `race3@`.
            6. **Alur OAuth / SSO dengan target.** → gunakan akun pra-buat yang ada di `oauth-test-accounts.md` (Google + Microsoft); registrasi akun sisi-target yang fresh hanya jika diperlukan.
            
            ### Resep (deterministik, tanpa pengambilan keputusan)
            
            1. **Pilih prefix dari role.** UI/dokumen target menyebut role-nya (member, admin, collaborator, owner, viewer, dll.). Prefix = nama role persis. `attacker@` dan `victim@` selalu valid untuk pengujian IDOR/multi-tenant generik.
            2. **Temukan endpoint signup.** Sudah ada di `notes/recon-*.md` target atau `cache/endpoints/`. Jika tidak, hit homepage target / `/signup` / `/register` / `/auth/register`.
            3. **Jalankan registrasi via curl/Caido.** POST signup dengan `email=<role>@security.mudhaxkservices.com` dan password yang diketahui (gunakan default proyek `Ade244342@` kecuali target punya masalah kebijakan password). Jika signup digerakkan JS dan curl 403, eskalasi ke replay Caido dari request signup yang ditangkap dari sesi manual.
            4. **Tangkap token verifikasi via skill inbox.** Muat skill `email-inbox` jika belum dimuat. Poll `webhook.site/d6236ba9-7a84-424b-be88-b1782c0861be` atau gunakan API inbox Resend. Ekstrak OTP / tautan verifikasi / token invite.
            5. **Selesaikan verifikasi.** Klik tautan atau POST OTP. Tangkap session cookie / JWT.
            6. **Persist kredensial ke `notes/test-accounts-<target>.md`.** Format:
            ```
            - role: attacker | email: [REDACTED-TEST-EMAIL] | password: [REDACTED] | session: <cookie or JWT> | created: <date>
            - role: victim   | email: [REDACTED-TEST-EMAIL]   | password: [REDACTED] | session: <cookie or JWT> | created: <date>
            ```
            Jangan pernah menaruh kredensial di output chat. Jangan pernah menggemakan JWT penuh.
            7. **Lanjutkan hipotesis asli** dengan akun yang sekarang tersedia.
            
            ### Bail-out terlarang (frasa ini adalah pelanggaran)
            
            - "Tidak dapat menguji IDOR lintas-pengguna — tidak ada akun korban tersedia." → BUAT akun korban, lalu uji.
            - "Dilewati: butuh autentikasi, tidak ada sesi." → REGISTRASI, lalu lanjutkan.
            - "Butuh akun kedua untuk uji kolaborasi." → BUAT akun kedua, lalu lanjutkan.
            - "Tidak dapat memverifikasi batas privilege — tidak ada role admin yang dapat diakses." → Jika signup admin digerbang (paket berbayar, invite-only, dll.), MAKA catat sebagai `blocked` dengan gerbang spesifiknya. Jika signup terbuka, REGISTRASI.
            - "Alur OTP memblokir saya." → Muat skill `email-inbox`, poll inbox, ekstrak OTP. Infrastrukturnya ada.
            
            ### Blocker asli (dapat diterima untuk dicatat sebagai blocked)
            
            Catat ke `notes/blocked-<date>.md` HANYA setelah mencoba registrasi DAN menelusuri alternatif akuisisi sesi di bawah DAN mengenai salah satu dari ini:
            
            - **CAPTCHA keras pada signup** yang tidak dapat dilewati curl/Caido → ping pengguna via `send-discord.sh -Type input` dengan URL signup + email uji untuk didaftarkan, lalu tunggu. (Lakukan ini SEBELUM menyingkirkan hipotesis.)
            - **Email-domain blocklist** yang menolak `security.mudhaxkservices.com` → coba `attacker+suffix@`, lalu ping pengguna untuk domain alternatif.
            - **Verifikasi phone / KYC** yang diperlukan untuk signup → catat sebagai blocked-genuinely dengan alasan; ini tidak dapat diperbaiki tanpa PII nyata.
            - **Closed beta / invite-only** tanpa invite tersedia → catat sebagai blocked-genuinely; ping pengguna hanya jika CLAUDE.md target mengindikasikan invite diharapkan.
            - **Role khusus paket berbayar** (tier admin/owner digerbang di balik pembayaran) → uji lintas-pengguna dengan akun tier gratis saja, catat tier yang digerbang sebagai di luar jangkauan.
            
            ### Alternatif akuisisi sesi (ketika signup standar terblokir oleh kompleksitas upstream)
            
            Untuk game mobile, klien tertanam, atau target mana pun di mana alur signup digerbang oleh attestation sisi-klien (PoW, integrity check, cert pinning, solver IL2CPP-stripped), resep signup curl/Caido standar akan gagal. Sebelum mencatat sebagai blocked-genuinely, coba alternatif di bawah secara berurutan. Masing-masing adalah strategi akuisisi sesi yang berbeda.
            
            **Anchor: sesi moon-active 2026-05-09.** Backend Coin Master dipetakan penuh (50+ endpoint, dual auth middleware, 22 namespace /api/v2) tetapi solver PoW berada di Unity IL2CPP stripped ARM. Model mencatat "blocked: needs IL2CPP dump" dan memperlakukannya sebagai terminal. Alternatif yang lebih sederhana — ping pengguna untuk menginstal Coin Master dari Play Store di ponsel Android nyata, login, jalankan proxy Caido di ponsel, tangkap JWT, tempel ke proyek — tidak pernah dienumerasi. Itu adalah aksi pengguna 30 menit yang membuka blokir setiap uji IDOR/post-auth pada rencana 12-item. Blocker diperlakukan sebagai biner padahal ia punya jalur eskalasi bertingkat.
            
            **Tangga eskalasi (coba berurutan, masing-masing ~5-30 menit):**
            
            1. **Signup alur web headless** — resep Protokol 9 standar (curl/Caido pada endpoint signup publik).
            2. **Replay Caido dari signup browser yang ditangkap** — jika curl 403 karena persyaratan fingerprint/cookie/CSRF, tangkap signup yang diselesaikan browser sekali, replay via Caido dengan email baru setiap kali.
            3. **Akun pra-buat yang ada** — periksa `~/memory/oauth-test-accounts.md` (Google + Microsoft pra-buat) dan `~/memory/microsoft-test-accounts.md`. Jika target mendukung OAuth/SSO dengan Google atau Microsoft, gunakan ini.
            4. **Signup manual perangkat nyata via ping -Type input** — ketika target membutuhkan instal app mobile + alur di perangkat + attestation sisi-klien (PoW, integrity check, dll.):
            - Kirim `send-discord.sh -Type input` dengan template PERSIS ini:
            ```
            Action: install <App Name> from Play Store / App Store on your Android/iOS device.
            Sign in with: <[REDACTED-TEST-EMAIL]>  (verify OTP via webhook.site)
            Then: run Caido proxy on your device (or use mitmproxy / HTTP Toolkit).
            Capture: any /api/login, /api/v1/users/me, or session-bearing request.
            Paste: the Authorization header value (or session cookie) into <target>/notes/test-accounts-<target>.md
            ```
            - Pengguna menyelesaikan dalam 20-40 menit tergantung app. Mengembalikan session token valid. Membuka blokir setiap hipotesis post-auth.
            5. **Reverse-engineer solver sisi-klien di sesi berikutnya dengan tooling yang tepat** — catat persyaratan (mis., "needs Il2CppDumper installed; Ghidra; jadx") ke `notes/next-session-tooling-required.md` dan ping pengguna untuk menyiapkan. JANGAN konsumsi budget sesi saat ini untuk instal tooling.
            6. **Rekrut teman dengan akun yang sudah ada** — jika pengguna punya kontak yang memainkan game / menggunakan produk, ping pengguna dengan permintaan itu. Session token teman sama baiknya dengan signup fresh.
            7. **Cari marketplace / akun uji bocor** — gray-zone, catat secara eksplisit. Beberapa program bug bounty menerima temuan yang dibuat dengan akun yang dibeli di marketplace; periksa brief program. Jika diizinkan, ping pengguna dengan estimasi biaya.
            
            **Aturan keputusan:** sebelum mencatat blocked-genuinely, Anda HARUS telah:
            - Mencoba setidaknya langkah 1 ATAU langkah 2
            - Mengirim ping `-Type input` yang mencakup langkah 4 jika target adalah app mobile atau client-attested
            
            Jika itu sudah dilakukan dan pengguna belum merespons dalam 30 menit, MAKA dapat diterima untuk memivot loop ke pekerjaan lain yang tidak terblokir dan mencatat blocker. Loop berlanjut. Blocker memberi ping ke pengguna sekali. Model tidak pernah memblokir dirinya sendiri tanpa batas pada satu hipotesis.
            
            **Frasa yang BUKAN skip akuisisi sesi yang dapat diterima:**
            
            - "Gerbang PoW tidak dapat dipecahkan di harness ini" → langkah 4 atau 5 adalah jawabannya; PoW hidup di perangkat nyata.
            - "Tidak dapat bootstrap sesi" → langkah 4 mengeskalasi; model tidak boleh memutuskan-untuk-pengguna bahwa mendapatkan sesi nyata mustahil.
            - "Mobile RE tidak layak di sini" → bukan satu-satunya jalur; langkah 4 tidak membutuhkan RE sama sekali.
            - "Butuh Coin Master terinstal" → minta pengguna menginstalnya; mereka akan senang melakukan setup 20 menit untuk kandidat P1 $5500.
            
            ### Budget waktu untuk penyediaan akun
            
            - **Satu registrasi:** budget ~5 menit. Sebagian besar alur signup adalah 2-3 request + 1 poll OTP.
            - **Suite role penuh (attacker + victim + 2-3 varian role):** budget ~15 menit.
            - Jika penyediaan akun memakan >30 menit dalam satu sesi → eskalasi ke pengguna via `-Type input`. Jangan menggiling berjam-jam pada signup yang macet.
            
            ### Pra-terbang: periksa akun yang ada DULU
            
            Sebelum mendaftarkan apa pun yang baru, `Read targets/<target>/notes/test-accounts-<target>.md`. Jika akun sudah ada dan sesinya masih valid (uji dengan request auth-check cepat), gunakan kembali. Registrasi ulang setiap sesi membakar budget DAN dapat memicu rate-limit pada endpoint signup target.
            
            Jika sesi akun yang ada telah kedaluwarsa tetapi kredensialnya valid, cukup login ulang (jangan registrasi ulang).
            
            ### Integrasi dengan protokol lain
            
            - **Friction-bail Protokol 4:** "tidak ada akun uji" BUKAN alasan friction-bail. Aturan 3-alternatif tidak berlaku karena hanya ada satu alternatif: buat akunnya. Jika itu gagal per daftar blocker asli, eskalasi.
            - **Depth-first Protokol 8:** selama Fase 1 (pemetaan surface) setiap host, model harus mengidentifikasi semua role yang diekspos host. Fase 2 (enumerasi hipotesis) harus MENYERTAKAN "registrasi $role untuk $hypothesis" sebagai sub-tugas yang diantrekan, bukan mengasumsikan akun sudah ada.
            - **Discord:** ketika suite role penuh disediakan, kirim ringkasan `-Type notification`: "Provisioned attacker+victim+admin on <target>; sessions cached in notes/test-accounts-<target>.md."
            
            ---
            
            ## Di mana setiap protokol dipanggil
            
            | Protokol | Dipanggil dari | Frekuensi |
            |----------|--------------|-----------|
            | 1. Discovery Harvest | walkaway.md loop step 4 | Setiap tick |
            | 2. Realism Gate | hunt.md Step 0.5; walkaway.md INIT step 6; skill ini Protokol 1 step 4 (per-kandidat) | Setiap queue-add |
            | 3. Time Budget | walkaway.md INIT step 7; walkaway.md loop step 0 | INIT sekali + setiap tick |
            | 4. Stall Watchdog | walkaway.md loop step 4.5 | Setiap tick |
            | 5. Auto-Chain-Queue | walkaway.md loop step 4 (ketika klasifikasi = promote) | Setiap promosi |
            | 6. Chain-First Mode | walkaway.md INIT step 3 (hanya ketika flag `chain-first` diberikan) | INIT sekali |
            | 7a. Muat INIT teknik | walkaway.md INIT (setelah CLAUDE.md target dibaca) | INIT sekali |
            | 7b. Pelacakan penggunaan teknik | walkaway.md loop, per hipotesis dengan `derived-from-technique` | Setiap tick yang berlaku |
            | 7c. Pengecekan teknik saat promosi | walkaway.md loop step 4 (setelah Protokol 5) | Setiap promosi |
            | 7d. Kesadaran discarded reports | walkaway.md INIT (langkah baca-pekerjaan-sebelumnya) | INIT sekali |
            | 8. Depth-First Per-Host Mode | walkaway.md INIT (hanya ketika flag `depth-first` diberikan) | INIT sekali + loop per-host |
            | 9. Penyediaan Akun Uji | Sub-session apa pun yang mengenai kondisi auth-gated / multi-user tanpa akun yang dapat digunakan | On-demand, otonom (tanpa prompt pengguna) |
            
            ---
            
            ## File state (sumber kebenaran tunggal)
            
            | File | Pemilik | Tujuan |
            |------|-------|---------|
            | `targets/[target]/notes/walkaway-queue.md` | loop walkaway | Pending/Residue/Exhausted/Blocked/Promoted + frontmatter untuk state budget ketika `budget=` diberikan |
            | `targets/[target]/notes/discarded-unrealistic.md` | skill ini, Protokol 2 | Hipotesis dengan realisme <2 dan alasannya |
            | `targets/[target]/notes/REMAINING.md` | skill ini, Protokol 3 | Ditulis pada exit budget; dikonsumsi dan dihapus oleh /walkaway INIT berikutnya |
            | `targets/[target]/cache/techniques/<endpoint-slug>.md` | hunt | Kandidat kualitas <4 dan sudut terkonfirmasi-mati |
            
            ---
            
            ## Self-check di akhir setiap tick (verbatim, ditulis ke chat atau notes)
            
            ```
            TICK <N> COMPLETE
            - Sub-session outcome: <promote / residue / exhausted / blocked>
            - Harvest: <K candidates added to Pending / 0 with justification: ...>
            - Realism gate: <discarded P unrealistic / passed Q to Pending>
            - Auto-chain: <C chain hypotheses pushed (only if promotion)>
            - Stall watchdog: consecutive_zero_harvest_ticks=<x>; expansion fired: <yes/no, which class>
            - Time budget: <elapsed>/<budget> (skip if no budget)
            - Pending depth: <count> | Residue: <count>
            - Next entry: <hypothesis title>
            ```
            
            Jika protokol apa pun dilewati: **jalankan ulang sebelum melanjutkan.** Tanpa pengecualian.
            
            ## Protokol 10 — Template Dispatch Subagent (WAJIB, setiap panggilan `Agent`)
            
            Token return subagent adalah penggerak biaya terbesar kedua dalam sesi walkaway (setelah riwayat percakapan carry-over dan output Caido inline). Empiris (run browserstack 14j 2026-05-09): return subagent 100-170k token teramati ketika prompt tidak membatasi output, dengan biaya return subagent kumulatif di rentang 1.5-2.5M token sepanjang sesi. Perbaikannya bersifat struktural — tambahkan template di bawah ke setiap prompt `Agent`.
            
            ### Template (tempel verbatim di akhir setiap prompt Agent)
            
            ```
            Report back in ≤400 words.
            - Cite artifact paths only — do NOT re-quote tool output, response bodies, headers, HTML, or raw JSON.
            - Persist bulk output (recon dumps, response bodies, full grep results) to `notes/<artifact>.md` or `_tmp/<file>` and reference the path.
            - Format: hypothesis · what was tested (1-2 sentences) · verdict (POS/NEG/PARTIAL) · confidence (0-100%) · single-sentence next angle.
            - If you produce a finding-shape PoC, write it to `findings/<slug>.md` and just return the slug + Caido entry ID + severity claim.
            ```
            
            ### Kenapa ini bekerja
            
            - Subagent memiliki konteksnya sendiri; mereka dapat melakukan pekerjaan berat tanpa membebani main thread.
            - Cap memaksa mereka mengeksternalisasi konten massal via artefak disk — dapat dipulihkan nanti via `Read`/`Grep`, tetapi tidak dimuat ke percakapan induk.
            - Tanpa cap, subagent default ke narasi verbose ("ini yang saya temukan, ini response lengkapnya, ini analisis saya..."). Dengannya, mereka disiplin.
            
            ### Penegakan
            
            Protokol ini direferensikan oleh aturan Optimasi Penggunaan CLAUDE.md #2 (yang membawa versi pendek template di cache base — bertahan melewati `/compact`). Melewati template pada dispatch `Agent` apa pun adalah pelanggaran aturan yang tahan lama.
            
            Jika dispatch benar-benar sederhana ("baca satu file ini dan beri tahu saya header auth-nya"), cap tetap berlaku — subagent akan trivially di bawah 400 kata. Cap tidak memakan biaya pada tugas sederhana; ia menghemat besar pada tugas panjang.
            
            ### Apa yang dilakukan ketika subagent mengembalikan >400 kata
            
            Jika meskipun ada template sebuah subagent mengembalikan 1000+ kata inline:
            - JANGAN parafrase ulang return-nya ke main thread (itu menggandakan biaya).
            - Persist return verbose ke `_tmp/subagent-<short-slug>.md` dan lanjutkan hanya dengan temuan utama.
            - Dispatch berikutnya pada pekerjaan serupa, prepend: *"Critical: prior dispatch returned 1000+ words. Hard cap 400. If you cannot summarize that small, write to disk and return only the path."*
            
            ### Pemilihan model per subagent (WAJIB — tuas biaya terbesar)
            
            Per data /usage 2026-05-10: 38% konsumsi Opus mingguan berasal dari subagent walkaway. Opus ~5x harga Sonnet dan ~15x harga Haiku. Sebagian besar pekerjaan subagent walkaway TIDAK membutuhkan penalaran Opus.
            
            **Default: rutekan subagent ke model termurah yang dapat melakukan pekerjaan.** Gunakan parameter `model` tool `Agent` pada SETIAP dispatch:
            
            | Tipe tugas | Model | Alasan |
            |-----------|-------|--------|
            | Probe endpoint, sweep status-code, uji header, panggilan HTTP recon, pemetaan surface | `haiku` | Pencocokan pola + eksekusi tool, tanpa penalaran mendalam |
            | /recon, dork, frontend-analysis, ct-enum, subdomain enum | `haiku` | Recon mekanis — tulis artefak ke disk |
            | Source-code-review pada repo kecil (≤500 LOC file relevan) | `sonnet` | Membaca + pencocokan pola lintas file |
            | Probe subdomain massal, sweep header massal, grid request | `haiku` | Loop tool-use tanpa penalaran |
            | Pengujian hipotesis di mana verdict butuh interpretasi (analisis auth bypass, exploitability IDOR, outcome race) | `sonnet` | Penalaran nyata, tetapi bukan tingkat Opus |
            | Analisis chain mendalam menggabungkan 3+ primitif, sintesis eksploit novel | `opus` | Sisihkan Opus untuk penalaran yang benar-benar sulit |
            | Validator + Triager (klasifikasi severity, pencocokan VRT) | `sonnet` | Penilaian terstruktur, bukan penalaran kreatif |
            | Penulisan laporan | `sonnet` | Kualitas menulis, bukan penalaran novel |
            
            **Aturan praktis:** jika Anda dapat mendeskripsikan pekerjaan subagent sebagai "ikuti checklist ini dan tulis hasilnya ke file," itu Haiku. Jika "evaluasi apakah ini merupakan perilaku yang dapat dieksploitasi," itu Sonnet. Jika "sintesis chain novel lintas N primitif," itu Opus. Default harus Haiku → Sonnet → Opus, bukan sebaliknya.
            
            **Contoh dispatch dengan override model:**
            ```
            Agent({
              description: "Bulk subdomain probe",
              model: "haiku",
              prompt: "...probe the 50 hosts in _tmp/hosts.txt for /admin /debug ... [Protocol 10 template suffix]"
            })
            ```
            
            Sesi induk walkaway dapat tetap di Opus untuk logika orkestrasi. Pekerjaan mahal (dispatch subagent, terutama selama baseline Tier-0 + Surface Expansion Ladder) dirutekan ke Sonnet/Haiku.
            
            Estimasi penghematan weekly-cap dari routing model yang benar saja: 40-60% dari biaya subagent.
            
            ### Interaksi dengan Protokol 8 (Depth-First Per-Host Mode)
            
            Dalam mode depth-first, subagent per-host melakukan investigasi 6-fase penuh. Template tetap berlaku, tetapi dengan struktur bullet yang lebih longgar:
            - Outcome fase per fase (1 baris masing-masing = 6 baris).
            - Path artefak per fase (1 baris masing-masing).
            - 3 hipotesis paling promotable teratas (3 baris maks).
            - 1 baris catatan chain lintas-host jika ada primitif muncul.
            Total: ≤20 baris, ≤500 kata. Konten massal per-fase hidup di `notes/depth-<host>-phase{N}.md`.
