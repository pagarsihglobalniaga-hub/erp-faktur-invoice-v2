# ERP Faktur Invoice

Fondasi aplikasi full-stack dengan frontend statis terpisah dan backend REST API Google Apps Script.

## Struktur

- `backend/Code.gs` — REST API, validasi sesi, setup database, dan akses Google Sheets/Drive.
- `frontend/` — aplikasi SPA responsif untuk desktop dan ponsel.
- `docs/` — catatan arsitektur dan setup.

## Konfigurasi awal

1. Buat proyek Google Apps Script baru dan tempel isi `backend/Code.gs`.
2. Pada **Project Settings → Script Properties**, isi `OWNER_EMAIL` dan `GOOGLE_CLIENT_ID`.
3. Jalankan `setupAppEnvironment()` dari editor GAS dan berikan izin Google yang diminta. Fungsi ini membuat folder Drive dan spreadsheet baru. Ia tidak mengubah spreadsheet ERP lama.
4. Deploy sebagai Web App dengan **Execute as: Me** dan akses endpoint sesuai konfigurasi aplikasi.
5. Isi `GAS_URL` dan `GOOGLE_CLIENT_ID` pada `frontend/js/config.js`.
6. Uji autentikasi dan API sebelum mengaktifkan transaksi operasional.

## Migrasi dari ERP lama

Migrasi dilakukan bertahap. Baca [audit dan rencana migrasi](docs/LEGACY_MIGRATION_AUDIT.md) sebelum mengimpor data.

1. Konversi workbook Excel lama menjadi Google Sheets dan simpan salinannya sebagai sumber arsip.
2. Isi `LEGACY_SPREADSHEET_ID` di Script Properties backend staging. Jangan ubah `SPREADSHEET_ID` aktif.
3. Jalankan `previewLegacyMigration()` dari editor Apps Script. Fungsi ini hanya membaca sumber dan target.
4. Setelah hasil master diperiksa, jalankan `applyLegacyMasterMigration('IMPORT_MASTER_ERP_LAMA')` untuk menambahkan produk dan pelanggan yang belum ada.
5. Faktur, pembayaran, mutasi stok, HPP, klaim, closing, dan integrasi Blibli memerlukan pemetaan terpisah dan rekonsiliasi sebelum impor.

File ZIP ERP lama dan workbook sumber berisi data operasional; jangan commit atau unggah ke repo publik.

Kode bridge read-only untuk project GAS staging tersendiri disimpan sebagai referensi non-deploy di `reference/backend/ERP_API_Bridge_Staging.gs.txt`. Jangan salin file tersebut ke project backend utama karena keduanya memiliki handler `doGet`/`doPost` yang sama. Source server Vercel yang menandatangani request perlu diaudit sebelum bridge diaktifkan.

Jangan masukkan token, password, atau credential ke source frontend atau repositori.
