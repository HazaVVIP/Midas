---
description: Pilih target berikutnya untuk DIHUNTING. Memunculkan target yang belum disentuh, kandidat revisit basi, siap-recon (recon selesai, eksploitasi tertunda), dan active-depth (menggali lebih dalam). Berbeda dari /rank-targets — yang itu memberi peringkat berdasarkan EV kirim-malam-ini (inventaris cash + potensi chain); yang ini memberi peringkat berdasarkan EV hunting BUG BARU (permukaan segar + plafon program + kelelahan rendah).
argument-hint: "[optional: top=N] [optional: category=cold|recon|stale|depth] [optional: min-payout=N]"
---

# /pick-target — Apa yang dihunt malam ini

Argumen: `$ARGUMENTS`

## Mengapa ini ada terpisah dari /rank-targets

| Perintah | Pertanyaan yang dijawab | Terbaik saat |
|---------|---------------------|-----------|
| `/rank-targets` | Target mana yang harus saya fokuskan secara keseluruhan? (cash + chain + thread aktif + kelelahan) | Perencanaan mingguan, memutuskan di mana mengerahkan waktu |
| `/pick-target` | Di mana saya akan menemukan BUG BARU TERBANYAK malam ini? (permukaan segar + plafon program + penolakan rendah) | Sesi hunt malam ini, memilih target untuk /walkaway |

`/rank-targets` memberi penghargaan pada target dengan cash yang duduk di disk dan potensi chain. `/pick-target` memberi penghargaan pada target dengan **permukaan yang belum disentuh atau basi** di mana hunting baru kemungkinan produktif. Target dengan 8 laporan siap-kirim berperingkat tinggi di /rank-targets (kirim cash-nya) tetapi RENDAH di /pick-target (jangan hunt malam ini, cukup kirim).

## Step 1 — Enumerasi + klasifikasi

Glob: `targets/*/CLAUDE.md` (lewati `_archive/`, `_tmp/`, `Sample/`, `cache/`).

Untuk setiap target, baca CLAUDE.md dan hitung file. Lalu klasifikasikan ke SATU dari empat kategori:

| Kategori | Definisi | Gaya hunting terbaik |
|----------|------------|-------------------|
| **Cold** | Tidak ada file `notes/` ATAU mtime `notes/` sama dengan CLAUDE.md (belum disentuh sejak import). 0 primitive, 0 pengiriman. | Pemetaan permukaan segar — `/recon /dork /frontend-analysis` sesi pertama |
| **Recon-ready** | Memiliki data recon (`notes/`, `cache/endpoints/`, `cache/js/`) tetapi ≤1 primitive DAN 0 pengiriman. Recon selesai, eksploitasi tertunda. | Hunting hipotesis langsung — muat catatan recon, jalankan `/walkaway <target> budget=4h` |
| **Stale-revisit** | Aktivitas paling baru >60 hari lalu DAN memiliki pengiriman/lead/primitive sebelumnya. | Re-recon + hunting varian — kode kemungkinan bergeser, permukaan mati sebelumnya mungkin hidup lagi |
| **Active-depth** | Aktivitas dalam 30 hari terakhir DAN ≥2 primitive di `primitives/` DAN tidak ada finding yang dipromosikan dalam 14 hari terakhir. | Chain-first atau eksploitasi lebih dalam — `/walkaway <target> chain-first budget=4h` |

Target yang tidak cocok dengan kategori mana pun → **lewati** (itu entah sangat aktif dan menghasilkan, atau baru saja habis — keduanya bukan materi "hunt berikutnya").

## Step 2 — Skor dalam kategori

Keempat kategori menghasilkan hunting_score 0-100. Bobot faktor spesifik kategori berbeda, tetapi dinormalisasi untuk peringkat lintas-kategori.

```
hunting_score =
3·primary_factor                # category-specific (see below)
+ 2·reward_max_score            # program payout ceiling (same as /rank-targets)
+ 1.5·payout_evidence_score     # past payouts (positive — proves program pays)
+ 1·surface_signal_score        # recon depth proxy (mapped surface = attack vectors)
- rejection_penalty             # same buckets as /rank-targets
```

**Faktor utama per kategori:**

```
COLD primary_factor (weight 3):
cold_score = case (target_age):
just imported (<7d ago)         → 10  (truly fresh, hot to test)
imported 8-90d, never opened    → 9   (still cold)
imported 90+d, never opened     → 5   (cold but might be scope-shifted)

RECON-READY primary_factor (weight 3):
recon_ready_score = case (recon_density):
notes/ count + cache/endpoints/ count >= 20  → 10  (heavy recon, ripe for exploitation)
11-20                                        → 8
5-10                                         → 6
1-4                                          → 3
(high recon = high hypothesis surface = high hunting EV)

STALE-REVISIT primary_factor (weight 3):
stale_revisit_score = case (days_since_last_activity):
61-90d   → 7   (likely small code shifts since last hunt)
91-180d  → 9   (code probably evolved meaningfully)
181-365d → 10  (sweet spot — major version bumps possible, prior dead surfaces likely revived)
365+d    → 6   (might be too cold — verify scope still active)

ACTIVE-DEPTH primary_factor (weight 3):
depth_score = case (primitive_count):
2-3   → 6   (some chains possible)
4-6   → 9   (chain pairs multiplying — high EV)
7+    → 7   (saturated — diminishing returns from new primitives)
```

**Faktor umum (sama di semua kategori):**

```
reward_max_score (weight 2) = min(log10(reward_max_usd + 10) × 2, 10)
($30k = 9, $5k = 7.4, $1k = 6, $200 = 4.7, CVD = 2)

payout_evidence_score (weight 1.5) = min(log10(total_paid_usd + 10) × 2.5, 10)
(positive evidence the program pays — same as /rank-targets)

surface_signal_score (weight 1) = case (techniques_tested + endpoint_count):
0-10    → 3
11-50   → 6
51-200  → 9
200+    → 7   (depth-mined, diminishing for net-new bugs)

rejection_penalty (subtracted) = case (rejection_rate = rejected/max(submitted,1)):
0 submissions → 0    (neutral)
0%            → 0
1-20%         → -1
21-40%        → -3
41-60%        → -6
61-80%        → -10
81%+          → -15  (program hostile, deprioritize)
```

Total max mentah: 3·10 + 2·10 + 1.5·10 + 1·10 = 75. Normalisasi ke 0-100. Lantai di 0 setelah penalti penolakan.

Jika argumen berisi `category=X`, filter hanya ke kategori itu. Jika `min-payout=N`, buang target dengan `reward_max_usd < N`.

## Step 3 — Output

Satu daftar berperingkat lintas kategori, dengan label kategori per baris. Top N (default 10).

```
=== Tonight's hunting candidates — ranked by NEW-BUG hunting EV ===

Rank Score Category      Target          Last      Reward    RejR  Reasoning
1   88.2 Recon-ready   conceptboard    2026-04   CVD       N/A   Recon dense (50+ endpoints, 8 JS bundles); 0 primitives — full exploitation runway
2   82.7 Cold          apple           never     $1M       N/A   Highest ceiling in inventory, untouched; broad scope
3   78.5 Stale-revisit deribit         2026-05   $30k+     N/A   Last touched 7d (still warm) — wait, classify-check
4   75.0 Active-depth  airfrance       2026-05   €2k       29%   4 primitives, chain-first mode ready
5   71.4 Recon-ready   nedap-healthcare 2026-05  €1.5k     N/A   16 tenant subdomains mapped, multi-tenant IDOR surface untested
6   65.2 Cold          xero            2026-04   $3.5k     N/A   1064 subdomains recon'd but only blog/healthcheck attempted
...

=== Suggested action by top pick ===
Tonight (top pick rank 1, conceptboard, Recon-ready):
→ /walkaway conceptboard budget=4h

Alternative if you want fresh surface (rank 2, apple, Cold):
→ /recon apple   then later   /walkaway apple budget=6h chain-first  (chain-first only after primitives accumulate)

Alternative if you want chain payouts (rank 4, airfrance, Active-depth):
→ /walkaway airfrance chain-first budget=4h
```

Rincian kategorikal setelah tabel (satu baris per kategori):
```
=== Distribution ===
Cold: 4 candidates | Recon-ready: 5 | Stale-revisit: 3 | Active-depth: 4
Skipped (not a hunting candidate tonight): N (currently active or recently exhausted)
```

## Step 4 — Dukungan keputusan

Setelah tabel, cetak tiga rekomendasi turunan:

1. **EV hunting tertinggi** — puncak daftar, langsung jalan.
2. **Cold-start terbaik malam ini** — jika pengguna menginginkan target segar tanpa prior. Filter ke category=Cold, pilih skor tertinggi.
3. **Kandidat chain-first terbaik** — jika pengguna menginginkan hunting chain berhadiah tinggi. Filter ke Active-depth dengan primitive_count ≥ 3, pilih skor tertinggi. Mungkin sama dengan #1 atau berbeda.

Akhiri dengan:
> Berikutnya yang disarankan: `/walkaway <top-pick-slug> [chain-first] budget=Xh`

## Catatan

- **Jangan disamakan dengan /rank-targets.** Jalankan /rank-targets mingguan untuk memutuskan fokus keseluruhan. Jalankan /pick-target setiap malam untuk memilih target spesifik bagi hunt sesi itu. Peringkat berbeda, tujuan berbeda.
- **Perintah baca-saja.** Tidak ada penulisan file, tidak ada perubahan state. Analisis murni + rekomendasi.
- **Tidak menghukum active-depth secara berat** — target itu produktif *jika* Anda menginginkan hunting chain. surface-signal_score yang mengangkatnya (jenuh = lebih rendah).
- **Penalti penolakan simetris dengan /rank-targets** — program yang menolak gaya Anda tenggelam di kedua peringkat.

## Sekarang Eksekusi

Jalankan Steps 1 → 4. Ringkas. Output harus muat dalam satu layar. Kolom alasan ≤ 80 karakter.
