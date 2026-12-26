## Pustaka Skill (semua skill teknik + plumbing — lokal)

**Sebelum menguji kelas bug apa pun, muat skill yang relevan.** Semua skill ada di bawah `.claude/skills/<name>/SKILL.md` (satu folder per skill, tanpa subfolder kategori). Tabel ini diurutkan alfabetis; regenerate/periksa dengan `node .claude/tools/check-references.mjs`.

### Menemukan skill
```bash
ls .claude/skills/                                        # browse all skill directories
grep -rli "<bug class / keyword>" .claude/skills/*/SKILL.md   # search by content
grep -B1 "^description:" .claude/skills/*/SKILL.md | grep -i "<keyword>"  # search by description line
```
Lalu `Read .claude/skills/<name>/SKILL.md`. Selalu muat skill yang relevan SEBELUM menguji kelas bug.

### Daftar skill

| Skill | Path | Kapan dipakai |
|-------|------|---------------|
| `acquisitions-enrichment` | `.claude/skills/acquisitions-enrichment/SKILL.md` | GUNAKAN SKILL INI setelah `import-program` atau sebagai bagian dari `ct-enum` untuk memperluas permukaan target ke brand induk / saudara / yang dia... |
| `attack-surface-expansion` | `.claude/skills/attack-surface-expansion/SKILL.md` | GUNAKAN SKILL INI setiap kali penemuan endpoint yang digerakkan JS telah plateau — yaitu /hunt telah menghasilkan ≥5 hipotesis NEG pada endpoint ha... |
| `auth-surface-enum` | `.claude/skills/auth-surface-enum/SKILL.md` | GUNAKAN SKILL INI selama recon (Fase 6) pada setiap target. Menambang header respons HTTP (CSP / CORS / X-* / Set-Cookie) dan endpoint OIDC discove... |
| `autonomous-queue` | `.claude/skills/autonomous-queue/SKILL.md` | Protokol antrean otonom untuk /walkaway dan /hunt — Discovery Harvest, Realism Gate, Time Budget, Stall Watchdog, Auto-Chain, Chain-First, dan Dept... |
| `browser-setup` | `.claude/skills/browser-setup/SKILL.md` | Penyediaan browser + MCP sekali jalan untuk env anggota — `bash .claude/tools/setup-mcp.sh` (disarankan): bundel `caido-mcp-server`, engine Playwright chromium+webkit, `chrome-devtools`, foxhound-mcp + addon + profil + unit systemd, dan `.mcp.json`. Jalankan sekali setelah... |
| `bug-bounty-blueprint` | `.claude/skills/bug-bounty-blueprint/SKILL.md` | GUNAKAN SKILL INI saat memilih prioritas kelas bug, merencanakan dorongan target 1-2 minggu, memutuskan fokus berbobot payout, atau menyelaraskan p... |
| `caido` | `.claude/skills/caido/SKILL.md` | GUNAKAN SKILL INI setiap kali membuat permintaan HTTP, memutar ulang permintaan, mencegat trafik, atau berinteraksi dengan proxy. Selalu utamakan C... |
| `callback-server` | `.claude/skills/callback-server/SKILL.md` | GUNAKAN SKILL INI ketika Anda perlu menangkap token OAuth dari korban, menangani callback SSRF buta, atau mengeksfiltrasi data dari XSS buta. Ini m... |
| `ct-enum` | `.claude/skills/ct-enum/SKILL.md` | GUNAKAN SKILL INI saat mengenumerasi subdomain via Certificate Transparency. Rantai fallback multi-sumber (chaos.projectdiscovery.io → rapiddns → c... |
| `dork` | `.claude/skills/dork/SKILL.md` | Skill OSINT dorking untuk recon bug bounty — CT-first (rapiddns/crt.sh) untuk subdomain, Yandex/Google/Bing untuk file/panel/kredensial. Mencakup e... |
| `email-inbox` | `.claude/skills/email-inbox/SKILL.md` | GUNAKAN SKILL INI kapan pun Anda membutuhkan alamat email nyata yang dapat dikendalikan untuk menerima email registrasi, OTP, kode 2FA, reset passw... |
| `exploit-generator` | `.claude/skills/exploit-generator/SKILL.md` | GUNAKAN SKILL INI setelah sinyal bermakna apa pun untuk mengubah analisis menjadi rencana eksploit terkendali. Ini menghasilkan request termodifika... |
| `foxhound` | `.claude/skills/foxhound/SKILL.md` | GUNAKAN SKILL INI ketika Anda perlu menggerakkan browser Firefox nyata — menavigasi halaman, mengisi form, mengklik tombol, menangkap trafik HTTP,... |
| `frontend-analysis` | `.claude/skills/frontend-analysis/SKILL.md` | Daftar periksa analisis front-end WAJIB. Jalankan SEMUA lima fase pada setiap target, setiap sesi. Jangan pernah lewati fase. Mencakup enumerasi so... |
| `graphql-recon` | `.claude/skills/graphql-recon/SKILL.md` | GUNAKAN SKILL INI setiap kali target mengekspos endpoint GraphQL. Mencakup introspeksi, enumerasi mutation, IDOR via query GraphQL, serangan batch... |
| `historical-recon` | `.claude/skills/historical-recon/SKILL.md` | GUNAKAN SKILL INI di awal recon setiap target untuk menarik URL historis/pasif dari Wayback Machine, Common Crawl, OTX, URLScan, dan crawler live.... |
| `js-recon` | `.claude/skills/js-recon/SKILL.md` | GUNAKAN SKILL INI di awal setiap target selama jam recon. Mencakup penemuan file JS, enumerasi source map, ekstraksi file lazy-loaded, grep kata ku... |
| `kill-switch` | `.claude/skills/kill-switch/SKILL.md` | GUNAKAN SKILL INI pada checkpoint 2 jam dan 4 jam selama sesi pengujian apa pun. Mendefinisikan apa yang dihitung sebagai sinyal, kapan melanjutkan... |
| `mudhaxk-os` | `.claude/skills/mudhaxk-os/SKILL.md` | GUNAKAN SKILL INI saat memulai program baru, menetapkan prioritas sesi, memutuskan apa yang akan dihunt berikutnya, atau menyelaraskan pekerjaan de... |
| `recon` | `.claude/skills/recon/SKILL.md` | "GUNAKAN SKILL INI saat memulai recon pada target baru, memperluas attack surface, atau berburu endpoint, secret, dan infrastruktur tersembunyi. Me... |
| `report-writer` | `.claude/skills/report-writer/SKILL.md` | GUNAKAN SKILL INI setiap kali menulis laporan bug. Menghasilkan laporan siap-kirim yang ringkas, teknis, tanpa hype atau teks hiasan. Gunakan seger... |
| `reporting-checklist` | `.claude/skills/reporting-checklist/SKILL.md` | GUNAKAN SKILL INI saat finding terlihat nyata dan Anda perlu mengubahnya menjadi laporan siap-kirim yang ringkas dengan disiplin bukti dan dampak. |
| `response-comparator` | `.claude/skills/response-comparator/SKILL.md` | GUNAKAN SKILL INI saat membandingkan respons baseline vs termodifikasi untuk mengonfirmasi IDOR, auth bypass, state corruption, atau privilege esca... |
| `reviewer` | `.claude/skills/reviewer/SKILL.md` | GUNAKAN SKILL INI setelah report-writer mendraf laporan, SEBELUM triager berjalan. Melakukan audit koherensi dokumen secara adversarial: (Step 0) m... |
| `scope-loader` | `.claude/skills/scope-loader/SKILL.md` | GUNAKAN SKILL INI saat memulai pekerjaan pada program target baru. Secara otomatis membuat struktur folder target, mengambil scope dan kebijakan pr... |
| `session-search` | `.claude/skills/session-search/SKILL.md` | GUNAKAN SKILL INI ketika diminta menemukan sesuatu dari sesi sebelumnya — sebuah token, endpoint, percakapan tentang suatu teknik, temuan sebelumny... |
| `target-startup-routine` | `.claude/skills/target-startup-routine/SKILL.md` | GUNAKAN SKILL INI di awal program baru atau saat meng-onboard file scope baru agar target mendapat pass startup yang bersih dan dapat diulang. |
| `triager` | `.claude/skills/triager/SKILL.md` | GUNAKAN SKILL INI sebelum mengirim laporan atau finding apa pun ke platform. Berperan sebagai triager platform yang skeptis — gerbang dampak substa... |
| `validator` | `.claude/skills/validator/SKILL.md` | GUNAKAN SKILL INI sebagai langkah review terpisah yang tidak bias sebelum mengirim temuan apa pun. Berperan sebagai opini kedua yang skeptis untuk... |

### Catatan
- Modul browser/MCP (bukan folder skill): `mcp__playwright-chromium__*`, `mcp__playwright-chromium-b__*`, `mcp__playwright-webkit__*`, `mcp__caido__*`, `mcp__foxhound__*`, `mcp__chrome-devtools__*` (di Hermes prefix server memakai underscore: `mcp__playwright_chromium__*`, `mcp__chrome_devtools__*`, dst.).
- Provisioning semua modul MCP di atas: `bash .claude/tools/setup-mcp.sh` (idempoten; binary `caido-mcp-server` dibundel di `.claude/tools/bin/`). Detail: `.claude/skills/browser-setup/SKILL.md`, `.claude/skills/caido/SKILL.md`, `.claude/skills/foxhound/SKILL.md`.
- Tidak ada skill remote/server MCP skill — hanya yang ada di `.claude/skills/`.
