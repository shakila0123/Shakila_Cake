# Laporan Project Review P12

## Ringkasan

Review ini mendokumentasikan tiga bug yang diperbaiki pada alur checkout, aturan Firestore, dan validasi harga, serta tombol reset filter yang ditambahkan pada katalog.

## Finding Bug

| ID Bug | Lokasi File | Deskripsi Masalah sebelum perbaikan | Tingkat Dampak |
|---|---|---|---|
| BUG-01 | `public/JS/app.js` — `submitOrder()`; `firestore.rules` — aturan `orders` | Checkout mengirim label ukuran untuk disimpan (misalnya `16 cm (standar)`), sementara aturan Firestore hanya menerima kode ukuran tertentu. Pesanan yang valid dapat ditolak saat disimpan. | Tinggi — pengguna tidak dapat menyelesaikan checkout. |
| BUG-02 | `firestore.rules` — `match /orders/{orderId}` | Aturan mengizinkan pengunjung membuat dokumen pesanan tanpa memastikan produk masih aktif atau bahwa nama, kategori, dan harga dasar cocok dengan dokumen produk. Nilai harga kue dan total juga tidak diverifikasi terhadap rumus. Data pesanan dapat dipalsukan atau dimanipulasi. | Tinggi — integritas data pesanan dan harga berisiko. |
| BUG-03 | `public/JS/shakilamvp.js` — `validateProductData()` dan `calculateOrderPrice()`; `firestore.rules` — `match /products/{productId}` dan `match /orders/{orderId}` | Validasi hanya menolak harga non-finite atau non-positif; harga pecahan rupiah dapat lolos dan disimpan sebagai angka. Nilai yang terlalu besar juga dapat menghasilkan perhitungan di luar rentang integer aman JavaScript. | Sedang — harga dan total pesanan dapat menjadi tidak konsisten. |

## Fixing Bug

### BUG-01 — Kode ukuran yang konsisten pada checkout

Checkout sekarang menyimpan kode ukuran internal yang diterima aturan Firestore, bukan label presentasi. Label yang mudah dibaca tetap ditampilkan pada rekap admin.

```js
// public/JS/app.js — data pesanan yang disimpan
size,
```

Aturan Firestore menerima kode ukuran untuk kategori yang didukung, termasuk `brownies-20x10`, `pie-buah-box-10`, dan `bolu-20cm`. Tampilan rekap menerjemahkan kode kembali menjadi label, misalnya `16 cm (standar)`.

### BUG-02 — Verifikasi produk dan nominal pesanan di Firestore

Aturan pembuatan pesanan kini memastikan produk ada dan aktif serta identitas dan harga dasarnya sama dengan dokumen produk:

```text
exists(orderProductPath())
&& get(orderProductPath()).data.isActive == true
&& get(orderProductPath()).data.price == request.resource.data.basePrice
```

Aturan juga menghitung ulang konsistensi biaya lilin dan total, serta mencocokkan harga kue dengan ukuran dan kategori. Misalnya, ukuran standar harus memiliki harga kue yang sama dengan harga dasar; ukuran kue ulang tahun 20 cm menggunakan faktor 1,35. Harga dasar dan hasil kalkulasi diwajibkan bertipe integer. Dengan demikian, nilai yang dikirim klien tidak dipercaya begitu saja.

### BUG-03 — Harga rupiah harus integer aman

Validator produk dan kalkulator pesanan sekarang menggunakan `Number.isSafeInteger()` untuk harga dasar dan menolak total yang tidak lagi aman direpresentasikan:

```js
if (!Number.isSafeInteger(basePrice) || basePrice <= 0) {
  throw new Error('Harga dasar kue tidak valid');
}
```

Validasi produk menggunakan syarat integer positif yang sama. Aturan Firestore juga mengubah pemeriksaan harga produk dan pesanan dari `is number` menjadi `is int`. Tes regresi ditambahkan untuk harga pecahan dan hasil kalkulasi yang melampaui integer aman.

## Add Small Features

### Reset filter katalog

Ketika pencarian atau kategori tidak menghasilkan kecocokan, katalog menampilkan pesan yang informatif dan tombol **Reset Filter**. Tombol mengosongkan kata kunci, memilih kategori **Semua**, dan menampilkan ulang produk. Tombol hanya ditampilkan jika masih ada produk aktif yang bisa ditampilkan. Pesan dan tombol mengikuti gaya warna serta tipografi katalog yang sudah ada.

Konfirmasi penghapusan produk admin melalui `window.confirm()` sudah tersedia sebelum perubahan fitur ini dan tetap dipertahankan.

![Tampilan reset filter pada katalog](../docs/screenshots/catalog-reset.png)

## Hasil Pengujian

Perintah `npm test` dijalankan setelah perbaikan bug dan penambahan fitur:

- **6/6 test suites lulus**
- **27/27 unit tests lulus**
- Tidak ada tes yang gagal

Pemeriksaan `git diff --check` juga selesai tanpa masalah whitespace.
