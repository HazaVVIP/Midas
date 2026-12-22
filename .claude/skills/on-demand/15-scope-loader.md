---
name: scope-loader
description: GUNAKAN SKILL INI saat memulai pekerjaan pada program target baru. Secara otomatis membuat struktur folder target, mengambil scope dan kebijakan program, dan membangun CLAUDE.md khusus target agar sesi mendatang memuat konteks secara otomatis.
---

# Scope Loader — Penyiapan Target Baru

## Kapan Dijalankan
Jalankan ini di awal setiap engagement program baru, sebelum pengujian apa pun.

---

## Langkah 1 — Buat Struktur Folder Target

**Mac / Linux:**
```bash
PROGRAM="program-name"   # e.g. "apple", "adobe", "example-bugcrowd"
BASE=~/hacking/targets/$PROGRAM

mkdir -p $BASE/{notes,leads,primitives,findings,reports}
mkdir -p $BASE/cache/{requests,responses,js,endpoints}
echo "Folder structure created at $BASE"
```

**Windows PowerShell:**
```powershell
$PROGRAM = "program-name"   # e.g. "apple", "adobe", "example-bugcrowd"
$BASE = "$env:USERPROFILE\hacking\targets\$PROGRAM"

$folders = @("notes","leads","primitives","findings","reports",
             "cache\requests","cache\responses","cache\js","cache\endpoints")
$folders | ForEach-Object { New-Item -ItemType Directory -Force "$BASE\$_" | Out-Null }
Write-Host "Folder structure created at $BASE"
```

File `CLAUDE.md` di folder target dimuat otomatis oleh Claude Code setiap kali Anda menjalankan dari dalam folder itu. File ini berisi scope, kebijakan, gadget yang diketahui, dan riwayat submission — jadi Anda tidak perlu menjelaskan ulang target di awal sesi.

---

## Langkah 2 — Ambil Scope dan Kebijakan

### Bugcrowd
```
URL: https://bugcrowd.com/[program-slug]
Fetch: Scope tab, Out-of-scope tab, Rules of engagement, Reward ranges
Save to: [target-folder]/notes/scope-raw.md
```

### Intigriti
```
URL: https://app.intigriti.com/programs/[company]/[program]
Fetch: Scope section, Out of scope, Rules, Bounty table
Save to: [target-folder]/notes/scope-raw.md
```

### Yeswehack
```
URL: https://yeswehack.com/programs/[program-slug]
Fetch: Scope, Rules of engagement, Reward grid
Save to: [target-folder]/notes/scope-raw.md
```

### Apple / Self-Hosted
```
Apple: https://security.apple.com/security-bounty/
Other: fetch security.txt and program policy page
Save to: [target-folder]/notes/scope-raw.md
```

---

## Langkah 3 — Bangun CLAUDE.md Target
Buat `[target-folder]/CLAUDE.md`:

```markdown
# Target: [Program Name]
Platform: [Bugcrowd / Intigriti / Yeswehack / Zerocopter / Self-hosted]
Program URL: [URL]
Date Started: YYYY-MM-DD

## In-Scope Assets
[List from scope page — domains, subdomains, IP ranges, apps]

## Out of Scope
[Explicit exclusions from program policy]

## Testing Restrictions
[No automated scanning, test accounts required, etc.]

## Reward Tiers
| Severity | Range |
|----------|-------|
| P1 Critical | €X–€Y |
| P2 High | €X–€Y |
| P3 Medium | €X–€Y |
| P4 Low | €X–€Y |

## Tech Stack Fingerprint
[Fill during first session — informs which skills to prioritise]

| Layer | Technology | Evidence |
|-------|-----------|---------|
| Frontend | React / Angular / Vue / Other | JS bundle name / framework globals |
| Backend | Node / Rails / Django / Spring / Laravel | Error messages / headers / response format |
| Auth | JWT / Session cookie / OAuth provider | Authorization header format |
| Cloud | AWS / GCP / Azure / On-prem | Response headers (x-amzn-*, x-goog-*) |
| API style | REST / GraphQL / gRPC | Endpoint shape / Content-Type |
| CDN | CloudFront / Cloudflare / Fastly | Via header / CF-Ray header |
| DB hints | Postgres / MySQL / MongoDB | Error message fragments |

**Why this matters:**
- AWS detected → SSRF payload targets IMDSv1 first
- GraphQL detected → run `10-graphql-recon.md` immediately
- JWT auth → run JWT manipulation in `05-privesc.md`
- Rails/Django → check for mass assignment patterns
- React SPA → run `11-js-recon.md` for source map extraction

## Auth Model
[JWT / Session cookie / OAuth — fill in after initial recon]
Token location: [Authorization header / Cookie / LocalStorage]
Token lifetime: [e.g. 24h / session-scoped / unknown]

## Endpoint History
[Running log of all significant endpoints discovered — never re-map what's already here]

| Date | Method | Path | Notes |
|------|--------|------|-------|
| YYYY-MM-DD | GET | /api/user/{id} | returns PII, tested for IDOR |

## Vuln History Per Target
[What has been found and tested — prevents re-testing dead paths]

| Date | Bug class | Endpoint | Result | Filed? |
|------|-----------|----------|--------|--------|
| YYYY-MM-DD | IDOR | POST /api/user/{id}/email | Confirmed P1 chain | Yes |
| YYYY-MM-DD | Auth | GET /api/session/refresh | 403 consistent — dead | No |

## Known Gadgets (discovered during engagement)
[Updated as you find primitives — link to file in primitives/]

## Previous Findings (submitted)
| Date | Title | Severity | Status | Payout |
|------|-------|----------|--------|--------|

## Return Visit Notes
[What to check on next visit — new features, partial signals, JS diff targets]
```

---

## Langkah 4 — File Catatan Sesi Awal
Buat file catatan sesi sebelum memulai:

**Mac / Linux:**
```bash
cat > $BASE/notes/session-$(date +%Y-%m-%d).md << 'EOF'
# Session: [Program Name] — [Date]

## Today's Focus
[Bug class: auth / IDOR / chain / P4 sweep]
Kill switch: 2hr checkpoint at [time], 4hr cut at [time]

## Endpoints Tested
(fill as you go)

## Signals Observed
(fill as you go)

## Dead Ends (don't repeat)
(fill as you go)
EOF
```

**Windows PowerShell:**
```powershell
$date = Get-Date -Format "yyyy-MM-dd"
@"
# Session: [Program Name] — $date

## Today's Focus
[Bug class: auth / IDOR / chain / P4 sweep]
Kill switch: 2hr checkpoint at [time], 4hr cut at [time]

## Endpoints Tested

## Signals Observed

## Dead Ends (don't repeat)
"@ | Out-File "$BASE\notes\session-$date.md" -Encoding utf8
```

---

## Langkah 5 — Verifikasi Sebelum Pengujian
- [ ] Folder target dibuat dengan semua subfolder
- [ ] Scope diambil dan disimpan ke notes/scope-raw.md
- [ ] CLAUDE.md memiliki aset dalam scope yang tercantum
- [ ] Aset di luar scope dicatat dengan jelas
- [ ] Platform teridentifikasi (memengaruhi format submission)
- [ ] Timer kill switch di-set

---

## Menjalankan Sesi

**Mac / Linux:**
```bash
cd ~/hacking/targets/[program] && npx claude@latest < sessions/[session]/PROMPT.md

# Overnight (skip permission prompts):
cd ~/hacking/targets/[program] && npx claude@latest --dangerously-skip-permissions < sessions/[session]/PROMPT.md
```

**Windows PowerShell:**
```powershell
cd $env:USERPROFILE\hacking\targets\[program]
npx claude@latest < sessions\[session]\PROMPT.md

# Overnight:
npx claude@latest --dangerously-skip-permissions < sessions\[session]\PROMPT.md
```

> Selalu gunakan `npx claude@latest` — bukan `claude` polos. Ini bekerja di semua sistem terlepas dari apakah Claude Code terinstal global.

Claude Code memuat otomatis saat dijalankan dari folder target:
- `~/hacking/hacking-identity.md` (identitas dan aturan global Anda — lihat di bawah)
- `[target-folder]/CLAUDE.md` (scope dan konteks khusus target)

---

## File Identitas Global
Buat `~/hacking/hacking-identity.md` sekali. Claude Code memuat ini secara otomatis untuk semua target.

**Mac / Linux:** `~/hacking/hacking-identity.md`
**Windows:** `%USERPROFILE%\hacking\hacking-identity.md`

```markdown
# Mudhaxk — Global Hacking Identity

## Specialisations (highest win rate)
1. Auth lifecycle bugs — email change IDOR, session invalidation, 2FA bypass
2. IDOR on account objects — profile update, org/team isolation, batch endpoints
3. State corruption — Apple pattern (action sequences that break account state)

## Proven Chains
- Chain #1: Email change IDOR → password reset → ATO (P1)
- Chain #3: 2FA disable IDOR → credential attack → ATO (P1)
- Chain #5: State corruption → account inaccessibility (P1 DoS)

## Rules
- Always run 03-auth-sweep.md first on every target
- Submit every P4 at end of day — cash flow matters
- 48-hour rule: if chain doesn't connect in 48hr, submit gadgets standalone
- POC or GTFO — never submit without working reproduction steps
- Kill switch: 2hr checkpoint, 4hr hard drop (see 08-kill-switch.md)

## Platforms
Bugcrowd, Intigriti, Yeswehack, Zerocopter, Apple Security Research
```
