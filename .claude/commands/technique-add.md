---
description: Tambahkan atau perhalus sebuah teknik di pustaka teknik. Mode manual (default) untuk penambahan eksplisit. Mode refine (`--refine T-CLASS-NNN`) untuk mengedit entri yang ditambahkan otomatis. Mode list (`--list pending`) untuk melihat entri yang ditambahkan otomatis yang menunggu review.
argument-hint: "[optional: bug-class | --refine T-CLASS-NNN | --list pending]"
---

# /technique-add — Kelola pustaka teknik

Argumen: `$ARGUMENTS`

## Dispatch mode

- **`--list pending`** → lompat ke bagian "List Pending" di bawah.
- **`--refine T-CLASS-NNN`** → lompat ke bagian "Refine Existing" di bawah.
- **selain itu** → alur tambah manual (Steps 0-8 di bawah).

## Mode List Pending (`/technique-add --list pending`)

Munculkan entri teknik yang ditambahkan otomatis yang belum direview. Ini adalah entri yang ditulis oleh autonomous-queue Protocol 7c (auto-add saat promosi) dengan `review-pending: true`.

```bash
grep -lE "^review-pending:\s*true$|review-pending: true" .claude/techniques/*.md 2>/dev/null
```

Untuk setiap kecocokan, cetak satu baris ringkas:
```
T-IDOR-007 — auto-added 2026-05-09 — UUID-swap with sibling enumeration (idor.md) — Use:0 Success:1
T-PRIVESC-003 — auto-added 2026-05-08 — JWT alg=none on /api/login (privesc.md) — Use:0 Success:1
```

Sarankan tindakan berikutnya:
> Jalankan `/technique-add --refine T-XXX-NNN` untuk mengedit, atau tidak melakukan apa pun — entri yang ditambahkan otomatis dapat digunakan apa adanya.

## Mode Refine Existing (`/technique-add --refine T-CLASS-NNN`)

Untuk mengedit entri yang ditambahkan otomatis yang ingin dirapikan pengguna.

1. Parse T-ID. Bagian CLASS (mis. IDOR, PRIVESC) memetakan ke `.claude/techniques/<class>.md` (huruf kecil).
2. `Read` file kelas bug itu. Temukan entri berdasarkan heading `T-<CLASS>-<NNN>`.
3. Cetak entri saat ini ke chat secara verbatim.
4. Tanyakan: "What needs refining? (a) Name (b) Applies-when (c) Recipe (d) Success-pattern (e) Failure-pattern (f) Notes (g) Move to different sub-class (h) Demote — remove from library, just keep as primitive (i) Approve as-is (clear `review-pending`)".
5. Terapkan edit pengguna secara inline. Setelah edit apa pun, juga set `review-pending: false` dan perbarui `Last-validated: <today>`.
6. Jika pengguna memilih (h) Demote — hapus entri dari file kelas bug, hapus dari INDEX.md, hapus anotasi `<!-- distilled-as-technique: -->` dari file primitive sumber. Cetak: `T-<CLASS>-<NNN> demoted to primitive-only.`
7. Jika pengguna memilih (i) Approve as-is — cukup kosongkan `review-pending: false` dan perbarui `Last-validated`. Cetak: `T-<CLASS>-<NNN> approved.`

## Mode Tambah Manual — Step 0 — Pemeriksaan kelayakan

Sebelum melakukan apa pun, verifikasi teknik memenuhi empat kriteria dari `.claude/techniques/README.md`:

1. Teknik menghasilkan **primitive terkonfirmasi** (keyakinan ≥85%) pada setidaknya satu target.
2. Teknik **dapat direproduksi dari resep saja** — independen dari target sumber.
3. Teknik **menggeneralisasi** setidaknya pada kelas tech-stack (bukan hanya "lakukan X pada endpoint persis ini").
4. Teknik **berbeda dari entri yang ada** di file kelas bug yang relevan.

Jika ada yang gagal → BERHENTI. Jangan tambahkan. Beri tahu pengguna kriteria mana yang gagal dan mengapa.

## Step 1 — Identifikasi kelas bug

Jika `$ARGUMENTS` menyertakan token kelas bug (idor / privesc / auth-bypass / state-corruption / race / mass-assignment / chain-patterns / websocket / graphql / oauth-sso / ssrf / jwt / dll.), gunakan itu.

Jika tidak, tanyakan: "Which bug class? (idor / privesc / auth-bypass / state-corruption / race / mass-assignment / chain / websocket / graphql / oauth-sso / ssrf / jwt / new-class)".

Jika `new-class` dipilih: salin `_template.md` ke `<class>.md`, minta nama kelas bug.

## Step 2 — Identifikasi primitive sumber

Jika `$ARGUMENTS` menyertakan path primitive, gunakan itu. Jika tidak, tanyakan: "Which primitive file confirmed this technique? (path under primitives/)".

`Read` file primitive itu. Tarik bagian yang relevan dengan teknik: applies-when, langkah resep, signature sukses, kasus gagal.

## Step 3 — Tentukan T-ID berikutnya

Baca file kelas bug yang ada. Temukan semua ID `T-<CLASS>-NNN` yang sudah digunakan. ID berikutnya = max + 1, zero-padded ke 3 digit (`T-IDOR-007`).

## Step 4 — Draf entri

Sintesis entri per format di README.md:

```markdown
### T-<CLASS>-<NNN> — <name>

**Applies-when:** <one-line conditions>
**Recipe:**
1. <step>
2. <step>

**Success-pattern:** <signature>
**Failure-pattern:** <FP shape>
**First-confirmed:** target=<slug>, primitive=<relative-path>, date=<YYYY-MM-DD>
**Use-count:** 0
**Success-count:** 1
**Last-validated:** <today>
**Notes:** <optional>
```

Tampilkan draf ke pengguna. Tanyakan: "Looks right? (y / edit / abort)".

Jika `edit`: ambil edit pengguna secara inline, tampilkan ulang, tanyakan lagi.
Jika `abort`: berhenti, tanpa perubahan.

## Step 5 — Sisipkan ke file kelas bug

Temukan bagian sub-class yang tepat (mis. "Read-IDOR" di dalam `idor.md`). Jika bagian sub-class mengatakan "(no techniques logged yet — add as confirmed)", ganti baris itu dengan entri. Jika tidak, tambahkan setelah entri terakhir yang ada di sub-class itu.

Jika tidak ada sub-class yang cocok → tanyakan pengguna sub-class mana untuk pengarsipan, atau untuk menambahkan sub-class baru.

## Step 6 — Perbarui INDEX.md

Tambahkan satu baris ke INDEX.md:

```
T-<CLASS>-<NNN> | <bug-class> | <name> | <applies-when one-line> | 0/1 | <today>
```

Naikkan jumlah kelas bug di bagian "Quick lookup by bug class".

## Step 7 — Anotasi primitive sumber

Tambahkan satu baris ke file primitive sumber:

```markdown
<!-- distilled-as-technique: T-<CLASS>-<NNN> in .claude/techniques/<class>.md -->
```

Ini membuat referensi balik agar pembaca primitive di masa depan tahu bahwa ini telah digeneralisasi.

## Step 8 — Konfirmasi 

Cetak:
```
Added: T-<CLASS>-<NNN> — <name> to .claude/techniques/<class>.md
Source: <primitive-path>
Index updated.
```

Notifikasi (`notify.mjs`) opsional (hanya jika pengguna mengetik `ping`):
```
node .claude/tools/local/notify.mjs -Type notification -Target library -Message "New technique logged: T-<CLASS>-<NNN> — <name>"
```

## Catatan

- **Jangan pernah mengisi otomatis `Use-count` > 0** — teknik baru digunakan sekali (primitive sumber). Hunt di masa depan menaikkannya via Protocol 7.
- **`Last-validated` = hari ini** karena kita baru saja mengonfirmasinya via primitive sumber.
- Jika pengguna meminta menambahkan teknik tetapi primitive sumbernya sebenarnya tidak ada (mis. mereka mengingat teknik dari pekerjaan sebelumnya), itu tidak apa-apa — set `First-confirmed: target=<unknown>, primitive=<not-logged>, date=<approximate>` dan lanjutkan. Hunt di masa depan dapat memvalidasi ulang.
