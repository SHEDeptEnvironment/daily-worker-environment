# Daily Worker
Aplikasi manajemen pekerjaan harian tim. Tampilan di GitHub Pages, data di Google Spreadsheet, dipakai bersama oleh semua anggota tim (sinkron otomatis tiap ±8 detik).

## Pasang (±10 menit)
1. **Spreadsheet**: buat Google Spreadsheet baru. Buka *Extensions > Apps Script*, hapus isi bawaan, tempel isi `apps-script/Code.gs`. Ganti `ACCESS_CODE` dengan kode rahasia tim. Simpan.
2. **Deploy**: *Deploy > New deployment > Web app*. Execute as: **Me**. Who has access: **Anyone**. Klik Deploy, izinkan akses, salin **Web app URL**.
3. **Konfigurasi**: buka `config.js`, ganti `PASTE_URL_WEB_APP_DI_SINI` dengan URL tadi.
4. **GitHub**: buat repository publik, unggah semua file (kecuali folder `apps-script` jika mau). *Settings > Pages > Deploy from a branch > main / (root)*.
5. Buka `https://USERNAME.github.io/NAMA-REPO/`, masukkan kode akses, pilih nama, selesai. Bagikan link dan kode akses ke tim.

## Catatan
- Setiap data punya kolom *Diinput oleh* dan waktu; dashboard menampilkan aktivitas terbaru seluruh tim.
- Sheet (`tasks`, `attendance`, `members`, `groups`, `types`, `settings`) dibuat otomatis. Riwayat versi tersedia di *File > Version history*.
- Jika Anda mengubah `Code.gs`, buat *New version* pada deployment yang sama agar URL tidak berubah.
- Kode akses melindungi data dari orang yang tidak punya kode, tetapi URL Web App ada di repo publik. Jangan simpan data sangat sensitif.
