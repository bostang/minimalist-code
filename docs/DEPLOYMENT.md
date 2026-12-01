# Panduan Deployment Minimalist Code

Minimalist Code adalah aplikasi frontend statis murni. Proses build (`npm run build`) menghasilkan aset siap saji di folder `dist/` tanpa membutuhkan backend atau environment variable rahasia.

---

## 1. Prasyarat

1. **Node.js** `^20.19.0` atau `>=22.12.0`
2. Dependensi terpasang:
   ```bash
   npm install
   ```
3. Untuk deployment ke **Firebase Hosting**:
   - `firebase-tools` sudah terpasang sebagai `devDependency` di proyek ini (tidak perlu install global; jalankan menggunakan `npx firebase ...`).
   - Akun Google yang memiliki izin deploy pada project Firebase tujuan (misalnya peran **Firebase Hosting Admin** atau **Editor** beserta **Service Usage Consumer**).

---

## 2. Alur Predeploy & Build Otomatis

Konfigurasi di `firebase.json` mendefinisikan hook `predeploy`:

```json
"predeploy": ["npm test", "npm run build"]
```

Setiap kali Anda menjalankan `npm run deploy` atau `npm run deploy:preview`, sistem otomatis melakukan:
1. **`npm test`** — Menjalankan seluruh unit test (`node --test`). Jika ada test gagal, deployment langsung dibatalkan.
2. **`npm run build`** — Membuild bundel produksi ke folder `dist/` (termasuk menyuntikkan `<meta http-equiv="Content-Security-Policy">` dan `dist/third-party-licenses.md`).
3. Mengunggah isi folder `dist/` ke Firebase Hosting beserta HTTP headers keamanan dan aturan caching berikut:
   - Semua rute (`**`): `X-Frame-Options: DENY`, `Content-Security-Policy: frame-ancestors 'none'`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Strict-Transport-Security: max-age=31536000; includeSubDomains`.
   - `/assets/**`: `Cache-Control: public, max-age=31536000, immutable` (aman karena nama file memakai content hash).
   - `/` dan `/index.html`: `Cache-Control: no-cache` (agar pengguna langsung mendapatkan rilis terbaru).

---

## 3. Deployment ke Firebase Hosting

### Langkah 1: Login ke Firebase CLI
Cek akun yang sedang aktif terlebih dahulu:

```bash
npx firebase login:list
```

Jika belum login atau ingin berganti akun:

```bash
npx firebase logout
npx firebase login
```

### Langkah 2: Pastikan Project Firebase Aktif Sudah Benar
Daftar project & alias tersimpan di `.firebaserc`. Untuk menambahkan atau mengganti project tujuan:

```bash
# Menambahkan alias project baru secara interaktif
npx firebase use --add

# Atau memilih alias yang sudah terdaftar di .firebaserc
npx firebase use minimalist-code
```

> **Catatan:** Jika Anda ingin `npm run deploy` selalu memakai project tertentu sebagai default tanpa perlu memilih ulang, pastikan entry `"default"` di `.firebaserc` menunjuk ke Project ID tersebut.

### Langkah 3: Deploy Preview (Opsional / Disarankan)
Untuk menguji hasil build pada URL sementara (berlaku 7 hari) sebelum masuk ke live site:

```bash
npm run deploy:preview
```

### Langkah 4: Deploy ke Live Site

```bash
npm run deploy
```

Setelah selesai, CLI akan menampilkan **Hosting URL** aktif (contoh: `https://minimalist-code.web.app`).

---

## 4. Rollback & Menonaktifkan Deployment

### Rollback Versi Sebelumnya
1. Buka **Firebase Console** untuk project Anda.
2. Masuk ke menu **Hosting → Release history**.
3. Pilih versi rilis sebelumnya lalu klik **Rollback**.

### Menonaktifkan / Menghapus Hosting Site
Untuk menonaktifkan sebuah Hosting site (misalnya site lama yang tidak lagi dipakai) sehingga URL mengembalikan *Site Not Found*:

1. Pastikan Anda login dengan akun Google yang memiliki akses admin/owner ke project target (`npx firebase login:list`).
2. Jalankan:
   ```bash
   npx firebase hosting:disable --project <PROJECT_ID>
   ```
   Atau melalui **Firebase Console → Hosting → ikon titik tiga (`⋮`) pada site → Disable site**.
3. Jika ingin menghapus seluruh project beserta seluruh sumber dayanya, buka **Project settings** di Firebase Console → scroll ke bawah → **Delete project**.

---

## 5. Deployment ke Static Host Lain

Jika Anda tidak menggunakan Firebase Hosting (misalnya **Netlify**, **Cloudflare Pages**, **GitHub Pages**, **AWS S3 + CloudFront**, atau **nginx**):

1. Jalankan verifikasi & build secara manual:
   ```bash
   npm test
   npm run build
   ```
2. Unggah seluruh isi folder `dist/` ke penyedia hosting Anda.
3. Karena build menggunakan `base: './'`, aplikasi dapat ditempatkan di root domain maupun sub-path (contoh: `https://example.com/editor/`). Pastikan situs disajikan melalui **HTTPS**.
4. Konfigurasikan HTTP header berikut di server/CDN Anda (header ini tidak dapat disetel lewat tag `<meta>`):
   ```text
   X-Frame-Options: DENY
   Content-Security-Policy: frame-ancestors 'none'
   X-Content-Type-Options: nosniff
   Referrer-Policy: no-referrer
   Strict-Transport-Security: max-age=31536000; includeSubDomains
   ```
5. Atur caching header:
   - `assets/*`: `Cache-Control: public, max-age=31536000, immutable`
   - `index.html`: `Cache-Control: no-cache`

---

## 6. Troubleshooting

| Masalah | Penyebab | Solusi |
| :--- | :--- | :--- |
| `firebase: command not found` | `firebase-tools` terpasang lokal sebagai `devDependency`, bukan global | Gunakan `npx firebase ...` (mis. `npx firebase login`) |
| `Error: Failed to authenticate, have you run firebase login?` | Sesi login CLI belum ada atau kedaluwarsa | Jalankan `npx firebase login` |
| `HTTP Error: 403, Caller does not have required permission to use project ...` | Akun Google aktif tidak punya akses ke project di `.firebaserc` | Cek akun dengan `npx firebase login:list`, login ulang ke akun yang tepat, atau arahkan `.firebaserc` ke project Anda dengan `npx firebase use --add` |
| `npm run dev` error worker `does not provide an export named 'default'` dari `.vite/deps/` | Cache pre-bundling Vite lama | Pastikan `src/monaco-setup.js` mengimpor `./editor.worker.js?worker`, lalu jalankan `npx vite --force` jika cache lama masih tersimpan |
