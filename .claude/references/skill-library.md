## Pustaka Skill (semua skill teknik + plumbing — lokal)

**Sebelum menguji kelas bug apa pun, muat skill yang relevan.** Semua skill teknik ada di bawah `.claude/skills/on-demand/<name>/SKILL.md`.

### Menemukan skill teknik
```bash
ls .claude/skills/on-demand/                                        # browse all directories
grep -rli "<bug class / keyword>" .claude/skills/on-demand/*/SKILL.md   # search by content
grep -B1 "^description:" .claude/skills/on-demand/*/SKILL.md | grep -i "<keyword>"  # search by description line
```
Lalu `Read .claude/skills/on-demand/<name>/SKILL.md`. Selalu muat skill yang relevan SEBELUM menguji kelas bug.

### Skill Plumbing Lokal (Baca dari disk)

| Skill | Path | Kapan |
|-------|------|------|
| Validator | `.claude/skills/on-demand/13-validator.md` | Setelah setiap finding |
| Reviewer | `.claude/skills/on-demand/reviewer/SKILL.md` | Sebelum triager, setelah draf laporan |
| Triager | `.claude/skills/on-demand/triager/SKILL.md` | Setelah reviewer, sebelum submission |
| Report Writer | `.claude/skills/on-demand/report-writer/SKILL.md` | Menyusun laporan siap-submit |
| Reporting Checklist | `.claude/skills/on-demand/reporting-checklist/SKILL.md` | Sebelum finalisasi laporan apa pun |
| Caido | `.claude/skills/on-demand/caido/SKILL.md` | Integrasi Caido dan protokol replay |
| Console API | `.claude/skills/on-demand/console-api/SKILL.md` | Sinkronkan findings/reports/responses ke Mudhaxk Console — posting + jaga tetap terkini |
| Playwright-Chromium | `mcp__playwright-chromium__*` | **Browser primer** — chrome-for-testing terisolasi, di-proxy Caido; tidak diblokir Google |
| Brave Browser | `mcp__chrome-devtools__*` | Chromium alternatif untuk pekerjaan non-Google — Brave via Chrome DevTools MCP |
| WebKit (Safari) | `mcp__safari-webkit__*` | Engine Safari via Playwright MCP — perilaku spesifik WebKit |
| Foxhound | `.claude/skills/on-demand/foxhound/SKILL.md` | **Google OAuth** (Firefox) — terbukti end-to-end; playwright-chromium juga melewati tembok CDP |
| Email Inbox | `.claude/skills/on-demand/email-inbox/SKILL.md` | Auth, OTP, alur email |
| JS Recon | `.claude/skills/on-demand/11-js-recon.md` | Penemuan JS dan ekstraksi endpoint |
| Historical Recon | `.claude/skills/on-demand/12-historical-recon.md` | Koleksi URL pasif Wayback/crawler |
| CT Enum | `.claude/skills/on-demand/ct-enum/SKILL.md` | Enumerasi subdomain |
| Dork | `.claude/skills/on-demand/dork/SKILL.md` | OSINT dorking |
| Recon | `.claude/skills/on-demand/recon/SKILL.md` | Kompendium recon |
| Frontend Analysis | `.claude/skills/on-demand/frontend-analysis/SKILL.md` | Pemetaan endpoint/sink sisi-klien |
| Request Analyzer | `.claude/skills/on-demand/request-analyzer/SKILL.md` | Checklist pengujian request HTTP |
| GraphQL Recon | `.claude/skills/on-demand/graphql-recon/SKILL.md` | Introspeksi dan pengujian GraphQL |
| Response Comparator | `.claude/skills/on-demand/response-comparator/SKILL.md` | Perbandingan response baseline vs modified |
| Attack Surface Expansion | `.claude/skills/on-demand/attack-surface-expansion/SKILL.md` | Penemuan endpoint beyond-JS |
| Auth Surface Enum | `.claude/skills/on-demand/auth-surface-enum/SKILL.md` | Pemetaan infrastruktur auth |
| Acquisitions Enrichment | `.claude/skills/on-demand/acquisitions-enrichment/SKILL.md` | Ekspansi brand induk/saudara |
| Target Startup | `.claude/skills/on-demand/target-startup-routine/SKILL.md` | Onboarding target 15 menit pertama |
| Scope Loader | `.claude/skills/on-demand/15-scope-loader.md` | Pembuatan folder target dan penyiapan scope |
| Session Search | `.claude/skills/on-demand/14-session-search.md` | Pencarian log sesi sebelumnya |
| Kill Switch | `.claude/skills/on-demand/08-kill-switch.md` | Kerangka keputusan sesi |
| Bug Bounty Blueprint | `.claude/skills/on-demand/bug-bounty-blueprint/SKILL.md` | Perencanaan prioritas target |
| Mudhaxk OS | `.claude/skills/on-demand/mudhaxk-os/SKILL.md` | Strategi tingkat atas |
| Autonomous Queue | `.claude/skills/on-demand/autonomous-queue/SKILL.md` | Protokol walkaway/loop |
| Exploit Generator | `.claude/skills/on-demand/exploit-generator/SKILL.md` | Konversi signal-to-exploit |
