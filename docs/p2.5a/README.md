# P2.5A · Smart World Builder

World Builder memperluas Storyboard, preview, dan pipeline ekspor KIBOVERSE dengan data lingkungan dalam sentimeter. Lokasi dan modul disimpan di `episode.world`. Episode dapat memuat beberapa lokasi, dan tiap adegan memilih lokasinya sendiri.

## Mulai dari Storyboard

1. Buka **Daftar Adegan / Shot → Lokasi & Properti → Smart World Builder**.
2. Pilih jenis lingkungan dan preset pencahayaan, lalu klik **Bangun lokasi**. Lokasi langsung terhubung ke adegan yang sedang diedit.
3. Gunakan denah untuk melihat dinding, kaca, dan jalur. Di **Modul, kamera, dan rute**, tambahkan komponen, atur ukuran dan posisi, atau pasang anchor kamera ke shot. Dengan pemeran yang sudah punya posisi awal, masukkan tujuan XYZ dan pilih **Hitung rute**.
4. Tambahkan properti pada lantai atau permukaan meja. Gunakan **Snap** untuk menguji dan merapikan posisi. Ubah transform manual jika komposisi mengharuskannya. Bukaan dinding dan collider tetap sama saat kamera mengambil jalan memutar.

## Ruang lingkup

- Sepuluh preset meliputi rumah, kota, pedesaan, pegunungan, hutan, tepi perairan, pulau di atas awan, bawah tanah, bawah laut, dan fantasi. Aturan lokasi mendukung jarak melayang yang dapat diedit, rentang kabut, dan tepi permukaan dunia hingga. Pencahayaan memakai jalur P1.3 dengan preset pagi, siang, sore, malam, indoor, dan fantasi.
- Bangunan tersusun dari modul reuse. Bukaan pintu dan jendela dipotong pada geometri dinding, lalu diisi bingkai dan kaca. Rumah memakai fondasi, dua lantai, ruang tamu, kamar, balkon, tangga, pilar, detail fasad, dan pintu berengsel dari koleksi lama. Jalan memakai delapan bangunan modular, marka, trotoar, pohon, dan lampu jalan. Pulau merakit platform yang bisa dipijak, batu penopang, gerbang, serta lapisan awan.
- Penempatan berbasis grid mengecek ukuran, permukaan, jalur yang dipesan, dan overlap OBB. Rute waypoint melewati bukaan dan tangga pada fixture. Editor memberi kontrol XYZ, rotasi, ukuran, dan snap. Preview dan ekspor memakai graf lokasi yang sama, dengan geometri hanya dibuat untuk lokasi aktif dan modul buram berulang memakai instancing.
- Pemulihan penyimpanan menggabungkan episode yang sudah diedit ketika data awal masih dimuat. Profil permanen, aset rambut, konfigurasi rig, dan skala Kibo serta Lumi tetap memakai sumber yang sama.

## Bukti dari pipeline ekspor

| Shot | Render WebP 1080 × 1920 |
|---|---|
| Fasad rumah · establishing | [Fasad](house-exterior.webp) |
| Ruang tamu · wide | [Ruang tamu](house-living.webp) |
| Kamar tidur · interior | [Kamar tidur](house-bedroom.webp) |
| Jalan kota · tracking | [Jalan kota](city-street.webp) |
| Pulau di atas awan · establishing | [Pulau](sky-establishing.webp) |
| Pemeran di pulau | [Kibo dan Lumi](sky-characters.webp) |

[Contact sheet](contact-sheet.webp) · [Storyboard uji siap impor](storyboard-review.json) · [Metadata render](render-results.json) · [Hasil uji fungsi](functional-results.json) · [Uji editor Storyboard di browser](ui-check.json)

Render pertama menemukan batu pulau yang naik melewati lantai dan framing kamar yang sempit. Koreksi geometri dan kamera memerlukan ulang hanya tiga shot; hasil awal tersimpan di [folder diagnosis](initial).

## Verifikasi dan batas

TypeScript, production build, dan regresi Smart NPC, wajah, pakaian, pencahayaan, stabilitas, serta checksum aset lama dijalankan. Uji fungsi menguji semua resep, round-trip JSON tiga lokasi, pijakan lantai dan balkon, bukaan, overlap, snapping, permukaan meja, rute yang mengitari dinding dan melewati tangga, hover, serta kamera yang menghindari penghalang. Uji UI Chromium membuat rumah dan pulau pada dua adegan, memverifikasi keduanya tersimpan bersama dan pilihan lokasi muncul pada adegan yang benar. Enam frame memakai dua karakter sumber dan pipeline ekspor, dengan tidak ada WebGL context loss atau aset karakter hilang pada fixture.

Render dilakukan di Chromium Linux dengan SwiftShader. Bukti berupa frame dari pipeline ekspor. Enkode MP4 penuh, Safari/iPhone fisik, dan FPS perangkat mobile belum diuji pada tahap ini. Rute memakai grid dan collider OBB; simulasi fluida, gravitasi benda bebas, navmesh 3D umum, pemodelan GLB baru, dan produksi katalog massal berada di luar prototipe ini.

Untuk mengulang pengujian, jalankan `node --import tsx tests/smart-world-fixture.mjs`, `node --import tsx tests/smart-world.mjs`, dan `npm run lint && npm run build`. Untuk tangkapan browser, jalankan server produksi pada port 3125, bundel `tests/smart-world-render.ts` ke `/tmp/p25a-render.js` dengan esbuild, lalu jalankan `python tests/smart-world-capture.py`. Atur `WORLD_FRAMES` untuk memperbarui shot tertentu.
