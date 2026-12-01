# Dokumentasi Aplikasi Minimalist Code

**Minimalist Code** adalah editor kode dan catatan berbasis browser yang ringan dengan pengalaman mirip VS Code, ditenagai oleh **Monaco Editor** (`0.57.0`) dan dibundel menggunakan **Vite** (`8.3.5`). Aplikasi ini dirancang tanpa file explorer, terminal terintegrasi, extension host, maupun language worker berat (~10 MB), sehingga ukuran bundle tetap ringkas dan startup cepat.

Seluruh data dokumen dan preferensi pengguna disimpan secara lokal di browser (`localStorage`); tidak ada data yang dikirim ke server.

---

## Fitur Utama

1. **Editor Berbasis Monaco (Ringan & Cepat)**
   - Menggunakan core Monaco Editor dengan fitur editing esensial (find/replace, multi-cursor, bracket matching, comment toggle, line operations, font zoom, Command Palette).
   - Worker generik (`src/editor.worker.js`) dimuat secara lazy hanya saat dibutuhkan (misalnya saat formatting).

2. **9 Bahasa yang Didukung (Lazy-Loaded)**
   - `Plain Text` (`plaintext`)
   - `Markdown` (`markdown`)
   - `Log` (`log` — custom Monarch tokenizer di `src/languages.js`)
   - `SQL` (`sql`)
   - `JSON` (`json` — zero-worker custom Monarch tokenizer di `src/languages.js`)
   - `Java` (`java`)
   - `Python` (`python`)
   - `JavaScript` (`javascript`)
   - `HTML` (`html`)

3. **Document Formatters Bawaan (`Shift+Alt+F`)**
   - Formatter zero-dependency di `src/formatters.js` untuk `JSON`, `SQL`, `HTML`, `Java`, `JavaScript`, `Python`, dan `Markdown`.
   - Hanya mengubah spasi/indentasi dan tata letak tanpa mengubah isi string, template literal, presisi angka, urutan key JSON, isi `<pre>`/`<textarea>`, maupun fenced code block.
   - Menggunakan konfigurasi indentasi aktif di editor (`tabSize` dan `insertSpaces`).
   - Jika JSON tidak valid, posisi error (`Ln ..., Col ...`) ditampilkan di status bar.

4. **Auto-Save & Sinkronisasi Antar-Tab**
   - Menyimpan isi dokumen dan bahasa aktif ke `localStorage` secara otomatis (debounce 400 ms saat mengetik) serta langsung di-flush saat tab disembunyikan (`visibilitychange`) atau ditutup (`pagehide`).
   - Perubahan di satu tab otomatis disinkronkan ke tab lain melalui event `storage` menggunakan `executeEdits` yang tetap mempertahankan riwayat undo dan posisi kursor.
   - Menampilkan peringatan di status bar jika `localStorage` penuh atau diblokir.

5. **Save Notes as File (`Ctrl+S` / `Cmd+S`)**
   - Tombol ikon kecil di status bar dan aksi Command Palette **File: Save Notes as File**.
   - Menggunakan File System Access API (`window.showSaveFilePicker`) bila didukung browser, dengan fallback otomatis ke download `Blob` (`<a download>`) jika tidak tersedia atau diblokir konteks (mis. iframe).
   - Nama file default disesuaikan dengan bahasa aktif (`notes.txt`, `notes.md`, `notes.log`, `notes.sql`, `notes.json`, `notes.java`, `notes.py`, `notes.js`, `notes.html`).

6. **Toggle Word Wrap (`Alt+Z`)**
   - Tombol ikon kecil di status bar (dengan indikator status `aria-pressed`), shortcut `Alt+Z`, dan aksi Command Palette **View: Toggle Word Wrap**.
   - Preferensi disimpan di `localStorage` (`minimalist-code.wordWrap`) dan disinkronkan antar-tab.

7. **Tema Light / Dark**
   - Tombol ikon matahari/bulan di status bar dan aksi Command Palette **Preferences: Toggle Between Light/Dark Themes**.
   - Secara default mengikuti pengaturan tema OS (`prefers-color-scheme`) hingga pengguna memilih tema secara manual.
   - Skrip inline di `index.html` menerapkan tema sebelum *first paint* agar tidak terjadi kedipan warna saat halaman dimuat.

8. **PWA / Standalone Desktop App**
   - Dilengkapi `public/site.webmanifest` (`display: "standalone"`) sehingga dapat diinstal sebagai aplikasi desktop melalui menu *Install page as app* di browser berbasis Chromium.

---

## Struktur Proyek

```text
minimalist-code/
├── index.html                  # Shell HTML, inline theme script, styling & status bar
├── index.js                    # Entry point utama yang menghubungkan seluruh modul
├── vite.config.mjs             # Konfigurasi Vite, alias Monaco ESM, generator CSP
├── firebase.json               # Konfigurasi Firebase Hosting (headers, cache, predeploy)
├── .firebaserc                 # Mapping project & alias Firebase
├── package.json                # Script npm dan dependensi
├── public/                     # Favicon dan site.webmanifest (disalin apa adanya)
├── docs/
│   ├── APP.md                  # Dokumentasi arsitektur & fitur aplikasi
│   └── DEPLOYMENT.md           # Panduan deployment & troubleshooting
├── test/
│   ├── formatters.test.js      # Unit test formatter (node --test)
│   ├── save-file.test.js       # Unit test save notes as file (node --test)
│   └── word-wrap.test.js       # Unit test word wrap toggle (node --test)
└── src/
    ├── config.js               # Default konfigurasi editor (tabSize, insertSpaces, defaultLanguage)
    ├── monaco-setup.js         # Import fitur inti Monaco, setup worker, factory createEditor
    ├── editor.worker.js        # Entrypoint lokal worker Monaco agar kompatibel dengan Vite dev
    ├── languages.js            # Registrasi grammar bawaan & tokenizer JSON/Log
    ├── formatters.js           # Provider formatting dokumen (Shift+Alt+F)
    ├── shortcuts.js            # Proteksi shortcut browser (Ctrl+Shift+P, Shift+Alt+F)
    ├── status-bar.js           # Dropdown pemilih bahasa & pesan status bar
    ├── save-file.js            # Fitur save notes as file & shortcut Ctrl/Cmd+S
    ├── word-wrap.js            # Fitur toggle word wrap & shortcut Alt+Z
    ├── theme.js                # Toggle tema Light/Dark & sinkronisasi OS/tab
    ├── persistence.js          # Auto-save ke localStorage & sinkronisasi antar-tab
    └── storage.js              # Wrapper aman untuk localStorage (anti-throw)
```

---

## Key `localStorage` yang Digunakan

Semua key disimpan dengan prefix `minimalist-code.` (didefinisikan di `src/storage.js` dan inline script `index.html`):

| Key | Fungsi | Nilai |
| :--- | :--- | :--- |
| `minimalist-code.content` | Isi teks dokumen terakhir | String |
| `minimalist-code.language` | ID bahasa aktif terakhir | Salah satu ID di `PREFERRED_LANGUAGES` |
| `minimalist-code.theme` | Pilihan tema eksplisit pengguna | `'light'` \| `'dark'` |
| `minimalist-code.wordWrap` | Preferensi word wrap | `'on'` \| `'off'` |

---

## Keyboard Shortcuts

| Shortcut | Aksi |
| :--- | :--- |
| `Ctrl+S` / `Cmd+S` | Save Notes as File |
| `Alt+Z` | Toggle Word Wrap |
| `Ctrl+Shift+P` atau `F1` | Buka Command Palette |
| `Shift+Alt+F` | Format Document (`Ctrl+Shift+I` juga didukung di Linux) |
| `Ctrl+F` / `Ctrl+H` | Find / Replace |
| `Ctrl+D` | Select Next Occurrence (Multi-cursor) |
| `Alt+Click` | Tambah Cursor Baru |
| `Ctrl+/` | Toggle Line Comment |
| `Alt+Up` / `Alt+Down` | Pindahkan Baris ke Atas / Bawah |
| `Shift+Alt+Down` | Duplikasi Baris ke Bawah |
| `Ctrl+Shift+K` | Hapus Baris |
| `Ctrl++` / `Ctrl+-` | Perbesar / Perkecil Font Editor |

---

## Konfigurasi & Pengembangan Lokal

### Prasyarat
- **Node.js** versi `^20.19.0` atau `>=22.12.0`

### Perintah Pengembangan

```bash
# Install dependensi
npm install

# Jalankan dev server dengan hot reload
npm run dev

# Jalankan seluruh unit test (node --test)
npm test

# Build bundle produksi ke folder dist/
npm run build

# Preview hasil build produksi di http://localhost:4173
npm run preview
```

### Mengubah Default Editor
Edit `src/config.js`, lalu rebuild dengan `npm run build`:

```javascript
export const EDITOR_CONFIG = {
  tabSize: 4,          // Ubah ke 2 atau 4 (default: 4)
  insertSpaces: true,  // true = spasi, false = hard tab (\t)
  defaultLanguage: 'plaintext'
};
```

---

## Keamanan & Build Produksi

Konfigurasi di `vite.config.mjs`:
- **`base: './'`**: Menggunakan URL aset relatif agar aplikasi tetap berjalan baik di root domain maupun sub-path (mis. `https://example.com/editor/`).
- **Content-Security-Policy (CSP)**: Plugin `minimalist-code:csp` berjalan pada fase `build` untuk menyuntikkan `<meta http-equiv="Content-Security-Policy">` ke `dist/index.html`, membatasi `script-src 'self'` ditambah hash SHA-256 dari inline script tema, serta memblokir `object-src`, `base-uri`, dan `form-action`.
- **Lisensi Pihak Ketiga**: Build otomatis menghasilkan `dist/third-party-licenses.md` untuk memenuhi ketentuan distribusi lisensi MIT dari Monaco Editor.
