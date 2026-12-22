---
description: Sesi dig otonom dengan persistensi tujuan — berjalan sampai hard stop, skip valid, atau kelelahan
argument-hint: "<target> [budget=Xh]"
---

Ini adalah wrapper yang kompatibel dengan `/goal` di sekitar `/dig`. Ini menjalankan alur kerja `/dig` penuh tetapi menambahkan persistensi yang ditegakkan evaluator: model evaluator terpisah membaca transkrip setelah setiap turn dan memutuskan apakah akan melanjutkan atau berhenti.

## CARA KERJANYA

Anda berjalan di dalam `/goal`. Setelah setiap turn, model evaluator terpisah (Haiku) membaca percakapan ini dan memutuskan:

- **"NO, goal not met"** → Anda otomatis memulai turn lain. Lanjutkan hunting.
- **"YES, goal met"** → sesi berakhir.

Evaluator TIDAK menjalankan bash. Ia hanya dapat membaca transkrip percakapan. Anda HARUS secara eksplisit mendeklarasikan penyelesaian ketika kriteria terpenuhi.

## EKSEKUSI

1. Jalankan `/dig [target] [budget]` persis seperti yang diketik pengguna — alur kerja dig penuh dengan semua aturannya, model waktu, pemulihan compaction, tangga ekspansi, dan logika anti-wrap-up.

2. Aturan `/dig` itu sendiri (anti-wrap-up, no-pausing, sprint gate) berlaku penuh.

3. `/goal-dig` TIDAK menggunakan kondisi skip. Menemukan bug bukan alasan untuk berhenti. Sesi berakhir HANYA melalui:

- **Hard stop tercapai:** `"GOAL MET: hard stop reached — [X]min elapsed of [Y]min budget"`
- **Kelelahan sejati:** `"GOAL MET: exhaustion confirmed — all expansion classes attempted, queue empty, 30min dig-log silence"`

Menemukan primitive atau finding itu bagus — dokumentasikan dan LANJUTKAN HUNTING. Timer, bukan jumlah finding Anda, yang menentukan kapan Anda selesai.

4. JANGAN akhiri sesi tanpa salah satu deklarasi ini. Evaluator akan menolak "I found enough" atau "nothing left to test" tanpa teks GOAL MET.

## PEMERIKSAAN EVALUATOR (jalankan setelah setiap probe)

**TURN PERTAMA SAJA — jika `budget=Xh` diberikan, ini adalah FRESH START. Reset file waktu sebelum memeriksa:**

```bash
target=[target]
# Detect fresh start: if budget was provided AND no session ID was inherited from a running dig
BUDGET_ARG=$(echo "$ARGUMENTS" | grep -oP 'budget=\d+h?' | head -1)
if [ -n "${BUDGET_ARG}" ]; then
  BUDGET_HOURS=$(echo "${BUDGET_ARG}" | grep -oP '\d+' | head -1)
  BUDGET_MIN=$(( BUDGET_HOURS * 60 ))
  # Check if this is a resume — if total-elapsed > 10, it might be a resume without budget flag
  EXISTING_TOTAL=$(cat targets/$target/notes/session-total-elapsed.txt 2>/dev/null || echo 0)
  # Wipe old timing files on fresh start (budget provided = user wants new session)
  mkdir -p "targets/$target/notes"
  echo 0 > "targets/$target/notes/session-total-elapsed.txt"
  date -u +%s > "targets/$target/notes/session-paused-epoch.txt"
  echo "${BUDGET_MIN}" > "targets/$target/notes/session-budget-min.txt"
  echo "${BUDGET_MIN}" > "targets/$target/notes/session-hardstop-at.txt"
  echo "$(( BUDGET_MIN * 83 / 100 ))" > "targets/$target/notes/session-wrapup-at.txt"
  echo "FRESH START: budget=${BUDGET_MIN}min, old elapsed=${EXISTING_TOTAL}min wiped"
  fi
  ```
  
  Lalu periksa waktu:
  
  ```bash
  target=[target]
  TOTAL=$(cat targets/$target/notes/session-total-elapsed.txt 2>/dev/null || echo 0)
  PAUSED=$(cat targets/$target/notes/session-paused-epoch.txt 2>/dev/null || echo 0)
  HARD_AT=$(cat targets/$target/notes/session-hardstop-at.txt 2>/dev/null || echo 9999)
  NOW=$(date -u +%s)
  ELAPSED=$(( TOTAL + (NOW - PAUSED) / 60 ))
  echo "Elapsed: ${ELAPSED}min | Hard stop: ${HARD_AT}min | Remaining: $(( HARD_AT - ELAPSED ))min"
  if [ "${ELAPSED}" -ge "${HARD_AT}" ] && [ "${HARD_AT}" -ne 9999 ]; then
    echo "GOAL MET: hard stop reached — ${ELAPSED}min elapsed of ${HARD_AT}min budget"
    fi
    # REMINDER: There is no skip condition in /goal-dig. Finding bugs does not end the session.
    # The session ends ONLY at hard stop or genuine exhaustion. Keep hunting.
    ```
    
    ## ATURAN KUNCI
    
    Evaluator yang memutuskan kapan Anda selesai — bukan Anda. Anda tidak wrap up. Anda tidak memutuskan bahwa Anda sudah cukup menguji. Anda terus hunting sampai kondisi valid terpenuhi DAN Anda mendeklarasikannya. Model evaluator adalah entitas terpisah yang tidak dapat dibujuk oleh "I found enough" atau "the target is blocked." Hanya deklarasi GOAL MET yang dihitung.
    
    Mulai dengan menjalankan `/dig [target] [budget]`.
