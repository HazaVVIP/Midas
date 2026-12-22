---
description: Umpan balik sistem akhir hari — tinjau apa yang terjadi, sesuaikan pendekatan besok
argument-hint: "[optional: date YYYY-MM-DD]"
---

Jalankan loop umpan balik sistem akhir hari untuk `$ARGUMENTS` (atau hari ini jika kosong).

## Langkah

1. **Baca semua ringkasan akhir sesi** dari `notes/session-end-*.md` untuk hari ini di semua target.

2. **Susun laporan umpan balik harian:**

```
## Daily Feedback — [DATE]

### Sessions Run
- Total sessions: [N]
- Session types: [analyzer: N | exploration: N | exploitation: N | validation: N]

### Signal Quality
- Signals found (≥60%): [N]
- Promoted to primitives (≥85%): [N]
- Confirmed findings (100%): [N]
- False positives caught by FP filter: [N]

### Token Efficiency (estimate)
- Sessions that hit kill switch: [N] — reason: [loop/tool-fail/retry]
- Sessions that ended due to surface exhaustion: [N]
- Sessions that ended due to finding: [N]
- Wasted sessions (no signal, no kill switch trigger): [N]

### Waste Sources
- [ ] Retry loops detected this session?
- [ ] Weak hypotheses that passed the quality gate but produced nothing?
- [ ] Over-exploration on low-score surfaces?
- [ ] Cognitive drift (hypothesis changed mid-session)?
- [ ] False positives escalated before FP filter caught them?

### Reusable Patterns Found Today
[List any technique from session-end summaries that generalised]

### Adjustment for Tomorrow
- Hypothesis quality gate: [stricter | same | looser — why]
- Surface scoring: [adjust any weights based on today's results]
- Focus area: [what bug class showed most signal today]
- Next best hypothesis: [highest-scoring hypothesis in queue]
```

3. **Perbarui Bobot Skoring Adaptif** — simpan ke `targets/[target]/notes/scoring-weights.md`:
```
## Scoring Weights — [target] — updated [date]

Adjusted from defaults based on [N] days of signal data:

| Signal type | Default | Current | Adjustment reason |
|-------------|---------|---------|-------------------|
| IDOR | +2 | +4 | Confirmed email IDOR 2026-04-21 — high probability on this target |
| Race condition | +3 | +1 | 3 sessions zero timing variance — likely atomic transactions |
| Auth bypass | +3 | +5 | Disclosed report found, auth historically weak here |
| GraphQL | +2 | -1 | Not in scope for this program |
| [bug class] | [default] | [adjusted] | [reason] |

Apply these weights in the next /intel and /request-analyzer sessions.
```

4. **Perbarui Pustaka Pola Kegagalan** — tambahkan ke `targets/[target]/notes/failure-patterns.md`:
```
## Update [date]
Newly confirmed dead patterns:
- [endpoint pattern]: [what was tested] → [why it's dead]
- [bug class] on [endpoint type]: [tested N times, result]

Newly confirmed live patterns:
- [endpoint pattern]: [what signalled] → [add to hypothesis queue with +2 weight]
```

5. **Hasilkan "3 Teratas untuk Besok"** — ini adalah output paling berharga:
```
Next Day Focus:
1. [specific endpoint + hypothesis + why it's high probability]
Endpoint type: [stateless|stateful|auth|financial|admin|user-data]
Hypothesis quality score: [N/10]
Based on: [what today revealed that makes this promising]

2. [repeatable pattern observed across multiple endpoints today]
Apply to: [which endpoints to test this pattern on tomorrow]

3. [unverified high-signal lead from today's notes that didn't get full exploitation time]
Lead file: leads/[filename]
Remaining angles: [what hasn't been tried yet]
```

6. **Simpan laporan** ke `notes/daily-review-[DATE].md`

7. **Perbarui CLAUDE.md target** jika hari ini mengungkap pola baru tentang tech stack, pertahanan, atau kelas endpoint bersinyal tinggi target ini.

## Mengapa Ini Penting
Setiap review harian bersifat majemuk. Seminggu review menghasilkan model hunting spesifik target yang lebih presisi daripada skill generik apa pun. Setelah 2 minggu, ringkasan akhir sesi Anda menjadi pustaka pola yang memangkas waktu eksplorasi sebesar 40–60%. Lebih penting lagi, output '3 Teratas untuk Besok' berarti Anda tidak pernah memulai dari dingin — setiap hari dimulai dengan hipotesis berprobabilitas tertinggi yang sudah diberi skor dan siap.
