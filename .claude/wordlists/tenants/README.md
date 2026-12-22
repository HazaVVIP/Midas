# Wordlist Tenant

Wordlist per-industri untuk skill `tenant-enum`. Setiap file berisi satu slug per baris, huruf kecil, dinormalisasi ASCII.

## Tersedia

| File | Baris | Cakupan | Sumber / kadensi refresh |
|------|-------|----------|--------------------------|
| `nl-care-orgs.txt` | ~310 | Top ~80% pasien perawatan dewasa NL (campuran terkurasi dari Wayback-confirmed + penyedia perawatan utama + GGZ + thuiszorg + revalidatie) | Refresh **kuartalan** dari CIBG / NZA. Lihat sourcing di bawah. |
| `nl-childcare.txt` | ~430 | Rantai daycare/BSO NL utama + slug berpola LRK dari SDB Kindplanner waymore | Refresh **kuartalan** dari LRK. |
| `nl-municipalities.txt` | 325 | Semua gemeentes NL saat ini (95%+ dari 342 resmi per 2024) | Refresh **tahunan** pasca-merger kotamadya. Ditarik via Wikipedia API parse dari `Lijst_van_Nederlandse_gemeenten`. |

## Cara ini disumberkan

### Metode 1 — Wikipedia API (digunakan untuk gemeentes, sebagian berhasil untuk healthcare)
```bash
curl -sk "https://nl.wikipedia.org/w/api.php?action=parse&page=Lijst_van_Nederlandse_gemeenten&format=json&prop=wikitext" \
-o _gemeenten-wikitext.json
# Then Python parse with row-aware regex
```
Bekerja baik untuk gemeentes (mendapat 326 dari 342). Tidak bekerja untuk organisasi healthcare karena cakupan kategori Wikipedia penyedia perawatan NL jarang (~4 entri dikembalikan).

### Metode 2 — Kurasi manual dari registri otoritatif (digunakan untuk nl-care-orgs + nl-childcare)
Sumber otoritatif sebenarnya memerlukan unduhan atau akses API:
- **CIBG zorginstellingen**: https://www.toetreding-zorgaanbieders.nl/registratie-azv (NZA WTZA register) — UI web yang dapat dicari; unduhan massal memerlukan perjanjian mitra
- **Vektis AGB-register**: https://www.vektis.nl/standaarden/agb-z (zorgaanbieders) — API berbayar, registri lengkap ~80,000 penyedia
- **LRK childcare**: https://www.duo.nl/zakelijk/kinderopvang/landelijk-register/ (DUO Landelijk Register Kinderopvang) — ~16,000 lokasi aktif; CSV tersedia via DUO open data
- **CBS gemeentes**: https://opendata.cbs.nl (bulk CSV)
- **Rantai penyedia perawatan NL** (Wikipedia, laporan healthcare, daftar NZA top-50): digabung manual

`nl-care-orgs.txt` saat ini adalah **daftar terkurasi ~310 penyedia terkenal yang mencakup top ~80% populasi pasien**. Untuk mencapai ~3,000 penyedia penuh di register AGB-Z, ikuti prosedur **Quarterly Refresh** di bawah.

## Prosedur Refresh Kuartalan

Untuk setiap wordlist, pada pengingat kalender:

### `nl-care-orgs.txt` (berikutnya: 2026-08-02)
1. Unduh Vektis AGB-Z register ATAU scrape https://www.zorgkaartnederland.nl/instellingen (~5,000 entri, berpaginasi)
2. Filter ke `agb_type IN ('22','42','94','40','41','43')` (instellingen, bukan praktisi individual)
3. Strip sufiks `Stichting / BV / NV / Holding / Group / Foundation`
4. Normalisasi via aturan slug `tenant-enum` (huruf kecil, ASCII, hyphenate)
5. Dedupe dengan daftar saat ini, tambahkan entri baru
6. Commit dengan cap tanggal

### `nl-childcare.txt` (berikutnya: 2026-08-02)
1. Unduh dari DUO LRK open data: https://www.duo.nl/open_onderwijsdata/databestanden/kinderopvang/ → CSV "Landelijk Register Kinderopvang"
2. Ekstrak field `naam_oko` (nama organisasi)
3. Pipeline normalisasi yang sama
4. Dedupe + append

### `nl-municipalities.txt` (berikutnya: 2027-01-01 — tahunan)
1. Jalankan ulang Wikipedia API parse:
```bash
curl -sk "https://nl.wikipedia.org/w/api.php?action=parse&page=Lijst_van_Nederlandse_gemeenten&format=json&prop=wikitext"
```
2. Ekstrak ulang link kolom pertama per snippet `parse_gemeenten.py` (lihat git history direktori ini untuk parser yang bekerja)
3. Dedupe + replace

## Format
- Satu slug per baris
- Huruf kecil
- Hanya ASCII (decode `ä→a`, `ë→e`, dll.)
- Tanpa spasi (gunakan `-` atau tanpa separator — skill `tenant-enum` mencoba keduanya saat brute-force)
- Strip sufiks legal (BV, NV, Inc, Stichting, Foundation, Group)

## Contoh normalisasi slug
`Stichting Pluryn (zorg voor mensen met een beperking)` → `pluryn`
`Cordaan Groep B.V.` → `cordaan`
`Aafje thuiszorg, huizen, zorghotels` → `aafje`

## Untuk menambahkan industri lain
| Industri | Sumber-kebenaran |
|----------|-----------------|
| Bank EU | EBA register of credit institutions |
| Healthcare AS | NPI/NPPES registry |
| SaaS Inggris generik | Top-1M company-name slugs (Crunchbase / OpenCorporates) |
| Energi/utilitas Belanda | ACM register |
| Asuransi Belanda | DNB register |
