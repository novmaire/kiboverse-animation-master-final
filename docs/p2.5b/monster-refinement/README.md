# P2.5B Final Monster Refinement & Creature Scale

Basis revisi adalah commit **e5dd52d4e37076f3c8717149c0d0be35525e400a**. Backup GitHub tersedia pada **backup/p2.5b-monster-refinement**. Katalog tetap berisi 267 entri dengan ID monster yang sama. Hanya 10 baris katalog monster dan 10 thumbnail monster yang berubah. Desain hewan, profil Kibo dan Lumi, 40 motion manusia, serta entri lingkungan, cuaca, VFX, dan 215 aset lama dipertahankan.

## Hasil renderer produksi

- [Pencahayaan siang netral](neutral-sheet.webp) dan [data render](neutral-renders.json) untuk semua 10 monster.
- [Pencahayaan cinematic gelap](cinematic-sheet.webp) dan [data render](cinematic-renders.json) untuk semua 10 monster.
- [Perbandingan ukuran dengan Kibo](scale-sheet.webp) dan [data render](scale-renders.json) untuk Mini, Normal, Besar, dan Raksasa pada kucing belang dan makhluk bayangan.

Slime memiliki rongga rahang, taring dan tentakel. Makhluk bayangan memakai siluet tinggi ramping dan lengan panjang. Cyclops dan golem memakai struktur bahu berat dengan wajah dan material berbeda. Hantu menggunakan rongga mata dan kain bergerigi yang memudar. Mimic memiliki peti berlapis, engsel, dua baris taring, lidah, serta kondisi menyamar dan terungkap. Alien memiliki siluet ramping, mata hitam, dan tulang rusuk bergaya stylized. Laba-laba memiliki delapan kaki bersendi, mata merah, dan taring. Tanaman pemangsa memakai rahang berengsel, duri, sulur, dan akar. Mata melayang mempunyai iris tajam, pembuluh, dan sulur belakang.

## Ukuran dan kompatibilitas produksi

Buka **Storyboard → Lokasi & Properti → Makhluk, cuaca & VFX → Ukuran makhluk** untuk mengubah ukuran satu pemeran. Gunakan nilai dalam sentimeter, skala seragam, pengunci proporsi, skala XYZ, atau preset Mini (0,25×), Normal (1×), Besar (2,5×), dan Raksasa (12×). **Reset ukuran asli** mengembalikan dimensi netral. **Pratinjau ukuran** menampilkan perubahan seketika dengan garis pembanding 170 cm. Pemutar dan renderer produksi menggunakan skala yang sama.

Dimensi awal dihitung dari geometri nyata pada pose netral. Kotak pembatas kamera menggunakan pose aktual. Collider pergerakan mengikuti orientasi dan dimensi dasar XYZ. Posisi kepala, mata, anggota tubuh, dan attachment berasal dari rig yang telah diskalakan. Root motion menggunakan panjang relatif model. Kontak tanah menggunakan koreksi tapak dan IK artikulasi pada permukaan bertingkat, dengan koreksi vertikal akar bila kaki kurang menjangkau. Monster dapat bereaksi pada halangan ketika shot tidak menetapkan ekspresi eksplisit.

Storyboard JSON dapat menyimpan ukuran dalam **creature**. **dimensionsCm** menggunakan sumbu x untuk lebar, y untuk tinggi, dan z untuk kedalaman. Jika **proportionsLocked** aktif, nilai tinggi yang dimasukkan juga mengikuti rasio model. Untuk dua instans dari entri pemeran yang sama, simpan entri **instanceSizes** dengan kunci **actorId** yang digunakan pada shot. JSON dan ZIP menyimpan ukuran tersebut. Interpolasi XYZ sudah tersedia untuk integrasi timeline berikutnya.

```json
{
  "castId": "bayangan",
  "name": "Makhluk bayangan",
  "kind": "npc",
  "creature": {
    "assetId": "shadow-being",
    "dimensionsCm": { "y": 2000 },
    "proportionsLocked": true,
    "instanceSizes": { "bayangan-mini": { "scale": 0.25 } }
  }
}
```

## Validasi dan batasan

- [Uji otomatis](validation-results.json) mencakup 10 monster, 120 orientasi, ukuran 30 spesies, dua instans berbeda dari satu aset, ukuran kustom hingga 20 m, clamp dimensi, IK, collision, root motion, attachment, kontinuitas, tracking kamera, serta storyboard JSON, episode JSON, dan ZIP.
- [Uji UI](ui-results.json) dilakukan di Chromium dengan viewport 430 × 900. Pengujian mencakup ukuran 20 m, perubahan lebar independen, perbedaan piksel pratinjau, dan pembukaan Pemutar.
- TypeScript, build produksi, dan regresi pustaka KIBOVERSE diuji bersama checksum [aset dan bukti](../asset-sha256.txt). Gambar lama tetap menjadi arsip tahap sebelumnya.
- Setiap sumbu dibatasi pada 0,5–20.000 cm untuk menjaga perhitungan tetap terhingga. Collider memakai volume berorientasi yang konservatif. IK memakai koreksi tapak dengan batas sudut. Permukaan kompleks atau ukuran ekstrem tetap membutuhkan penempatan dan komposisi shot yang sesuai.
- Safari dan iPhone fisik belum diuji. Kontrol keyframe perubahan ukuran belum diaktifkan dalam timeline. Implementasi P2.5C belum dimulai.
