# P2.5B — Ready-to-Use 3D World

Dasar pengerjaan adalah `03561ae191c46caaa60782b5a969df18ca5e0656`. Checkpoint tersimpan pada branch `backup/p2.5b-completion-before`.

## Hasil audit

| Sebelumnya | Penyelesaian |
| --- | --- |
| Katalog sudah memuat 164 entri, model bangunan 360°, serta sistem penempatan dan renderer produksi | Identitas katalog dan struktur bangunan dipertahankan. Denah baru memakai kembali geometri, bahan, dan properti yang telah tersedia |
| Preset lingkungan masih berupa konfigurasi awal dengan jumlah blok dan properti terbatas | Sepuluh lingkungan memiliki susunan lokasi lengkap dengan jalan atau setapak, lapisan pemandangan, fasilitas, karakter material, dan kamera |
| Bangunan fasilitas tersedia sebagai lokasi satuan | Delapan kawasan menggabungkan bangunan utama dan pendamping, halaman, parkir, penyeberangan, lampu, dan jalur masuk |
| Interior memakai furnitur umum dan beberapa susunan tumpang tindih | Ruang tidur, ruang tamu, dapur, kelas, kantor, ruang pasien, lobi, restoran, dan minimarket memakai furnitur yang sesuai fungsi |
| Kendaraan memakai kabin padat dan bagian roda statis | Sepuluh kendaraan memiliki panel kabin, kursi, kemudi, roda terpisah, dan anchor masuk, keluar serta duduk. Mode potongan kabin memudahkan peninjauan |
| Denah lokasi belum menyimpan rute pejalan kaki dan kendaraan sebagai data yang dapat dipakai ulang | Kedua jenis rute tampil pada denah. Rute pejalan kaki dapat diterapkan pada pemeran melalui editor shot. Kepadatan kendaraan dan NPC diatur di panel lokasi |

Profil, rig, penampilan, dan aset permanen Kibo/Lumi dipertahankan. Render lama serta bukti geometri 360° sebelumnya tetap tersedia di folder induk. Susunan lokasi baru dibuat dari preset saat dipilih. Lokasi yang sudah tersimpan tetap memakai denah dari proyek masing-masing.

## Inventaris akhir

| Kategori katalog | Jumlah |
| --- | ---: |
| Bangunan 360° | 20 |
| Lingkungan | 10 |
| Komponen jalan | 20 |
| Preset langit | 10 |
| Vegetasi | 20 |
| Kendaraan | 10 |
| Properti eksterior | 25 |
| Properti interior | 35 |
| Preset pencahayaan | 14 |
| **Total** | **164** |

Delapan kawasan fasilitas adalah konfigurasi lokasi yang memakai entri katalog. [Katalog permanen](../../../public/assets/world/p2.5b/catalog.json)

## Penggunaan

- Di **Storyboard → Lokasi & Properti**, pilih lingkungan dari **Permanent Environment & 3D Asset Library**, atau pilih **Kawasan fasilitas** lalu **Tambah kawasan**.
- **Duplikat lokasi** membuat salinan denah, properti, rute, anchor, dan keadaan awal. Lokasi salinan dapat disunting tanpa mengubah sumber. Cue yang merujuk shot dikelola melalui storyboard masing-masing.
- Garis hijau pada denah menandai jalur pejalan kaki. Garis oranye putus-putus menandai jalur kendaraan. Pilih pemeran dan shot, lalu **Pakai rute lokasi** untuk menerapkan rute pejalan kaki setelah pemeriksaan collision.
- **Kepadatan kendaraan** mengatur jumlah kendaraan bawaan yang terlihat dan berkolisi pada adegan aktif. **NPC latar** mengambil NPC yang tersedia dalam cast episode dan menempatkannya pada titik jalur yang lolos pemeriksaan.
- **Kabin dan kontrol kendaraan** menyediakan mode potongan kabin, sudut kemudi, dan rotasi roda. Setiap kendaraan menyimpan transform dan anchor kabinnya sendiri.
- Scene dapat merujuk lokasi berbeda dalam satu episode. Modul dan objek dapat diedit dengan koordinat dalam sentimeter. Penempatan menggunakan aturan snap, grounding, dan collision Smart World Builder.

## Bukti visual

Contact sheet memakai frame 576 × 360 dari renderer aplikasi. Setiap panel koleksi menampilkan beberapa mesh sekaligus untuk menghemat render. Batch potret berisi enam frame 1080 × 1920.

| Contact sheet | Cakupan |
| --- | --- |
| [Lingkungan](environments-sheet.webp) | Seluruh 10 preset |
| [Bangunan](buildings-sheet.webp) | Seluruh 20 bangunan |
| [Interior](interiors-sheet.webp) | Sembilan fungsi ruang |
| [Kawasan](facilities-sheet.webp) | Delapan kawasan fasilitas |
| [Objek](objects-sheet.webp) | Komponen jalan, kendaraan, vegetasi serta properti interior dan eksterior |

[Perkotaan](urban.webp) · [Pedesaan](countryside.webp) · [Perumahan](housing.webp) · [Interior restoran](interior-restaurant.webp) · [Kabin kendaraan](vehicle-0.webp) · [Dunia di atas awan](cloud-world.webp)

## Validasi

- Pemeriksaan 164 entri dan seluruh rujukan geometri, 20 bangunan/40 lantai/20 jalur tangga, serta regresi Smart World, Smart NPC, karakter dan koleksi pakaian/aset permanen.
- Uji 18 lokasi dalam satu world, serialisasi dan pemuatan ulang, duplikasi independen, snap, rute dengan collision, dan struktur kabin seluruh 10 kendaraan. [Data pengujian](validation.json)
- Uji Chromium pada viewport ponsel memeriksa pemilihan kawasan, kepadatan kendaraan, salinan lokasi independen, dan pengaturan kabin/kemudi. [Data pengujian UI](ui-results.json)
- Enam render potret dan lima contact sheet diperiksa dari hasil produksi. Manifest checksum mencakup aset katalog, dokumentasi visual awal, dan batch revisi. Instalasi npm, TypeScript, dan production build dijalankan dari checkout kerja dan fresh clone.

## Batasan

Rute kendaraan dan bagian yang bisa digerakkan sudah tersedia. Pengemudian otomatis, kemacetan, boarding sinkron, dan animasi penuh kendaraan berada di luar tahap ini. NPC latar memakai cast yang sudah tersedia dalam episode. Pengujian perangkat memakai Chromium dan SwiftShader. Performa GPU serta Safari di iPhone fisik belum diukur. Susunan, tekstur prosedural, dan pencahayaan preset memberi titik awal untuk produksi, sementara kebutuhan blocking, detail interior tambahan, dan pengaturan cahaya dapat berbeda per adegan.

## Reproduksi

Setelah menyiapkan production build dan server lokal pada port 3126, jalankan:

```sh
node --import tsx tests/world-production.mjs
node_modules/.bin/esbuild tests/world-production-render.ts --bundle --platform=browser --outfile=/tmp/p25b-final-render.js
python tests/world-production-capture.py
python tests/world-production-ui.py
```

Skrip Chromium menggunakan Playwright dan Pillow. `WORLD_ORIGIN` memilih alamat server lokal yang berbeda, dan argumen skrip capture dapat membatasi pengambilan gambar ke satu kelompok.
