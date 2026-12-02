# Arsitektur dan batas tahap awal

Frontend menggunakan Vanilla JavaScript SPA di GitHub Pages dan REST POST JSON ke GAS dengan `Content-Type: text/plain;charset=utf-8`. Backend memverifikasi Google ID token terhadap `GOOGLE_CLIENT_ID`, membatasi sesi dengan HMAC, menerapkan peran, dan menyimpan kunci rahasia di Script Properties. Frontend tidak menyimpan rahasia; token sesi berada di `sessionStorage` dan dicabut oleh backend saat pengguna keluar.

Fungsi `setupAppEnvironment()` aman dijalankan berulang untuk sheet dan folder yang sudah dikenali. Saat menemukan header yang berbeda, setup berhenti dan meminta pemeriksaan schema. Spreadsheet lama tidak disentuh.

Tahap awal mencakup fondasi login, navigasi, dashboard, daftar dasar, setup schema, dan endpoint baca/simpan untuk master. Simpan master memvalidasi kolom wajib dan kunci unik; ID yang dibuat server deterministik terhadap request ID agar retry tidak membuat baris baru. Perhitungan faktur, penerimaan stok, costing HPP, pembayaran, rekonsiliasi saldo, edit terperinci, dan laporan final perlu dibangun sebagai modul transaksi khusus sebelum digunakan pada data produksi.

Migrator legacy dipisahkan dari API operasional di `backend/Migration.gs`. Preview bersifat read-only. Tahap impor yang tersedia hanya append-only untuk produk dan pelanggan, dengan deduplikasi ID/SKU/telepon. Semua tabel finansial dan stok menunggu pemetaan serta rekonsiliasi khusus.


## Bridge staging terpisah

`reference/backend/ERP_API_Bridge_Staging.gs.txt` adalah salinan kode bridge read-only untuk project GAS staging tersendiri. Ia memakai HMAC server-to-server dari Vercel dan belum menjadi jalur aplikasi utama. Jangan menaruh file itu dalam project backend utama karena keduanya mendefinisikan `doGet` dan `doPost`. Source Vercel masih diperlukan untuk memeriksa autentikasi dan pengelolaan secret sebelum bridge diaktifkan.
