# P1.3 | Perbandingan render 9:16

Kiri adalah f9caf45. Kanan adalah P1.3. Kedua versi memakai GLB rig katalog,
lokasi parametrik 600 × 300 × 660 cm, kamera (32, 135, 328) cm, target
(0, 96, 0) cm dan FOV vertikal 43°. Tidak ada koreksi warna setelah render.

| Acuan | P1.3 |
|---|---|
| ![Kibo interior](interior-before.png) | ![Kibo interior](interior-after.png) |
| ![Lumi eksterior](exterior-before.png) | ![Lumi eksterior](exterior-after.png) |

Frame PNG 540 × 960 dari Chromium SwiftShader menggunakan rig pencahayaan
produksi, worldBuilder dan bayangan kontak karakter. Untuk perbandingan
terkontrol, kedua versi menggunakan MSAA, DPR 1 dan profil bayangan GPU
2048, bukan pilihan otomatis untuk software GL. Interior memakai meja,
kursi, buku dan cangkir. Eksterior memakai dua pohon, pagar dan lampu.
Kamera tetap untuk mengisolasi efek material dan pencahayaan. Pengujian
kamera otomatis terpisah melalui `node --import tsx tests/cinematic.mjs`.
Ini bukan hasil enkode MP4 atau tolok ukur perangkat iOS.
