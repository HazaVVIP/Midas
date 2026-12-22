---
name: recon
description: "GUNAKAN SKILL INI saat memulai recon pada target baru, memperluas attack surface, atau berburu endpoint, secret, dan infrastruktur tersembunyi. Mencakup enumerasi subdomain, penemuan konten, penemuan secret, analisis JS, recon infra cloud, otomasi, dan recon berbantuan AI di seluruh 148 teknik ekstraksi CTBB."
---

# Recon — Kompendium Teknik CTBB (148 teknik)

## Kondisi Pemicu
- Memulai engagement atau sesi target baru
- Pivot ke attack surface baru setelah 5 hipotesis NEG berturut-turut
- Mencari endpoint, subdomain, atau infrastruktur legacy tersembunyi
- Berburu secret, kredensial, atau kebocoran source code
- Mengenumerasi aset cloud atau infrastruktur DNS
- Mengotomatiskan alur kerja penemuan

## Ikhtisar Fase
1. **Asset Discovery** — subdomain, rentang IP, akuisisi, infra cloud
2. **Content Discovery** — endpoint tersembunyi, versi API, fuzzing berbasis wordlist
3. **Secret & Credential Discovery** — file JS, riwayat git, variabel env, API key
4. **Analisis JS / Frontend** — ekstraksi endpoint, mining parameter, perburuan sink
5. **Cloud & Infrastruktur** — S3, GCP, Azure, endpoint metadata, fingerprinting CDN
6. **Otomasi** — tooling alur kerja, penyiapan pipeline, recon berbantuan AI

---

## Teknik Ekstraksi CTBB

### Enumerasi Direktori via Symlink + Error Oracle
**Kelas:** Directory Traversal / Reconnaissance  
**Episode:** Ep. 132  
**Cara:** Buat symlink arsip yang menunjuk ke direktori kandidat (mis. `/etc/`, `/var/www/html/`). Lalu unggah arsip kedua yang berisi entri file dengan nama sama dengan symlink, mencoba menimpanya. Jika direktori ada, penulisan ke path target symlink berhasil atau gagal dengan error izin; jika direktori tidak ada, error "no such file" berbeda dikembalikan. Ini mengenumerasi keberadaan direktori tanpa membaca konten file.  
**Pemicu:** Setelah mengonfirmasi ekstraksi symlink arsip; gunakan diferensial error untuk memetakan direktori filesystem sebelum menargetkan file spesifik.

### Penemuan Fitur AI via Halaman Dukungan
**Kelas:** Recon / AI Attack Surface Mapping  
**Episode:** Ep. 117  
**Cara:** Cari dokumentasi dukungan/bantuan target untuk menyebut AI, chatbot, assistant, atau fitur copilot. Halaman dukungan menjelaskan kemampuan AI dalam bahasa polos sebelum fitur menonjol di UI, mengungkap endpoint tersembunyi atau beta. Kombinasikan dengan dorking Google menggunakan `site:target.com AI` atau `site:support.target.com chatbot`. Periksa changelog/release notes untuk penyebutan "AI" untuk menentukan kapan fitur diperkenalkan. Ini memunculkan endpoint bertenaga AI yang tidak ditautkan dari navigasi aplikasi utama.  
**Pemicu:** Target mana pun dengan portal dukungan atau changelog yang menyebut fitur AI harus di-probe untuk endpoint terkait sebelum fitur diumumkan secara publik.

### Google Dorking untuk Fitur AI
**Kelas:** Recon / AI Attack Surface Mapping  
**Episode:** Ep. 117  
**Cara:** Gunakan query dork Google untuk menemukan endpoint bertenaga AI yang diekspos target, seperti `site:target.com "api/chat"`, `site:target.com "copilot"`, `site:target.com inurl:ai`, atau `site:target.com filetype:js "llm"`. Periksa bundle JS untuk rute API yang menyertakan "chat", "complete", "generate", "embedding", atau nama penyedia model (OpenAI, Anthropic, Cohere). Cari pesan error yang membocorkan nama model atau versi API di source JS. Ini memunculkan endpoint yang tidak ditautkan dari navigasi utama yang mungkin memiliki auth lebih lemah.  
**Pemicu:** Target mana pun dalam scope dengan aplikasi web; jalankan sebagai recon standar sebelum sesi apa pun.

### Recon AI via Changelog dan Pengumuman Fitur
**Kelas:** Recon / AI Attack Surface Mapping  
**Episode:** Ep. 117  
**Cara:** Pantau changelog, release notes, blog post, dan media sosial target untuk penyebutan peluncuran fitur AI/ML. Fitur AI baru sering dikirim dengan kontrol keamanan tidak lengkap karena dibangun cepat dan model ancaman tim keamanan belum mengejar attack surface khusus AI. Berlangganan RSS changelog target, set Google Alerts untuk "[target] AI" atau "[target] chatbot", dan gunakan Wayback Machine untuk mendiff halaman changelog terbaru. Serang dalam 30 hari pertama setelah peluncuran fitur AI saat paling tidak mengeras.  
**Pemicu:** Program target mana pun dengan changelog atau blog publik; jalankan sebagai pemantauan latar untuk semua target aktif.

### Pemantauan Aset Baru AWS via Tool Scrape
**Kelas:** Recon / Asset Discovery  
**Episode:** Ep. 13  
**Cara:** AWS secara berkala menerbitkan daftar rentang IP dan domain endpoint layanan baru dalam format JSON di `https://ip-ranges.amazonaws.com/ip-ranges.json` dan feed serupa. Pemantauan otomatis feed ini, dikombinasikan dengan certificate transparency logs dan pemantauan DNS, memungkinkan pemburu bug mengidentifikasi subdomain dan rentang IP yang baru terdaftar milik organisasi target sebelum mengeras. Aset baru sering dikerahkan dengan konfigurasi default, hardening keamanan minimal, dan mungkin mengekspos endpoint debug. Menyiapkan cron job atau pipeline continuous integration untuk mendiff feed ini terhadap aset yang diketahui memberikan peringatan dini attack surface baru.  
**Pemicu:** Jadwalkan skrip untuk polling CT logs (via API `crt.sh`) dan feed rentang IP AWS setiap hari, diff terhadap aset yang diketahui sebelumnya, dan beri peringatan pada penerbitan sertifikat atau penetapan IP baru yang cocok dengan ASN atau pola domain organisasi target.

### Axiom untuk Penskalaan Recon Terdistribusi
**Kelas:** Recon / Cloud Infrastructure Scaling  
**Episode:** Ep. 15  
**Cara:** Axiom adalah framework untuk menyediakan dan mengelola armada instance VPS cloud (DigitalOcean, Linode, AWS, Azure) untuk tooling keamanan terdistribusi. Alih-alih menjalankan tool reconnaissance secara berurutan di satu mesin, Axiom membagi daftar target di beberapa instance yang berjalan paralel, lalu mengagregasi hasil. Perintah seperti `axiom-scan targets.txt -m nuclei -t cves/` mendistribusikan template nuclei di seluruh armada. Axiom menangani penyediaan instance, instalasi tool (via image "packer"), distribusi job via `axiom-distribute`, dan pengumpulan hasil. Ini memungkinkan pemindaian ribuan target dengan ratusan instance nuclei bersamaan dalam waktu sepersekian dibanding mesin tunggal.  
**Pemicu:** Instal axiom, konfigurasikan API key penyedia cloud, sediakan armada dengan `axiom-fleet myflee -i 10`, lalu jalankan `axiom-scan subdomains.txt -m nuclei -t exposures/ -o results.txt` untuk mendistribusikan nuclei di 10 instance secara simultan.

### Brute-Force Direktori Rekursif FeroxBuster
**Kelas:** Recon / Content Discovery  
**Episode:** Ep. 16  
**Cara:** FeroxBuster adalah tool penemuan konten yang ditulis dalam Rust yang dirancang untuk kecepatan dan rekursi otomatis. Berbeda dari ffuf yang memerlukan pemanggilan rekursif manual, FeroxBuster otomatis mendeteksi direktori (dengan mengamati redirect 301/302 dan respons gaya direktori) dan recurse ke dalamnya, membangun peta direktori komprehensif. Jauh lebih cepat daripada tool lama seperti dirb atau dirbuster karena async I/O di Rust. Untuk wordlist besar atau struktur direktori dalam (umum di aplikasi enterprise legacy), perilaku rekursif FeroxBuster secara signifikan mengurangi penyiapan manual. ffuf lebih disukai ketika fuzzing memerlukan penempatan keyword yang presisi (di header, cookie, parameter body) alih-alih brute-force path URL.  
**Pemicu:** Jalankan `feroxbuster -u https://target.com -w /path/to/wordlist.txt -x php,asp,aspx,jsp -r` untuk menemukan konten secara rekursif; gunakan `--filter-status 404,400` untuk mengurangi noise dan fokus pada temuan yang dapat ditindaklanjuti.

### Dangling Objects dan Pack File Git untuk Penemuan Secret
**Kelas:** Recon / Secret Discovery / Git Analysis  
**Episode:** Ep. 120  
**Cara:** Ketika developer force-push atau menulis ulang riwayat git, commit asli menjadi "dangling objects" — tidak dapat dijangkau dari ref branch mana pun tetapi masih ada di direktori `.git/objects/`. Ambil direktori `.git` dari endpoint `.git/` yang terekspos, unduh pack file (`objects/pack/*.pack`), dan gunakan `git fsck --lost-found` untuk mengenumerasi semua dangling object. Inflate object untuk memulihkan commit yang dihapus berisi secret (API key, password, private key) yang pernah di-commit lalu dihapus dari riwayat. Otomatiskan dengan `trufflehog --git file://.` pada object yang dipulihkan.  
**Pemicu:** Target mana pun dengan direktori `.git/` terekspos atau repositori publik di mana riwayat ditulis ulang (force push, `git filter-branch`, BFG Repo Cleaner).

### Pipeline Penemuan URL Pasif Gau + HTTPX
**Kelas:** Recon / URL Discovery  
**Episode:** Ep. 16  
**Cara:** `gau` (Get All URLs) mengambil URL yang diketahui untuk sebuah domain dari beberapa sumber pasif: Wayback Machine, Common Crawl, URLScan, dan OTX AlienVault. Menjalankan `gau --subs target.com` mengembalikan semua URL yang secara historis teramati di semua subdomain. Mem-pipe output ini ke `httpx` (`gau target.com | httpx -status-code -content-type`) mem-probe setiap URL untuk keaktifan, menunjukkan status code dan content type, memungkinkan identifikasi cepat endpoint yang masih aktif dan sub-aplikasi yang mungkin tidak ditautkan dari situs saat ini. Teknik ini menemukan sub-aplikasi tersembunyi atau legacy (seperti `/potluck` pada Instacart) yang tidak dapat ditemukan via crawling situs live.  
**Pemicu:** Jalankan `gau --subs target.com | sort -u | httpx -status-code -title -content-length > gau-results.txt`, lalu tinjau output untuk sub-path tak terduga, aplikasi legacy, panel admin, atau endpoint bernilai tinggi dengan status code non-404.

### Otomasi Template Nuclei untuk Deteksi CVE
**Kelas:** Recon / Vulnerability Scanning Automation  
**Episode:** Ep. 15  
**Cara:** Nuclei (oleh ProjectDiscovery) adalah scanner kerentanan berbasis template yang dapat mendeteksi CVE dan misconfiguration yang diketahui pada skala besar. Template mendefinisikan urutan request HTTP, matcher response, dan extractor dalam format YAML. Komunitas memelihara ribuan template yang mencakup CVE (termasuk log4j, Ghostscript, Pentaho, dan ratusan lainnya), eksposur, misconfiguration, dan kredensial default. Memantau repositori nuclei-templates GitHub untuk template baru dan segera menjalankannya terhadap database recon memberikan cara sistematis untuk menangkap kerentanan baru saat diungkap — pendekatan yang digunakan Nagli untuk menghasilkan 10K bounty dari log4j dalam beberapa jam setelah pengungkapan.  
**Pemicu:** Berlangganan rilis template nuclei baru via notifikasi GitHub; setelah rilis template high-severity baru (mis. log4j, Spring4Shell), segera jalankan `nuclei -l targets.txt -t [new-template.yaml] -o results.txt` terhadap database recon penuh target in-scope.

### Brute Force Direktori untuk File Tersembunyi berdasarkan Ekstensi
**Kelas:** recon  
**Episode:** Ep. 17  
**Cara:** Alih-alih melakukan brute-force nama direktori generik, secara spesifik fuzz untuk file berdasarkan ekstensi (mis. file `.jsp` pada server Tomcat). Penyerang mengidentifikasi tech stack (Tomcat ditandai header server atau `login.jsp`), lalu menggunakan brute-forcer direktori yang menargetkan tipe file itu secara spesifik. Mengunjungi direktori hasil brute-force untuk kedua kalinya memicu perilaku caching Tomcat yang men-set cookie sesi admin. Teknik ini menggabungkan wordlist spesifik ekstensi dengan perhatian pada perbedaan response saat retry.  
**Pemicu:** Ketika Anda mengidentifikasi stack Java/Tomcat dan perlu mengenumerasi endpoint tersembunyi — beralih dari wordlist generik ke brute forcing spesifik ekstensi JSP/JSPX/do.

### Subdomain Takeover pada Domain www (CNAME Non-Obvious)
**Kelas:** recon  
**Episode:** Ep. 17  
**Cara:** Sebagian besar pemburu subdomain takeover fokus pada subdomain yang tidak jelas, tetapi subdomain `www` dari perusahaan bernilai miliaran dolar memiliki CNAME dangling yang menunjuk ke layanan yang tidak diklaim. Kerentanan ditemukan selama recon live hacking event. Wawasan kuncinya: bahkan subdomain paling jelas (www, mail) dapat memiliki CNAME dangling jika perusahaan memigrasi infrastruktur. Tool: periksa rantai CNAME untuk semua subdomain in-scope, bukan hanya yang tidak jelas.  
**Pemicu:** Selalu periksa rantai CNAME subdomain `www` — jangan pernah melewatinya dengan asumsi itu terlindungi.

### Akses Source Code via Docker Image Pull
**Kelas:** recon  
**Episode:** Ep. 18  
**Cara:** Jika target mengirim produk self-hosted sebagai container Docker, tarik image dengan `docker pull <image>` dan jalankan `docker run -it <image> /bin/bash` untuk mendapat shell interaktif di dalam filesystem. Grep source code secara langsung. Alternatifnya, gunakan `docker cp` untuk mengekstrak file. Ini sangat efektif untuk perangkat lunak enterprise dengan image Docker Hub publik. Jika container memiliki secret di layer image, itu juga dapat diekstrak dengan `docker history` dan ekstraksi layer.  
**Pemicu:** Ketika target memiliki versi self-hosted produknya yang tersedia sebagai image Docker — tarik image dan grep source untuk logika auth, secret key, dan definisi endpoint API.

### Akses Source Code via Dekompilasi APK Java/Android (jadx/dotPeek)
**Kelas:** recon  
**Episode:** Ep. 18  
**Cara:** File `.jar` Java dan `.apk` Android dapat didekompilasi kembali ke source Java yang dapat dibaca menggunakan tool seperti `jadx` (Android), `jadx-gui`, atau dekompiler Java. Biner `.NET` (`.dll`, `.exe`) dapat didekompilasi dengan `dotPeek` atau `ILSpy`. Source yang dihasilkan sering hampir identik dengan aslinya karena Java/Kotlin/C# dikompilasi ke bytecode bertipe dengan signature method yang dipertahankan. Ini memberikan akses whitebox penuh ke logika API backend, secret key yang di-hardcode di biner, dan perutean endpoint.  
**Pemicu:** Setiap kali target memiliki aplikasi mobile atau klien desktop yang dapat diunduh — dekompilasi segera dengan jadx/dotPeek sebelum memulai pengujian tingkat jaringan apa pun.

### Error Message → Kebocoran Repo Pelatihan GitHub
**Kelas:** recon  
**Episode:** Ep. 18  
**Cara:** Saat melakukan fuzzing panggilan API, pesan error mengembalikan nilai string yang berisi path kelas internal, nama modul, atau pengenal paket. Mencari string persis ini di GitHub mengungkap repositori pelatihan internal perusahaan yang berisi source code produksi live yang digunakan lintas microservice. Tekniknya: ambil string unik apa pun dari response error, tempel verbatim ke GitHub code search, dan cari kecocokan di repositori publik.  
**Pemicu:** Pada setiap response error dengan string yang terlihat unik (nama kelas exception, path internal, pengenal modul) — cari GitHub untuk string persis itu untuk menemukan repositori source yang bocor.

### Audit Source Code Pustaka NPM untuk Secret Tertanam
**Kelas:** recon  
**Episode:** Ep. 18  
**Cara:** Untuk target yang menggunakan paket NPM privat (ditemukan dengan memeriksa `package.json` atau `package-lock.json` via LFD, atau menebak nama paket dari nama perusahaan), instal paket dengan `npm install <package>` dan baca source yang tidak terminifikasi di `node_modules/`. Paket ini kadang berisi API key hardcoded, URL layanan internal, dan token autentikasi. Beberapa peneliti telah menemukan bounty 5–6 angka dari secret di paket NPM.  
**Pemicu:** Ketika Anda menemukan `package.json` atau melihat prefix paket kustom di impor JavaScript — instal paket secara lokal dan grep untuk secret, API key, dan endpoint internal.

### Ekspansi Rute via Source Code — Menemukan Endpoint Admin Tersembunyi
**Kelas:** recon  
**Episode:** Ep. 19  
**Cara:** Dalam review source code, identifikasi struktur routing dengan menemukan file router utama (mis. `routes.js`, `urls.py`, `web.php`, `_routes.json`). Petakan semua rute yang didefinisikan, terutama yang di bawah `/admin/`, `/internal/`, `/debug/`, `/api/core/`, atau dengan middleware seperti `isAdmin`. Meskipun rute ini memerlukan privilege, memahami keberadaannya memungkinkan upaya bypass tertarget. Dalam write-up yang dibahas (Shubham Shah), menemukan pola routing `/api/core/controller/{action}` membuka attack surface besar yang tidak terlihat dari enumerasi JS frontend.  
**Pemicu:** Dalam review source code apa pun — temukan file router dulu dan ekstrak semua rute yang didefinisikan sebagai peta attack surface Anda, terlepas dari kebutuhan auth-nya.

### Enumerasi Virtual Host untuk Penemuan Layanan Internal
**Kelas:** recon  
**Episode:** Ep. 21  
**Cara:** Banyak layanan internal pada IP yang sama merespons nilai header `Host:` yang berbeda. Dengan mengenumerasi hostname virtual (menebak berdasarkan konvensi penamaan perusahaan, menggunakan wordlist, atau menarik dari SAN sertifikat SSL), aplikasi internal tersembunyi dapat ditemukan yang berbagi IP yang sama dengan aplikasi publik. Metodologi Corben Leo mencakup pemetaan semua IP dari recon dan menguji masing-masing dengan nama vhost internal umum. CNAME yang menunjuk ke ELB (mengandung `elb` di domain) menyarankan beberapa vhost berbagi ALB.  
**Pemicu:** Ketika Anda menemukan IP server dengan konten terlihat minimal atau halaman generik — enumerasi hostname virtual dengan mencoba nama internal umum di header `Host:`.

### Recon-sebagai-Infrastruktur — Pemetaan IP-ke-Host dengan Otomasi
**Kelas:** recon  
**Episode:** Ep. 21  
**Cara:** Bangun pipeline recon yang memetakan hostname yang ditemukan ke IP hasil resolve-nya, lalu untuk setiap IP juga mencoba menemukan semua hostname lain yang me-resolve ke IP yang sama. Pemetaan dua arah ini (hostname → IP, IP → semua hostname) memunculkan layanan internal tersembunyi dan memungkinkan korelasi kerentanan yang ditemukan di satu host ke host lain di infrastruktur yang sama. Tool: Subfinder untuk enumerasi, lalu resolusi DNS, lalu lookup reverse DNS / PTR pada setiap IP yang di-resolve.  
**Pemicu:** Di awal recon apa pun — bangun peta hostname-ke-IP dan IP-ke-hostname penuh; gunakan ini untuk menemukan host yang tidak dapat ditemukan via subdomain brute-forcing.

### Toolchain CLI Recon Modular Bertenaga AI
**Kelas:** recon  
**Episode:** Ep. 24  
**Cara:** Bangun set ~40 perintah CLI satu-tujuan (masing-masing melakukan satu tugas recon: lookup TLD, enum subdomain, fingerprinting tech, dll.) yang menerima input stdin/pipe. Rantai ini bersama menjadi kalimat: `get-subdomains target.com | get-tech-stack | filter-interesting`. Gunakan LLM sebagai router cerdas yang mem-parse query bahasa alami dan merutekan ke perintah yang tepat, meneruskan parameter yang benar. Ini menciptakan antarmuka recon percakapan sambil mempertahankan kekuatan tool khusus individual.  
**Pemicu:** Untuk membangun otomasi recon Anda sendiri — modularisasi setiap tugas menjadi perintah satu-tujuan dengan antarmuka stdin/stdout konsisten agar dapat disusun secara arbitrer.

### Ekstraksi JavaScript-ke-Dokumentasi API via LLM
**Kelas:** recon  
**Episode:** Ep. 24  
**Cara:** Suapkan file JavaScript target yang terminifikasi/bundel ke LLM dengan prompt: "extract all API endpoint paths, HTTP methods, and parameters." LLM dapat mem-parse JS kompleks dan menghasilkan inventaris endpoint terstruktur yang akan memakan waktu berjam-jam secara manual. Rantai ini dengan output format Swagger sehingga endpoint yang diekstrak dapat langsung diimpor ke Burp Suite atau Caido untuk pengujian. Kombinasikan dengan akses file log (jika tersedia) untuk enumerasi parameter lengkap.  
**Pemicu:** Pada target SPA apa pun — suapkan bundle JS utama ke LLM untuk mengekstrak permukaan API lengkap sebelum memulai pengujian manual.

### GitHub Code Search Regex untuk Penemuan Kerentanan Massal
**Kelas:** recon  
**Episode:** Ep. 26  
**Cara:** Tulis regex yang presisi yang cocok dengan pola kode rentan spesifik (mis. panggilan fungsi berbahaya, cek auth yang hilang, pola config spesifik) dan jalankan terhadap GitHub code search (`cs.github.com` atau `github.com/search?type=code`). Peneliti telah menemukan beberapa bounty dari satu regex yang cocok dengan kelas kerentanan di banyak proyek open-source yang digunakan target bug bounty. Kuncinya adalah mengubah pola kerentanan dari satu temuan menjadi pola pencarian lintas-repositori.  
**Pemicu:** Setelah menemukan kerentanan di komponen open-source — segera tulis regex GitHub code search untuk menemukan semua proyek lain yang menggunakan pola rentan yang sama.

### Alur Recon — Enum Subdomain → Pemetaan IP → Penemuan Permukaan Internal
**Kelas:** recon  
**Episode:** Ep. 21  
**Cara:** Alur recon gaya Jason Haddix: (1) enumerasi subdomain via CT logs, brute force, Subfinder; (2) resolve semua subdomain ke IP; (3) untuk setiap IP unik, periksa subdomain lain apa yang juga me-resolve ke sana (korelasi hosting/infrastruktur bersama); (4) jalankan httpx/EyeWitness pada semua host hidup; (5) identifikasi host paling menarik berdasarkan tech stack dan response. Wawasan kuncinya: "the whole point of recon is to find applications to hack" — jangan lakukan recon tanpa batas, beralih ke pengujian aktif begitu Anda memiliki target bernilai tinggi.  
**Pemicu:** Di awal engagement apa pun — jalankan alur recon penuh ini sebelum menguji apa pun, tetapi set batas waktu dan beralih ke pengujian aktif begitu Anda memiliki 5-10 target menarik.

### Enumerasi Short Name IIS (Kebocoran Tilde Nama File 8.3)
**Kelas:** recon  
**Episode:** Ep. 27  
**Cara:** Server Microsoft IIS di Windows membocorkan nama file dan direktori pendek 8.3 (DOS) di webroot ketika karakter tilde (`~`) ditambahkan ke komponen path dalam request HTTP. Dengan mengirim request seperti `GET /secret~1/` dan mengamati response 404 vs 400, penyerang dapat mengenumerasi enam karakter pertama nama file dan direktori yang tidak dapat di-browse langsung. Tool seperti ShortScan dan iiShortNameScanner mengotomatiskan proses ini. Setelah nama file parsial dipulihkan, penyerang dapat brute-force karakter yang tersisa atau menggunakan short name secara langsung. Ini sangat berguna untuk menemukan halaman admin tersembunyi, file backup, atau file config.  
**Pemicu:** Kirim `GET /ABCDEF~1.EXT HTTP/1.1` ke server IIS dan bandingkan status code response — perbedaan dari path yang tidak ada menandakan prefix short name ada.

### Arsitektur Pipeline Recon — Deteksi Wildcard DNS
**Kelas:** recon  
**Episode:** Ep. 29  
**Cara:** Ketika mengenumerasi subdomain via DNS brute-forcing, record wildcard DNS (`*.target.com → IP`) menyebabkan setiap subdomain yang di-query me-resolve, menghasilkan false positive masif. Untuk mendeteksi wildcard, query subdomain yang dihasilkan acak (mis. `randomstringthatdoesnotexist.target.com`) sebelum memulai enumerasi. Jika me-resolve, domain memiliki record wildcard. IP hasil resolve atau response CNAME untuk subdomain acak menjadi "wildcard fingerprint." Saat brute-force, hasil apa pun yang cocok dengan fingerprint ini dibuang sebagai false positive wildcard. Langkah penyaringan ini penting untuk enumerasi subdomain yang akurat pada skala besar.  
**Pemicu:** Query `<random-32-char-string>.target.com` sebelum brute-force subdomain apa pun dan tangkap response sebagai baseline wildcard untuk penyaringan.

### Enumerasi DNS Pasif via Beberapa Sumber Data
**Kelas:** recon  
**Episode:** Ep. 29  
**Cara:** Sumber DNS pasif (certificate transparency logs, database DNS pasif, snapshot DNS historis) memunculkan subdomain tanpa mengirim request apa pun ke target. Certificate transparency logs (crt.sh, Censys) mengekspos setiap sertifikat yang pernah diterbitkan untuk sebuah domain, mengungkap subdomain dari sertifikat TLS. Database DNS pasif seperti SecurityTrails, VirusTotal, dan RapidDNS menyimpan record resolusi DNS historis, memunculkan subdomain yang mungkin tidak lagi muncul dalam brute-force aktif. Menggabungkan beberapa sumber memaksimalkan cakupan. Tool seperti subfinder, amass, dan assetfinder mengotomatiskan query sumber-sumber ini secara paralel. Pendekatan ini menemukan subdomain yang telah dinonaktifkan tetapi masih memiliki record DNS dangling (kandidat subdomain takeover).  
**Pemicu:** Jalankan `subfinder -d target.com` atau query `https://rapiddns.io/subdomain/target.com` untuk mengambil hasil enumerasi DNS pasif tanpa memberi tahu target.

### Arsitektur Attack Surface Management (ASM) Berbasis Event
**Kelas:** recon  
**Episode:** Ep. 29  
**Cara:** Alih-alih menjadwalkan pemindaian reconnaissance berkala, pipeline ASM berkelanjutan berlangganan feed data real-time: streaming certificate transparency (via WebSocket crt.sh atau Certstream), pendaftaran DNS baru, dan event perubahan DNS pasif. Ketika sertifikat baru diterbitkan atau subdomain baru me-resolve, pipeline segera memicu pemindaian fingerprinting + kerentanan. Ini secara drastis mengurangi jendela antara saat aset baru dikerahkan dan saat dinilai — deployment baru sering memiliki postur keamanan lebih lemah (config default, endpoint debug, perangkat lunak belum dipatch). Pipeline menggunakan message broker (Kafka, SQS, atau serupa) untuk memisahkan ingestion dari scanning.  
**Pemicu:** Berlangganan feed websocket Certstream dan picu pemindaian fingerprinting + nuclei otomatis dalam hitungan detik setelah penerbitan sertifikat baru untuk domain target.

### Brute-Force Skema GraphQL untuk Mutation/Query Tersembunyi
**Kelas:** recon  
**Episode:** Ep. 30  
**Cara:** Ketika introspeksi GraphQL dinonaktifkan (tindakan hardening umum), penemuan skema standar via `__schema` gagal. Namun, nama field dan tipe masih dapat ditebak dengan mengirim query dengan nama field yang masuk akal dan mengamati apakah server mengembalikan "field does not exist" vs. error yang sadar-skema. Tool yang melakukan wordlist-attack nama field GraphQL (mis. `clairvoyance`) mengirim query dengan nama umum dan menyimpulkan skema dari perbedaan pesan error. Mutation admin tersembunyi (mis. `setAdmin`, `deleteUser`, `grantRole`) dapat ditemukan dengan cara ini bahkan tanpa introspeksi, mengekspos operasi berhak istimewa yang tidak terdokumentasi di API.  
**Pemicu:** Gunakan `clairvoyance` atau wordlist POST manual terhadap endpoint GraphQL dengan nama field yang ditebak untuk mengenumerasi skema ketika introspeksi dinonaktifkan.

### Ekstraksi Source Code Aplikasi Desktop (Electron / CEF)
**Kelas:** recon  
**Episode:** Ep. 31  
**Cara:** Aplikasi Electron mengemas source JavaScript mereka dalam arsip `.asar`, yang dapat diekstrak dengan tool `asar` (npm install -g asar; asar extract app.asar app/). Aplikasi yang dibangun di Chromium Embedded Framework (CEF) juga mengemas aset web serupa. Setelah diekstrak, source aplikasi penuh — termasuk endpoint API, logika autentikasi, secret hardcoded, dan cek keamanan sisi klien — dapat diakses untuk analisis statis. Ini sering mengungkap endpoint API internal, fungsi admin tersembunyi, dan kredensial hardcoded yang tidak terlihat via recon berbasis browser normal.  
**Pemicu:** Ekstrak arsip `.asar` dari direktori `resources/` aplikasi Electron menggunakan tool npm `asar` dan grep source yang dihasilkan untuk endpoint API, secret, dan logika autentikasi.

### Kebocoran Kredensial Content Discovery (File Backup/Config)
**Kelas:** recon  
**Episode:** Ep. 32  
**Cara:** Content discovery web (directory brute-forcing dengan tool seperti ffuf, feroxbuster, atau dirbuster) terhadap root aplikasi web sering menemukan file backup, file konfigurasi, dan artefak pengembangan yang secara tidak sengaja tertinggal dapat diakses: `.env`, `config.bak`, `web.config.bak`, `database.yml`, `settings.py~`, `.git/config`, `phpinfo.php`, dll. File ini umumnya berisi kredensial database, API key, hostname internal, atau kunci autentikasi MAC yang dapat digunakan untuk mengautentikasi sebagai pengguna berhak istimewa atau mengakses sistem internal. Kunci autentikasi MAC khususnya (seperti terlihat di beberapa sistem legacy) memungkinkan pemalsuan token autentikasi untuk pengguna mana pun.  
**Pemicu:** Jalankan `ffuf -w <wordlist> -u https://target.com/FUZZ` menargetkan ekstensi file backup/config umum (`.bak`, `.env`, `.old`, `.zip`) untuk menemukan file kredensial yang terekspos secara tidak sengaja.

### Terowongan TCP Reverse ADB untuk Intersepsi Traffic Aplikasi Mobile
**Kelas:** recon  
**Episode:** Ep. 36  
**Cara:** Alih-alih mengonfigurasi pengaturan proxy Wi-Fi perangkat mobile untuk menunjuk ke alamat IP spesifik (yang gagal saat kondisi jaringan berubah), `adb reverse tcp:8080 tcp:8080` menciptakan terowongan TCP persisten dari localhost:8080 perangkat ke port 8080 mesin host. Proxy perangkat mobile kemudian di-set ke `127.0.0.1:8080`, dan semua traffic proxy diterowongkan via ADB melalui USB (atau ADB melalui Wi-Fi). Pendekatan ini melewati masalah routing jaringan, bekerja secara andal terlepas dari perubahan konfigurasi jaringan, dan tidak memerlukan perangkat mobile dan proxy Burp berada di segmen jaringan yang sama. Instalasi sertifikat mengikuti prosedur standar via `localhost:8080`.  
**Pemicu:** Hubungkan perangkat via ADB, jalankan `adb reverse tcp:8080 tcp:8080`, konfigurasikan proxy Wi-Fi perangkat ke `127.0.0.1:8080`, lalu instal sertifikat CA Burp dengan menelusuri `http://localhost:8080` di perangkat.

### Minimisasi Request untuk Isolasi Token Sesi (Binary Search pada Cookie)
**Kelas:** recon  
**Episode:** Ep. 36  
**Cara:** Ketika aplikasi mengirim banyak cookie dalam request dan cookie sesi/auth tidak jelas, menghapus cookie secara manual atau otomatis sampai request gagal mengisolasi cookie mana yang esensial. Pendekatan binary search: hapus setengah cookie dan kirim request; jika berhasil, cookie sesi ada di setengah lainnya; jika gagal, ada di setengah yang dihapus. Ulangi sampai hanya cookie sesi yang tersisa. Ekstensi Burp Suite "Request Minimizer" mengotomatiskan proses ini. Teknik ini esensial untuk memahami skema autentikasi multi-cookie sebelum menguji kerentanan berbasis cookie (fixation, bombing, overflow).  
**Pemicu:** Gunakan ekstensi Request Minimizer Burp atau binary search manual pada header Cookie untuk mengisolasi cookie mana yang diperlukan untuk autentikasi, lalu uji cookie spesifik itu untuk kerentanan.

### Ekstraksi Chunk Webpack Lazy-Loaded
**Kelas:** recon  
**Episode:** Ep. 37  
**Cara:** SPA modern memecah JavaScript mereka menjadi chunk lazy-loaded yang hanya diambil ketika pengguna menavigasi ke rute spesifik. Dengan mengamati traffic jaringan saat Anda mengklik melalui setiap rute UI — termasuk rute di balik feature flag — Anda dapat memaksa aplikasi mengunduh bundle JS yang tidak pernah diambil selama browsing anonim normal. Chunk ini sering berisi definisi endpoint API, query GraphQL, dan nama rute internal yang tidak ada di bundle awal. Setelah diunduh, Anda grep untuk pola endpoint dengan cara yang sama seperti bundle monolitik.  
**Pemicu:** Navigasi setiap rute terautentikasi di SPA dan tangkap semua chunk JS lazy-loaded, lalu analisis untuk endpoint tersembunyi.

### Analisis Endpoint JS Berbantuan AI
**Kelas:** recon  
**Episode:** Ep. 37  
**Cara:** Bundle JS vendor besar berisi ratusan panggilan API tetapi terminifikasi dan sulit dibaca. Menyuapkan potongan bundle ke LLM dengan prompt seperti "extract all API endpoint paths, parameters, and HTTP methods" dapat memunculkan inventaris endpoint dalam hitungan detik yang akan memakan waktu berjam-jam untuk di-grep manual. LLM juga dapat mengidentifikasi logika autentikasi, pola cek role, dan endpoint kondisional yang bergantung pada tingkat privilege pengguna. Ini paling efektif pada chunk berukuran sedang (di bawah 50 KB) agar tetap dalam batas konteks.  
**Pemicu:** Tempel chunk JS yang telah dideobfuskasi ke LLM dan minta ia mengenumerasi semua panggilan API dan parameter.

### Ekstraksi Skema GraphQL dari JS Frontend
**Kelas:** recon  
**Episode:** Ep. 37  
**Cara:** SPA yang menggunakan GraphQL jarang mengaktifkan introspeksi di produksi, tetapi JS frontend berisi string query terkompilasi dan definisi fragment yang digunakan untuk membangun UI. Dengan grep JS untuk "query ", "mutation ", "fragment ", dan "subscription " Anda dapat merekonstruksi skema yang hampir lengkap termasuk nama tipe, nama field, dan nama argumen. Skema ini lebih andal daripada hasil introspeksi karena mencerminkan persis apa yang benar-benar digunakan aplikasi alih-alih apa yang diekspos server.  
**Pemicu:** Grep semua bundle JS untuk keyword GraphQL dan rekonstruksi skema dari string query.

### JS Weasel + Clairvoyance untuk Enumerasi GraphQL
**Kelas:** recon  
**Episode:** Ep. 37  
**Cara:** JS Weasel adalah tool yang mem-parse bundle JavaScript dan mengekstrak semua token string yang menyerupai tipe dan field GraphQL. Token ini kemudian disuapkan ke Clairvoyance, yang menggunakan error saran-field dari query parsial untuk mengonfirmasi nama tipe/field mana yang benar-benar ada di server. Bahkan tanpa introspeksi, Anda dapat mengenumerasi hampir setiap tipe dan field dengan mencoba nama yang diekstrak dari frontend. Kombinasi ini menghilangkan tebakan buta dan memfokuskan upaya mutasi pada field nyata.  
**Pemicu:** Jalankan JS Weasel pada bundle frontend, pipe output wordlist ke Clairvoyance terhadap endpoint GraphQL.

### Penemuan Endpoint Feature Flag A/B
**Kelas:** recon  
**Episode:** Ep. 37  
**Cara:** Aplikasi yang menjalankan A/B test atau rollout fitur bertahap sering memiliki sistem feature-flag di mana pengguna tertentu menerima bundle JS berbeda atau melihat kontrol UI tambahan. Dengan memeriksa semua varian bundle (kadang dapat diakses via parameter URL atau flag akun) Anda dapat menemukan endpoint dan mutation yang tidak terekspos di bundle default. Fitur admin atau beta yang di-feature-flag sering memiliki otorisasi lebih lemah karena dibangun untuk penggunaan internal dan tidak sepenuhnya mengeras sebelum flag dibuka.  
**Pemicu:** Identifikasi parameter query atau cookie feature flag dan enumerasi varian bundle JS untuk endpoint tersembunyi.

### Pemindaian Aplikasi Android Otomatis dengan Jadx
**Kelas:** recon  
**Episode:** Ep. 38  
**Cara:** Jadx mendekompilasi APK Android kembali ke source Java/Kotlin yang dapat dibaca termasuk semua definisi endpoint API, secret hardcoded, dan logika autentikasi. Mengotomatiskan analisis output Jadx dengan pola grep untuk `http`, `Bearer`, `SECRET`, `password`, `token`, dan pola path URL memunculkan permukaan API lengkap aplikasi beserta kredensial hardcoded apa pun. Source yang didekompilasi juga mengungkap endpoint mana yang dianggap berhak istimewa oleh aplikasi, parameter apa yang diterima, dan bagaimana token otorisasi dibangun.  
**Pemicu:** Dekompilasi APK dengan Jadx dan grep output untuk URL API, pola autentikasi, dan secret hardcoded.

### Review Source Code iOS via Swift/ObjC yang Didekompilasi
**Kelas:** recon  
**Episode:** Ep. 38  
**Cara:** Aplikasi iOS yang dikompilasi ke bytecode ARM dapat direverse sebagian menggunakan tool seperti Hopper, Ghidra, atau class-dump. Runtime Objective-C mempertahankan nama method dan nama kelas dalam biner, memungkinkan enumerasi semua method endpoint API dan nama parameter tanpa dekompilasi penuh. Aplikasi Swift mempertahankan metadata lebih sedikit tetapi ekstraksi string masih menghasilkan pola URL dan path API. Dikombinasikan dengan analisis runtime (hook Frida), Anda dapat mencegat panggilan API dan mengamati siklus request/response penuh untuk method apa pun.  
**Pemicu:** Jalankan class-dump pada biner iOS dan kombinasikan dengan hook Frida untuk mencegat panggilan API dan mengenumerasi permukaan endpoint penuh.

### Metodologi Gunakan Aplikasi Seperti Manusia Nyata
**Kelas:** recon  
**Episode:** Ep. 41  
**Cara:** Sebelum menganalisis traffic, habiskan 30-60 menit menggunakan aplikasi persis seperti pengguna sah — daftar, selesaikan onboarding, gunakan setiap fitur, undang kolaborator, ubah pengaturan, dan proses transaksi. Ini membangun model mental akurat tentang alur pengguna yang dimaksudkan dan memunculkan panggilan API "happy path" yang paling mungkin memiliki asumsi otorisasi yang tertanam oleh developer yang tidak pernah menguji input adversarial. Ini juga mengungkap fitur mana yang sedang aktif dikembangkan vs legacy, dan role mana yang berinteraksi dengan resource bersama.  
**Pemicu:** Selesaikan setiap alur pengguna di aplikasi target sebelum membuka proxy untuk memastikan Anda memahami perilaku yang dimaksudkan sebelum mencari penyimpangan.

### GitHub Issues sebagai Mining Petunjuk Keamanan
**Kelas:** recon  
**Episode:** Ep. 41  
**Cara:** Repositori GitHub publik untuk aplikasi target sering berisi issue tertutup, deskripsi pull request, dan pesan commit yang menjelaskan perilaku relevan keamanan. Mencari istilah seperti "authorization", "permission", "access control", "admin", "bypass", "token", "privilege" di issue dan PR mengungkap diskusi kerentanan masa lalu, perbaikan parsial yang mungkin tidak lengkap, dan keputusan arsitektur yang menciptakan batas keamanan. Developer kadang menyebut endpoint atau objek data spesifik yang sebelumnya rentan, menunjuk langsung ke attack surface bernilai tinggi.  
**Pemicu:** Cari issue dan PR repositori GitHub publik target untuk keyword terkait otorisasi guna mengidentifikasi kerentanan masa lalu dan batas keamanan saat ini.

### Ekstensi Modified postMessage Tracker
**Kelas:** recon  
**Episode:** Ep. 42  
**Cara:** Ekstensi browser "postMessage Tracker" (Frans Rosen) mem-patch handler postMessage browser untuk mencatat setiap event postMessage termasuk origin, tujuan, payload data, dan apakah ada listener yang dipanggil. Versi modifikasi juga mencatat ketika listener didaftarkan dan dari frame mana, memungkinkan penemuan listener yang didaftarkan secara dinamis yang hanya muncul setelah tindakan pengguna spesifik (klik tombol, buka modal, unggah file). Ini memunculkan attack surface postMessage yang tak terlihat bagi analisis JS statis karena bergantung pada state runtime.  
**Pemicu:** Muat ekstensi modified postMessage tracker dan berinteraksi dengan aplikasi untuk memunculkan semua listener postMessage termasuk yang didaftarkan secara dinamis.

### Pemodelan Backend Pseudo-Code
**Kelas:** recon  
**Episode:** Ep. 45  
**Cara:** Saat menguji aplikasi black-box, tulis pseudo-code untuk apa yang Anda yakini implementasi backend-nya berdasarkan perilaku yang diamati. Untuk setiap endpoint API, tulis logika sisi server yang mungkin: query database apa yang dibuatnya, cek otorisasi apa yang dilakukannya, layanan lain apa yang dipanggilnya. Model mental ini memunculkan asumsi implisit yang dibuat developer — mis. "endpoint ini mengasumsikan user_id berasal dari sesi, bukan body" — dan menghasilkan hipotesis spesifik tentang di mana asumsi itu mungkin dilanggar.  
**Pemicu:** Sebelum melakukan fuzzing endpoint, tulis tebakan terbaik Anda tentang implementasi sisi server untuk mengidentifikasi asumsi otorisasi implisit yang dapat diuji.

### Analisis Taksonomi Ekspor XML Burp
**Kelas:** recon  
**Episode:** Ep. 45  
**Cara:** Ekspor semua traffic dari sesi Burp yang di-proxy sebagai XML, lalu ekstrak setiap nama parameter unik di semua request. Urutkan dan deduplikasi daftarnya, lalu pindai untuk inkonsistensi penamaan — parameter yang menggunakan camelCase bercampur snake_case, atau entitas konseptual sama yang dirujuk dengan nama berbeda di seluruh endpoint (mis. `userId`, `user_id`, `uid`, `authorId`). Inkonsistensi penamaan menandakan bahwa developer berbeda membangun bagian API yang berbeda, yang berkorelasi dengan kontrol keamanan yang tidak konsisten. Fokuskan upaya pengujian pada endpoint di mana gaya penamaan menyimpang dari pola dominan.  
**Pemicu:** Ekspor traffic Burp sebagai XML, ekstrak semua nama parameter, dan identifikasi inkonsistensi konvensi penamaan yang menandakan developer berbeda membangun endpoint berbeda.

### Googling Stack Trace Pesan Error
**Kelas:** recon  
**Episode:** Ep. 45  
**Cara:** Ketika API mengembalikan pesan error, salin string error persis (dengan tanda kutip) ke Google untuk mengidentifikasi library, framework, dan versi spesifik yang menghasilkannya. Pesan error sering unik untuk versi library tertentu, dan teknik ini dapat mem-fingerprint tech stack persis tanpa memerlukan header response. Mengetahui library dan versi spesifik memungkinkan Anda mencari CVE yang diketahui, melihat source code untuk memahami jalur kode persis yang memicu error, dan mengidentifikasi pola serangan lain yang diketahui untuk library itu.  
**Pemicu:** Salin teks pesan error persis ke Google dengan tanda kutip untuk mengidentifikasi versi library spesifik dan mencari kerentanan yang diketahui untuk stack itu.

### Generasi Wordlist Spesifik Konteks dari Docs Aplikasi
**Kelas:** recon  
**Episode:** Ep. 45  
**Cara:** Untuk aplikasi dengan arsitektur endpoint tradisional (satu file = satu endpoint), akses dokumentasi aplikasi, pusat bantuan, dan file source terlihat apa pun untuk mengekstrak semua kata benda dan kata kerja spesifik domain. Gunakan library NLP atau ChatGPT untuk mengidentifikasi part of speech, lalu gabungkan menggunakan konvensi penamaan yang teramati dari aplikasi (mis. camelCase verb-noun: `getUser`, `saveDocument`, `deleteAccount`). Wordlist yang diturunkan dari aplikasi ini akan jauh mengungguli wordlist brute-force direktori generik dengan menargetkan kosakata spesifik yang digunakan developer aplikasi.  
**Pemicu:** Ekstrak kata benda dan kata kerja dari dokumentasi aplikasi dan gabungkan per konvensi penamaan aplikasi untuk menghasilkan wordlist tertarget untuk content discovery.

### Dekloaking Nama Bucket S3 via Error Oracle
**Kelas:** recon  
**Episode:** Ep. 45  
**Cara:** Untuk mengeksploitasi misconfiguration bucket S3, Anda harus terlebih dahulu mengidentifikasi nama bucket persis. Response error S3, error signed URL tidak valid, dan pesan error CORS sering mengungkap nama bucket di body atau header. Selain itu, membuat request yang gagal dengan cara spesifik (mis. meminta key yang tidak ada dengan signature tidak valid) menghasilkan response error yang struktur spesifiknya mengidentifikasi bucket. Skrip "bucket disclose" secara sistematis mem-probe kondisi error ini untuk mengekstrak nama bucket bahkan ketika tidak terlihat di URL aplikasi.  
**Pemicu:** Kirim request yang dibuat dengan signature tidak valid atau key yang tidak ada ke endpoint berbasis S3 dan analisis response error untuk mengekstrak nama bucket.

### Subdomain Takeover Bucket S3
**Kelas:** recon  
**Episode:** Ep. 45  
**Cara:** Ketika DNS perusahaan memiliki CNAME yang menunjuk ke endpoint bucket S3 (mis. `assets.target.com` → `target-assets.s3.amazonaws.com`) tetapi bucket tidak lagi ada, penyerang mana pun dapat membuat bucket S3 dengan nama sama di akun AWS mana pun dan menyajikan konten di `assets.target.com`. Ini memungkinkan penyerang menyajikan JavaScript berbahaya, halaman phishing, atau men-set cookie pada domain induk. Serangan berhasil karena nama bucket S3 unik secara global dan AWS tidak memvalidasi bahwa pemilik bucket mengendalikan domain yang menunjuk.  
**Pemicu:** Temukan record DNS CNAME yang menunjuk ke bucket S3 tidak ada, daftarkan bucket S3 dengan nama sama, dan sajikan konten yang dikendalikan penyerang di subdomain korban.

### Reverse Engineering gRPC/Protobuf untuk Manipulasi API
**Kelas:** recon  
**Episode:** Ep. 39  
**Cara:** Aplikasi yang menggunakan gRPC/protobuf mengodekan semua body request dan response dalam format biner yang tidak transparan bagi proxy standar. Dengan mengekstrak definisi proto dari bundle JavaScript aplikasi (kode protobuf yang dihasilkan sisi klien berisi nama field dan struktur message), Anda dapat merekonstruksi file `.proto` dan memuatnya ke Burp Suite atau grpcurl untuk men-decode dan meng-encode ulang message. Ini membuat API sama dapat diuji seperti API JSON. Tanpa langkah ini, manipulasi parameter dan serangan injeksi tidak mungkin karena Anda tidak dapat membangun message berenkode biner yang valid.  
**Pemicu:** Ekstrak definisi proto dari JavaScript aplikasi, rekonstruksi file `.proto`, dan muat ke Burp untuk mengaktifkan manipulasi plaintext pada body request/response gRPC.

### Penemuan Microservice via Inkonsistensi Header Response
**Kelas:** recon  
**Episode:** Ep. 39  
**Cara:** Ketika satu hostname aplikasi melayani request yang ditangani oleh beberapa microservice berbeda di belakang reverse proxy, endpoint berbeda mungkin mengembalikan header `Server` berbeda, header `X-Powered-By`, format pesan error, atau content-type response (JSON vs XML vs plain text). Inkonsistensi ini mengungkap batas microservice yang mendasari. Setelah Anda mengidentifikasi endpoint yang ditangani layanan berbeda, Anda dapat menguji masing-masing untuk rentang penuh kerentanan secara independen, termasuk path traversal, injeksi parameter, dan celah kontrol akses spesifik untuk bahasa implementasi dan framework layanan itu.  
**Pemicu:** Bandingkan header `Server`, format error, dan content-type di seluruh endpoint berbeda pada hostname yang sama untuk mengidentifikasi batas microservice dan menguji setiap layanan secara independen.

### Log DNS/Jaringan Browser Headless untuk Deteksi Subdomain Takeover
**Kelas:** recon  
**Episode:** Ep. 48  
**Cara:** Jalankan browser headless (Playwright atau Puppeteer) terhadap daftar subdomain dan tangkap kegagalan resolusi DNS dan error request jaringan dari log internal browser. Subdomain yang me-resolve ke CNAME yang menunjuk ke layanan tidak diklaim (mis. Heroku, Fastly, GitHub Pages) akan menghasilkan error DNS NXDOMAIN atau connection refused spesifik. Mem-parse event log ini secara terprogram memunculkan kandidat takeover lebih cepat daripada pemeriksaan manual, terutama di ratusan subdomain.  
**Pemicu:** Otomatiskan kunjungan browser headless ke daftar subdomain in-scope dan parse log error DNS/jaringan untuk pola CNAME-points-to-unclaimed-service.

### Penulisan Template Nuclei Spesifik Program
**Kelas:** recon  
**Episode:** Ep. 48  
**Cara:** Setelah mengidentifikasi pola berulang di target (mis. perilaku endpoint spesifik, header, atau fingerprint response), tulis template Nuclei kustom yang disesuaikan untuk attack surface unik target itu. Ini memungkinkan pemindaian ulang target yang sama dan semua subdomain-nya secara otomatis setiap kali host baru ditemukan. Template spesifik program mengodekan pola kerentanan yang ditemukan menjadi pemeriksaan yang dapat diulang, mengubah temuan manual menjadi scanner otomatis yang berjalan setiap kali scope baru ditemukan.  
**Pemicu:** Tulis template YAML Nuclei yang mengodekan pola kerentanan spesifik target, lalu jalankan terhadap semua host yang ditemukan dalam scope.

### Proxy Monitor Turbo Intruder dengan Penulisan Ulang Request Otomatis
**Kelas:** recon  
**Episode:** Ep. 48  
**Cara:** Konfigurasikan Turbo Intruder untuk berjalan sebagai listener proxy yang mencegat traffic browser live. Tulis handler request dalam Python yang secara otomatis mengidentifikasi dan menulis ulang request yang cocok dengan pola spesifik (mis. mengganti ID korban, memanipulasi header). Ini menciptakan pipeline intersepsi-dan-mutasi live tanpa Burp repeater manual untuk setiap request. Pengujian bervolume tinggi (IDOR sweep, parameter fuzzing) dilakukan secara pasif saat tester browsing normal.  
**Pemicu:** Aktifkan mode proxy Turbo Intruder, definisikan aturan mutasi di handler Python, dan browse target secara normal untuk mendorong pengujian varian otomatis.

### Verifikasi Diff Commit GitHub untuk Analisis Patch
**Kelas:** recon  
**Episode:** Ep. 48  
**Cara:** Ketika vendor merilis patch keamanan, perubahan kode persis terlihat di diff commit GitHub. Dengan membandingkan kode versi rentan ke versi yang dipatch, peneliti dapat mereverse-engineer kelas bug persis, parameter rentan, dan kondisi exploit yang diharapkan. Patch senyap (tidak terdokumentasi di changelog) dapat ditemukan dengan mendiff rilis berturut-turut. Teknik ini mengubah riwayat source control publik menjadi oracle kerentanan.  
**Pemicu:** Bandingkan diff commit GitHub antara rilis library atau aplikasi berturut-turut untuk mengidentifikasi perubahan kode yang relevan keamanan.

### Pemantauan Perubahan SDK untuk Penemuan Kerentanan
**Kelas:** recon  
**Episode:** Ep. 48  
**Cara:** Pantau rilis SDK klien (SDK mobile, SDK JavaScript, pustaka klien API) untuk perubahan pada alur autentikasi, URL endpoint API, atau kode penanganan izin. Source code SDK sering berisi endpoint API hardcoded, penanganan token autentikasi, dan logika otorisasi yang tidak diekspos frontend web. Perubahan antar versi SDK (via git diff atau APK diff) mengungkap endpoint baru, perilaku otorisasi yang berubah, atau kelemahan kriptografis yang baru diperkenalkan.  
**Pemicu:** Unduh versi berturut-turut SDK resmi target dan diff file source terkait autentikasi/otorisasi untuk perubahan yang relevan keamanan.

### Eksploitasi Unit Test untuk Penemuan Endpoint Tersembunyi
**Kelas:** recon  
**Episode:** Ep. 48  
**Cara:** Proyek open-source dan source code SDK yang tersedia publik sering menyertakan unit test yang menguji alur autentikasi, endpoint API, dan input edge case. File test mengungkap rute API internal, format request/response yang diharapkan, parameter debug, dan kadang kredensial atau token uji hardcoded. Mencari file test di repositori publik target (*.test.js, *_test.go, Test*.java) memunculkan endpoint dan perilaku yang tidak terdokumentasi di API publik.  
**Pemicu:** Baca file unit test publik aplikasi target untuk menemukan endpoint API, parameter, dan perilaku autentikasi yang tidak terdokumentasi.

### Enumerasi Subdomain via Certificate Transparency Logs
**Kelas:** recon  
**Episode:** Ep. 49  
**Cara:** Certificate Transparency (CT) logs mencatat setiap sertifikat TLS yang diterbitkan, termasuk sertifikat untuk subdomain internal dan staging yang tidak ditautkan secara publik dari situs utama. Dengan meng-query agregator CT log (crt.sh, censys.io, rapiddns.io) untuk domain wildcard, peneliti menemukan subdomain yang tidak pernah dimaksudkan untuk publik. Data CT lebih kaya daripada DNS brute force karena mencakup record sertifikat historis dan kedaluwarsa, mengungkap host yang telah dinonaktifkan tetapi berpotensi masih hidup.  
**Pemicu:** Query crt.sh atau API CT log serupa untuk %.target.com untuk mengenumerasi semua subdomain yang pernah menerima sertifikat TLS.

### Penemuan Bug Kolaborasi via Pemisahan Target Divide-and-Conquer
**Kelas:** recon  
**Episode:** Ep. 49  
**Cara:** Dalam engagement bug bounty kolaboratif, bagi attack surface target (subdomain, fitur, endpoint) di antara peneliti sehingga masing-masing memiliki irisan berbeda. Satu peneliti fokus pada alur autentikasi, yang lain pada endpoint API, yang lain pada permukaan upload file. Kolaborasi menghilangkan upaya duplikat dan memastikan cakupan penuh. Ketika setiap peneliti memiliki sudut unik, probabilitas menemukan bug di seluruh permukaan lebih tinggi daripada satu orang melakukan cakupan dangkal di mana-mana.  
**Pemicu:** Bagi permukaan in-scope di antara hunter yang berkolaborasi berdasarkan area fitur atau subdomain, lalu agregasi temuan secara terpusat.

### Pekerjaan Pra-Recon Live Hacking Event
**Kelas:** recon  
**Episode:** Ep. 49  
**Cara:** Sebelum menghadiri live hacking event (LHE), lakukan recon mendalam pada target selama berminggu-minggu sebelumnya: enumerasi semua subdomain, fingerprint teknologi, petakan alur autentikasi, bangun daftar hipotesis, dan simpan state sesi. Di event, lewati recon dan langsung ke eksploitasi. Hunter yang datang dengan hipotesis pra-bangun dan penyiapan environment mengungguli mereka yang memulai recon di event. Mengirim bug pada hari 1 LHE sebelum periode tengah yang ramai juga meningkatkan probabilitas bonus payout.  
**Pemicu:** Dedikasikan 2-4 minggu pra-LHE untuk membangun peta attack surface penuh, tiba siap menguji hipotesis spesifik segera pada hari event.

### Sumber Data DNS Pasif untuk Pemetaan Infrastruktur Historis
**Kelas:** recon  
**Episode:** Ep. 49  
**Cara:** Database DNS pasif (SecurityTrails, Shodan, Censys, Farsight DNSDB, RiskIQ PassiveTotal) mencatat riwayat resolusi DNS, mengungkap alamat IP yang pernah meng-host domain di masa lalu, rantai CNAME, record MX, dan subdomain yang tidak lagi ada di DNS publik. Data IP historis dapat mengungkap migrasi penyedia cloud, infrastruktur lama yang masih dapat diakses via IP langsung, dan endpoint layanan internal. Cross-referencing DNS pasif dengan CT logs memberikan gambaran infrastruktur historis paling lengkap.  
**Pemicu:** Query penyedia DNS pasif untuk root domain target dan semua subdomain yang ditemukan untuk mengambil data resolusi historis.

### Analisis Source JavaScript Gaya Nagli untuk Endpoint Tersembunyi
**Kelas:** recon  
**Episode:** Ep. 49  
**Cara:** Unduh semua bundle JavaScript yang disajikan SPA target, lalu grep untuk pola endpoint API (fetch(, axios., XMLHttpRequest, /api/, /graphql, string terkait autentikasi). Bundle webpack besar berisi semua rute aplikasi termasuk rute admin dan internal yang tidak pernah diekspos UI ke pengguna biasa. Tool otomatis (LinkFinder, gf, JS-Miner) mempercepat ini tetapi grep manual menangkap pola yang dilewatkan tool, terutama untuk nama operasi GraphQL dan nama field protobuf.  
**Pemicu:** Unduh semua bundle JS dari target, lalu grep untuk panggilan fetch/axios/XHR, string path API, dan nama operasi GraphQL untuk memunculkan endpoint tersembunyi.

### Analisis ROI Hacker Stats / Program Bug Bounty untuk Pemilihan Target
**Kelas:** recon  
**Episode:** Ep. 51  
**Cara:** Lacak metrik riwayat pengiriman pribadi: tingkat penerimaan per program, rata-rata bounty per laporan diterima, rata-rata waktu-ke-triage per program, dan waktu yang dihabiskan per bug ditemukan. Gunakan data ini untuk memberi peringkat program berdasarkan pendapatan-per-jam. Program dengan triage lambat, flag duplikat sering, atau bounty rendah untuk bug kritis harus diprioritaskan lebih rendah. Mengalokasikan waktu hacking ke program ROI tertinggi berdasarkan data historis pribadi secara signifikan meningkatkan pendapatan tahunan tanpa menemukan lebih banyak bug.  
**Pemicu:** Bangun spreadsheet pribadi semua pengiriman sebelumnya dengan waktu yang diinvestasikan, payout yang diterima, dan metadata program; beri peringkat program berdasarkan pendapatan-per-jam untuk memandu pemilihan target.

### Katalogisasi Teknik Year-in-Review untuk Penyesuaian Strategi
**Kelas:** recon  
**Episode:** Ep. 51  
**Cara:** Setiap tahun tinjau riset bug bounty terbaik yang diterbitkan (talk konferensi, blog post, laporan yang diungkap HackerOne dan Bugcrowd). Ekstrak primitive serangan baru yang belum ada di metodologi Anda tahun sebelumnya. Petakan kelas teknik baru ke target di daftar program aktif Anda. Program yang belum diuji terhadap kelas teknik yang baru ditemukan kemungkinan memiliki bug tersebut. Katalogisasi sistematis riset baru dan memetakannya ke target adalah pengganda kekuatan pada cakupan metodologi.  
**Pemicu:** Di akhir tahun, kumpulkan publikasi riset keamanan teratas, ekstrak abstrak teknik serangan, dan audit daftar target aktif Anda untuk celah cakupan yang belum diuji.

### Enumerasi Short File Name IIS (Format 8.3)
**Kelas:** recon  
**Episode:** Ep. 52  
**Cara:** Microsoft IIS di Windows membuat short file name 8.3 (mis. DOCUME~1 untuk Documents) untuk semua file dan direktori. Dengan mengirim request HTTP untuk pola short name ini (mis. GET /ABCDEF~1.ASP) dan mengamati apakah server mengembalikan 404 vs. 200 atau status code berbeda, penyerang dapat mengenumerasi keberadaan file dan direktori dengan nama lebih dari 8 karakter. Ini mengungkap file tersembunyi, file backup, dan file source code yang tidak ditautkan dari aplikasi. Kerentanan ada di versi IIS modern dan tidak dipatch.  
**Pemicu:** Kirim request HTTP GET untuk pola short name 8.3 (ABCDEF~1.ext) terhadap server IIS dan bandingkan response untuk mengenumerasi file yang tidak dapat diakses dengan nama lengkapnya.

### JS Weasel + Cursor (VS Code + GPT-4) untuk Analisis Bundle Webpack
**Kelas:** recon  
**Episode:** Ep. 52  
**Cara:** JS Weasel adalah tool yang membongkar bundle JavaScript webpack menjadi modul penyusunnya, memulihkan struktur source yang dapat dibaca. Setelah dibongkar, modul dimuat ke VS Code dengan ekstensi Cursor AI (integrasi GPT-4). AI diminta untuk mencantumkan semua endpoint API, query GraphQL, definisi message protobuf, dan operasi RPC yang ditemukan dalam kode. Ini mengurangi analisis manual 6-7 jam dari bundle terobfuskasi kompleks menjadi sekitar 2 jam, dan memunculkan bentuk endpoint untuk protokol RPC proprietary yang akan dilewatkan grep manual.  
**Pemicu:** Unduh semua bundle JS webpack dari target, bongkar dengan JS Weasel, muat ke Cursor/VS Code, dan minta AI mengenumerasi semua panggilan API dan struktur data.

### Rekonstruksi Skema GraphQL via Clairvoyance dengan Wordlist Turunan JS
**Kelas:** recon  
**Episode:** Ep. 52  
**Cara:** Ketika introspeksi GraphQL dinonaktifkan di server, Clairvoyance mengeksploitasi pesan error GraphQL "did you mean X?" untuk secara iteratif menebak nama field dan merekonstruksi skema. Peningkatan kritisnya adalah menurunkan wordlist dari bundle JavaScript target sendiri: ekstrak semua token string yang cocok dengan pola penamaan GraphQL (camelCase, PascalCase) dari JS dan suapkan sebagai wordlist. Ini memberi Clairvoyance kosakata spesifik target, secara dramatis meningkatkan akurasi rekonstruksi skema dibanding wordlist generik.  
**Pemicu:** Ekstrak token string dari bundle JS target yang cocok dengan konvensi penamaan GraphQL, lalu jalankan Clairvoyance terhadap endpoint GraphQL menggunakan string yang diekstrak sebagai wordlist.

### Skema Introspeksi GraphQL Tertanam di Bundle JS Sisi Klien
**Kelas:** recon  
**Episode:** Ep. 52  
**Cara:** Beberapa pustaka klien GraphQL (Apollo, Relay) secara opsional menanamkan hasil query introspeksi penuh di bundle JavaScript sisi klien untuk memungkinkan pengecekan tipe sisi klien atau tooling. Bahkan ketika server GraphQL memiliki introspeksi dinonaktifkan (mengembalikan error pada query __schema), skema lengkap mungkin masih tertanam di bundle JS sebagai objek JSON. Mengekstrak JSON ini dari bundle memberikan sistem tipe penuh, nama field, relasi, dan field deprecated tanpa query server apa pun.  
**Pemicu:** Grep bundle JS target untuk __schema, __types, atau objek JSON besar yang berisi key field, args, dan type untuk menemukan hasil introspeksi yang tertanam.

### Diff Patch CVE untuk Penemuan Bug Senyap di Aplikasi Java/.NET
**Kelas:** recon  
**Episode:** Ep. 52  
**Cara:** Vendor sering secara senyap memperbaiki beberapa bug terkait dalam satu rilis keamanan tanpa mengungkap semua masalah yang diperbaiki. Dengan memasang debugger (IntelliJ untuk JAR Java, JetBrains Rider untuk assembly .NET) ke aplikasi yang berjalan dan membandingkan kode versi yang dipatch vs. yang belum dipatch, bug tambahan yang belum diperbaiki di jalur kode yang sama menjadi terlihat. Patch senyap mengelompok di sekitar subsistem yang sama — jika satu XXE diperbaiki, periksa XXE kedua di kode parsing XML yang berdekatan. Kode yang dipatch dan didekompilasi sering berisi komentar atau penggantian nama variabel yang mengungkap kelas kerentanan.  
**Pemicu:** Unduh rilis patch berturut-turut aplikasi target, dekompilasi keduanya dengan debugger IDE, dan diff jalur kode yang berdekatan keamanan untuk menemukan bug terkait yang dipatch senyap atau belum dipatch.

### Analisis Frekuensi Kata / N-gram untuk Wordlist Subdomain Spesifik Target
**Kelas:** recon  
**Episode:** Ep. 56  
**Cara:** Kumpulkan semua subdomain target yang diketahui publik (via CT logs, Shodan, DNS pasif). Ekstrak kata komponen di antara titik (mis. api, staging, internal, dashboard dari api.staging.internal.dashboard.target.com). Bangun tabel frekuensi kata-kata ini. Kata paling umum adalah kosakata penamaan organisasi target. Gunakan kosakata ini sebagai wordlist yang disesuaikan untuk DNS brute-forcing subdomain tambahan. Wordlist spesifik target secara dramatis mengungguli wordlist generik (seperti SecLists) karena cocok dengan konvensi penamaan target.  
**Pemicu:** Enumerasi semua subdomain target yang diketahui, ekstrak komponen kata, bangun wordlist berperingkat frekuensi, dan gunakan dengan tool DNS brute-force untuk menemukan subdomain tambahan.

### Kebocoran Pre-Signed URL S3 dari Metadata yang Dapat Diakses Publik
**Kelas:** recon  
**Episode:** Ep. 56  
**Cara:** Pre-signed URL AWS S3 memberikan akses terautentikasi sementara ke objek S3 privat. Jika aplikasi menghasilkan pre-signed URL dan menyertakannya di metadata yang dapat diakses publik (response API, source HTML, endpoint JSON yang dapat diakses tanpa autentikasi), penyerang dapat menggunakan URL untuk mengunduh file privat tanpa memerlukan kredensial AWS. Pre-signed URL memiliki waktu kedaluwarsa tetapi sering berumur panjang (24 jam atau lebih). Meninjau response API secara sistematis untuk pola pre-signed URL S3 (X-Amz-Signature, X-Amz-Credential) memunculkan paparan ini.  
**Pemicu:** Grep response API dan source HTML untuk URL amazonaws.com yang berisi X-Amz-Signature untuk mengidentifikasi pre-signed URL S3 yang membocorkan akses ke file privat.

### Deteksi Pola Kerentanan Otomatis via Clustering Request Berbasis ML
**Kelas:** recon  
**Episode:** Ep. 56  
**Cara:** Kumpulkan volume besar response HTTP dari target (via crawling atau riwayat proxy) dan terapkan algoritma clustering untuk mengelompokkan response berdasarkan ukuran response, distribusi status code, fingerprint header, dan struktur DOM. Cluster response yang menyimpang dari mayoritas (deteksi anomali) sering menunjukkan kondisi error, jalur kode berbeda, atau kegagalan otorisasi. Model machine learning yang dilatih pada data bug bounty dapat memprediksi pola response mana yang berkorelasi dengan kelas kerentanan spesifik, memprioritaskan upaya pengujian manual.  
**Pemicu:** Ekspor riwayat proxy Burp ke dataset, terapkan k-means clustering pada fitur response (ukuran, status, header), lalu tinjau secara manual cluster anomali untuk masalah keamanan.

### Penemuan Subdomain Pasif via Data Port Scan Shodan/Censys
**Kelas:** recon  
**Episode:** Ep. 56  
**Cara:** Shodan dan Censys terus memindai seluruh ruang alamat IPv4 dan mengindeks nilai SNI sertifikat TLS, header Host HTTP, dan data banner. Meng-query database ini untuk ASN organisasi target (autonomous system number) atau nama organisasi sertifikat mengungkap semua alamat IP yang meng-host layanan target, termasuk yang tidak ada di DNS publik. Cross-referencing data sertifikat TLS Shodan dengan CT logs memunculkan subdomain tambahan dan endpoint layanan langsung-IP yang dilewatkan enumerasi subdomain standar.  
**Pemicu:** Query Shodan untuk ssl.cert.subject.CN:*.target.com atau org:"Target Company Name" untuk menemukan semua alamat IP dan subdomain yang terkait dengan target.

### Analisis Entropi JavaScript untuk Deteksi Secret di Kode Klien
**Kelas:** recon  
**Episode:** Ep. 56  
**Cara:** Secret yang tertanam di bundle JavaScript (API key, kredensial AWS, secret signing JWT) memiliki entropi Shannon yang signifikan lebih tinggi daripada string identifier normal. Tool seperti TruffleHog, Gitleaks, dan kalkulator entropi kustom memindai file JavaScript untuk string berentropi tinggi yang cocok dengan pola secret (string base64 >40 karakter, string yang cocok dengan regex key AWS/GCP). Menjalankan tool ini terhadap bundle JS yang diunduh memunculkan secret hardcoded yang tanpa sengaja dikirim developer ke kode sisi klien.  
**Pemicu:** Unduh semua bundle JS dari target, jalankan TruffleHog atau scanner entropi kustom terhadapnya, dan selidiki string berentropi tinggi yang cocok dengan pola format kredensial.

### Deobfuskasi Rotasi Array JavaScript
**Kelas:** recon  
**Episode:** Ep. 59  
**Cara:** JavaScript terobfuskasi sering menggunakan pola di mana array string terenkode dirotasi sejumlah posisi tertentu saat runtime, lalu didekode. Jumlah rotasi biasanya fungsi self-executing yang melakukan XOR atau menghitung checksum. Untuk deobfuskasi: ekstrak array awal, identifikasi offset fungsi rotasi, terapkan rotasi, lalu ganti panggilan fungsi string-lookup dengan string yang didekode. Ini mengungkap identifier, endpoint, dan logika aktual yang disembunyikan obfuskasi.  
**Pemicu:** Ekstrak array string terobfuskasi dan fungsi rotasi dari JS terminifikasi; terapkan rotasi yang dihitung untuk memulihkan identifier dan URL plaintext.

### Instrumentasi Frida Android untuk Deobfuskasi Runtime
**Kelas:** recon  
**Episode:** Ep. 59  
**Cara:** Aplikasi Android yang mengobfuskasi endpoint API, kunci enkripsi, atau token autentikasi di level bytecode Java/Dalvik dapat dideobfuskasi saat runtime menggunakan Frida. Dengan memasang Frida ke proses yang berjalan dan hook method dekripsi atau rekonstruksi string, penyerang mencegat output plaintext pada saat dihitung. Ini melewati analisis statis file DEX dan berfungsi bahkan ketika obfuskasi berlapis di beberapa kelas.  
**Pemicu:** Pasang Frida ke aplikasi Android target, hook method dekripsi string, dan log output untuk mengekstrak endpoint API dan secret plaintext saat runtime.

### Log Stealer Dark Web Threat Intel untuk Penggunaan Ulang Kredensial
**Kelas:** recon  
**Episode:** Ep. 59  
**Cara:** Log malware information-stealer (tersedia di pasar dark web atau channel Telegram) berisi cookie yang diekstrak browser, password [REDACTED], dan token sesi untuk jutaan pengguna. Peneliti bug bounty dengan akses ke log ini dapat mengidentifikasi token sesi valid untuk aplikasi target, menggunakannya untuk mengautentikasi sebagai pengguna tersebut, dan menguji kerentanan tingkat akun. Ini adalah reconnaissance via threat intelligence dan digunakan untuk menetapkan konteks sesi valid alih-alih perlu membuat akun uji.  
**Pemicu:** Dapatkan log stealer untuk domain aplikasi target; ekstrak cookie sesi aktif dan autentikasi sebagai pengguna yang login untuk menguji fitur tingkat akun.

````markdown
### Reverse DNS PTR untuk Pemetaan Layanan Internal
**Kelas:** recon  
**Episode:** Ep. 59  
**Cara:** Melakukan lookup reverse DNS pada rentang IP yang ditetapkan ke target (via WHOIS/ARIN) mengungkap record PTR yang mengekspos nama layanan internal, lingkungan (staging, dev, internal), dan topologi infrastruktur. Banyak host internal memiliki record PTR yang dikonfigurasi untuk tujuan pemantauan dan operasional yang tidak terindeks di DNS forward. Tool: `nslookup -type=PTR`, `dig -x`, skrip lookup PTR massal. Dikombinasikan dengan certificate transparency, membangun peta layanan internal.  
**Pemicu:** Enumerasi rentang IP yang dimiliki target, lakukan reverse DNS pada setiap IP, kumpulkan record PTR untuk menemukan hostname dan layanan internal yang tidak terlihat di DNS forward.

### Reverse DMARC untuk Penemuan Infrastruktur Email
**Kelas:** recon  
**Episode:** Ep. 59  
**Cara:** Record DMARC (`_dmarc.domain.com TXT`) menentukan kebijakan pengiriman email yang diotorisasi untuk sebuah domain. Memeriksa record DMARC target mengungkap include SPF (layanan email pihak ketiga yang diotorisasi), selector DKIM (penyedia email yang digunakan), dan alamat laporan rua/ruf (infrastruktur pemantauan). Ini memetakan rantai pasok email target — mengidentifikasi integrasi SendGrid, Mailchimp, SES — yang merupakan attack surface potensial untuk injeksi email, subdomain takeover pada subdomain ESP, dan paparan API key.  
**Pemicu:** Query `_dmarc.target.com` dan ikuti rantai `include:` SPF untuk mengenumerasi pengirim email yang diotorisasi dan layanan pihak ketiga yang digunakan target.

### Reverse CSP untuk Fingerprinting Arsitektur Backend
**Kelas:** recon  
**Episode:** Ep. 59  
**Cara:** Header Content Security Policy target mencantumkan setiap origin dari mana aplikasi memuat resource: CDN, API gateway, analytics, payment processor, error monitoring, layanan A/B testing. Membaca CSP sebagai inventaris integrasi pihak ketiga mengungkap attack surface: setiap origin `script-src`, `connect-src`, `img-src`, dan `frame-src` adalah endpoint JSONP potensial, target subdomain takeover, atau batas kepercayaan. Ini lebih cepat daripada analisis JS untuk reconnaissance awal.  
**Pemicu:** Baca header CSP target dari halaman terautentikasi mana pun; petakan setiap origin yang diizinkan sebagai attack surface potensial untuk subdomain takeover, JSONP, atau serangan rantai pasok.

### Enumerasi Nameserver Reverse untuk Ekspansi Scope
**Kelas:** recon  
**Episode:** Ep. 59  
**Cara:** Semua domain yang berbagi nameserver otoritatif yang sama sering milik organisasi yang sama. Dengan meng-query nameserver yang dikembalikan untuk domain target lalu melakukan lookup nameserver reverse (via layanan seperti SecurityTrails, Shodan, atau `dnsx`), peneliti dapat menemukan semua domain lain yang didelegasikan ke nameserver tersebut. Ini mengungkap akuisisi, produk terkait, tool internal, dan lingkungan staging yang mungkin dalam scope atau memberikan jalur serangan.  
**Pemicu:** Identifikasi nameserver otoritatif target via `dig NS target.com`; reverse-enumerate semua domain yang menggunakan nameserver tersebut via API intelijen DNS.

### Bypass Jaringan Proxy Residential untuk Kontrol Berbasis IP
**Kelas:** recon  
**Episode:** Ep. 59  
**Cara:** Rate limit, pembatasan geografis, dan blokir berbasis reputasi IP dilewati dengan merutekan request melalui jaringan proxy residential (Oxylabs, Bright Data, dll.) yang menetapkan IP ISP konsumen yang sah. Berbeda dari IP datacenter, IP residential memiliki skor reputasi bersih dan berotasi sering. Ini memungkinkan enumerasi bervolume tinggi (subdomain brute force, credential stuffing, enumerasi IDOR) pada target yang memblokir IP cloud/VPN.  
**Pemicu:** Rutekan traffic exploit atau enumerasi melalui pool proxy residential untuk tampak sebagai traffic residential yang sah dan melewati rate limit serta blokir berbasis IP.

### Generasi Hipotesis Kerentanan Bertenaga AI SEGPT
**Kelas:** recon  
**Episode:** Ep. 59  
**Cara:** Menyuapkan response aplikasi, source JS, dan skema API ke large language model (GPT-4 atau serupa) menghasilkan hipotesis kerentanan tertarget yang spesifik untuk pola kode yang diamati. Model mengidentifikasi pola auth yang tampak tidak aman, mengorelasikan nama parameter dengan kelas bug yang diketahui, dan menyarankan kasus uji. Ini digunakan sebagai pengganda kekuatan untuk reconnaissance — memproses lebih banyak endpoint lebih cepat daripada tinjauan manual. Output diperlakukan sebagai daftar hipotesis untuk diuji, bukan finding terkonfirmasi.  
**Pemicu:** Suapkan source code aplikasi, response API, dan JS ke LLM dengan prompt bug-hunting; gunakan hipotesis yang dihasilkan sebagai antrean input untuk pengujian manual.

### Enumerasi Attack Surface `/cdn-cgi/`
**Kelas:** recon  
**Episode:** Ep. 59  
**Cara:** Cloudflare mengekspos beberapa endpoint internal di bawah prefix path `/cdn-cgi/` pada setiap situs yang di-proxy Cloudflare. Endpoint yang diketahui termasuk `/cdn-cgi/trace` (mengungkap CF-Ray, IP, PoP), `/cdn-cgi/l/chk_jschl` (JS challenge), `/cdn-cgi/rum` (titik injeksi Real User Metrics), `/cdn-cgi/beacon/expect-ct`, dan path skrip obfuskasi email. Endpoint ini mungkin mengekspos data konfigurasi, menerima parameter yang dikendalikan pengguna, atau berfungsi sebagai attack surface untuk injeksi parameter dan pengungkapan informasi.  
**Pemicu:** Enumerasi path `/cdn-cgi/` pada target yang di-proxy Cloudflare mana pun; uji setiap path yang ditemukan untuk injeksi parameter, pengungkapan informasi, dan fungsionalitas tak terduga.

### PortSwigger Top 10 Web Hacking Techniques 2023 — Recon Smörgåsbord
**Kelas:** recon  
**Episode:** Ep. 60  
**Cara:** Daftar tahunan PortSwigger "Top 10 Web Hacking Techniques" mengompilasi riset serangan sisi klien dan sisi server paling baru tahun itu. Membaca daftar dan makalah yang ditautkan memberikan inventaris terstruktur kelas serangan yang muncul. Untuk reconnaissance, memetakan teknologi target (framework JS, CDN, penyedia auth) terhadap kelas serangan Top 10 mengidentifikasi teknik baru mana yang berlaku. Daftar berfungsi sebagai prompt generasi kelas serangan untuk setiap target baru.  
**Pemicu:** Cross-reference daftar Top 10 PortSwigger terhadap teknologi target yang teridentifikasi untuk menghasilkan daftar hipotesis yang diprioritaskan untuk pengujian.

### Subdomain Takeover via Layanan Cloud Kedaluwarsa
**Kelas:** recon  
**Episode:** Ep. 61  
**Cara:** Record DNS CNAME yang menunjuk ke layanan cloud (GitHub Pages, Heroku, Azure, AWS S3/CloudFront, Fastly, Shopify) yang telah di-deprovision dapat diklaim oleh penyerang. CNAME masih me-resolve ke penyedia cloud, tetapi resource yang mendasarinya (bucket, app, site) tidak lagi ada. Penyerang mendaftarkan resource baru di penyedia yang sama dengan nama yang cocok, yang kemudian disajikan oleh CNAME dangling. Penyerang sekarang mengendalikan konten yang disajikan di bawah subdomain target, memungkinkan pencurian cookie, bypass CSP, dan phishing.  
**Pemicu:** Identifikasi record CNAME yang menunjuk ke resource cloud yang di-deprovision; daftarkan resource yang cocok di penyedia cloud untuk menyajikan konten yang dikendalikan penyerang di bawah subdomain target.

### Introspeksi GraphQL untuk Penemuan Skema Penuh
**Kelas:** recon  
**Episode:** Ep. 63  
**Cara:** Introspeksi GraphQL (`{ __schema { types { name fields { name } } } }`) mengembalikan skema API lengkap ketika tidak dinonaktifkan. Dari skema, penyerang mengidentifikasi semua tipe, query, mutation, dan nama field — termasuk operasi internal atau tak terdokumentasi. Mutation sensitif (mis. `deleteUser`, `promoteToAdmin`, `resetPassword`) dan tipe tersembunyi (mis. `AdminUser`, `InternalConfig`) dapat ditemukan. Introspeksi diaktifkan secara default di sebagian besar implementasi GraphQL.  
**Pemicu:** Kirim query introspeksi GraphQL untuk mengenumerasi semua tipe, field, dan mutation; gunakan skema untuk mengidentifikasi operasi tak terdokumentasi atau berhak istimewa untuk pengujian IDOR dan eskalasi privilege.

### Pemantauan `blink-dev` Intent-to-Ship untuk Attack Surface Baru
**Kelas:** recon  
**Episode:** Ep. 65  
**Cara:** Google Group `blink-dev` menerbitkan pengumuman "Intent to Ship" untuk setiap fitur platform web baru yang ditambahkan ke Chromium (dan karenanya Chrome, Edge, Opera). Setiap pengumuman menjelaskan API JavaScript baru, fitur CSS, atribut HTML, dan event handler sebelum dikirim. Peneliti keamanan memantau daftar ini untuk mengidentifikasi event handler baru (yang merupakan vektor XSS), API baru (yang mungkin memiliki perilaku tak terduga), dan aturan parsing baru (yang mungkin memungkinkan bypass baru). Ini memberikan antrean riset target bernilai tinggi 3-6 bulan sebelum fitur dikerahkan luas.  
**Pemicu:** Pantau `blink-dev` untuk posting "Intent to Ship"; untuk setiap event handler atau API baru, riset apakah dapat digunakan untuk XSS, CSRF, atau kelas serangan lain sebelum WAF diperbarui untuk memblokirnya.

### Enumerasi CDN-CGI BigQuery HTTP Archive
**Kelas:** recon  
**Episode:** Ep. 66  
**Cara:** Dataset HTTP Archive dapat di-query via dataset publik Google BigQuery (`httparchive.requests`). Dengan meng-query semua URL yang berisi `/cdn-cgi/` di seluruh crawl HTTP Archive, peneliti dapat mengenumerasi setiap path endpoint Cloudflare CDN-CGI yang ada di jutaan situs web — menemukan endpoint Cloudflare tak terdokumentasi, path non-standar, dan attack surface yang akan memakan waktu bertahun-tahun untuk ditemukan secara manual. Teknik yang sama menggeneralisasi ke pola path URL apa pun: path spesifik vendor, panel admin, endpoint debug.  
**Pemicu:** Query dataset HTTP Archive BigQuery (`SELECT url FROM httparchive.requests WHERE url LIKE '%/cdn-cgi/%'`) untuk mengenumerasi semua instance pola path target yang diketahui di seluruh web.

### Eksfiltrasi File Source Map untuk Menemukan Nama Paket Internal
**Kelas:** recon  
**Episode:** Ep. 74  
**Cara:** File JavaScript `.map` (source map) berisi key `sources` yang mencantumkan semua path file source asli yang dibundel. Path ini sering mengungkap nama paket internal, struktur direktori, dan nama scope npm privat (mis. `@mycompany/auth-utils`). Bahkan pada JS produksi yang terminifikasi, URL file `.map` sering dapat diakses dengan menambahkan `.map` ke URL file JS. Parse array `sources` untuk mengekstrak semua entri `node_modules/@scope/package-name`. Nama paket ini menjadi kandidat untuk serangan dependency confusion. Selain itu, key `sourcesContent` mungkin berisi source code aktual modul internal. Tool: jsluice dan tool analisis JS serupa memiliki deteksi bawaan untuk data package.json yang tertanam di bundle JS.  
**Pemicu:** Untuk setiap file JavaScript yang ditemukan selama recon, periksa file `.map` yang berdekatan; ekstrak array `sources` untuk mengenumerasi dependensi internal.

### package.json Terekspos di Web Root Frontend
**Kelas:** recon  
**Episode:** Ep. 74  
**Cara:** Beberapa framework web dan build tool secara tidak sengaja mengekspos `package.json` (atau `package-lock.json`, `yarn.lock`, `requirements.txt`, `Gemfile.lock`) di web root atau sebagai resource yang dapat dimuat. File ini mengenumerasi semua dependensi langsung dan transitif dengan nomor versi persis. Mengambil `/.well-known/`, `/static/package.json`, `/assets/package.json`, atau sekadar melakukan fuzzing path `/*.json` dapat mengungkap file ini. Beberapa SPA menanamkan seluruh objek package.json sebagai variabel JavaScript di HTML yang dirender. Ini memberi penyerang inventaris dependensi lengkap untuk typosquatting, eksploitasi CVE yang diketahui, dan serangan dependency confusion. jsluice mendeteksi konten package.json yang tertanam di bundle JS.  
**Pemicu:** Di awal recon, fuzz untuk `/package.json`, `/package-lock.json`, `/yarn.lock` dan periksa data paket yang tertanam di file source map bundle JS.

### Analisis SBOM / Pohon Dependensi untuk Pemetaan Attack Surface Rantai Pasok
**Kelas:** recon  
**Episode:** Ep. 74  
**Cara:** Software Bill of Materials (SBOM) — baik diperoleh via file manifest paket yang terekspos, analisis source map, atau dihasilkan dari repo publik target — memetakan pohon dependensi lengkap termasuk dependensi transitif. Untuk setiap dependensi: (1) periksa apakah namespace/scope paket dapat diklaim di registry publik (dependency confusion); (2) periksa domain email maintainer untuk kedaluwarsa (pembajakan maintainer); (3) periksa CVE yang diketahui di versi persis; (4) periksa apakah paket ditinggalkan/tidak dipelihara (pengambilalihan paket yatim dengan mendaftar ulang). Perintah eksekutif AS mewajibkan SBOM untuk perangkat lunak kritis, membuatnya semakin tersedia. Tool: `deppy` oleh 0xLupin mengotomatiskan analisis ini untuk target enterprise.  
**Pemicu:** Di awal engagement yang berfokus pada rantai pasok, bangun pohon dependensi lengkap dari semua sumber yang tersedia (file paket, source map, repo publik) sebelum menguji vektor serangan individual.

### Pemantauan Plugin WordPress untuk Zero-Day via Pola Register AJAX
**Kelas:** recon  
**Episode:** Ep. 70  
**Cara:** Plugin WordPress mendaftarkan handler AJAX via hook action `wp_ajax_` dan `wp_ajax_nopriv_`. Panggilan langsung yang tidak aman ke handler ini tanpa cek capability adalah kelas kerentanan yang persisten. Pendekatan otomasi: (1) pantau SVN repositori plugin WordPress untuk commit baru ke plugin populer; (2) otomatis unduh dan grep kode baru untuk handler `wp_ajax_nopriv_` yang kurang cek `current_user_can()`, data `$_POST`/`$_GET` yang diteruskan ke `$wpdb->query()` tanpa `$wpdb->prepare()`, dan pola file inclusion; (3) beri peringatan via webhook ketika pola rentan terdeteksi; (4) uji terhadap instance yang terpasang sebelum perbaikan diterbitkan. Teknik ini menghasilkan 0-day di WP Automatic (CVE-2024-27956) — SQL injection tanpa autentikasi di salah satu plugin WordPress paling populer dengan jutaan instalasi.  
**Pemicu:** Ketika target menjalankan WordPress, enumerasi plugin dan versinya; periksa masing-masing terhadap pola pemantauan untuk handler AJAX nopriv, query SQL tanpa parameter, dan file inclusion di plugin yang baru diperbarui.

### Hook DomLogger++ URLSearchParams.prototype.get untuk Penemuan Parameter Tersembunyi
**Kelas:** recon  
**Episode:** Ep. 81  
**Cara:** DomLogger++ (ekstensi/snippet browser) meng-hook `URLSearchParams.prototype.get` secara global. Setiap kali JavaScript halaman membaca parameter query URL (mis. `params.get('token')` atau `new URL(location).searchParams.get('dev')`), hook mencatat nama parameter ke console. Ini mengungkap semua parameter query yang benar-benar dibaca aplikasi — termasuk parameter tak terdokumentasi, debug, dan feature-flag yang tidak pernah muncul di UI terlihat atau dokumentasi API. Parameter `dev=true` yang ditemukan dengan cara ini mengarah ke endpoint config yang memuat JS eksternal.  
**Pemicu:** Terapkan di awal sesi recon SPA mana pun untuk memetakan semua parameter query yang benar-benar dikonsumsi kode frontend sebelum fuzzing manual.

### Enumerasi Lingkungan Sandbox — Apa yang Ada di Dalam Container
**Kelas:** recon  
**Episode:** Ep. 84  
**Cara:** Ketika mengeksploitasi lingkungan tersandbox (container, Electron renderer, runtime terbatas), enumerasi isi lingkungan sebelum mencoba escape. Periksa: biner terpasang (`ls /usr/bin`, `/sbin`), variabel environment (`printenv`, `env`), proses berjalan (`ps aux`), filesystem ter-mount (`mount`, `/proc/mounts`), antarmuka dan rute jaringan (`ip addr`, `netstat`), capability (`capsh --print`). Tujuannya adalah memahami vektor pergerakan lateral apa yang ada di dalam sebelum menginvestasikan waktu pada teknik escape. Sering data sensitif sudah dapat diakses di dalam tanpa escape apa pun.  
**Pemicu:** Terapkan sebagai langkah pertama setelah mencapai bentuk eksekusi kode apa pun di dalam lingkungan terbatas — enumerasi sebelum mencoba eskalasi.

### Identifikasi Attack Surface SDK dan Kode Integrasi
**Kelas:** recon  
**Episode:** Ep. 84  
**Cara:** Target bug bounty mengekspos SDK, plugin, dan integrasi pihak ketiga yang sering kurang ditinjau daripada kode produk inti. Kode SDK: (1) berjalan di lingkungan pelanggan dengan izin luas, (2) menangani token autentikasi yang diteruskan aplikasi host, (3) sering memiliki kematangan code review berbeda. Sudut serangan: suntikkan data berbahaya melalui saluran input SDK, uji penanganan token auth SDK untuk kebocoran ke endpoint pihak ketiga, periksa prototype pollution di SDK JavaScript, uji handler webhook untuk SSRF, cari deserialisasi tidak aman di payload yang di-parse SDK.  
**Pemicu:** Terapkan ketika target mengekspos SDK klien, plugin browser, atau integrasi pihak ketiga — perlakukan sebagai attack surface terpisah dengan kematangan keamanan kemungkinan lebih rendah daripada produk utama.

### Differential Testing HTTP Garden untuk Kebingungan Parser
**Kelas:** recon  
**Episode:** Ep. 85  
**Cara:** HTTP Garden (Ben Callies, didanai DARPA) adalah framework untuk differential testing server HTTP. Ia menjalankan request HTTP malformed/edge-case yang sama terhadap beberapa implementasi server (nginx, Apache, Tomcat, HAProxy, Caddy, dll.) secara bersamaan dan menyoroti di mana server menafsirkan request yang sama secara berbeda. Kerentanan kebingungan parser (request smuggling, path confusion, injeksi header) selalu memerlukan ketidaksepakatan antara dua server — HTTP Garden menemukan ketidaksepakatan ini secara sistematis. Suapkan pasangan server target (CDN + stack origin) ke tool untuk menemukan perbedaan parsing yang dapat dieksploitasi.  
**Pemicu:** Terapkan ketika menargetkan arsitektur multi-tier (CDN + origin, load balancer + app server) dan mencari request smuggling atau cache deception berdasarkan perbedaan parser.

### Fuzzing Hibrida untuk Penyalahgunaan Izin Ekstensi Browser
**Kelas:** recon  
**Episode:** Ep. 78  
**Cara:** Ekstensi Chrome mendeklarasikan izin di `manifest.json`. Kombinasi izin bernilai tinggi: `nativeMessaging` + `webRequest` (intersep + eksekusi native), `tabs` + `scripting` + pola host luas (injeksi konten tab), `identity` + `storage` (pencurian token OAuth). Saat mengaudit ekstensi, pertama enumerasi izin, lalu lacak bagaimana API setiap izin bernilai tinggi digunakan di service worker latar dan content script. Petakan permukaan yang terekspos web (postMessage, custom event, elemen DOM bersama) mana yang menyuapkan data ke API ini tanpa validasi origin.  
**Pemicu:** Terapkan ketika produk target menyertakan ekstensi browser — mulai dengan audit izin manifest.json sebelum membaca kode JS apa pun.

### Resolver Subdomain Ultra-Cepat Sanic DNS
**Kelas:** recon  
**Episode:** Ep. 88  
**Cara:** Sanic adalah resolver DNS yang dibangun di atas socket kernel bypass XDP (eXpress Data Path), mencapai ~5 juta lookup DNS per detik pada perangkat keras komoditas. Ia menggantikan massDNS untuk enumerasi subdomain pada skala besar. Suapkan wordlist subdomain dan domain target; ia me-resolve semua pada line rate dan mengeluarkan host hidup. Stack XDP menghilangkan overhead TCP/IP kernel, membuatnya jauh lebih cepat daripada tool yang menggunakan raw socket.  
**Pemicu:** Terapkan di awal fase recon mana pun di mana enumerasi subdomain diperlukan, terutama untuk program besar dengan banyak domain in-scope.

### Metodologi Korelasi Biner IoT "Find This Request"
**Kelas:** recon  
**Episode:** Ep. 89  
**Cara:** Saat menganalisis firmware IoT yang diekstrak, korelasikan pola traffic jaringan yang diamati dengan string biner di firmware. Cari di firmware untuk path URL, API key, atau nilai header yang terlihat di traffic yang ditangkap menggunakan `strings` dan `grep`. Gunakan binwalk untuk mengekstrak filesystem, lalu cari file konfigurasi, skrip, dan biner terkompilasi untuk kredensial hardcoded, endpoint API, dan kunci kriptografis. Ini menjembatani celah antara pengamatan lapisan jaringan dan akar penyebab tingkat firmware.  
**Pemicu:** Terapkan setelah menangkap traffic perangkat IoT — gunakan endpoint/token yang diamati sebagai jangkar pencarian ke firmware yang diekstrak untuk menemukan secret hardcoded.
````

### Fitur Terkunci Geo dan Berbayar sebagai Permukaan Bug Kompetisi Rendah
**Kelas:** recon  
**Episode:** Ep. 91  
**Cara:** Fitur di balik paywall, pembatasan geografis, atau tier akses khusus enterprise diuji oleh jauh lebih sedikit peneliti karena sebagian besar tidak berlangganan atau melewati pembatasan geo. Ini membuat permukaan ini sangat menguntungkan secara tidak proporsional. Pendekatan: bayar tier langganan target untuk membuka fitur premium, gunakan VPN untuk mengakses region yang dibatasi geo, atau identifikasi panggilan API yang dilakukan fitur premium dan uji langsung tanpa UI. Kepadatan peneliti yang berkurang berarti permukaan ini memiliki kepadatan bug lebih tinggi per jam yang diuji.  
**Pemicu:** Terapkan sebagai heuristik prioritisasi saat memilih apa yang akan diuji pada target — fitur premium/terkunci-geo harus diuji sebelum permukaan yang dapat diakses publik.

````markdown
### Poisoning DNS Berbasis Kata Kunci Great Firewall Tiongkok untuk Subdomain Takeover
**Kelas:** recon  
**Episode:** Ep. 92  
**Cara:** Great Firewall Tiongkok mencegat query DNS dan menyuntikkan response teracuni untuk ~700+ kata kunci pemicu di mana pun dalam hostname yang di-query. Jika CDN atau penyedia hosting memiliki subdomain yang me-resolve secara berbeda ketika di-query dari infrastruktur DNS Tiongkok (karena hostname mengandung kata kunci), response teracuni mungkin menunjuk ke IP yang dapat diklaim (mis. IP Fastly yang tidak terkonfigurasi). Penyerang yang mengendalikan IP itu (dengan mendaftarkan layanan Fastly di alamat teracuni) mencapai subdomain takeover yang terlihat oleh pengguna Tiongkok dan resolver DNS mereka.  
**Pemicu:** Terapkan selama recon pada target dengan basis pengguna Tiongkok — resolve subdomain target melalui resolver DNS Tiongkok (mis. 114.114.114.114) dan bandingkan hasilnya dengan Google/Cloudflare DNS; hasil divergen menandakan poisoning GFW.

### Subdomain Takeover Fastly via Poisoning DNS GFW
**Kelas:** recon  
**Episode:** Ep. 92  
**Cara:** CDN Fastly menyajikan konten berdasarkan header `Host`. Ketika poison DNS GFW mengalihkan subdomain target yang di-host Fastly ke IP edge Fastly yang tidak terkonfigurasi, penyerang dapat mengklaim hostname itu di akun Fastly mereka sendiri dengan membuat layanan dengan hostname korban sebagai domain kustom. Fastly tidak memverifikasi kepemilikan domain di luar resolusi DNS. Dikombinasikan dengan poisoning GFW, pengguna Tiongkok yang meng-query subdomain target menerima layanan Fastly penyerang, memungkinkan injeksi konten dan panen kredensial.  
**Pemicu:** Terapkan ketika poisoning DNS GFW terdeteksi pada subdomain yang di-host Fastly — segera coba daftarkan hostname itu di akun Fastly untuk mengonfirmasi takeover.

### Pengambilan Source CRX Ekstensi Chrome via Web Store API
**Kelas:** recon  
**Episode:** Ep. 95  
**Cara:** Ekstensi Chrome didistribusikan sebagai file `.crx`. Chrome Web Store memiliki endpoint API tak terdokumentasi: `https://clients2.google.com/service/update2/crx?response=redirect&prodversion=89.0.4389.82&x=id%3D{EXTENSION_ID}%26installsource%3Dondemand%26uc`. Mengambil URL ini mengarahkan ke unduhan file `.crx`. Unzip `.crx` (ini adalah ZIP dengan header 12-byte yang ditambahkan di depan; strip headernya atau langsung unzip) untuk mendapatkan source ekstensi penuh termasuk manifest.json, file JS, dan HTML. Esensial untuk analisis statis sebelum pengujian dinamis.  
**Pemicu:** Terapkan sebagai langkah pertama pada engagement ekstensi Chrome apa pun — unduh dan unzip CRX untuk mendapatkan source code penuh sebelum melakukan pengujian dinamis apa pun.

### iOS WebKit Debug Proxy untuk Debugging Safari di Windows/Linux
**Kelas:** recon  
**Episode:** Ep. 96  
**Cara:** `ios_webkit_debug_proxy` adalah tool open-source yang menjembatani protokol debugging remote WebKit Safari ke Chrome DevTools Protocol. Hubungkan perangkat iOS via USB, jalankan `ios_webkit_debug_proxy`, dan buka Chrome DevTools di `chrome://inspect` untuk mendapatkan sesi DevTools penuh (console, tab network, inspektur DOM, debugger JS) untuk tab Safari mana pun yang terbuka di perangkat. Esensial untuk debugging perilaku cookie spesifik iOS, interaksi service worker, dan keanehan browser yang hanya muncul di WebKit tanpa memerlukan Mac.  
**Pemicu:** Terapkan saat menguji kerentanan spesifik Safari (ITP, keanehan cookie, diferensial parser WebKit) dan hanya Windows/Linux yang tersedia — gunakan ios_webkit_debug_proxy untuk mendapatkan visibilitas debugging penuh pada perangkat iOS nyata.

### Token Bearer Azure DevOps Bocor di JavaScript → Enumerasi Tenant Guest → Rantai Pengambilalihan Akun Basi
**Kelas:** recon  
**Episode:** Ep. 100  
**Cara:** (Bug Natalie, Ep. 100) Temukan resource cloud yang tidak dinamai langsung setelah target dengan menggunakan URLScan untuk menemukan aset yang mengalihkan ke domain in-scope — redirect sisi klien di JS aset tersebut mengekspos secret. Token bearer Azure DevOps yang ditemukan di JS memungkinkan self-invitation sebagai guest ke tenant Azure AD. Sebagai guest, izin default Azure AD memungkinkan enumerasi semua pengguna (~200k). Filter untuk akun dengan domain email kedaluwarsa atau dapat dibeli (perusahaan kontraktor yang berganti nama), beli domain tersebut (~$10/masing-masing), reset password dan 2FA tanpa pembatasan, lalu login ke aplikasi CRM internal yang mempercayai login Azure AD — mengarah ke LFI, SSRF-ke-metadata, dan RCE di mana-mana di dalam.  
**Pemicu:** Saat melakukan recon, cari URLScan.io untuk aset yang mengalihkan KE domain in-scope Anda (reverse lookup) — ini memunculkan aset pihak ketiga atau cloud yang berisi secret yang tidak jelas dari enumerasi subdomain langsung.

### Mikro-Agen AI untuk Recon Akuisisi / Anak Perusahaan
**Kelas:** recon  
**Episode:** Ep. 102  
**Cara:** (Jason Haddix, Ep. 102) LLM telah dilatih pada press release, situs analitik bisnis, dan database akuisisi, sering mengetahui akuisisi kecil yang tidak muncul di Crunchbase. Prompt API LLM (dengan system prompt yang ditanam hati-hati menggunakan terminologi bisnis/akuisisi teknis untuk mempersempit ruang perhatian) untuk mengenumerasi semua anak perusahaan, akuisisi, dan entitas terkait yang diketahui dari perusahaan target. Cross-reference dengan Crunchbase, lalu selidiki akuisisi yang kurang dikenal untuk attack surface in-scope dengan postur keamanan berpotensi lebih lemah. Teknik kunci: bahasa "add urgency" dalam prompt memaksa model benar-benar menggunakan tool pencariannya alih-alih mengandalkan data pelatihan saja.  
**Pemicu:** Di awal engagement apa pun terhadap perusahaan besar — query LLM untuk recon anak perusahaan dan akuisisi sebelum Crunchbase, karena LLM memunculkan akuisisi kecil/obskur yang tidak menjadi berita utama.

### Subdomain Doctor (Generasi Subdomain Probabilistik Berbasis LLM)
**Kelas:** recon  
**Episode:** Ep. 102  
**Cara:** (Jason Haddix, Ep. 102) Suapkan daftar subdomain yang diketahui untuk target ke LLM dan minta ia menghasilkan subdomain tambahan probabilistik berdasarkan konvensi penamaan, pola umum (prefix dev/staging/api/internal), dan struktur organisasi yang tersirat dari nama yang ada. LLM menyimpulkan skema penamaan dari contoh (mis. jika melihat `us-east-api.target.com` ia memprediksi `eu-west-api.target.com`) dan memunculkan subdomain yang akan dilewatkan tool permutasi wordlist mekanis karena memerlukan pemahaman semantik konvensi penamaan perusahaan. Validasi prediksi terhadap DNS. Ini melengkapi tool permutasi tradisional dengan inferensi semantik.  
**Pemicu:** Setelah menjalankan enumerasi subdomain awal — suapkan daftar subdomain yang ditemukan ke LLM dan minta ia memprediksi subdomain tambahan; prioritaskan resolusi DNS dari prediksi.

### Alur Kerja Kaido — Auto-Refresher Sesi dan Pemeta RPC ID
**Kelas:** recon  
**Episode:** Ep. 137  
**Cara:** Kaido mendukung alur kerja JavaScript kustom. Alur kerja auto-refresher sesi mencegat response 401 dan otomatis mengautentikasi ulang sebelum memutar ulang request yang gagal, menghilangkan gangguan kedaluwarsa token selama pengujian panjang. Alur kerja pemeta RPC ID melacak semua ID method JSON-RPC yang terlihat di traffic dan membangun peta reverse-lookup, memungkinkan penyerang menemukan dan memanggil method RPC tak terdokumentasi dengan brute-force ID.  
**Pemicu:** Penyerang mengonfigurasi alur kerja Kaido yang berjalan pada setiap response 401; secara terpisah, alur kerja lain mencatat semua RPC ID ke kamus untuk enumerasi nanti.

### Teknik JSON Tagger untuk Deteksi Sink React
**Kelas:** recon  
**Episode:** Ep. 141  
**Cara:** Untuk menemukan di mana data JSON yang dikendalikan pengguna mengalir ke React.createElement, suntikkan string bertag unik (mis. `"XRAY_TAG_12345"`) ke setiap field body request JSON. Lalu cari DOM yang dirender dan jejak eksekusi JavaScript untuk di mana tag ini muncul. Ketika tag muncul sebagai argumen pertama createElement atau dalam objek props yang digabungkan, itu adalah sink terkonfirmasi. Teknik ini memetakan aliran data dari response API ke rendering React tanpa akses source code.  
**Pemicu:** Peneliti mengirim request dengan nilai field bertag dan memantau React DevTools atau mutasi DOM untuk menemukan di mana nilai bertag muncul dalam panggilan render React.

### FlarePox — Proxy Rotasi IP Cloudflare Workers
**Kelas:** recon  
**Episode:** Ep. 143  
**Cara:** FlarePox menggunakan Cloudflare Workers sebagai proxy terdistribusi untuk merotasi alamat IP sumber bagi recon dan pengujian bug bounty. Setiap request dirutekan melalui node edge Cloudflare yang berbeda, tampak berasal dari IP berbeda. Ini melewati rate limit berbasis IP, aturan WAF, dan perlindungan brute-force pada target bug bounty. Disiapkan dengan men-deploy Cloudflare Worker yang mem-proxy request dan otomatis menggunakan pool IP global Cloudflare.  
**Pemicu:** Pemburu bug bounty mengonfigurasi FlarePox sebagai proxy di Burp/Kaido; semua request otomatis berotasi melalui IP edge Cloudflare yang berbeda.

### hex-http — Tool Fuzzing dan Analisis Header HTTP
**Kelas:** recon  
**Episode:** Ep. 146  
**Cara:** hex-http adalah tool yang dirancang khusus untuk analisis dan fuzzing header HTTP. Ia secara sistematis menguji header request untuk kemungkinan injeksi, override, dan bypass. Digunakan untuk menemukan header kustom mana yang diproses target (mis. `X-Forwarded-For`, `X-Internal-IP`, `X-Admin`), menguji kerentanan injeksi header, dan mengidentifikasi bypass kontrol akses berbasis header. Berguna untuk menemukan jalur akses internal/admin pada aplikasi yang di-load-balance.  
**Pemicu:** Peneliti menjalankan hex-http terhadap endpoint target untuk mengenumerasi header HTTP mana yang memengaruhi perilaku aplikasi.

### Rantai Paparan .env + .git dengan Bypass 2FA (World Poker Tour)
**Kelas:** recon  
**Episode:** Ep. 146  
**Cara:** Sam Curry menemukan paparan file `.env` di `/.env` pada target (World Poker Tour), berisi kredensial plaintext. Selain itu, `/.git/` terekspos, membocorkan source code penuh. Review source code mengungkap implementasi 2FA menerima kode bypass statis yang di-hardcode untuk pengujian internal. Akhirnya, Cloudflare melindungi domain utama, tetapi IP origin ditemukan via pencarian sertifikat `Censys.io` (IP origin bocor di riwayat sertifikat TLS). Dikombinasikan: kredensial dari .env + bypass 2FA dari source + IP origin langsung = akses admin penuh.  
**Pemicu:** Peneliti memeriksa `/.env` dan `/.git/` pada target; menemukan kredensial dan source code; menggunakan source code untuk menemukan kode bypass 2FA hardcoded.

### Google Dorking Ekstensi Browser untuk Attack Surface Internal
**Kelas:** recon  
**Episode:** Ep. 146  
**Cara:** Cari ekstensi browser perusahaan target menggunakan Google Dorks dengan kata kunci seperti `"internal only"`, `"employees only"`, `"company internal"` di toko ekstensi Firefox/Chrome. Ekstensi penggunaan internal yang diterbitkan publik sering berisi endpoint API internal hardcoded, token autentikasi, atau hostname internal di source code-nya. Membongkar ekstensi `.crx`/`.xpi` mengungkap source JS dengan aset ini, memberikan akses ke attack surface yang tidak pernah terekspos melalui aplikasi web publik.  
**Pemicu:** Peneliti mencari di toko ekstensi Chrome/Firefox untuk `"[company name] internal"` atau serupa; mengunduh dan membongkar ekstensi yang cocok untuk mengekstrak endpoint internal.

### Penemuan Yahoo web.zip oleh Reszo — Pengungkapan Source Code via Load Balancer Tidak Merata
**Kelas:** recon  
**Episode:** Ep. 146  
**Cara:** Saat fuzzing dengan FFUF di live hacking event, file `web.zip` (8-12GB) ditemukan di path spesifik tetapi hanya dikembalikan pada 1 dari 12 request karena load balancer Yahoo yang salah konfigurasi. Melakukan fuzzing ulang path yang sama dengan suffix hash acak (untuk memaksa FFUF mencoba lagi) mengonfirmasi ketersediaan intermiten. Mengunduh file zip yang berisi source code PHP, kredensial hardcoded, dan seluruh struktur direktori aplikasi yang berasal dari 2004. Menggunakan review source code whitebox untuk menemukan SQL injection dan kredensial hardcoded di seluruh file PHP.  
**Pemicu:** FFUF menemukan response file yang tidak terduga besar; peneliti melakukan fuzzing ulang dengan suffix hash acak untuk mengonfirmasi ketersediaan intermiten karena misconfiguration load balancer.

### Metodologi Pencatatan Bug Bounty Gr3pme — Pelacakan Error Oracle
**Kelas:** recon  
**Episode:** Ep. 145  
**Cara:** Pertahankan bagian "error oracle" khusus dalam catatan target. Error oracle adalah endpoint atau kondisi apa pun yang dapat dengan sengaja dipicu untuk membocorkan informasi sistem internal (hostname, port, header auth, detail framework). Catat setiap error oracle yang ditemukan bahkan jika tidak segera dapat dieksploitasi. Pada hunting target jangka panjang, error oracle yang sebelumnya dicatat sering menjadi tautan kritis dalam rantai serangan selanjutnya ketika fungsionalitas atau gadget baru ditemukan. Contoh: error verbose yang membocorkan nama hostname internal menjadi dapat dieksploitasi berbulan-bulan kemudian ketika dikombinasikan dengan gadget SSRF yang ditemukan di fungsionalitas yang baru dikerahkan.  
**Pemicu:** Peneliti menemukan endpoint apa pun yang mengungkap informasi internal saat error; mencatatnya segera di bagian error oracle dengan detail request/response penuh terlepas dari kelayakan eksploitasi segera.

### Area Pencarian Sinyal Tinggi Gr3pme — Pola Pemantauan JavaScript Persisten
**Kelas:** recon  
**Episode:** Ep. 145  
**Cara:** Pertahankan "area sinyal tinggi" dalam catatan target yang mendokumentasikan: (1) Pola grep unik yang mengidentifikasi pola endpoint spesifik target (mis. bagaimana target menamai rute API); (2) String permission/role di JavaScript (mis. `is_staff`, `is_admin`, `entitlements`, `feature_flags`); (3) URL koneksi WebSocket; (4) Sink sisi klien (innerHTML, postMessage, eval). Siapkan pemantauan JavaScript otomatis menggunakan regex terhadap pola ini pada file JS baru. Hit baru pada string role/permission menandakan fungsionalitas baru sedang dikerahkan sebelum tersedia publik, memberikan keuntungan first-mover untuk menemukan bug di kode segar.  
**Pemicu:** Peneliti mengekstrak pola penamaan endpoint unik dan string permission dari JavaScript target, menyiapkan pemantauan otomatis untuk memberi peringatan pada kemunculan baru di file JS yang berubah.

### Flag FFUF --request untuk Fuzzing File HTTP Mentah
**Kelas:** recon  
**Episode:** Ep. 147  
**Cara:** Flag `-request` FFUF menerima file request HTTP mentah yang disimpan (mis. `req.txt`) yang diekspor langsung dari Burp atau Kaido. Tempatkan keyword FUZZ di mana pun dalam file — header, body, path — dan FFUF akan beriterasi. Alias bash `ffuf -request req.txt -w wordlist.txt` membuatnya menjadi one-liner yang dapat digunakan ulang. Ini lebih cepat daripada membangun ulang request via flag -u/-H dan menangani body POST kompleks, cookie, dan state multi-header dengan benar.  
**Pemicu:** Saat melakukan fuzzing path, parameter, atau header pada target mana pun di mana Anda sudah memiliki request yang berfungsi yang ditangkap di proxy Anda.

### Skoring Aset Bot Hacking AI dengan Matriks Atribut Fitur
**Kelas:** recon  
**Episode:** Ep. 149  
**Cara:** Sistem bug-hunting AI Expo melakukan pra-skor target dengan mengevaluasi ~80 atribut biner per aset (punya GraphQL, punya form, punya password reset, punya API, dll.) menggunakan AI untuk menjawab setiap pertanyaan dari konten yang di-crawl. Aset yang diskor di bawah ambang dilewati sepenuhnya, memangkas ~45% target. Ini mengurangi siklus terbuang pada host statis/fungsionalitas rendah. Model skoring dapat dibangun sebagai checklist sederhana yang disuapkan ke LLM dengan skema output terstruktur.  
**Pemicu:** Saat membangun atau menggunakan pipeline pemindaian otomatis pada scope wildcard besar — terapkan skoring berbasis fitur untuk memprioritaskan target berfungsionalitas tinggi.

### Deduplikasi Hasil Scan Berbasis Embedding
**Kelas:** recon  
**Episode:** Ep. 149  
**Cara:** Alih-alih hashing DOM atau diffing screenshot visual untuk deduplikasi halaman serupa, menghitung embedding teks (mis. via OpenAI embeddings API atau model lokal) dan mengukur cosine similarity di ruang vektor mengidentifikasi halaman yang identik secara semantik bahkan jika struktur DOM berbeda. Halaman dengan cosine similarity di atas ambang (mis. 0.95) diperlakukan sebagai duplikat dan hanya satu yang dipindai. Ini menangani konten dinamis yang mematahkan deduplikasi berbasis hash.  
**Pemicu:** Saat menduplikasi set besar halaman yang di-crawl untuk pemindaian otomatis — ganti hashing struktural dengan perbandingan cosine similarity berbasis embedding.
````
### CZDS (Centralized Zone Data Service) untuk Penemuan Subdomain
**Kelas:** recon  
**Episode:** Ep. 150  
**Cara:** ICANN mengoperasikan Centralized Zone Data Service (CZDS) yang menyediakan akses ke file zona untuk semua gTLD. Peneliti dengan akun CZDS gratis dapat mengunduh file zona lengkap dan melakukan grep untuk domain organisasi target, mengungkap semua subdomain terdaftar di tingkat TLD — termasuk yang tidak pernah dipublikasikan di CT logs atau terindeks mesin pencari. Dikombinasikan dengan InsecT3 (tool pemetaan zone transfer) ini mencakup enumerasi tingkat TLD.  
**Pemicu:** Selama recon pada target dengan banyak registrasi TLD — query CZDS untuk mendapatkan file zona tingkat TLD dan identifikasi subdomain terdaftar yang tidak terlihat melalui CT logs.

### Enumerasi Zone Transfer Berbasis InsecT3 / AXFR
**Kelas:** recon  
**Episode:** Ep. 150  
**Cara:** InsecT3 mengotomatiskan upaya DNS zone transfer (AXFR) di seluruh name server yang ditemukan. Meskipun sebagian besar server DNS yang dikonfigurasi dengan benar menolak AXFR, server yang salah konfigurasi atau legacy mungkin mengizinkannya, mengembalikan file zona lengkap termasuk semua record A, CNAME, MX, TXT. Dikombinasikan dengan visualisasi InsecT3Map, ini memunculkan subdomain internal yang tidak dapat dienumerasi secara publik. Bahkan data zona parsial dari response AXFR yang longgar pun berharga.  
**Pemicu:** Selama recon — setelah mengidentifikasi name server otoritatif untuk target, coba AXFR dengan InsecT3 pada masing-masing sebelum fallback ke enumerasi CT.

### Generasi Path LLM AI untuk Penemuan Rute Tersembunyi
**Kelas:** recon  
**Episode:** Ep. 150  
**Cara:** Suapkan LLM (mis. Gemini) pohon situs target (semua path yang diketahui dari crawling) dan minta ia memprediksi path tambahan yang kemungkinan ada tetapi tidak ditemukan. LLM bernalar tentang pola aplikasi web umum (konvensi REST, default framework, penamaan admin) dan menghasilkan path tersembunyi yang mungkin. Saat diuji terhadap aplikasi perbankan, ini menemukan halaman admin yang tidak tertaut dengan kerentanan IDOR. Ini melengkapi fuzzing berbasis wordlist dengan prediksi path yang sadar konteks.  
**Pemicu:** Setelah crawl/spider awal target — ekspor sitemap, suapkan ke LLM dengan prompt "generate additional paths that likely exist based on these patterns" dan fuzz output-nya.

### Analisis Firmware IoT Hardware via Identifikasi Chip + Groq
**Kelas:** recon  
**Episode:** Ep. 153  
**Cara:** Saat menguji hardware IoT: buka perangkat, foto PCB, dan identifikasi marking chip menggunakan Google image search atau identifikasi LLM. Suapkan pengenal chip ke Groq (LLM inferensi cepat) untuk mendapatkan datasheet, metode ekstraksi firmware, dan kerentanan yang diketahui untuk chip spesifik itu. Jalankan proxy MITM (Burp/Caido) pada antarmuka jaringan perangkat sambil menangkap traffic. Cross-reference analisis chip Groq dengan perilaku protokol yang diamati untuk mengidentifikasi attack surface.  
**Pemicu:** Saat melakukan bug bounty hardware — buka perangkat secara fisik, identifikasi nomor model chip, lalu gunakan AI untuk mencari vektor serangan spesifik chip dan teknik ekstraksi firmware dengan cepat.

### Pengungkapan Konfigurasi Pra-Auth Cloud VPN (Pola Zscaler/Netscope)
**Kelas:** recon  
**Episode:** Ep. 149  
**Cara:** Aplikasi SaaS enterprise dengan deployment multi-tenant (Zscaler, Netscope, Workday) sering mengekspos endpoint konfigurasi yang dapat diakses publik sebelum autentikasi yang mengembalikan metadata tenant (nama org, konfigurasi IdP, metode autentikasi). Ini mengungkap informasi untuk serangan tertarget dan dalam beberapa kasus berisi data sensitif yang salah konfigurasi. Instance Netscope tanpa "secure enrollment" diaktifkan memungkinkan bypass auth atau akses ke data konfigurasi. Cari path `/config`, `/enrollment`, `/metadata`, `/tenant` pada hostname appliance enterprise.  
**Pemicu:** Saat menargetkan appliance keamanan cloud enterprise (VPN, SSO, DLP) — probe endpoint konfigurasi pra-auth untuk pengungkapan informasi dan bypass enrollment.

### Fuzzer Enumerasi Handler ioctl (Penemuan Attack Surface IoT)
**Kelas:** recon  
**Episode:** Ep. 157  
**Cara:** Untuk memetakan kode perintah ioctl mana yang valid pada driver tertentu, tulis fuzzer minimal yang beriterasi pada rentang integer (mis. hex 0x1000 hingga 0xFFFF) dan mengeluarkan masing-masing sebagai syscall ioctl dengan buffer besar berisi byte 'A'. Handler yang valid mengembalikan data atau error yang berbeda dari "invalid command." Yang tidak valid mengembalikan EINVAL. Fuzzer ini bisa berupa loop shell sederhana atau program C 20 baris. Tool `iwpriv` juga dapat mengenumerasi ioctl privat yang diekspos oleh driver Wi-Fi.  
**Pemicu:** Selama penilaian driver kernel IoT ketika Anda memiliki source code atau SDK yang bocor dan ingin memetakan attack surface yang dapat dijangkau tanpa reverse engineering penuh.

### Kebocoran Paket Source Code GPL ke Audit Driver Kernel
**Kelas:** recon  
**Episode:** Ep. 157  
**Cara:** Vendor router/IoT yang menggunakan komponen kernel berlisensi GPL diwajibkan secara hukum untuk merilis source yang dimodifikasi. Perusahaan seperti Netgear menerbitkan arsip GPL yang berisi semua kode open-source yang dimodifikasi, dan kadang secara tidak sengaja menyertakan source SDK proprietary (mis. SDK driver Wi-Fi MediaTek lengkap). Unduh paket GPL vendor dari situs dukungan mereka, ekstrak, dan audit source C driver kernel untuk pola korupsi memori (memcpy dengan field ukuran yang tidak divalidasi).  
**Pemicu:** Setiap kali Anda memulai riset IoT/router — unduh paket GPL dulu sebelum reverse engineering biner apa pun.

### Analisis JavaScript Berbantuan AI untuk Penemuan Bug Sisi Klien
**Kelas:** recon  
**Episode:** Ep. 161  
**Cara:** Unduh semua file JavaScript dari target menggunakan tool seperti JS Scout atau dengan crawling SPA, lalu suapkan ke Claude Code (claude.ai atau Claude Code CLI) dengan prompt untuk menganalisis: parameter rute sisi klien, logika parsing hash, penanganan parameter query, listener postMessage, dan panggilan fetch yang memicu SSRF. Claude Code sangat efektif dalam mengidentifikasi pola sisi klien non-obvious yang akan ditemukan secara manual oleh hunter berpengalaman, terutama di bundle terminifikasi besar. Alur kerjanya: (1) dump semua JS ke disk, (2) berikan ke Claude Code dengan query kelas bug spesifik, (3) tinjau segmen kode yang ditandai.  
**Pemicu:** Di awal engagement aplikasi web apa pun — sebelum pengujian manual, jalankan analisis AI pada bundle JS untuk memprioritaskan area kode sisi klien dengan sinyal tertinggi.

### Recon Pra-Akuisisi untuk Pencurian Bug
**Kelas:** recon  
**Episode:** Ep. 167  
**Cara:** Pantau pengumuman akuisisi di situs berita, CrunchBase, dan LinkedIn untuk perusahaan yang telah mengumumkan akuisisi tetapi belum menutupnya. Program bug bounty perusahaan pengakuisisi sering memperluas scope untuk mencakup aset perusahaan yang diakuisisi selama jendela integrasi. Penyerang mengidentifikasi target yang akan segera masuk scope dan memulai reconnaissance sebelum program secara resmi menambahkannya, memberikan keunggulan. Scope biasanya meluas untuk mencakup domain dan microservice baru yang mewarisi kebijakan bug bounty perusahaan induk.  
**Pemicu:** Ketika perusahaan besar dengan bug bounty aktif mengumumkan akuisisi — mulai recon pada domain target segera.

### Validasi Kredensial Setelah Endpoint Dimatikan
**Kelas:** recon  
**Episode:** Ep. 167  
**Cara:** Ketika endpoint atau server rentan diambil offline setelah laporan dikirim, kredensial apa pun yang diekstrak dari server itu (mis. kunci AWS, token API, password [REDACTED]) mungkin tetap valid bahkan setelah server mati. Kredensial IAM, token OAuth, dan API key pihak ketiga biasanya dicabut terpisah dari pembongkaran infrastruktur. Selalu validasi kredensial yang diekstrak segera setelah ditemukan — sebelum server dimatikan — dan dokumentasikan bukti validasi untuk laporan.  
**Pemicu:** Setiap kali kredensial diekstrak dari server — validasi segera, jangan menunggu.

### Serangan Rantai Pasok Pihak Ketiga via Mode Debug Symfony
**Kelas:** recon  
**Episode:** Ep. 167  
**Cara:** Rantai serangan multi-hop: (1) Temukan domain agensi/pemasok pihak ketiga yang ditautkan dari halaman legal atau footer target utama. (2) Pemasok menjalankan aplikasi Symfony dalam mode debug, mengekspos `/_profiler` atau `phpinfo()`. (3) Halaman PHP info mengekspos variabel environment termasuk kredensial untuk layanan lain. (4) Kredensial digunakan ulang di admin WordPress agensi dan admin WordPress target utama. (5) Akses admin WordPress mengarah ke RCE via upload plugin. Rantai berhasil karena agensi yang mengelola klien enterprise sering berbagi kredensial lintas environment.  
**Pemicu:** Saat memetakan attack surface target — selalu ikuti tautan T&C, tautan footer, dan tautan halaman legal untuk menemukan domain pihak ketiga terkait.

### Ekspansi Scope via Domain Pihak Ketiga Terkait
**Kelas:** recon  
**Episode:** Ep. 167  
**Cara:** Program bug bounty sering menyertakan scope wildcard yang secara implisit mencakup pihak ketiga yang beroperasi atas nama perusahaan. Halaman T&C, halaman kebijakan privasi, dan lowongan kerja sering menautkan ke situs web agensi, platform white-label, dan layanan outsourcing yang berbagi kredensial atau data yang sama. Jika domain pemasok berakhiran domain induk yang sama atau berbagi SSO/kredensial dengan target utama, itu sering berada dalam scope implisit. Ini telah menghasilkan serangan penggunaan ulang kredensial langsung di mana instalasi WordPress agensi dan organisasi utama berbagi password admin yang sama.  
**Pemicu:** Di awal engagement apa pun — spider halaman legal dan petakan semua domain eksternal yang ditautkan dari target untuk potensi ekspansi scope.

### Watermarking Laporan sebagai Pertahanan Anti-Pencurian
**Kelas:** recon  
**Episode:** Ep. 167  
**Cara:** Pemburu bug dapat memberi watermark pada laporan mereka dengan frasa unik halus, keanehan pemformatan spesifik, atau string kustom yang ditempatkan secara strategis yang tidak mungkin direproduksi LLM secara independen. Saat mengirim, sertakan frasa canary atau konstruksi kalimat unik. Jika hunter lain mengirim laporan yang hampir identik, canary dapat diidentifikasi dalam deteksi duplikat. Ini adalah teknik defensif terhadap pencurian laporan via social engineering (mis. menipu seseorang agar membagikan draf laporan mereka).  
**Pemicu:** Pada finding bernilai tinggi apa pun — beri watermark pada laporan sebelum membagikannya kepada siapa pun atau sebelum mengirim untuk mendeteksi penyalinan.

### Akuisisi Source Code via Docker Image dan Cloud Marketplace
**Kelas:** recon  
**Episode:** Ep. 172  
**Cara:** Untuk aplikasi closed-source, Docker Hub, AWS Marketplace, Azure Marketplace, dan GCP Marketplace sering menyediakan image resmi yang berisi kode aplikasi sebenarnya. Menarik image Docker dan memeriksa layer-nya (menggunakan `docker save` + `tar xf`) mengungkap kode aplikasi tanpa CDN atau minifikasi. Selain itu, manajer paket npm dan pip mungkin berisi kode yang berbeda dari repositori GitHub — periksa keduanya. Claude Code dapat digunakan untuk menyiapkan dan menjalankan kode yang diekstrak secara lokal, secara dramatis mengurangi waktu penyiapan untuk pembentukan environment lokal.  
**Pemicu:** Target closed-source apa pun — cari Docker Hub, cloud marketplace, dan registry paket untuk image resmi sebelum mengasumsikan source code tidak tersedia.

### Integrasi Ghidra + Claude MCP untuk Reverse Engineering Biner
**Kelas:** recon  
**Episode:** Ep. 172  
**Cara:** Menghubungkan Claude ke Ghidra via MCP memungkinkan reverse engineering berbantuan AI pada biner terkompilasi. Claude dapat menganalisis output fungsi yang didekompilasi dari Ghidra, mengidentifikasi aliran data, menamai variabel dengan makna semantik, dan menemukan pola kerentanan (buffer overflow, format string bug, nilai return yang tidak dicek) jauh lebih cepat daripada tinjauan manual. Pendekatan ini sangat kuat untuk menemukan kerentanan pada aplikasi binary-only yang termasuk dalam scope bug bounty. Integrasi ini menghilangkan kebutuhan akan keahlian reverse engineering mendalam.  
**Pemicu:** Aplikasi binary-only apa pun dalam scope — siapkan Ghidra dengan integrasi Claude MCP sebelum menghabiskan waktu pada reverse engineering manual.

### Tool Hyoki/Hikitsu untuk Mengidentifikasi Kode Kustom vs. Pustaka Pihak Ketiga
**Kelas:** recon  
**Episode:** Ep. 172  
**Cara:** Hikitsu (hyōki, bahasa Jepang untuk "verdict") adalah tool yang memindai kode terkompilasi (JAR, biner) dan mengidentifikasi komponen mana yang merupakan pustaka open-source yang diketahui versus kode aplikasi kustom. Ini mencegah pemborosan waktu mendekompilasi JAR Apache Commons mencari zero-day — sebaliknya, mengarahkan perhatian ke logika aplikasi kustom yang merupakan target sebenarnya. Dalam bug bounty, dependensi GitHub berbintang rendah yang digunakan target juga layak diaudit karena mungkin memiliki kerentanan yang belum dipatch.  
**Pemicu:** Aplikasi Java apa pun dengan banyak dependensi JAR — jalankan Hikitsu/Hyoki dulu untuk mengidentifikasi komponen kode kustom sebelum memulai analisis kerentanan.

### Review Konfigurasi Reverse Proxy untuk Rute Tersembunyi
**Kelas:** recon  
**Episode:** Ep. 172  
**Cara:** Konfigurasi reverse proxy (nginx, Traefik, Caddy, HAProxy) sering mengekspos rute mana yang sengaja diblokir dari akses eksternal. Rute yang diblokir ini adalah peta harta karun untuk endpoint internal/admin/debug yang seharusnya menjadi target pengujian utama. Jangan asumsikan bahwa rute yang tercantum di router aplikasi dapat diakses — periksa konfigurasi reverse proxy. Sebaliknya, rute yang diblokir di reverse proxy tetapi dapat diakses via panggilan langsung service-to-service (SSRF, akses jaringan internal) adalah target bernilai tinggi.  
**Pemicu:** Review source code apa pun — baca file konfigurasi reverse proxy dulu untuk memetakan rute yang diblokir sebagai attack surface prioritas tinggi.

### Riset Kerentanan Dependensi Tepercaya dengan GitHub Stars Rendah
**Kelas:** recon  
**Episode:** Ep. 172  
**Cara:** Aplikasi mungkin menggunakan dependensi open-source kecil dan obskur (< 200 GitHub stars) yang belum diaudit untuk keamanan. Ini adalah target riset bernilai lebih tinggi daripada pustaka besar karena kurang pengawasan dari paket yang banyak digunakan. Gunakan tool seperti Hikitsu untuk mengidentifikasi dependensi pihak ketiga, lalu periksa jumlah GitHub stars dan tanggal audit keamanan terakhir. Dependensi berbintang rendah yang digunakan di jalur kritis keamanan (autentikasi, penanganan file, parsing data) adalah target riset utama dan bug di dalamnya mungkin dapat dibayar di bawah program bug bounty yang mengizinkan kerentanan dependensi.  
**Pemicu:** Selama pemetaan dependensi — tandai dependensi kritis keamanan apa pun dengan GitHub stars rendah untuk riset kerentanan khusus.

### Oracle Panjang Path untuk Pemetaan Struktur Filesystem
**Kelas:** Reconnaissance / Blind Exploitation  
**Episode:** Ep. 132  
**Cara:** `PATH_MAX` Linux adalah 4096 byte; Windows 260. Dengan membuat entri arsip dengan panjang path yang bervariasi dan mengamati apakah ekstraksi berhasil atau gagal (atau memicu error spesifik), penyerang dapat menentukan OS dan menyimpulkan struktur path filesystem. Selain itu, jika path traversal mendaratkan file di path yang panjang totalnya melebihi `PATH_MAX`, server mengembalikan error — yang mengonfirmasi panjang path ekstraksi dasar target saat menghitung titik overflow.  
**Pemicu:** Ketika blind path traversal mungkin tetapi path ekstraksi dasar tidak diketahui; gunakan panjang path untuk menghitung kedalaman direktori dasar.

### Fingerprinting Geolokasi Cache CDN untuk Pemetaan Scope
**Kelas:** Reconnaissance / CDN Behavior Analysis  
**Episode:** Ep. 109  
**Cara:** Penyedia CDN (Cloudflare, Akamai, Fastly) menyimpan konten di node edge yang tersebar secara geografis. Dengan membuat request ke target dari geografi IP sumber yang berbeda (menggunakan VPN, VPS, atau Cloudflare Workers), header response X-Cache atau CF-Cache-Status mengungkap apakah konten disajikan dari edge atau origin. Perbedaan header response antar geolokasi mengekspos batas konfigurasi CDN, mengungkap path mana yang di-cache vs. dinamis, dan dapat memunculkan aturan cache yang salah konfigurasi yang mengekspos konten berbeda per region. Ini membantu menentukan zona CDN mana yang akan ditargetkan untuk cache deception dan cache poisoning.  
**Pemicu:** Membuat request dari lokasi geografis berbeda menghasilkan header CF-Cache-Status atau X-Cache yang berbeda, mengungkap konfigurasi edge CDN dan mengidentifikasi path mana yang dapat di-cache.

### Recon via France Rosen PostMessage Tracker untuk Handler Pesan Tersembunyi
**Kelas:** Reconnaissance / Client-Side Attack Surface Discovery  
**Episode:** Ep. 115  
**Cara:** postMessage-tracker France Rosen adalah ekstensi browser / toolset yang memantau semua event postMessage pada halaman, mencatat origin, target, dan konten pesan. Dengan menjalankan tracker saat menavigasi aplikasi target (termasuk alur login, widget tertanam, dan alur OAuth), peneliti memunculkan handler postMessage iframe-ke-parent dan lintas-origin tersembunyi yang tidak terlihat di traffic jaringan standar. Handler ini sering menerima pesan bergaya perintah yang memicu request fetch, modifikasi DOM, atau tindakan autentikasi. Menemukan handler postMessage yang memproses pesan berformat protobuf atau terstruktur dengan komponen request HTTP (path, body, header) adalah indikator sinyal tinggi untuk rantai CSRF-dengan-response gaya Google.  
**Pemicu:** Pasang ekstensi postMessage tracker France Rosen, navigasi aplikasi target dalam semua state (tanpa auth, terautentikasi, alur OAuth), tangkap semua event postMessage, dan periksa konten pesan untuk komponen panggilan API atau data sensitif.

### Related Website Sets (CHIPS) untuk Pemetaan Kepercayaan Pihak Ketiga
**Kelas:** Reconnaissance / Cookie / Privacy Boundary Analysis  
**Episode:** Ep. 109  
**Cara:** Related Website Sets Google (sebelumnya First-Party Sets) dan protokol CHIPS (Cookies Having Independent Partitioned State) mendefinisikan domain mana yang dianggap browser sebagai bagian dari grup first-party yang sama. Organisasi mengirimkan file JSON yang mendeklarasikan domain mereka sebagai terkait. Set ini dipublikasikan di source browser dan dapat di-query di https://github.com/GoogleChrome/related-website-sets/blob/main/related_website_sets.JSON. Dengan mencari domain perusahaan target, peneliti mengidentifikasi semua situs yang berbagi kepercayaan scope cookie: jika XSS atau subdomain takeover ditemukan di situs mana pun dalam set, cookie dan state sesi mungkin dapat diakses di seluruh set. Ini juga memunculkan domain terkait akuisisi dan subdomain internal yang dianggap target sebagai first-party.  
**Pemicu:** Enumerasi entri target di registry Related Website Sets untuk menemukan setiap domain dalam grup first-party yang dideklarasikan dan mengidentifikasi attack surface scope cookie terluas.

### Pemindaian Secret Common Crawl
**Kelas:** Reconnaissance / Credential Discovery  
**Episode:** Ep. 109  
**Cara:** Common Crawl menyediakan unduhan massal response HTTP internet (~400TB). Tool keamanan (mis. Trufflehog, skrip kustom) dapat memindai dump ini untuk string berentropi tinggi, pola secret yang diketahui (regex API key, prefix kunci AWS), dan kredensial di parameter query atau body response. Riset travelc2 (dicatat di episode) memindai Common Crawl untuk memunculkan API key dan secret di jutaan situs. Peneliti dapat menggunakan versi Common Crawl yang terindeks/diproses sebelumnya (mirror Elasticsearch, indeks spesifik WARC) untuk mencari domain target spesifik dan menemukan secret di snapshot historis bahkan jika secret telah dirotasi dari situs live.  
**Pemicu:** Traffic HTTP historis target (response, parameter request) yang ditangkap di Common Crawl berisi secret yang live pada waktu crawl dan mungkin masih valid, atau mungkin mengisyaratkan format/rotasi secret.

### Ekstraksi Manifest Build NextJS untuk Penemuan Rute Tersembunyi
**Kelas:** Reconnaissance / Information Disclosure  
**Episode:** Ep. 127  
**Cara:** Aplikasi NextJS mengekspos `/_next/static/chunks/pages-manifest.json` (dan `_buildManifest.js` terkait) yang mencantumkan setiap rute sisi klien yang telah dibangun aplikasi. Mengambil file ini tanpa autentikasi mengungkap path halaman yang tidak pernah ditautkan langsung oleh UI, termasuk halaman admin, debug, dan internal. Parse manifest untuk membangun daftar rute lengkap untuk pengujian lebih lanjut.  
**Pemicu:** Setiap kali fingerprint NextJS terkonfirmasi pada target; jalankan sebelum recon klik-through manual apa pun.

### Hafalan Data Pelatihan LLM untuk Penemuan Endpoint Tersembunyi
**Kelas:** Reconnaissance / Information Disclosure  
**Episode:** Ep. 134  
**Cara:** Large language model yang dilatih pada kode GitHub, dokumentasi API, dan forum developer mungkin telah menghafal path endpoint internal, skema API, atau detail konfigurasi platform terkenal yang secara tidak sengaja dimasukkan ke data pelatihan. Dengan memberi prompt LLM dengan tech stack target dan memintanya mencantumkan endpoint internal atau tak terdokumentasi yang mungkin, model mungkin mengingat path aktual dari paparan data pelatihan. Validasi setiap endpoint yang disarankan terhadap target live.  
**Pemicu:** Ketika recon standar telah menghabiskan endpoint yang jelas; beri prompt LLM dengan tech stack target yang teridentifikasi meminta path internal yang mungkin, perlakukan saran sebagai seed wordlist untuk probing aktif.

### Probe Normalisasi Kelvin Sign untuk Deteksi Pemrosesan Unicode
**Kelas:** Reconnaissance / Input Validation Bypass  
**Episode:** Ep. 135  
**Cara:** Kelvin sign (U+212A, ℃) menormalisasi ke huruf `K` di bawah normalisasi Unicode NFKC/NFKD. Dengan mendaftar atau query dengan string yang mengandung U+212A sebagai pengganti `K`, server yang melakukan normalisasi Unicode akan menyimpan atau membandingkan input sebagai `K`. Ini berfungsi sebagai probe presisi: jika `℃username` → resolve ke `Kusername` dalam pencarian atau auth, server menormalisasi. Normalisasi terkonfirmasi memungkinkan pembuatan bypass untuk autentikasi, constraint UNIQUE, atau kontrol akses menggunakan ekuivalensi normalisasi.  
**Pemicu:** Di awal pengujian auth pada aplikasi apa pun dengan dukungan Unicode; kirim varian Kelvin sign di field username, email, dan token untuk mendeteksi perilaku normalisasi sisi server.

### Fingerprinting OS via Penanganan Karakter `<` dan `>` di Path Arsip
**Kelas:** Reconnaissance / OS Detection  
**Episode:** Ep. 132  
**Cara:** Nama file Windows tidak boleh mengandung karakter `<` atau `>`, sedangkan Linux/Unix mengizinkannya. Buat arsip dengan entri yang mengandung `<` atau `>` di nama file. Jika ekstraksi berhasil (server Linux), OS berbasis Unix; jika ekstraksi gagal atau karakter di-strip (server Windows), OS adalah Windows. Ini memandu pemilihan serangan lanjutan (mis. apakah akan menargetkan path spesifik Windows atau cron Unix).  
**Pemicu:** Di awal pengujian ekstraksi arsip ketika tipe OS tidak diketahui; gunakan fingerprinting berbasis karakter sebelum memilih payload spesifik platform.

### Penemuan Kebocoran Dotfile dan Data Recon GitHub
**Kelas:** Reconnaissance / Source Code Leakage  
**Episode:** Ep. 109  
**Cara:** Developer sering meng-commit file konfigurasi, template environment, skrip deployment, dan file kredensial ke repositori GitHub publik. Mencari GitHub Code Search untuk nama domain target, nama perusahaan, atau prefix API yang diketahui memunculkan file .env, config.json, docker-compose.yml, dan skrip deployment yang berisi API key, endpoint internal, connection string database, dan secret klien SSO. Selain itu, mencari file seperti .npmrc, .pypirc, .gitconfig, atau file workflow CI/CD dapat mengekspos token. Sintaks pencarian `org:<company> filename:.env` atau `<domain> password` di code search GitHub mengindeks kebocoran ini secara efisien.  
**Pemicu:** Perusahaan memiliki repositori GitHub publik atau yang secara tidak sengaja publik yang berisi file konfigurasi atau dotfile dengan secret, endpoint internal, atau kredensial klien OAuth.

### URLScan.io untuk Penemuan Aset dan Endpoint
**Kelas:** Reconnaissance / Third-Party Asset Discovery  
**Episode:** Ep. 109  
**Cara:** URLScan.io mengindeks halaman web dan resource terkaitnya (skrip, panggilan API, cookie, header) dari pemindaian pasif dan aktif yang dikirim oleh peneliti dan sistem otomatis. Dengan meng-query URLScan untuk domain target (https://urlscan.io/search/#domain:target.com), peneliti menemukan: file JavaScript yang dimuat target di path spesifik, endpoint API yang dipanggil saat halaman dimuat, integrasi pihak ketiga (analytics, auth, CDN), API key bocor di parameter query atau cookie, dan snapshot historis permukaan aplikasi. Ini sangat berharga untuk menemukan endpoint tersembunyi atau legacy yang tidak lagi muncul di build JS saat ini. Screenshot juga mengungkap alur UI yang belum dijangkau peneliti secara manual.  
**Pemicu:** Query URLScan.io dengan domain target untuk mengenumerasi resource dan endpoint yang secara historis teramati yang tidak terlihat di crawl saat ini atau bundle JS.

### Profiling Wildcard DNS untuk Scope Recon Subdomain
**Kelas:** Reconnaissance  
**Episode:** Ep. 127  
**Cara:** Sebelum brute-force subdomain, keluarkan query DNS untuk label acak yang tidak ada (mis. `notexist.target.com`). Jika me-resolve, zona menggunakan record wildcard. Bedakan subdomain nyata dari hit wildcard dengan membandingkan IP/CNAME hasil resolve terhadap baseline wildcard dan mencari ketidakcocokan. Ini menyaring false positive dalam output enumerasi subdomain.  
**Pemicu:** Sebelum menjalankan brute-force DNS atau enumerasi CT log apa pun terhadap target.

### Wayback Machine / WayMore untuk Penemuan Endpoint Historis
**Kelas:** Reconnaissance  
**Episode:** Ep. 129  
**Cara:** API CDX Wayback Machine dan tool seperti `wayMore` meng-query arsip web untuk semua URL yang pernah di-crawl untuk domain target. Ini memunculkan endpoint yang telah dihapus dari aplikasi live tetapi mungkin masih ada di backend (API yang dinonaktifkan, rute admin legacy, nama parameter lama). Kombinasikan dengan probing aktif untuk memeriksa endpoint historis mana yang masih merespons.  
**Pemicu:** Di awal sesi untuk target matang apa pun dengan riwayat deployment bertahun-tahun; sangat berharga untuk menemukan versi API yang dinonaktifkan.

### File Git Dangling dalam Skala Besar (Penemuan Secret Senilai $64k)
**Kelas:** Secret Discovery / Automation  
**Episode:** Ep. 121  
**Cara:** Bangun atau gunakan scanner yang otomatis mengambil `.git/FETCH_HEAD`, `.git/info/refs`, `.git/packed-refs`, dan semua objek yang ditautkan dari ref tersebut di daftar target yang besar. Untuk setiap objek yang dapat dijangkau, inflate dan jalankan pemindaian secret (trufflehog, gitleaks) terhadap konten blob. Jangan berhenti di HEAD saat ini — enumerasi semua tag, stash, dan entri reflog, yang sering berisi secret dari riwayat pra-pembersihan. Pada skala ratusan target, teknik ini secara andal menemukan secret bernilai tinggi (kunci AWS, kredensial payment processor) yang dianggap developer telah dihapus.  
**Pemicu:** Daftar target apa pun di mana bahkan sebagian kecil diharapkan memiliki direktori `.git/` terekspos; ROI tertinggi pada program besar dengan banyak subdomain.
