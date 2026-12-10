
# Shakila Cake Web

Aplikasi web katalog digital dan pengelola pemesanan *pre-order* untuk toko kue lokal, dengan integrasi langsung ke WhatsApp dan dasbor manajemen berbasis Firebase.

---

## Deskripsi Proyek

**Shakila Cake Web** membantu pelanggan melihat katalog kue, menyesuaikan pesanan (seperti tulisan ucapan dan varian rasa), dan melakukan pemesanan dengan mudah. Di sisi lain, aplikasi ini membantu pemilik toko (Mama) untuk mengelola daftar produk dan melihat rekap pesanan harian tanpa perlu mencatat manual dari obrolan WhatsApp yang menumpuk.

## Latar Belakang

Saat ini operasional Shakila Cake masih mengandalkan obrolan manual di WhatsApp. Pelanggan berulang kali menanyakan menu dan daftar harga yang sama karena belum ada katalog terpusat. Selain itu, detail penting seperti tanggal pengambilan dan tulisan di atas kue rentan terselip, serta rekapitulasi pesanan harian masih dilakukan secara manual yang menyita waktu pemilik toko. Aplikasi ini menjawabnya dengan digitalisasi katalog dan format pesanan terstruktur.

## Tujuan

* Menyediakan katalog produk digital yang bisa diakses pelanggan kapan saja.
* Mempermudah pelanggan dalam memilih kustomisasi kue (ukuran, rasa, ucapan).
* Mengonversi data pesanan secara otomatis menjadi pesan WhatsApp yang rapi dan terstruktur.
* Menyediakan dasbor admin yang intuitif untuk mengelola produk (CRUD).
* Menyimpan data produk secara *real-time* dan aman menggunakan Firebase.

## Target Pengguna

Terdapat dua peran utama dalam aplikasi ini:

* **Pelanggan:** Pembeli umum yang ingin melihat katalog, mencari kue untuk acara tertentu, dan melakukan pemesanan tanpa harus registrasi akun.
* **Admin (Mama):** Pemilik toko yang bertugas menambah/mengedit produk di katalog dan melihat rekap jadwal produksi harian.

## Rencana Fitur

* Autentikasi Login (Khusus Admin/Mama)
* Tampilan katalog digital interaktif
* Filter produk berdasarkan kategori (Kue Ulang Tahun, Pie Buah, Bolu)
* Form pemesanan dengan input kustomisasi (tanggal ambil, tulisan ucapan, varian rasa)
* *Direct WhatsApp Checkout Engine*
* Pencatatan dan pengelolaan produk (Tambah, Edit, Hapus) di dasbor admin


## Rencana Tech Stack

| Bagian | Teknologi |
| :--- | :--- |
| **Frontend** | HTML, CSS |
| **Backend & Logic** | JavaScript (ES6+ Vanilla) |
| **Database** | Firebase (Cloud Firestore / Realtime Database) |
| **Autentikasi** | Firebase Authentication |
| **Infrastruktur** | Firebase Hosting / GitHub Pages |

## Arsitektur & Struktur Folder Proyek

```text
Shakila_Cake/
├── docs/
│   ├── Proof_images/
│   │   ├── app-preview/
│   │   └── build-status.jpeg
│   ├── screenshots/
│   │   ├── actions-failed.jpeg
│   │   ├── actions-hijau.jpeg
│   │   ├── branches.jpeg
│   │   └── web-live.jpeg
│   ├── Kebutuhan_Sistem.md
│   ├── Panduan_Teknis_Firebase.md
│   └── Perencanaan_ShakilaCake.md
├── md/
│   ├── BUKTI_P11.md
│   ├── checklist_mvp.md
│   ├── demo_link.md
│   ├── DEPLOYMENT.md
│   ├── HowToRun.md
│   └── security_and_error_log.md
├── public/
│   ├── CSS/style.css
│   ├── images/logo.png
│   ├── JS/
│   │   ├── admin.js
│   │   ├── app.js
│   │   ├── firebase_config.js
│   │   ├── fitur_wa.js
│   │   ├── login.js
│   │   └── shakilamvp.js
│   ├── 404.html
│   ├── admin.html
│   ├── index.html
│   └── login.html
├── src/
│   └── shakilamvp.js
├── tests/
│   ├── admin_Product_Validator.test.js
│   ├── catalog_filter.test.js
│   ├── customer_Order_Validator.test.js
│   ├── order_Schedule_Validator.test.js
│   ├── pricing_calculator.test.js
│   └── whatsapp_engine.test.js
├── .firebaserc
├── firebase.json
├── firestore.indexes.json
├── firestore.rules
├── package-lock.json
├── package.json
└── storage.rules
```

Struktur ini memisahkan aset dan halaman yang disajikan ke browser di `public/` dari modul logika inti di `src/`. Pemisahan berdasarkan prinsip *Separation of Concerns* membuat tiap bagian lebih mudah dipelihara dan memungkinkan hosting statis mengarahkan direktori publik tanpa menyertakan kode pengujian atau dokumen internal.

Unit test ditempatkan terpisah di `tests/` agar Jest dapat menjalankannya secara otomatis tanpa mencampur test dengan aset aplikasi. Dokumen perancangan dan bukti visual dikelompokkan di `docs/`, sementara panduan dan catatan operasional berada di `md/`; pengelompokan ini menjaga direktori root tetap rapi. Konfigurasi infrastruktur Firebase (`.firebaserc`, `firebase.json`, `firestore.indexes.json`, `firestore.rules`, dan `storage.rules`) serta konfigurasi Node.js (`package.json` dan `package-lock.json`) berada di root agar sesuai dengan standar penggunaan Firebase CLI dan npm.

## Instalasi Fresh Clone & Run

1. Clone repository:

```bash
git clone https://github.com/shakila0123/Shakila_Cake.git
cd Shakila_Cake
```

2. Jalankan local server:

```bash
python -m http.server 8000
```

3. Akses aplikasi:

- Aplikasi pelanggan: http://localhost:8000
- Admin: http://localhost:8000/admin.html

Status: Fresh Clone siap dijalankan tanpa build, seluruh Unit Test PASSED.

## Dokumen Proyek

| Dokumen | Isi |
| :--- | :--- |
| [`Perencanaan_ShakilaCake.md`](docs/Perencanaan_ShakilaCake.md) | Latar belakang masalah, profil pengguna, dan ide solusi |
| [`Kebutuhan_Sistem.md`](docs/Kebutuhan_Sistem.md) | Rincian kendala operasional, fitur inti, dan kriteria keberhasilan |
| [`Panduan_Teknis_Firebase.md`](docs/Panduan_Teknis_Firebase.md) | Spesifikasi teknis integrasi Firebase dan struktur HTML/CSS/JS |
| [`HowToRun.md`](md/HowToRun.md) | Persiapan Firebase dan petunjuk menjalankan aplikasi |
| [`checklist_mvp.md`](md/checklist_mvp.md) | Checklist fitur dan status pengujian MVP |

## Pengolahan Gambar Produk

Gambar produk diproses langsung di browser menggunakan Canvas HTML5, dikompresi menjadi teks Base64, lalu disimpan langsung ke Firestore. Firebase Storage telah dilepas sepenuhnya untuk menghindari masalah CORS saat dijalankan dari localhost dan menyederhanakan arsitektur aplikasi.

## Bagian yang Akan Ditambahkan Setelah Aplikasi Jadi

* [x] Tautan (Link) web yang sudah di-hosting (Live URL): [https://shakilacake-public.vercel.app/](https://shakilacake-public.vercel.app/)
* [ ] Tangkapan layar (Screenshot) antarmuka aplikasi versi akhir
* [ ] Panduan singkat penggunaan dasbor admin untuk Mama
* [ ] Struktur data produk di Firebase
* [ ] Rencana pengembangan fitur selanjutnya
