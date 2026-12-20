# P2.5B Extension — Final Asset Collection

Commit dasar adalah `73d10b40db84bec6c654798b18c1479755810f26`. Checkpoint tersedia pada branch `backup/p2.5b-extension-before`.

## Audit dan inventaris

Katalog awal berisi 164 entri. Audit menemukan pagar kayu modular `prop_fence_segment` sudah tersedia di World Builder. Koleksi menampilkan aset itu melalui ID katalog `wood-fence` dan memakai definisi geometri lama. Payung teras lama tetap dipakai sebagai furnitur outdoor. Payung genggam memakai ukuran, engsel dan titik genggam berbeda. Wastafel lama merupakan konter dapur. Wastafel kamar mandi memakai pedestal dan mangkuk porselen. Jembatan jalan lama dipertahankan, dan modul jembatan kayu memiliki permukaan pijak serta pegangan pejalan kaki.

Katalog bertambah 51 entri, terdiri dari 50 aset baru dan satu registrasi ulang. Sepuluh lingkungan, delapan kawasan fasilitas, Smart NPC, dunia yang sudah disimpan, serta profil dan aset permanen Kibo/Lumi tetap tersedia.

| Kategori | Awal | Kini |
| --- | ---: | ---: |
| Bangunan | 20 | 28 |
| Lingkungan | 10 | 10 |
| Komponen jalan | 20 | 20 |
| Langit | 10 | 10 |
| Vegetasi | 20 | 20 |
| Kendaraan | 10 | 18 |
| Properti eksterior | 25 | 25 |
| Properti interior | 35 | 45 |
| Properti cerita | 0 | 15 |
| Komponen lingkungan | 0 | 10 |
| Pencahayaan | 14 | 14 |
| **Total** | **164** | **215** |

[Katalog permanen lengkap](../../../public/assets/world/p2.5b/catalog.json)

## Koleksi tambahan dan bukti visual

Kelima contact sheet memakai renderer produksi aplikasi dengan frame 560 × 420. PNG katalog dihasilkan dari frame yang sama. Render dan thumbnail untuk 164 entri sebelumnya dipertahankan.

| Kelompok | Aset | Bukti |
| --- | --- | --- |
| Bangunan | Pencakar langit, rumah pedesaan, pasar tradisional, stasiun, terminal bus, SPBU, bandara, bioskop | [Contact sheet](building-sheet.webp) |
| Kendaraan | Sepeda motor, sepeda, pikap, kereta, pesawat, helikopter, perahu motor, kapal penumpang | [Contact sheet](vehicle-sheet.webp) |
| Interior | Toilet, shower, wastafel kamar mandi, cermin, tempat tidur double, mesin cuci, kasir, lift, eskalator, pintu otomatis | [Contact sheet](interior-sheet.webp) |
| Properti cerita | Smartphone, laptop, tas sekolah, koper, dompet, uang, piring, sendok, botol, makanan, remote, stik game, kardus, payung genggam, kunci | [Contact sheet](story-sheet.webp) |
| Komponen lingkungan | Bebatuan, tebing, bukit, sawah, pagar kayu, tiang listrik, kabel, reklame, jembatan kayu, pagar pembatas jalan | [Contact sheet](environment-component-sheet.webp) |

## Penggunaan di World Builder

- Pilih aset pada **Storyboard → Lokasi & Properti → Permanent Environment & 3D Asset Library**. Setiap bangunan membuka denah modular dengan ruang, collider dan anchor kamera. Pencakar langit menerima 6–16 lantai, tinggi tiap lantai 305–420 cm, dan fasad kaca, batu atau perunggu dari satu definisi parametrik.
- Properti mendukung posisi XYZ, rotasi dan dimensi sentimeter, snapping, duplikasi, serta penyimpanan lintas episode melalui format world yang sudah ada. Jembatan kayu memberi permukaan pijak otomatis, dan daun pintu otomatis membuka jalur collision ketika bergeser.
- Panel **Interaksi, warna, dan mekanisme** menampilkan varian, warna dan kendali yang tersedia. Makanan memiliki preset burger, pizza dan nasi. Bebatuan memiliki bentuk bulat, pipih dan runcing. Kendali seperti pintu, lift, eskalator, engsel laptop, roda dan rotor dapat dipratinjau dan dijadwalkan pada shot.
- Untuk pemeran yang memiliki penempatan di shot, properti genggam menawarkan cue **Ambil**, **Letakkan**, dan **Serahkan**. Tas sekolah memiliki titik tangan, punggung dan bahu. Kendaraan menerbitkan anchor masuk, keluar dan kursi. Target kursi R15 membedakan posisi pengemudi dan penumpang.
- Komponen bangunan berulang memakai instancing yang sudah ada. Objek komposit memakai tekstur prosedural bersama dan material yang dibagi antarkomponen sejenis. Thumbnail dimuat bertahap dari katalog.

## Verifikasi

- Uji otomatis memeriksa 215 ID unik, 51 thumbnail, volume mesh 43 objek, dimensi, pivot, jendela dan ketebalan dinding di empat sisi bangunan, akses depan dan belakang, serta variasi menara 6 dan 16 lantai.
- Uji runtime memeriksa snap, permukaan pijak jembatan, collision pintu geser, kepemilikan saat serah terima, interpolasi engsel, dan posisi kursi pengemudi serta penumpang menggunakan rig permanen. [Hasil validasi](validation.json)
- Regresi mencakup aset permanen, Character Library, pakaian, visual cinematic, Smart NPC, Smart World Builder, serta 20 bangunan 360° sebelumnya.
- Smoke test Chromium dengan viewport ponsel memeriksa pencarian, pilihan menara, thumbnail, penempatan laptop, pengaturan engsel, dan pembuatan cue dari UI. [Hasil pengujian UI](ui-results.json)

## Batasan

Bukti visual memakai satu sudut per aset, termasuk tampilan potongan kabin pesawat. Kontrol kendaraan, pose duduk dan titik masuk sudah tersedia. Simulasi berkendara, boarding sinkron, gerakan lift yang membawa pemeran, dan fisika kendaraan tetap berada di luar tahap ini. Cermin memakai material logam reflektif pada pencahayaan yang tersedia. Pengujian belum mencakup Safari pada iPhone fisik atau performa adegan yang menampilkan seluruh koleksi sekaligus.

## Reproduksi bukti

Gunakan server produksi lokal pada port 3126, lalu jalankan:

```sh
node --import tsx tests/world-extension.mjs
node_modules/.bin/esbuild tests/world-extension-render.ts --bundle --platform=browser --outfile=/tmp/p25b-extension-render.js
python -u tests/world-extension-capture.py
python -u tests/world-extension-ui.py
```

Skrip bukti memakai Chromium, Playwright Python dan Pillow. `WORLD_ORIGIN` memilih alamat server lokal yang berbeda.
