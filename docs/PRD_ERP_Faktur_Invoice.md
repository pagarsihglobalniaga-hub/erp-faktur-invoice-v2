# PRD ERP Faktur Invoice

**Versi:** 1.0  
**Tanggal:** 2 Desember 2026  
**Platform:** Web app Google Apps Script dengan Google Sheets dan Google Drive  
**Pengguna awal:** Owner dan admin

## 1. Ringkasan Eksekutif

ERP Faktur Invoice mengelola pembelian, penerimaan barang, stok, HPP, penjualan, pelanggan, utang, piutang, pembayaran, dan closing saldo bersih dalam satu aplikasi. Aplikasi dirancang untuk usaha dengan banyak produk, beragam satuan, beberapa gudang, perusahaan, dan saluran penjualan.

Aplikasi memiliki tampilan profesional yang mengacu pada referensi pengguna, dengan navigasi sidebar pada desktop dan navigasi bawah pada ponsel portrait. Ringkasan operasional dan keuangan tersedia dalam grafik serta tabel yang dapat dicari, difilter, dan diekspor.

## 2. Tujuan Produk dan Nilai Bisnis

- Menyatukan transaksi pembelian dan penjualan dengan data stok serta HPP.
- Menghitung nilai bersih faktur pembelian dengan diskon bertingkat, PPN, diskon off faktur, dan diskon reward.
- Mencatat barang yang benar-benar diterima dan menelusuri perbedaan dengan jumlah pesanan.
- Menyimpan riwayat perubahan HPP tanpa mengubah nilai transaksi lama.
- Memantau tagihan supplier, piutang pelanggan, pembayaran, dan closing saldo bersih.
- Memudahkan Owner dan admin bekerja dari desktop maupun ponsel.

## 3. Pengguna dan Hak Akses

Login menggunakan akun Google yang terdaftar pada daftar akses aplikasi. Akun login dipisahkan dari master karyawan. Hak akses dapat ditetapkan secara granular per menu dan tindakan.

| Peran | Hak akses utama |
|---|---|
| Owner | Mengelola konfigurasi, pengguna, semua master dan transaksi, persetujuan tindakan sensitif, dan seluruh laporan |
| Admin | Mengelola master dan transaksi sesuai hak akses yang diberikan Owner |
| Peran tambahan | Dapat ditambahkan kemudian melalui konfigurasi hak akses |

PIN hanya digunakan untuk tindakan sensitif seperti revisi faktur dan perubahan konfigurasi. Perubahan penting dicatat dalam audit log beserta pengguna, waktu, nilai sebelum dan sesudah, serta alasan.

## 4. Struktur Menu

1. CONFIG
2. Master Produk
3. Faktur
4. Inbound
5. Monitor Stok
6. Master HPP
7. Daftar Pelanggan
8. Penjualan/Invoice
9. Laporan

Menu Laporan memuat ringkasan tagihan supplier, piutang pelanggan, histori pembayaran, klaim, dan closing saldo bersih.

## 5. Arsitektur Data dan Integrasi

### 5.1 Google Sheets

Google Sheets menjadi database operasional. Struktur awal mencakup:

| Sheet | Fungsi |
|---|---|
| `CONFIG` | Pengaturan usaha, pengguna, hak akses, supplier, gudang, perusahaan, saluran penjualan, pajak, dan kebijakan |
| `MASTER_PRODUK` | Identitas produk, kategori, brand, satuan, konversi, status, dan pengaturan HPP |
| `MASTER_PELANGGAN` | Data pelanggan, kontak, alamat, PIC, termin, dan status |
| `FAKTUR_PEMBELIAN` | Header PO/faktur, supplier, perusahaan, gudang tujuan, tanggal, status, dan nilai tagihan |
| `DETAIL_FAKTUR` | Produk, kuantitas, satuan, harga dasar, diskon, PPN, potongan, reward, dan HPP |
| `INBOUND` | Penerimaan barang per produk, jumlah, gudang, tanggal, dan referensi faktur |
| `MUTASI_STOK` | Riwayat stok masuk, stok keluar, dan koreksi terkait transaksi |
| `HISTORI_HPP` | HPP efektif, tanggal berlaku, sumber perubahan, dan referensi transaksi |
| `INVOICE_PENJUALAN` | Header invoice, pelanggan, perusahaan, gudang, termin, status pembayaran, dan saldo |
| `DETAIL_INVOICE` | Produk terjual, kuantitas, satuan, harga, diskon, pajak, dan margin |
| `PEMBAYARAN` | Pembayaran supplier/pelanggan, tanggal, nominal, referensi, dan bukti |
| `TAGIHAN` | Posisi utang/piutang, jatuh tempo, pembayaran, dan sisa saldo |
| `CLOSING_SALDO` | Rekap saldo bersih per periode dan rincian pembentuknya |
| `AUDIT_LOG` | Catatan tindakan penting dan perubahan data |

Setiap transaksi memakai ID unik dan status yang dikelola sistem. Operasi simpan dan sinkronisasi memeriksa ID serta status agar percobaan ulang tidak mencatat transaksi ganda.

### 5.2 Google Drive dan layanan Google

Drive menyimpan PO, faktur supplier, bukti pembayaran, foto produk, invoice, dan dokumen pendukung dalam folder sesuai jenisnya. Tautan berkas disimpan pada transaksi terkait.

Gmail dapat digunakan untuk notifikasi tagihan jatuh tempo atau status transaksi jika diaktifkan. Faktur, invoice, dan laporan dapat dicetak atau diekspor ke PDF. Data tabel dapat diekspor ke Excel atau format spreadsheet yang kompatibel.

## 6. Persyaratan Fungsional

### 6.1 CONFIG

CONFIG mengelola supplier dengan beberapa rekening dan termin default, perusahaan dan rekening, gudang beserta alamat pengiriman, kategori dan subkategori, brand dan principal opsional, saluran penjualan dan toko, metode pengiriman, pajak, aturan pembulatan per saluran, target margin, pengguna, role, dan hak akses. Master karyawan dikelola terpisah dari akun login.

Perubahan konfigurasi dibatasi untuk pengguna berwenang dan dicatat pada audit log.

### 6.2 Master Produk

Master Produk menyediakan pencarian, daftar lengkap, input baru, dan edit per baris. Data meliputi kode, nama, kategori, subkategori, brand, principal opsional, supplier, status, satuan, dan konversi.

Satuan kecil wajib diisi. Satuan sedang dan besar opsional. Produk yang hanya dikelola dalam PCS dapat disimpan tanpa satuan besar atau sedang. Konversi mengubah kuantitas transaksi menjadi satuan dasar stok secara konsisten.

### 6.3 Pembelian dan Faktur Supplier

Fitur pembelian mendukung pembuatan PO, input atau impor faktur, nomor faktur supplier, tanggal faktur, surat jalan, tanggal kirim, gudang tujuan, dan status pembayaran.

Detail faktur memuat kuantitas pesanan, satuan, kuantitas bonus, harga dasar, Diskon 1–4, PPN, diskon off faktur, diskon reward, subtotal, nilai tagihan bruto, total potongan, estimasi kas yang dibayar, dan HPP bersih. Setiap komponen disimpan terpisah agar perhitungan dapat diperiksa kembali.

Urutan perhitungan diskon dan pajak ditetapkan dalam konfigurasi berdasarkan kebijakan supplier atau dokumen faktur. Revisi faktur memerlukan hak akses khusus, alasan revisi, dan pencatatan nilai sebelum-sesudah.

### 6.4 Inbound dan Penerimaan Barang

Inbound menghubungkan PO/faktur dengan penerimaan fisik barang. Admin mencatat jumlah diterima per produk, satuan, gudang, tanggal, dan catatan. Sistem menampilkan jumlah dipesan, diterima, sisa, dan perbedaan.

Jika SKU pada PO perlu ditambah atau dikurangi, PO lama dibatalkan, PO pengganti dibuat, lalu inbound dilakukan ulang. SKU yang tidak dikirim dapat ditutup dengan alasan yang sesuai, tanpa mengubah jumlah pesanan asli dan tanpa mencatat inbound untuk barang tersebut. Sistem mencegah inbound ganda pada baris yang sudah diterima.

### 6.5 Monitor Stok

Monitor Stok menampilkan stok per produk dan gudang, termasuk stok masuk dari inbound, stok keluar dari penjualan, serta koreksi yang sah. Kuantitas disimpan pada satuan dasar dan dikonversi untuk tampilan bila konversi tersedia.

Setiap perubahan stok memiliki sumber transaksi atau alasan koreksi. Riwayat mutasi tersedia untuk penelusuran saldo.

### 6.6 Master HPP

Master HPP menampilkan HPP efektif, sumber data, tanggal berlaku, dan riwayat perubahan. HPP dihitung dari komponen biaya dan potongan pada detail faktur.

Sistem merekomendasikan pembaruan HPP tanpa mengubah nilai transaksi lama. HPP transaksi mengacu pada nilai saat transaksi dibuat. Sinkronisasi HPP memperbarui master dari faktur yang sudah diverifikasi dan menyimpan jejak sinkronisasi.

### 6.7 Daftar Pelanggan

Daftar Pelanggan menyediakan pencarian, daftar lengkap, input baru, dan edit per baris. Data mencakup nama, kontak, alamat, PIC, termin pembayaran, batas kredit jika digunakan, dan status.

### 6.8 Penjualan dan Invoice

Invoice penjualan mencatat perusahaan penjual, gudang asal, pelanggan/outlet, PIC, alamat kirim, sales, surat jalan, tanggal invoice, termin, jatuh tempo, dan status pembayaran.

Detail invoice memuat produk, kuantitas, satuan, harga jual, diskon, pajak sesuai skema perusahaan, biaya kirim bila ada, subtotal, margin, pembayaran awal, pembayaran lanjutan, dan sisa piutang. Invoice dapat dicetak sebagai PDF.

Status lunas, pembayaran sebagian, dan belum lunas tercermin pada riwayat pembayaran dan saldo piutang. Pembatalan atau revisi invoice memerlukan alasan dan hak akses sesuai konfigurasi.

### 6.9 Tagihan dan Closing Saldo Bersih

Halaman keuangan menyajikan tagihan supplier dan sisa utang per supplier, usia dan jatuh tempo tagihan, piutang pelanggan, histori pembayaran, referensi transfer, klaim/potongan terkait transaksi, serta closing saldo bersih per periode.

Closing menyimpan ringkasan periode agar riwayat bulan sebelumnya tetap tersedia. Nilai saldo dapat ditelusuri ke utang, piutang, pembayaran, klaim, dan transaksi terkait.

### 6.10 Laporan dan Ekspor

Dashboard dan laporan menyediakan grafik serta tabel untuk stok per produk/gudang, perubahan HPP, penjualan dan margin, utang supplier, piutang pelanggan, pembayaran, dan closing saldo bersih.

Tabel memiliki pencarian, filter, pengurutan, dan ekspor Excel/PDF. Filter laporan mencakup periode, perusahaan, gudang, supplier, pelanggan, dan saluran penjualan sesuai kebutuhan laporan.

## 7. Tampilan dan Antarmuka

- Gaya profesional dengan warna navy dan biru, latar terang, serta indikator status yang mudah dibedakan.
- Sidebar pada desktop dan navigasi bawah pada ponsel portrait.
- Tampilan responsif dengan pilihan override tampilan bila diperlukan.
- Tabel panjang pada ponsel menjadi kartu vertikal yang mudah dibaca.
- Daftar produk dan pelanggan menyediakan data lengkap, pencarian, tombol Input Baru, dan edit per baris.
- Form transaksi dikelompokkan berdasarkan informasi supplier/pelanggan, dokumen, pembayaran, rincian produk, dan total.
- Status belum dibayar, jatuh tempo, sebagian diterima, perlu koreksi, dan perubahan HPP terlihat jelas.

## 8. Batasan Teknis dan Mitigasi Kuota GAS

- GAS menangani autentikasi aplikasi, logika transaksi, serta akses Sheets dan Drive.
- Pembacaan dan penulisan dilakukan secara batch untuk mengurangi panggilan layanan dan menjaga respons.
- Proses besar dibagi menjadi pekerjaan yang dapat dilanjutkan bila mendekati batas eksekusi Apps Script.
- Cache digunakan untuk data yang sering dibaca, dengan masa berlaku yang sesuai. Data transaksi divalidasi terhadap sumber utama sebelum disimpan.
- Validasi dilakukan di antarmuka dan server, termasuk hak akses, data wajib, konversi satuan, dan duplikasi.
- Akses data dibatasi di sisi server berdasarkan akun dan hak akses.
- Source code dikelola di GitHub. Deployment GAS memakai alur rilis yang mencatat versi.

## 9. Rencana Deployment dan Pengujian

### Tahapan deployment

1. Menyiapkan struktur Sheets, folder Drive, dan konfigurasi awal.
2. Menyiapkan login Google, whitelist pengguna, role, dan audit log.
3. Mengimplementasikan master data.
4. Mengimplementasikan pembelian, faktur, inbound, stok, dan HPP.
5. Mengimplementasikan pelanggan, penjualan, pembayaran, tagihan, dan closing.
6. Menambahkan laporan, ekspor, dan tampilan responsif.
7. Menguji dengan data contoh dan membandingkan hasil hitung terhadap faktur serta transaksi.
8. Menjalankan aplikasi untuk Owner dan admin, lalu menambah pengguna sesuai kebutuhan.

### Cakupan pengujian

- Perhitungan faktur dengan variasi diskon, PPN, diskon off faktur, dan reward.
- Konversi satuan pada pembelian, inbound, stok, dan penjualan.
- Pencegahan inbound ganda dan pemeriksaan perubahan PO.
- Konsistensi HPP, stok, pembayaran, utang, dan piutang.
- Hak akses Owner dan admin, termasuk PIN untuk tindakan sensitif.
- Tampilan desktop dan ponsel portrait.
- Pencarian, filter, ekspor, dan cetak PDF.
- Simpan ulang atau pemulihan proses yang terhenti.

## Tahapan Visual UI/UX

1. Tangkapan layar aplikasi yang diberikan pengguna menjadi acuan awal untuk struktur dan nuansa tampilan.
2. Desain menggunakan gaya profesional navy-biru, sidebar desktop, dan navigasi bawah pada ponsel.
3. Jika diperlukan, PRD ini dapat dimasukkan ke Google Stitch untuk menghasilkan pratinjau desain. Hasil pratinjau dapat ditinjau sebelum tahap implementasi antarmuka.
