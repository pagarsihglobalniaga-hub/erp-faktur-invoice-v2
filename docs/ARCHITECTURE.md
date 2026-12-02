# Arsitektur dan batas tahap awal

Frontend menggunakan Vanilla JavaScript SPA dan REST POST JSON ke GAS dengan `Content-Type: text/plain;charset=utf-8`. Backend memverifikasi Google ID token terhadap `GOOGLE_CLIENT_ID`, membatasi sesi dengan HMAC, dan membaca/menulis Sheets secara batch. Kunci konfigurasi sensitif disimpan pada Script Properties.

Fungsi `setupAppEnvironment()` aman dijalankan berulang untuk sheet dan folder yang sudah dikenali. Saat menemukan header yang berbeda, setup berhenti dan meminta pemeriksaan schema. Spreadsheet lama tidak disentuh.

Tahap awal mencakup fondasi login, navigasi, dashboard, daftar dasar, setup schema, dan endpoint baca/simpan generik. Perhitungan faktur, penerimaan stok, costing HPP, pembayaran, rekonsiliasi saldo, CRUD terperinci, dan laporan final perlu dibangun sebagai modul transaksi khusus sebelum digunakan pada data produksi.
