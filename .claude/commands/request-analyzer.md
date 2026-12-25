---
name: request-analyzer
description: Menganalisis request HTTP dan mengeluarkan checklist pengujian manual PLUS prompt Claude Code CLI siap-tempel dengan hanya skill spesifik yang dibutuhkan. Tidak ada request HTTP yang dibuat. Gunakan ini untuk merencanakan pengujian secara murah sebelum memulai sesi hunting.
---

# Request Analyzer

## Tujuan
Anda memberi saya sebuah request. Saya memberi Anda:
1. Checklist pengujian manual yang diprioritaskan
2. Perintah CLI siap-tempel yang memulai sesi tertarget dengan HANYA skill yang relevan untuk request ini

Ini menjaga biaya token minimal — alih-alih memuat semua 59 skill, sesi hunting hanya memuat 3-5.

## Cara Memanggil
```
/request-analyzer [paste raw HTTP request]
```
Atau berikan file:
```
/request-analyzer --file sessions/current/requests/user-profile.txt
```
Atau simpan request Anda ke file .txt dan berikan di Claude Code CLI:
```powershell
# PowerShell — pass request file directly to Claude Code headless
claude -p "$(Get-Content request-analyzer-prompt.txt)" --dangerously-skip-permissions < request.txt
```

---

## Step 0 — Muat Bobot Intel (jika tersedia)
Sebelum skoring, periksa bobot yang disesuaikan spesifik target:
```
Read targets/[target]/notes/scoring-weights.md (if exists)
Read targets/[target]/notes/failure-patterns.md (if exists)
```
Jika scoring-weights.md ada: gunakan bobot yang disesuaikan alih-alih default.
Jika failure-patterns.md ada: endpoint apa pun yang cocok dengan pola mati → segera skor -5 (lewati).

## Dimensi Analisis

### Dimensi 1 — Sinyal Identitas (ID yang Dapat Ditukar)
- ID numerik di path URL, query string, atau body JSON
- UUID atau alamat email sebagai identifier
- org_id, team_id, workspace_id, tenant_id
- ID berurutan atau dapat diprediksi
- ID berenkode base64

### Dimensi 2 — Sinyal Auth
- JWT Bearer → decode, catat algoritma, periksa klaim role/plan
- Cookie sesi → catat HttpOnly, SameSite
- OTP/token di body → periksa replay, brute, binding
- Tanpa auth → uji endpoint tanpa header auth

### Dimensi 3 — Permukaan Input
- Field JSON → mass assignment (tambahkan role, isAdmin, plan, admin)
- Param URL → param tersembunyi, titik injeksi
- Body XML → XXE
- Multipart → bypass upload file
- Param mirip template → SSTI {{7*7}}

### Dimensi 4 — State dan Urutan
- Apakah ini langkah 2 dari suatu alur? Uji memanggil tanpa langkah 1
- Alur kerja multi-langkah → coba lewati langsung ke sini
- Token di body → uji replay, kedaluwarsa, penggunaan ulang lintas akun

### Dimensi 5 — Tech Stack
- JWT → serangan JWT (alg/none, claim tampering)
- GraphQL → introspection, batching
- Content-Type: xml → XXE
- Param URL/webhook → SSRF
- Param redirect/next → open redirect

---

## Skor Permukaan Pra-Hunt
Sebelum melakukan analisis penuh, skor endpoint ini:
```
+3  auth-related (login, OTP, token, session, 2FA)
+3  financial or state-changing (payment, transfer, balance, activate)
+2  user-controlled identifier (user_id, email, org_id, account_id)
+2  multi-step workflow (step 2+ of a flow, confirmation, activation)
-2  static or retrieval only (GET with no side effects)
-3  already-tested bug class on this exact endpoint
```
Keputusan:
- Skor ≤ 0 → keluarkan "LOW PRIORITY — skip unless no better targets exist" lalu berhenti
- Skor 1–3 → keluarkan "MEDIUM — only test after higher-priority surfaces"
- Skor ≥ 4 → lanjutkan dengan analisis penuh di bawah

---

## Pemetaan Skill
| Sinyal | Muat Skill Ini |
|--------|-----------------|
| ID user/org/team yang dapat ditukar | uji IDOR manual (lihat `recon`) |
| Token JWT Bearer | uji manipulasi JWT manual |
| OTP/token di body | uji replay/race OTP (lihat `email-inbox`) |
| Alur multi-langkah / state | uji state corruption manual |
| Field mass assignment | uji mass assignment manual |
| Body XML/SOAP | xxe |
| Upload file / multipart | file-upload |
| GraphQL | graphql-recon |
| Param URL/webhook | ssrf |
| Param template terefleksi | ssti |
| Param redirect/next/url | open-redirect |
| WebSocket | websocket |
| Finansial/kupon | uji business-logic/race manual |
| Asersi SAML | saml-sso |

---

## Output — Hasilkan Persis Ini

```
## Request Analysis: [METHOD] [PATH]
Host: [host]
Auth: [auth type detected]
Key fields: [swappable/interesting fields identified]

## Manual Testing Checklist

RED — Test These First Manually
[ ] [TEST-1]: [exact mutation] → [what 200/data looks like]
[ ] [TEST-2]: ...

YELLOW — Medium Priority
[ ] [TEST-3]: ...

GREEN — Quick Wins
[ ] [TEST-4]: ...

---
## Ready CLI Prompt

Save this request as request.txt then run in PowerShell:

claude -p "PROMPT_BELOW" --dangerously-skip-permissions

PROMPT_BELOW:
Load skills: Read .claude/skills/[skill1]/SKILL.md and Read .claude/skills/[skill2]/SKILL.md

Target: [host]
Endpoint: [METHOD] [path]

Hypothesis: [specific testable hypothesis based on analysis]

Test sequence:
1. [Most likely test — exact payload/mutation]
2. [Second test]
3. [Third test]

POC or GTFO. Confidence threshold: 60% for leads, 85% for primitives.
Save signals to targets/[program]/leads/. Use Caido MCP for HTTP.
If stepping away: keep going, write notes for compaction recovery.
---

## Fill In After Manual Testing
[Paste what you tried and what you saw — then re-run with this filled in]
```

---

## Deteksi Chain Dini
Setelah menskor semua endpoint, periksa:
- Apakah ada 2+ endpoint dengan sinyal skor 40–69% yang berbagi objek user, alur kerja, atau tipe identifier yang sama?
- Jika ya: tandai sebagai kandidat chain-exploration di output dengan label CHAIN CANDIDATE

Ini menangkap bug multi-langkah pada fase analisis sebelum token eksploitasi dikeluarkan.

## Penghematan Token
- Semua 59 skill dimuat: ~50,000 token konteks per sesi
- 2-3 skill tertarget dimuat: ~3,000-6,000 token per sesi
- Penghematan: 85-94% per sesi hunting tertarget
