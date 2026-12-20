# P2.5B Final Creature, Weather & Fantasy

Basis pengembangan `12202efee5a8d34fd2781bdffeea69ee7854079c`. Checkpoint pemulihan `backup/p2.5b-creatures-before`. Katalog memuat **267 entri**, terdiri dari 215 entri lama dan 52 entri tambahan. Perbandingan seluruh 215 baris metadata dengan commit dasar identik. File karakter permanen Kibo dan Lumi serta Motion Library manusia juga identik dengan commit dasar.

| Koleksi | Jumlah | Implementasi | Render aktual |
| --- | ---: | --- | --- |
| Hewan | 20 | Tiga kucing, tiga anjing, tiga burung, ayam, bebek, kelinci, tikus, sapi, kambing, kuda, kupu-kupu, katak, koi, dan manfish. Rig anatomis dan pengaturan gerak, ekspresi, warna, skala, dan posisi. | [Contact sheet](animal-sheet.webp) · [Sampel](animal-renders.json) |
| Monster dan anomali | 10 | Slime, makhluk bayangan, cyclops, hantu, mimic, alien, golem, laba-laba, tanaman hidup, dan mata melayang. Rig bersegmen sesuai bentuk, misalnya delapan kaki laba-laba dan tutup berengsel pada mimic. | [Contact sheet](monster-sheet.webp) · [Sampel](monster-renders.json) |
| Lingkungan khusus | 6 | Gurun, kawasan bersalju, gua kristal, dunia bawah tanah, luar angkasa, dan dunia anomali. Masing-masing memiliki penataan modul, geometry, rute, dan dua anchor kamera. | [Contact sheet](special-environment-sheet.webp) · [Sampel](special-environment-renders.json) |
| Cuaca | 6 | Hujan, salju, petir, angin, kabut, dan badai. Streak dan partikel, volume kabut, serta pencahayaan petir dievaluasi dari waktu timeline. | [Contact sheet](weather-sheet.webp) · [Sampel](weather-renders.json) |
| VFX | 10 | Api, asap, debu, percikan air, ledakan stylized, portal, teleportasi, aura, kilatan, dan partikel sihir. Cue dapat ditempatkan di dunia atau mengikuti posisi dan orientasi pemeran/properti. | [Contact sheet](vfx-sheet.webp) · [Sampel](vfx-renders.json) |

[Demonstrasi animasi](demonstration.gif) berdurasi 3,36 detik. GIF memuat 24 frame yang diambil dari renderer produksi WebGL. Kucing berjalan, burung nuri terbang, slime melompat, hujan turun, portal aktif, dan partikel sihir mengikuti kucing. [Data 24 frame](demo-renders.json)

## Penggunaan

1. Buka **Storyboard → Lokasi & Properti → Permanent Environment & 3D Asset Library**. Tambahkan lokasi khusus atau pilih lokasi episode yang sudah ada.
2. Pilih kategori **Hewan** atau **Monster & Anomali**. Menekan aset membuat pemeran tersendiri dan menambahkannya ke shot yang dipilih. Gunakan ID pemeran yang sama saat merujuknya dari shot lain.
3. Pilih **Cuaca dinamis** atau **Efek visual 3D** untuk menambah cue. Di **Makhluk, cuaca & VFX**, atur gerak, ekspresi, warna, posisi, dan skala makhluk. Untuk cue, sesuaikan waktu, intensitas, laju, arah, kepadatan, ukuran, dan attachment.
4. Buka **Pemutar** melalui timecode pada kartu shot. Parameter disimpan dalam data episode dan ikut saat ekspor/impor JSON atau ZIP.

## Sumber permanen dan verifikasi

- Katalog dan thumbnail publik tersedia di [Permanent World Library](../../../public/assets/world/p2.5b). Semua thumbnail tambahan berasal dari 52 frame renderer produksi yang dipakai untuk contact sheet.
- [Katalog makhluk](../../../src/studio/creatureCatalog.ts) dan [rig](../../../src/studio/creatureRig.ts) membentuk geometri 3D dari source, dengan geometri dasar bersama dan material yang dipakai ulang di setiap rig. Data makhluk tersimpan bersama pemeran episode. Model dimuat ketika pemerannya aktif dalam shot.
- [Lingkungan](../../../src/studio/specialEnvironment.ts) menggunakan bagian dari template World Builder dan pemakaian ulang properti katalog. Pemeriksaan rute mencakup semua segmen dari satu rute utama untuk masing-masing preset.
- [Evaluator cue](../../../src/studio/fantasyCatalog.ts) dan [renderer cue](../../../src/studio/fantasyStage.ts) digunakan oleh Pemutar dan renderer ekspor. Posisi partikel dihitung dari waktu cue. Uji seek kembali membandingkan posisi, material, dan geometri partikel dengan sampel awal.
- [Hasil uji otomatis](validation-results.json) memuat jumlah mesh dan joint tiap rig, rute, cakupan cue, serta pengujian JSON, duplikasi episode, dan ZIP. Empat rig divalidasi sebagai perwakilan sebelum pengujian 30 rig.
- [Hasil uji UI](ui-results.json) mencatat penempatan perwakilan lima kategori dan perubahan parameter pada Chromium berukuran ponsel. Renderer merekam 52 still 480 × 360, tanpa kamera terkoreksi atau peringatan framing pada fixture ini.
- Lulus TypeScript, production build, serta regresi Permanent Assets, Cinematic, NPC Faces, Stability Performance, Clothing Library V2, Adult Male P2.2.1, Smart NPC, Smart World, World Library, World Library 360°, World Production, dan World Extension.
- [Checksum](../asset-sha256.txt) meliputi 328 berkas. Skrip pengujian utama adalah `node --import tsx tests/creature-fantasy.mjs`. UI dipanggil dengan `WORLD_ORIGIN=http://127.0.0.1:3127 python tests/creature-fantasy-ui.py` setelah server produksi berjalan.

## Batasan

- Pose dan gerak makhluk bersifat dasar. Variasi kompleks, animasi kontak per tulang, serta lip-sync khusus makhluk berada di luar tahap ini.
- Cuaca dan VFX memakai anggaran render maksimal 12 cue aktif dan 260 partikel per cue. Durasi disimpan per cue, relatif ke shot atau waktu episode. Cuaca dan efek bersifat visual. Angin belum melakukan simulasi fisik terhadap objek.
- Pengujian browser menggunakan Chromium dengan viewport ponsel dan render perangkat lunak; performa perangkat iPhone fisik dan Safari belum diukur. Keberhasilan render fixture tidak menetapkan FPS untuk produksi pada perangkat tertentu.
- Demonstrasi memakai GIF dari frame renderer aktual. Ekspor MP4 panjang, subtitle dengan kemunculan minimal dua huruf per tahap, Auto Expansion, dan fenomena fantasi lanjutan menunggu P2.5C.
