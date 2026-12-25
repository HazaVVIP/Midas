---
description: Deploy server callback tanpa dependensi untuk penangkapan kode OAuth, blind SSRF, atau eksfiltrasi blind XSS
argument-hint: "<port> [redirect-url]"
---

Deploy server callback untuk menangkap token OAuth, mengonfirmasi blind SSRF, atau mengeksfiltrasi data blind XSS.

## Penggunaan

```
/callback-server              # Start on port 8899
/callback-server 8890         # Custom port
```

## Apa yang dilakukannya

1. Memuat skill callback server
2. Mengedit `CONFIG` di `.claude/tools/infra/callback-server.js` untuk target saat ini
3. Menjalankan server pada port yang ditentukan
4. Menginstruksikan Anda untuk membuka terminal kedua untuk SSH tunnel
5. Setelah tunnel aktif, memperbarui `redirectUri` dan memulai ulang
6. Menangkap token ke `_tmp/oauth-tokens.json`

## Eksekusi

1. Baca skill: `Read .claude/skills/callback-server/SKILL.md`
2. Muat `.claude/tools/infra/callback-server.js` dan konfigurasikan untuk target saat ini
3. Jalankan dengan `node .claude/tools/infra/callback-server.js [port]`
4. SSH tunnel: `ssh -R 80:localhost:[port] localhost.run`
5. Setelah callback korban, baca token dari `_tmp/oauth-tokens.json`

## Catatan

- Tanpa dependensi — hanya built-in Node.js
- SSH tunnel via localhost.run (gratis, tanpa akun)
- Berjalan native di bawah bash/zsh pada macOS
- Server otomatis mati setelah penangkapan token berhasil
