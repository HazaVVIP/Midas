- **Ambang inline vs attachment:** konten > 50 baris / ~3 KB, semua biner,
dan semua file korban menjadi attachment di bawah
`targets/<slug>/reports/attachments/`. Referensikan di laporan sebagai
`[See attachment: <filename>]`. Tabel Attachments di akhir
laporan hanya mencantumkan `filename + description` — jangan pernah menyertakan path disk,
direktori, atau konteks mesin lokal. Attachment Manifest yang dicetak
ke chat adalah satu-satunya tempat yang memetakan filename → lokasi disk.
- **Sanitasi sebelum melampirkan:** strip info pribadi nyata pengguna, token produksi
nyata, traffic tak terkait, ID internal. Simpan kredensial akun uji hanya ketika triager
tidak dapat self-register; jika tidak, instruksikan mereka untuk "create two test
accounts" di langkah PoC.
- **CVSS 3.1 wajib** — setiap laporan harus menyertakan string vektor CVSS 3.1 dan skor
numerik, di YAML frontmatter (field `cvss:`) dan di bagian body `## CVSS 3.1`.
Jangan simpan tanpa itu.
- Setelah menyimpan, juga panggil `mcp__caido__caido_create_finding` jika belum
dibuat (per aturan Caido findings di CLAUDE.md).
