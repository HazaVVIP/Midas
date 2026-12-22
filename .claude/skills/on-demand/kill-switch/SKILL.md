```markdown
---
name: kill-switch
description: GUNAKAN SKILL INI pada checkpoint 2 jam dan 4 jam selama sesi pengujian apa pun. Mendefinisikan apa yang dihitung sebagai sinyal, kapan harus melanjutkan, kapan menggunakan aturan ekstensi, dan kapan harus drop. Kerangka keputusan yang tidak dapat ditawar.
---

# Kill Switch — Kerangka Keputusan

## Aturannya
- **2 jam, tidak ada sinyal bermakna → turunkan target/endpoint**
- **4 jam, tidak ada gadget terkonfirmasi → drop sepenuhnya. Tanpa pengecualian.**
- **Sinyal lemah tetapi nyata → satu blok ekstensi terfokus 2 jam dengan hipotesis spesifik**

---

## Apa yang Dihitung sebagai Sinyal

| Observasi | Tingkat Sinyal | Tindakan |
|-------------|-------------|--------|
| Status code HTTP berbeda saat menukar ID pengguna lain (200 vs 403) | **Kuat** | Kejar segera — konfirmasi IDOR |
| Response mengembalikan field data yang tidak terlihat di UI | **Kuat** | Dokumentasikan semua field. Periksa PII, token, state sensitif |
| Pesan error mereferensikan path internal, tabel DB, atau stack trace | **Kuat** | Petakan arsitektur internal. Memberi makan basis data chain |
| JWT diterima dengan klaim role termodifikasi | **Kuat** | Upaya P1 segera — uji endpoint admin sekarang |
| Sesi tetap valid setelah perubahan password | **Kuat** | Auth/state corruption. Chain menuju ATO |
| Endpoint perubahan email menerima ID pengguna lain | **Kuat** | Gadget 1 dari Chain #1. Hentikan semuanya dan kejar |
| Akun masuk ke state rusak setelah urutan tindakan | **Kuat** | Pola Apple. Dokumentasikan setiap langkah dengan hati-hati |
| Endpoint merespons sedikit lebih lambat dalam kondisi tertentu | **Lemah** | Aturan ekstensi: satu blok 2 jam dengan hipotesis race condition |
| Inkonsistensi auth sedikit — tidak jelas tetapi nyata | **Lemah** | Aturan ekstensi: bentuk hipotesis spesifik dan uji |
| "Saya merasa ada yang salah di sini" | **Bukan sinyal** | Lanjut. Intuisi saja tidak menghentikan jam |
| Target terlihat kompleks dan menarik | **Bukan sinyal** | Kompleksitas bukan sinyal. Tetap pada jam |

---

## Keputusan Checkpoint 2 Jam

```
STOP. Look at what you've tested in the last 2 hours.

Question: Have you seen at least 1 anomalous response?

YES (strong signal):
→ Document the specific signal
→ Form a specific hypothesis: "I believe X endpoint is vulnerable to Y because Z"
→ Continue for up to 2 more focused hours on that specific signal
→ Do NOT go broad — stay focused on the confirmed signal

WEAK (something inconsistent but unclear):
→ Apply the extension rule:
- One additional 2-hour block maximum
- Must have a specific hypothesis written down before continuing
- Example: "Endpoint /api/user/email behaves differently for IDs 100-200 vs others.
Hypothesis: IDs 100-200 are admin accounts. Testing: swap victim ID from that range."
- If still nothing after extension block → drop immediately

NO (nothing anomalous):
→ Downgrade this target/endpoint now
→ Move to the next check in your sweep
→ Log the dead end in notes/ for this session
→ Do not talk yourself into staying
```

---

## Hard Cut-Off 4 Jam

```
STOP. No exceptions.

Question: Do you have a confirmed gadget?
(Confirmed = tested, works, reproducible. Not "I think it might work.")

YES (confirmed gadget):
→ Save to primitives/ immediately
→ Begin gadget 2 confirmation (see 07-chain-protocol.md)
→ Set a new 2-hour block specifically for gadget 2

PARTIAL (something promising but not confirmed):
→ Submit any P4s worth submitting from what you found
→ Log the partial signal in leads/ with a specific hypothesis
→ Return tomorrow with fresh eyes and a written plan
→ Close the session — do not extend past 4 hours

STILL EXPLORING (no gadget, just browsing):
→ Drop this target. Now.
→ This is how days disappear.
→ Log in notes/ what you tested and why it didn't produce signals
→ Move to next target
```

---

## Aturan Chain Hari ke-2
**Jangan pernah menghabiskan hari kedua pada chain dengan hanya 1 gadget terkonfirmasi.**

```
Before starting Day 2 of a chain attempt:
[ ] Gadget 1: confirmed, saved to primitives/
[ ] Gadget 2: confirmed independently, saved to primitives/
[ ] Both tested in isolation, clean session

If gadget 2 is NOT confirmed before Day 2:
→ Submit gadget 1 as standalone P3/P4 today
→ Do not start Day 2 chain work
→ A submitted P3 today > a potential P1 that never ships
```

---

## Aturan Akhir Hari
**Tidak ada yang dibawa tanpa dikirim. Kirim semuanya di akhir setiap hari pengujian.**

```
Before closing the laptop:
[ ] All confirmed findings submitted (P1 through P4)
[ ] All individual gadgets submitted (even if chain didn't connect)
[ ] Partial chains: submit individual gadgets with chain potential note
[ ] Notes session file updated with what was tested today
[ ] Tomorrow's specific target and bug class written down
```

---

## Cara Menerapkan Ini Selama Sesi
Di awal setiap sesi, set penanda waktu eksplisit:
```
Session start: [time]
2-hour checkpoint: [start time + 2h]
4-hour hard cut: [start time + 4h]
```

Di setiap checkpoint, hentikan apa yang Anda lakukan dan jalankan pohon keputusan di atas. Jangan lewati checkpoint karena "Saya hampir menemukan sesuatu."

---

## Pemicu Pergantian Permukaan Tengah Sesi (Jangan Tunggu Checkpoint 2 Jam)

Pola ini harus memicu pivot segera — jangan menggiling sampai jam:

| Pola | Tindakan |
|---------|--------|
| 30 menit pada endpoint yang sama tanpa variasi response | Ganti permukaan sekarang. Bukan di jam ke-2. Sekarang. |
| 3 endpoint diuji berturut-turut, semua mengembalikan status identik terlepas dari input | Polanya mati. Ganti kelas bug sepenuhnya. |
| Anda telah mencoba 5+ variasi payload tanpa perbedaan | Anda tidak akan mematahkan ini dengan lebih banyak payload. Pindah. |
| Anda telah membuka tab Caido yang sama lebih dari 10 kali mencoba hal berbeda | Tunnel vision. Drop. |
| Anda memodifikasi parameter yang sama selama >20 menit | Entah eskalasi (skor, jalankan `07-chain-protocol`) atau tinggalkan. Tidak ada di antaranya. |

**Aturannya:** Variasi adalah sinyal. Tidak ada variasi = tidak ada bug di jalur ini. Ganti.

---

## Pelacakan Signal-to-Noise (Berjalan di Latar — Usaha Rendah)

Di akhir setiap sesi, tambahkan satu baris ke `cache/signal-log.tsv`:

```
date	target	skill_used	signals_observed	confirmed_bugs	session_minutes
2026-04-19	apple	auth-sweep	2	1	90
2026-04-19	apple	idor-sweep	0	0	45
```

Setelah 20+ sesi ini menjadi dataset pribadi:
- Skill mana yang menghasilkan sinyal paling sering pada target Anda
- Kelas bug mana yang memiliki tingkat konfirmasi terbaik untuk Anda
- Target mana yang layak dikunjungi kembali vs di-drop

Perhalus model skoring Anda berdasarkan data nyata, bukan intuisi.
```
