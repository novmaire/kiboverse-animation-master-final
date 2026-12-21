# P2.5C.3 · Catatan verifikasi produksi

Implementasi berangkat dari `9d522796428796f6fca914bdfaec1f09ce7eb0ab`. Branch `backup/p2.5c3-production` menyimpan commit dasar. Jalur produksi memakai scene, kamera dan evaluator timeline KIBOVERSE bersama Audio Studio, compositor subtitle dan encoder MP4 yang diperluas.

## Demo produksi 17 detik

Tiga shot menampilkan Kibo dan Lumi di ruang belajar. Shot pembuka memperlihatkan Kibo mendekati meja, shot kedua memperlihatkan serah terima ponsel, dan shot penutup memperlihatkan reaksi kedua karakter. Video mencampur VO Bahasa Indonesia, BGM, SFX dan ambience, dengan subtitle per grapheme yang tercetak pada gambar.

- File berisi 510 frame, H.264 High yuv420p 1080 × 1920 pada 30 fps, dan AAC-LC stereo 48 kHz. Durasi video dan audio masing-masing 17,000 detik. Decode menemukan nol frame hitam tak terencana. Peak audio berada di −2,92 dBFS dengan nol sampel clipping.
- Korelasi dengan WAV sumber mendeteksi masing-masing VO narator, Kibo dan Lumi pada +6 ms dari posisi yang direncanakan. Korelasi masing-masing 0,996, 0,997 dan 0,984.
- Demo bergerak memakai fallback SwiftShader dengan raster 3D 540 × 960, kemudian dikompositkan dan dienkode pada 1080 × 1920. Contact sheet berasal dari frame file MP4 yang sama. Pada dua shot interaksi, sebagian lengan sesekali menyentuh atau melewati sisi frame vertikal.

[MP4 demo](./demo.mp4) · [Contact sheet](./demo-frames.jpg) · [Hasil pemeriksaan independen](./demo-verification.json) · [Metadata ekspor](./demo-export.json) · [Storyboard contoh](./storyboard-produksi.json)

## Ekspor 120 detik

Pengujian memakai satu shot indoor dengan kamera tetap. Raster 3D dan keluaran menggunakan 1080 × 1920. File berisi VO bahasa Indonesia di tiga titik, BGM, SFX, ambience dan subtitle burn-in. FFprobe memverifikasi H.264 yuv420p, 30 fps, AAC-LC stereo 48 kHz, serta durasi audio dan video masing-masing 120,000 detik. Decode independen memeriksa semua 3.600 frame dan menemukan nol frame hitam yang tidak direncanakan.

| Titik | Posisi VO dari korelasi rekaman | Frame pertama subtitle | Subtitle relatif terhadap VO | Korelasi bagian akhir VO |
|---|---:|---:|---:|---:|
| Awal | 0,526 s | 0,533 s | +7,33 ms | 0,995 |
| Tengah | 59,576 s | 59,600 s | +24,00 ms | 0,994 |
| Akhir | 114,576 s | 114,600 s | +24,00 ms | 0,993 |

Selisih perubahan awal ke akhir 16,67 ms. Pengukuran menggunakan korelasi WAV sumber terhadap AAC yang sudah didekode, lalu mendeteksi piksel subtitle pada frame keluaran. Bagian akhir ketiga klip VO masih cocok dengan WAV sumber. Ketiga subtitle sudah hilang pada frame pertama sesudah akhir cue, termasuk pada 119,967 detik. Nilai ini mengukur cue yang diuji pada raster 30 fps.

[MP4 120 detik](./long.mp4) · [Hasil pemeriksaan independen](./long-verification.json) · [Metadata ekspor](./long-export.json) · [Storyboard uji](./storyboard-120-detik.json)

## Impor melalui antarmuka

Chromium Linux dengan viewport 430 × 900 mengimpor storyboard contoh, melewati preflight dan menampilkan Kibo serta Lumi dengan canvas produksi. Tiga WAV masuk melalui kontrol **Audio Studio → VO & Cast**. Pengujian seek pada 1,18, 7,24, 12,20, dan kembali ke 1,18 detik memuat ketiga shot. Kamera dan subtitle cocok ketika kembali ke posisi pertama. Browser mencatat nol `pageerror`.

Kamera pembuka semula ditarik otomatis masuk dari luar dinding. Fixture akhir menyimpan posisi aman tersebut secara eksplisit. Perbandingan evaluator pada semua 135 frame shot pembuka memastikan posisi dan target kamera identik dengan keluaran sebelum koreksi fixture. Preflight akhir menemukan 3 kamera siap dan 0 kamera terhalang. Pemeriksaan kontak pada 5,31, 7,56, dan 7,65 detik mencocokkan anchor ponsel dan telapak pemilik dalam batas 1 cm, termasuk perpindahan dari Kibo ke Lumi.

Round-trip ZIP di Chromium memulihkan 6 berkas audio lokal. Ketiga VO dapat dibaca dari penyimpanan proyek hasil impor. Seluruh 11 entri jadwal audio, mode subtitle dan timing cue bertahan setelah penggantian ID proyek. AudioContext aktif melalui input pengguna. Pengujian controller preview mengukur tiga sumber suara aktif dan peak stereo di atas nol pada empat posisi, termasuk seek balik. Pause melepas sumber aktif dan mengosongkan clock audio.

[Bukti pengujian browser](./chromium-ui.json) · [Bukti round-trip ZIP](./chromium-zip.json) · [Script pengujian UI](../../tests/final-production-ui.py)

## Katalog dan regresi

- 80 WAV katalog aktual diperiksa berdasarkan checksum, ID dan keberadaan berkas. Koleksi terdiri dari 13 BGM, 52 SFX dan 15 ambience dengan lisensi CC0 1.0. Tiga WAV pengujian Bahasa Indonesia dibuat secara lokal dengan eSpeak NG dan disimpan bersama contoh storyboard.
- Suite `final-production` menguji grouping dua grapheme, emoji dan tanda gabung, referensi audio permanen, penjadwalan VO, isolasi mulut pembicara, durasi dan penempatan SFX deterministik.
- Regresi meliputi `permanent-assets`, `cinematic`, `npc-faces`, `stability-performance`, `clothing-library-v2`, `adult-male-p221`, `smart-npc`, `smart-world`, `world-library`, `world-library-360`, `world-production`, `world-extension`, `creature-fantasy`, `monster-refinement`, `smart-storyboard`, dan `cinematic-system`.
- Pemeriksaan checksum aset dan bukti P2.5C.1/P2.5C.2 berjalan terhadap file asli. Diff terhadap katalog visual, profil permanen dan daftar motion manusia kosong.

[Manifest WAV](../../public/assets/audio/catalog.json) · [Lisensi](../../public/assets/audio/LICENSE.md) · [Uji regresi P2.5C.3](../../tests/final-production.mjs)

## Batas verifikasi

VO otomatis menggunakan envelope dan durasi media, dengan status estimasi serta koreksi manual. Lip-sync memakai amplitudo per pembicara. Forced alignment fonetik dan viseme aktual belum tersedia. Pengujian browser dan ekspor berjalan pada Chromium Linux dengan SwiftShader dan FFmpeg server. Bukti ekspor dijalankan lewat runner produksi yang memuat compositor yang sama dengan Pemutar. Runner saat perekaman bukti belum memuat stylesheet font aplikasi sehingga teks memakai fallback browser. Safari iPhone fisik, codec/decoder di iOS dan ekspor melebihi 120 detik belum diperiksa. Estimasi buffer preflight mencakup raster, PCM/WAV dan jalur mux; jumlah geometri, tekstur, data aset dan GPU memengaruhi kebutuhan total. Preflight kamera mengevaluasi sampel shot.

[Master Storyboard produksi](../MASTER-STORYBOARD.md) · [Katalog mesin](./production-catalog.json) · [Implementasi kontrak P2.5C.3](./README.md)
