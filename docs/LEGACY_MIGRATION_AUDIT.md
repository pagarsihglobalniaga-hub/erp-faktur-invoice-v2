# Audit dan Rencana Migrasi ERP Lama

Tanggal audit: 2 Desember 2026

## Bahan yang diperiksa

- Dua ZIP `ERP Faktur Invoice(1)` dan `(2)` memiliki isi dan checksum SHA-256 yang sama; keduanya berisi salinan sumber yang sama.
- ZIP berisi 32 file sumber: 20 file JavaScript Apps Script dan 12 file HTML, sekitar 1,05 MB setelah diekstrak.
- HTML lama memakai `google.script.run` sebanyak 97 kali dan satu titik masuk `doGet`. Aplikasi itu masih berupa HtmlService monolitik.
- Workbook `Master Data Faktur Invoice v.1` memiliki 14 sheet, termasuk master, faktur, invoice, pembayaran, mutasi stok, klaim, HPP, dan closing.
- Workbook memuat 14.105 baris detail closing; 1.264 baris detail faktur pembelian; 509 baris mutasi stok; 227 produk; 4 pelanggan; 7 baris invoice; 7 pembayaran; dan 14 klaim. Hitungan ini berdasarkan sel kunci yang terisi, bukan jumlah baris yang diformat.
- Beberapa tab HPP, Master SKU, dan DB Blibli memakai hasil formula atau data yang ditarik dari spreadsheet lain. Referensi formula tidak dapat diasumsikan tetap hidup setelah file dipindahkan.
- Source `ERP API Bridge - Staging` diterima sebagai file teks terpisah dan dicatat di `reference/backend/ERP_API_Bridge_Staging.gs.txt` agar tidak ikut ter-deploy sebagai file `.gs` saat backend utama disalin. Proyek GAS bridge ini terpisah dari backend GAS API utama.

## Temuan utama

### Source ERP lama

- Fitur bisnis tersebar di PO/Faktur, Inbound, Stok, HPP, Invoice, Pembayaran, Klaim, Closing, Produk, Pelanggan, dan Config.
- Halaman dan server saling terikat lewat `google.script.run`; pemindahan langsung ke GitHub Pages tidak akan bekerja tanpa mengganti panggilan tersebut menjadi REST API.
- Kode lama berisi aturan transaksi dan koreksi yang tidak ada di fondasi aplikasi baru. Ini tidak boleh diganti dengan CRUD generik tanpa memetakan aturan per modul.
- Ada pengaturan autentikasi/PIN dan konfigurasi administratif yang perlu tetap berada di backend. Nilai rahasia tidak boleh disalin ke frontend atau repo publik.

### Aplikasi baru yang sudah ter-deploy

- Struktur repo sudah memisahkan `backend/` dan `frontend/`, tetapi pemisahan direktori saja belum memindahkan perilaku lama.
- Backend saat ini menyediakan `login`, `logout`, `bootstrap`, `list`, dan `save`. Endpoint `save` baru menerima Master Produk dan Pelanggan.
- Menu pembelian, inbound, stok, HPP, invoice, laporan, dan CONFIG masih berupa kerangka daftar. Alur transaksi lama belum dimigrasikan.
- Skema target sekarang berbeda dari nama sheet dan header lama. Contohnya `Master_Produk` versus `MASTER_PRODUK`, `DB_FAKTUR` versus `FAKTUR_PEMBELIAN`/`DETAIL_FAKTUR`, dan `DB_INVOICE` versus `INVOICE_PENJUALAN`/`DETAIL_INVOICE`.
- Migrator sebelumnya hanya menyalin kolom dengan nama yang sama. Ia tidak memahami perubahan nama, relasi header-detail, atau referensi master. Ia juga menulis ulang rentang target saat memperbarui baris. Karena itu migrasi transaksi tidak aman bila langsung dijalankan.

## Pemetaan data

| Sumber lama | Tujuan yang direncanakan | Status |
|---|---|---|
| `Master_Produk` | `MASTER_PRODUK` | Pemetaan inti tersedia; HPP, barcode, foto, stok minimum, dan catatan belum masuk skema target |
| `Master_Pelanggan` | `MASTER_PELANGGAN` | Pemetaan inti tersedia; NIK/NPWP, foto identitas/lokasi, geotag, kota, dan kecamatan belum masuk skema target |
| `CONFIG` | Master supplier, perusahaan, gudang, satuan, karyawan, toko, metode/status | Berisi daftar referensi per kolom, bukan tabel key/value; perlu dinormalisasi sebelum diimpor |
| `DB_FAKTUR` | Header pembelian + detail faktur | Perlu pengelompokan berdasarkan No. PO, pemetaan supplier/produk, dan rekonsiliasi nilai diskon/HPP |
| `DB_INVOICE` | Header invoice + detail invoice | Perlu pengelompokan berdasarkan No. Invoice serta rekonsiliasi DP, pembayaran, dan sisa piutang |
| `DB_INVOICE_PAYMENT` | `PEMBAYARAN` | Perlu pemetaan tipe pembayaran dan koreksi/reversal |
| `DB_MUTASI_STOK` | `MUTASI_STOK` | Perlu pemetaan kode produk, SKU, satuan dasar, gudang, dan jenis mutasi |
| `DB_KLAIM` | Modul klaim / potongan supplier | Belum ada tabel tujuan di skema v0.1 |
| `HPP_MARGAPURI`, `HPP_BLIBLI` | `HISTORI_HPP` | Perlu dipastikan mana snapshot efektif dan mana histori; jangan dihitung sebagai histori tanpa validasi |
| `DB_CLOSING`, `DB_CLOSING_DETAIL` | Closing saldo bersih + rincian | Perlu rekonsiliasi status DRAFT/FINAL, duplikasi periode, komponen kas, utang, piutang, dan rincian 14 ribu baris |
| `Master_SKU`, `DB_BLIBLI` | Arsip/integrasi kanal terpisah | Campuran data Engine Seller Blibli; tidak otomatis masuk ke master ERP inti |

### Audit ERP API Bridge - Staging

- Bridge hanya menerima `POST`; `GET` ditolak. API berstatus nonaktif kecuali `ERP_API_ENABLED=true` pada Script Properties.
- Request memerlukan HMAC SHA-256, timestamp maksimal selisih 60 detik, nonce, batas ukuran payload, pagination maksimum 50 baris, serta pembatasan spreadsheet ID. Nonce disimpan sementara di CacheService.
- Bridge memeriksa email terhadap kolom `Email_Login`/`Status_Login` di `CONFIG`, dan hanya membaca produk atau pelanggan. Daftar pelanggan tidak mengirim NIK, NPWP, alamat, atau foto.
- Field `role` hanya divalidasi sebagai `owner`/`admin`; belum dipakai untuk otorisasi berbeda. Saat ini dua role sama-sama hanya dapat membaca. Jangan menambah aksi tulis tanpa otorisasi backend yang memverifikasi peran secara mandiri.
- Risiko yang belum tertutup: source Vercel yang membuat HMAC tidak dilampirkan, jadi belum dapat dipastikan bahwa autentikasi Google diverifikasi di server dan secret tidak pernah dikirim ke browser. Karena itu bridge belum boleh diaktifkan untuk data produksi.
- Bridge menggunakan `doGet`/`doPost` sendiri dan bersifat server-to-server. Jangan menyalin file ini ke project GAS API utama; kedua file memiliki handler global yang sama. Aplikasi GitHub Pages saat ini masih memanggil GAS API utama secara langsung, sehingga jalur bridge Vercel dan jalur API utama belum terintegrasi.
- Pagination dilakukan setelah sheet dibaca dan pencarian diproses di memori, dengan batas 20.000 baris. Untuk skala lebih besar perlu pencarian/index/cache di server.

## Perubahan aman yang disiapkan

- `previewLegacyMigration()` membuka spreadsheet sumber dan target hanya untuk membaca, lalu menghitung baris yang akan ditambahkan, sudah ada, duplikat, dan header yang tidak cocok.
- `applyLegacyMasterMigration('IMPORT_MASTER_ERP_LAMA')` hanya menambah baris master produk/pelanggan yang belum ada berdasarkan ID atau SKU/telepon. Baris yang sudah ada tidak ditimpa.
- Data pelanggan yang belum memiliki kolom tujuan dan data HPP tidak diimpor oleh langkah master ini; tetap utuh di spreadsheet sumber.
- Sheet transaksi tidak diimpor otomatis sampai pemetaan header-detail dan pemeriksaan totals selesai.
- Workbook dan source ZIP tidak dimasukkan ke repo publik karena berisi data operasional, kontak, dan referensi file eksternal.

## Urutan cutover yang aman

1. Simpan salinan spreadsheet lama; konversi workbook Excel ke Google Sheets di Drive akun pemilik data.
2. Di Script Properties backend staging, isi `LEGACY_SPREADSHEET_ID`. Jangan ubah `SPREADSHEET_ID` aktif.
3. Jalankan `previewLegacyMigration()` dan periksa jumlah, header, duplikat, serta kolom yang belum terpetakan.
4. Impor master saja setelah preview cocok. Rekonsiliasi jumlah produk/pelanggan, SKU, dan nomor telepon.
5. Migrasikan transaksi per modul dengan pemetaan khusus; cocokkan jumlah dokumen, nilai bruto/netto, pembayaran, HPP, stok, dan saldo sebelum cutover.
6. Alihkan `SPREADSHEET_ID` ke database staging hanya setelah rekonsiliasi disetujui. Simpan ID sebelumnya untuk rollback.

## Batas audit

Audit ini mencakup ZIP ERP lama, workbook, backend/frontend v0.1 pada repo, dan source GAS bridge yang dikirim sebagai file teks. Source server Vercel belum disertakan, sehingga autentikasi, pembentukan HMAC, penyimpanan secret, dan alur proxy tidak dapat diverifikasi. Migrasi finansial/transaksi belum dijalankan; sumber spreadsheet asli tidak diubah.
