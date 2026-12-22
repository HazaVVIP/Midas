---
description: Beri skor setiap target di targets/ berdasarkan nilai kirim-malam-ini. Keluarkan daftar berperingkat dengan alasan. Konsentrasikan usaha pada program EV tertinggi alih-alih menyebar ke semua 30+.
argument-hint: "[optional: top=N] [optional: platform=bugcrowd|intigriti|...] [optional: min-payout=N]"
---

# /rank-targets — Target mana untuk hunting malam ini

Argumen: `$ARGUMENTS`

## Mengapa ini ada

Mudhaxk memiliki 30+ target di `targets/`. Untuk mencapai $50-120k / 6 bulan (~$15k/bulan), matematikanya mengatakan ~3-5 finding P2+ per bulan atau ~15-25 finding P3 per bulan. Itu membutuhkan konsentrasi pada program yang benar-benar membayar, bukan keluasan di setiap target yang terkatalog. Perintah ini menghasilkan daftar berperingkat sehingga /walkaway setiap malam mengenai program EV tertinggi lebih dulu.

Skornya heuristik. Pengguna yang menyesuaikan. Jangan percaya peringkatnya secara buta — itu titik awal.

## Step 1 — Enumerasi target

Glob: `targets/*/CLAUDE.md` (lewati `_archive/`, `_tmp/`, `Sample/`, `cache/`).

Untuk setiap target, parse dari CLAUDE.md:
- **slug** = nama direktori
- **platform** = field `Platform:` (baris ~2)
- **reward_max** = hadiah maks yang tercantum di tabel `Reward Tiers` (baris Critical atau P1). Default 0 jika tidak ditentukan.
- **reward_currency** = $ / € / £ — normalisasi semua ke USD (€1 = $1.10, £1 = $1.27 — gunakan konstanta ini).
- **total_paid_usd** = jumlah kolom "Payout" di tabel `Submitted Findings` (parse pasangan mata uang-jumlah, normalisasi).
- **submitted_count** = jumlah baris di tabel `Submitted Findings`.
- **resolved_count** = baris dengan status mengandung `Resolved` atau `paid` atau `WIP, paid`.
- **rejected_count** = baris dengan status mengandung `Rejected`, `Duplicate`, `INVALID`, `N/A`, `WONTFIX`, atau `Best-practice`.
- **pending_count** = baris dengan status mengandung `Awaiting triage`, `Pending`, `WIP` (tanpa `paid`), `Submitted`.
- **warm_threads** = jumlah item di bawah bagian `Active threads` / `Return-to-watch` / `Return Visit Notes` yang mengandung sinyal tindak lanjut: `WIP`, `awaiting triage`, `scheduled`, `pending`, `fix not confirmed`, `follow up`, `push for`, `watch for fix`. Setiap item dengan salah satu tag itu = satu warm thread.
- **last_started** = field `Date Started:` jika ada.

Untuk setiap target, juga hitung file:
- `targets/<slug>/leads/` — jumlah lead
- `targets/<slug>/primitives/` — jumlah primitive
- `targets/<slug>/findings/` — jumlah finding
- `targets/<slug>/reports/unsubmitted/` — jumlah belum dikirim
- `targets/<slug>/notes/` — mtime file paling baru (= aktivitas terakhir)
- `targets/<slug>/cache/techniques/` — jumlah teknik yang diuji (proksi cakupan permukaan)

## Step 2 — Skor

Tujuh faktor (enam diskor 0-10 berbobot, satu penalti penolakan dikurangkan):

```
unrealized_value_score   (weight 3) = min(unsubmitted_count × severity_avg / 2, 10)
(cash sitting on disk, biggest factor)

chain_potential_score    (weight 2.5) = min(primitive_count × (primitive_count - 1) / 2 / 3, 10)
(N×(N-1)/2 chain combinations available; >=3 primitives = max)

payout_evidence_score    (weight 2) = min(log10(total_paid_usd + 10) × 2.5, 10)
(proven the program pays; $5k paid = 9.4)

active_threads_score     (weight 1.5) = case (warm_threads):
0   → 0   (no follow-ups pending)
1-2 → 4   (small near-term inventory)
3-5 → 7   (real near-term cash)
6+  → 10  (heavy follow-up load — focus here)
(warm cash awaiting triage / fix-confirmation / scheduled payouts)

freshness_score          (weight 1.5) = case (days_since_last_activity):
0-7   → 6  (still warm)
8-30  → 9  (sweet spot — fresh look possible)
31-90 → 7  (stale-but-revisitable)
90+   → 4  (likely scope-changed; verify first)
never → 5  (untested target)

surface_size_score       (weight 1) = case (techniques_tested + endpoint_count):
0-10   → 3
11-50  → 6
51-200 → 9
200+   → 7  (likely depth-mined; diminishing returns)

reward_max_score         (weight 1) = min(log10(reward_max_usd + 10) × 2, 10)
(program ceiling)

rejection_penalty        (negative)  = case (rejection_rate = rejected_count / max(submitted_count, 1)):
submitted_count == 0 → 0   (no data, neutral)
0%        → 0   (clean record)
1-20%     → -1  (acceptable noise)
21-40%    → -3  (mild calibration issue)
41-60%    → -6  (significant — review what's failing)
61-80%    → -10 (program rejects most of your work)
81%+      → -15 (program is hostile to your style; deprioritize)
(penalty subtracted from total before normalization)
```

Total: `score = 3·unrealized + 2.5·chain + 2·payout + 1.5·active_threads + 1.5·fresh + 1·surface + 1·reward_max + rejection_penalty`

Maksimum mungkin (catatan bersih): 3·10 + 2.5·10 + 2·10 + 1.5·10 + 1.5·10 + 1·10 + 1·10 = **125**. Normalisasi ke 0-100.
Minimum mungkin: dipotong di 0 (penalti penolakan tidak dapat membuat skor negatif — lantai di 0).

Jika argumen berisi `platform=X`, filter ke platform itu dulu. Jika `min-payout=N`, buang target dengan reward_max_usd < N.

## Step 3 — Keluarkan tabel berperingkat

```
=== Top targets to hunt — ranked by ship-tonight EV ===

Rank Score Target           Platform     Submitted  Paid     Unsubm Prims Warm RejR  Last     Reasoning
1   78.4 airfrance         Zerocopter   28         €5,050    3      4    8   29%  2026-05  Warm threads ×8 (multiple awaiting-triage), €5k+ proven payer, chain potential (4 prims = 6 pairs); rejection rate 29% acceptable
2   71.2 accredible        Bugcrowd     12         $4,200    8      3    2   17%  2026-04  $4.2k paid, 8 unsubmitted incl. 3 P2; chain potential rising; clean rejection rate
3   65.8 conceptboard      Zerocopter    0         €0        4      2    0   N/A  2026-05  Biggest near-term cash (4 validated ready); fresh, no submission history yet
4   62.1 tyk               Zerocopter    5         €50      28      0    0   0%   2026-05  28-ticket batch ready (chain pot. low — code-level), €50 P4 anchor; submit in 5/wk cadence per program-pacing rule
5   54.7 doku              Yeswehack     2         pending   4      1    1   0%   2026-05  $2k max reward, 2 pending payouts; small backlog
...
N   <50  ripio             Yeswehack     5         $0        0      0    0   100% Rejected 5/5; deprioritize until calibration fixed

=== Excluded (low EV) ===
- Sample           — placeholder, skip
- 23andme          — Date Started 2026-04-15, no submissions yet (cold start)
- ...
```

Kolom: `Submitted` = total tiket dikirim. `Paid` = total pembayaran dalam mata uang target. `Unsubm` = draf siap. `Prims` = primitive terkonfirmasi di `primitives/`. `Warm` = active-threads / tindak lanjut menunggu triage atau konfirmasi-fix. `RejR` = tingkat penolakan (ditolak ÷ dikirim; "N/A" jika nol pengiriman).

Cetak top N (default 10), lalu daftar "Excluded".

## Step 4 — Dukungan keputusan

Setelah tabel, cetak tiga rekomendasi turunan:

1. **Nilai belum terealisasi tertinggi:** target dengan unsubmitted_value terbanyak. → jalankan `/ship-queue <target>` dulu untuk mengubah kertas menjadi uang.
2. **Potensi chain tertinggi:** target dengan primitive terbanyak. → jalankan `/walkaway <target> chain-first` untuk mengubah primitive menjadi chain ATO.
3. **Kandidat fresh-look terbaik:** target di band kesegaran 8-30d dengan reward_max tinggi dan rejected_count rendah. → jalankan `/walkaway <target> budget=4h`.

Ini diturunkan dari EV. Jika pengguna memiliki prioritas berbeda (mis. target dengan tenggat, program ditutup, minat pribadi), mereka menimpanya.

## Step 5 — Prompt tindakan satu baris

Akhiri dengan:
> Tindakan berikutnya yang disarankan: `<one of the three above>`. Konfirmasi atau tentukan target alternatif.

## Catatan

- Skoring heuristik — nilai < ~50 tidak berarti "lewati selamanya," itu berarti "deprioritaskan malam ini."
- Faktor `chain_potential` adalah alasan perintah ini ada. Dua primitive = satu pasangan chain. Tiga primitive = tiga pasangan chain. Spesialisasi chain-first Mudhaxk mengalikan nilai dengan setiap primitive baru — ini memunculkannya secara numerik.
- Perintah ini TIDAK memodifikasi file target apa pun. Ini analisis baca-saja + rekomendasi.
- Jalankan ulang mingguan. Saat target mengakumulasi primitive dan laporan belum dikirim, peringkat bergeser.

## Sekarang Eksekusi

Jalankan Steps 1 → 5. Output harus muat dalam satu layar — ringkas di kolom reasoning (≤80 karakter).
