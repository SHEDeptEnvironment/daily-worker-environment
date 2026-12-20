# Daily Worker (Environment)
Tampilan di GitHub Pages, data di Google Spreadsheet (via Google Apps Script), dipakai bersama seluruh tim.

## Pasang / perbarui
1. **Apps Script**: tempel seluruh `apps-script/Code.gs` (ganti `ACCESS_CODE`), Save, lalu Deploy > Manage deployments > pensil > New version > Deploy. Setujui izin baru bila diminta.
2. **Cuaca (opsional)**: di Apps Script buka Project Settings > Script properties > Add: `MAPS_API_KEY` = kunci Google Maps Platform (Weather API dan Geocoding API aktif). Tanpa ini widget cuaca menampilkan "belum dikonfigurasi".
3. **config.js**: isi `API_URL` dengan URL Web App berakhiran `/exec`.
4. **GitHub**: unggah semua file ke repository (isi folder, bukan foldernya), Settings > Pages > Deploy from a branch > main / root.

File `server.js`, `package.json`, `bun.lock` hanya dipakai untuk pratinjau di Google AI Studio; GitHub Pages tidak memerlukannya.
