---
name: console-api
description: GUNAKAN SKILL INI untuk menyinkronkan temuan, laporan, dan korespondensi triase ke Mudhaxk Console — dan untuk MENJAGANYA TETAP TERKINI. Setelah finding Caido wajib, cerminkan finding tersebut; saat laporan ditulis, cerminkan laporannya; saat program membalas, cerminkan responsnya. Jalankan ulang pada setiap perubahan agar Console tidak pernah menampilkan data basi.
---

# Console API

## Tujuan
Cerminkan artefak perburuan ke Mudhaxk Console agar manusia (dan tim) dapat memvalidasi, melacak, dan mengirim dari satu tempat. CLI-nya **sync-aware (upsert)**: ID Console disimpan di frontmatter YAML file sumber (`console_finding_id` / `console_report_id`), sehingga menjalankan ulang **memperbarui record yang sama di tempat** — tidak pernah duplikat, tidak pernah basi. Melengkapi Caido; ini tidak menggantikan `mcp__caido__caido_create_finding`.

## Prasyarat
- `MHC_AGENT_KEY` di-set di env (kunci agen Console per-anggota — **jangan pernah di-commit**). Jika tidak ada di environment shell pemanggil, CLI memuatnya sendiri dari `.claude/env.sh` (dicek di sebelah skrip, lalu `~/hacking/.claude/env.sh`) — jadi error `MHC_AGENT_KEY is not set` yang polos berarti file itu hilang/tidak lengkap di mesin ini, bukan masalah kode.
- `CONSOLE_URL` default ke `https://console.mudhaxkservices.com` (override dengan `-Url`).
- Markdown ada di disk (berikan dengan `-File`); `-Body "<md>"` berfungsi untuk inline.

## Lihat sebelum menulis: `list`

Sebelum membuat finding/report/lead/primitive — atau kapan pun Anda perlu menjawab "apa yang sudah ada di Console untuk target ini?" — gunakan `list` alih-alih menebak atau menurunkan ulang panggilan API mentah. Ini **auto-paginate setiap baris yang cocok secara default** (tidak perlu loop pagination buatan tangan), di keempat tipe entitas:
```bash
node .claude/tools/console-cli.mjs list reports    -Target <t> [-Status <s1,s2>] [-Severity <p1,p2>] [-Q <text>] [-Sort newest|oldest|updated|severity]
node .claude/tools/console-cli.mjs list findings   -Target <t>
node .claude/tools/console-cli.mjs list leads      -Q "idor"
node .claude/tools/console-cli.mjs list primitives -Target <t> -Json     # raw JSON for scripting
```
Nama entitas singular atau plural sama-sama berfungsi (`list report` == `list reports`). `-Status`/`-Severity` menerima daftar dipisah koma. `-Target` adalah lookup nama target persis yang **error dengan daftar lengkap nama target yang dikenal** jika salah ketik — tidak pernah diam-diam membuat target hantu (itu hanya terjadi pada alur tulis di bawah, dan hanya ketika target benar-benar belum ada). Dibatasi 500 baris auto-fetch sebagai jaring pengaman; persempit dengan filter jika mencapai batas.

## Alur tulis

**1. Finding** (finding terkonfirmasi di bawah `findings/` — setelah finding Caido):
```bash
node .claude/tools/console-cli.mjs -Target <t> -Title "<H1>" -Severity <p1..p5> -File findings/<slug>.md
```
Menempelkan `console_finding_id` ke frontmatter file; mencetak `posted -> Console finding <id>`.

**2. Report** (laporan telah DITULIS — yaitu lulus validate → review → triage → write-report dan sekarang berada di `reports/`). Finding ≠ report; hanya sinkronkan report setelah file report ada:
```bash
node .claude/tools/console-cli.mjs report -Target <t> -Title "<H1>" -Severity <p#> \
-Status <pending|submitted|…> -File reports/<unsubmitted|submitted>/<slug>.md \
-FindingId <console_finding_id> -PlatformRef "#135614"
```
Menempelkan `console_report_id`. Ini muncul di bawah **Reports** (antrean: pending-to-submit + in-flight). `-FindingId` memajukan finding terkait ke `reported`.

**3. Response** (program/triager membalas, atau Anda mengirim rebuttal / info tambahan). Tambahkan ke thread korespondensi report:
```bash
node .claude/tools/console-cli.mjs response -ReportId <console_report_id> \
-Kind <triager_verdict|rebuttal|additional_info|sent_response|note> -File rebuttal.md
```

**4. Leads / primitives (tier confidence).** `lead` (≥60%) → `primitive` (≥85% / "gadget") → `finding` (100%). Flag sama dengan `finding`, upsert berdasarkan `console_lead_id` / `console_primitive_id`; promosikan naik / turunkan turun tangga saat confidence berubah:
```bash
node .claude/tools/console-cli.mjs lead -Target <t> -Title "<H1>" -Severity <p#> -File leads/<slug>.md
node .claude/tools/console-cli.mjs lead -Promote <id>        # lead → primitive
node .claude/tools/console-cli.mjs primitive -Promote <id>   # primitive → finding
node .claude/tools/console-cli.mjs primitive -Demote <id>    # primitive → lead
node .claude/tools/console-cli.mjs finding -Demote <id>      # finding → primitive
```
Perpindahan tier menyalin record ke tier baru dan menghapus yang lama (atomik). Ini muncul di bawah **Leads** / **Primitives** di web.

**5. Evidence (screenshot / HAR / video / file).** Lampirkan bukti ke finding — membuktikan PoC bukan halusinasi (disimpan di R2 jika dikonfigurasi, jika tidak di disk lokal):
```bash
node .claude/tools/console-cli.mjs attach -Finding <console_finding_id> -File cache/shot.png -Kind screenshot
```

**6. Delete / dedup.** Setiap entitas menerima `-Delete <id>`; **responses upsert** berdasarkan `console_response_id` (jalankan ulang PATCH di tempat — tanpa entri thread duplikat):
```bash
node .claude/tools/console-cli.mjs response -Delete <id>     # remove a stray thread entry
node .claude/tools/console-cli.mjs finding  -Delete <id>
```

**7. Share (berikan/cabut visibilitas rekan ke sebuah report — master key saja).** Report normalmente di-scope ke siapa pun yang memiliki target; gunakan ini ketika rekan menemukan bug sendiri tetapi report berakhir dimiliki di tempat lain, atau siapa pun perlu melihat report spesifik tanpa memiliki seluruh target. Membagikan report juga memunculkan evidence/attachment/PoC finding terkait di halaman report tersebut — bukan hanya teks kosong:
```bash
node .claude/tools/console-cli.mjs share   -ReportId <id> -User <handle>   # grant
node .claude/tools/console-cli.mjs unshare -ReportId <id> -User <handle>   # revoke
```

## ATURANNYA — jaga Console tetap terkini (tidak bisa ditawar)
Console tidak boleh **pernah menampilkan finding atau report yang usang.** Kapan pun Anda mengubah artefak secara lokal — untuk ALASAN APA PUN: severity dinilai ulang, security re-test, evidence baru atau bagian ditambahkan, perubahan status, info tambahan untuk program, verdict triager, rebuttal yang Anda kirim — **jalankan ulang perintah `console-cli` yang cocok.** Karena ID ada di frontmatter file, jalankan ulang **PATCH di tempat** (tanpa duplikat). Jika Anda menyentuhnya, Anda sinkronkan.

## Siklus hidup (apa yang disinkronkan kapan)
```
confirmed finding → console-cli (finding)                 → shows under Findings
→ validate → review → triage → write report (reports/)  → console-cli report (status pending)  → shows under Reports
→ submit on platform                                     → console-cli report -Status submitted -PlatformRef "#N"
→ triager verdict / downgrade                            → console-cli response -Kind triager_verdict
→ your rebuttal (+ fresh evidence)                       → console-cli response -Kind rebuttal
→ program asks for more                                  → console-cli response -Kind additional_info
→ re-grade / re-test / edit anything                     → re-run the finding/report command (updates in place)
```

## Aturan
- **Tier berdasarkan confidence:** `lead` (≥60%) → `primitive` (≥85% / "gadget") → `finding` (100%); promosikan/turunkan saat confidence berubah (setiap tier upsert berdasarkan ID frontmatter-nya sendiri).
- **Kesetaraan title.** `-Title` cocok dengan H1 file (sama dengan finding Caido).
- **Severity memetakan ke VRT** (p1..p5). P4 = low (hijau), P5 = info (biru).
- **ID adalah handoff + kunci sinkronisasi.** Ini ditulis ke frontmatter — jangan hapus; inilah cara jalankan ulang memperbarui di tempat dan cara manusia menarik record.
- **Higiene kunci.** `MHC_AGENT_KEY` bersifat per-anggota dan rahasia — jangan pernah di notes, findings, atau file yang di-commit. (Frontmatter `console_*_id` BUKAN rahasia — itu hanya ID record dan aman disimpan di file.)

## Kontrak Output
```text
CONSOLE_FINDING_ID: <id>        # or CONSOLE_REPORT_ID / CONSOLE_RESPONSE_ID
TARGET: <target name>
SEVERITY: <p1..p5>
STATUS: <report status, if a report>
CAIDO_FINDING: <yes/no>
```
