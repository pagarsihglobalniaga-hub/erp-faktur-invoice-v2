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

Jangan masukkan token, password, atau credential ke source frontend atau repositori.
