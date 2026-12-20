# P2.5B — Permanent Environment & 3D Asset Library

Dasar pekerjaan adalah `f8d4f16f8032fd47d850db59388d5af9869223c5`. Branch `backup/p2.5b-f8d4f16` menyimpan SHA dasar pada GitHub.

[Penyelesaian lingkungan siap produksi, laporan audit, dan bukti render](final/README.md)

[P2.5B Extension · 51 aset tambahan dan lima contact sheet](extension/README.md)

## Validasi tambahan geometri 360°

Dua puluh bangunan diperbarui dengan cornice dan detail di seluruh keliling, bukaan belakang berbingkai, plafon, pembagian ruang, serta furnitur pada lantai atas. Dinding luar memakai panel setebal 18 cm dengan bukaan berbingkai dan panel kaca. Bangunan bertingkat memakai jalur tangga terpisah, bordes, pintu akses lantai, dan pegangan geometris. Bagian berulang memakai mesh modular instanced milik Smart World Builder.

Uji otomatis memeriksa empat sisi dan atap seluruh bangunan, 40 lantai, rute masuk depan dan belakang, serta naik, turun, dan perpindahan bordes pada 20 jalur tangga. Uji yang sama membangun mesh untuk 110 komponen jalan, kendaraan, vegetasi, serta properti eksterior dan interior, lalu memeriksa volume geometrinya. [Hasil uji geometri](building-360-geometry-check.json)

Satu contact sheet menampilkan sekolah dua lantai dari depan, belakang, samping kanan, tiga perempat dari kiri, atas, dan interior. Bukti ini berasal dari renderer produksi. [Contact sheet 360°](building-360-contact-sheet.webp) · [Data render](building-360-render-results.json)

## Inventaris

| Kategori | Tersedia | Implementasi |
| --- | ---: | --- |
| Bangunan | 20 | Denah modular dengan fondasi, dinding berongga untuk pintu dan jendela, interior berperabot, dan lantai sesuai tipe bangunan |
| Lingkungan | 10 | Lokasi modular dengan batas, permukaan berpijak dan anchor kamera |
| Jalan | 20 | Mesh jalan, marka, trotoar, penyeberangan, persimpangan, dan segmen jembatan |
| Langit | 10 | Palette langit, kabut dan geometri langit sesuai preset |
| Vegetasi | 20 | Mesh batang, tajuk, daun, semak, dan bunga |
| Kendaraan | 10 | Mesh kendaraan dengan bodi, kaca, roda, dan detail luar |
| Properti eksterior | 25 | Mesh perlengkapan jalan, taman, dan fasilitas publik |
| Properti interior | 35 | Mesh furnitur, perlengkapan, dan properti kecil |
| Pencahayaan | 14 | Konfigurasi pencahayaan yang diterapkan pada renderer produksi |
| **Total** | **164** | **140 entri berbasis geometri dan 24 preset visual** |

Sebanyak 13 properti memakai kembali definisi sebelum P2.5B, termasuk jalan lurus, trotoar, pohon, kendaraan kompak, serta furnitur. Enam template lingkungan memakai resep Smart World Builder P2.5A sebagai fondasi. Katalog mencatat ID, kategori, lokasi thumbnail, dimensi sentimeter jika berlaku, material, dan referensi implementasi. [Katalog permanen](../../public/assets/world/p2.5b/catalog.json)

## Penggunaan di aplikasi

Buka **Storyboard → Lokasi & Properti → Permanent Environment & 3D Asset Library**. Pilih kategori atau cari berdasarkan nama atau ID. Bangunan dan lingkungan membuat lokasi tersendiri yang langsung terhubung ke adegan. Memilih template yang sama lagi membuat instans dengan ID terpisah. Ubah ukuran, posisi, dan rotasi komponen melalui alat modul. Properti mendukung penempatan otomatis, duplikasi, posisi, ukuran, rotasi, dan Snap. Preset langit dan pencahayaan diterapkan pada lokasi aktif. Pilih anchor kamera dan hitung jalur pemeran melalui panel modul. Permukaan lantai dalam dipisahkan sedikit dari permukaan tanah dan fondasi untuk mencegah material rumput menimpa lantai dalam render.

Geometri aset tersimpan melalui definisi parametrik berversi di `src/studio`. Bangunan memakai mesh modul termasuk panel kaca, pilar, dan bukaan yang benar-benar dapat dilewati sesuai denah. Material arsitektur memakai tekstur prosedural bersama dan pengelompokan mesh instanced milik Smart World Builder. Panel memuat thumbnail PNG secara bertahap dalam halaman berisi maksimal 12 entri. Renderer produksi tetap memakai profil kualitas yang sama. Kibo dan Lumi direferensikan melalui ID karakter permanen pada storyboard uji.

## Bukti dari renderer produksi

Enam gambar vertikal 1080 × 1920 diambil dari sesi render ekspor aplikasi di Chromium dengan SwiftShader. Kamera dan penempatan karakter didokumentasikan di storyboard uji. Thumbnail katalog menampilkan skema geometri untuk menghindari render produksi per aset.

| Bukti | File |
| --- | --- |
| Rumah modern | [modern-house.webp](modern-house.webp) |
| Sekolah | [school.webp](school.webp) |
| Rumah sakit | [hospital.webp](hospital.webp) |
| Interior ruang pasien | [patient-room.webp](patient-room.webp) |
| Jalan perkotaan | [city.webp](city.webp) |
| Hutan | [woodland.webp](woodland.webp) |
| Seluruh shot | [contact-sheet.webp](contact-sheet.webp) |

Sumber uji tersedia dalam [storyboard-review.json](storyboard-review.json). Rincian kamera, pemeran, waktu render dan peringatan aplikasi tersedia dalam [render-results.json](render-results.json). Waktu render SwiftShader menggambarkan lingkungan pengujian saja.

## Validasi

- `npm run lint` dan `npm run build` lulus. Server produksi mengirim 633 berkas statis identik dengan hasil build, termasuk JS/CSS, dan melayani 57 URL dari registri aset.
- Chromium pada viewport ponsel menguji pemilihan bangunan, pencarian properti, pemuatan thumbnail, penambahan properti, dan penerapan preset langit tanpa galat JavaScript. [Hasil uji UI](ui-check.json)
- `node --import tsx tests/world-library.mjs` memeriksa 164 entri, berkas PNG, pembangunan mesh 110 properti, registrasi, batas modul, instans yang independen, grounding serta snap dan overlap, rute masuk di tiga bangunan, dan proyeksi pemeran pada enam shot. [Hasil validasi katalog](catalog-check.json)
- Regresi mencakup karakter dan aset permanen, visual cinematic, NPC Faces, stabilitas, Clothing Library V2, 13 Full Outfit dan 45 komponen pakaian, Smart NPC, dan Smart World. Hash bukti visual lama diverifikasi terhadap `docs/visual-sha256.txt`.

## Reproduksi bukti

Setelah production build, jalankan aplikasi dengan `PORT=3126 npm start`. Di terminal terpisah jalankan:

```sh
node --import tsx tests/world-library-fixture.mjs
node_modules/.bin/esbuild tests/world-library-render.ts --bundle --platform=browser --outfile=/tmp/p25b-render.js
python tests/world-library-capture.py
python tests/world-library-ui.py
```

Untuk mengulang validasi arsitektur dan satu contact sheet 360° dengan server yang sama:

```sh
node --import tsx tests/world-library-360.mjs
node_modules/.bin/esbuild tests/world-library-render-360.ts --bundle --platform=browser --outfile=/tmp/p25b-360-render.js
python tests/world-library-capture-360.py
```

Skrip browser memakai Chromium di `/usr/bin/chromium`, Playwright Python, dan Pillow. `WORLD_ORIGIN` memungkinkan penggunaan port berbeda.

## Batas validasi

Bukti visual awal mencakup enam shot. Contact sheet 360° di atas mencatat revisi arsitektur terbaru. Fasad memakai detail modular berulang dan material prosedural. Beberapa lokasi masih membutuhkan properti tambahan dan penyusunan cahaya per shot untuk mendekati kepadatan visual referensi. Pengujian visual per aset dan animasi karakter menaiki setiap tangga belum dilakukan. Rute tangga diverifikasi secara otomatis. Animasi mengemudi dan interior kabin kendaraan berada di luar validasi ini. Pengeditan bangunan dilakukan per modul dan instans template. Collider mengandalkan pendekatan kotak dan permukaan berpijak yang disediakan Smart World Builder. Uji ini tidak mengukur FPS, panas, atau penggunaan GPU pada iPhone fisik. Ekspor menggunakan tahap render produksi Full HD untuk gambar bukti. Encoding video penuh berada di luar pengujian ini.
