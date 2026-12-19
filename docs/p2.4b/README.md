# P2.4B · Permanent 3D Hair Collection

Koleksi berisi 20 GLB orisinal. Bukti lima sudut dihasilkan dari rig R15 KIBOVERSE dan pencahayaan produksi. Posisi kamera, focal length dan exposure konsisten. Tipe tubuh mengikuti kelompok aset.

| Kelompok | Model | Render |
|---|---|---|
| Laki-laki dewasa | HM01–HM06 | [Lima sudut](group-1.webp) |
| Perempuan dewasa | HF01–HF06 | [Lima sudut](group-2.webp) |
| Anak | HC01–HC04 | [Lima sudut](group-3.webp) |
| Lansia | HE01–HE04 | [Lima sudut](group-4.webp) |

- [Contact sheet 20 model](collection.webp)
- [12 preset warna pada satu GLB](colors.webp)
- [Sembilan bentuk kepala pada HF03 dalam pose R15](head-shapes.webp)
- Close-up pose [HM01](hm01-closeup.webp), [HF04](hf04-closeup.webp), [HF06](hf06-closeup.webp), [HC03](hc03-closeup.webp), [HE04](he04-closeup.webp)
- [Aset dan manifest dengan checksum](../../public/assets/hair/p2.4b)

## Pemakaian

Di **Karakter → Rambut → Koleksi Rambut 3D Permanen**, pilih kelompok Dewasa, Anak, atau Lansia. Pilih model pada NPC atau karakter independen. Profil utama Kibo dan Lumi terlindungi dari pemasangan koleksi. Panel edit mendukung 12 preset warna, warna kustom, transform XYZ, dan Auto Fit.

Auto Fit menyimpan transform pada karakter. Bagian inti rambut mengikuti bentuk tengkorak melalui pemetaan permukaan terbatas pada area akar. Ujung rambut panjang mempertahankan siluet desain. Pemuatan profil memakai kembali transform yang tersimpan. Perubahan warna mempertahankan variasi warna vertex, roughness, dan warna ikatan.

Smart NPC memilih berdasarkan kelompok usia dan gender, kemudian mencari kecocokan tag peran, lingkungan, dan gaya. `hairId` menerima ID seperti `HF04`. Hasil dan fitting disimpan di snapshot episode. Character Package ZIP menyertakan GLB asli dan transform karakter.

## Verifikasi

- [Pemeriksaan fitting model × bentuk kepala](fitting-rays.json)
- [Hasil pose kepala R15](r15-motion.json)
- [Tampilan katalog produksi dan preset warna](hair-library.png)
- [Pemulihan profil uji dari GLB fisik](restore-profile.png) · [Transform dan warna yang dipulihkan](restore-profile.json)
- [Ekspor dan impor Character Package ZIP](package-roundtrip.json)
- [Ringkasan performa tangkapan software](capture-performance.json)
- [Pengukuran render kelompok 1](group-1-metrics.json), [2](group-2-metrics.json), [3](group-3-metrics.json), dan [4](group-4-metrics.json)
- Render awal memperlihatkan cepol berlubang dan clipping mahkota pada kepala kotak. Bukti awal memperlihatkan kondisi sebelum koreksi. [Rambut pendek](initial/short-styles.webp) · [Rambut panjang](initial/long-styles.webp) · [Bentuk kepala](initial/head-shapes.webp)

Kumpulan GLB berukuran 23.825.516 byte. Per model berukuran 671.164–1.546.940 byte, dengan 25.920–59.328 segitiga dan satu mesh rambut ditambah satu mesh ikatan jika diperlukan. Katalog memakai thumbnail WebP yang diproses secara lazy. Pemilihan memuat GLB sesuai kebutuhan, dan decode serentak model yang sama memakai satu pekerjaan. Geometri dasar dibagi antarpemeran. Varian fitting dibagi untuk bentuk yang sama dan dilepas setelah penggunaan terakhir. Waktu Chromium Linux dengan SwiftShader mencakup render dan serialisasi WebP.

Uji browser bersih memeriksa bahwa katalog tidak mengambil GLB saat dibuka, profil Lumi menolak pemasangan rambut baru, dan pemilihan HF04 pada NPC menyimpan warna serta fitting. Pengujian startup terpisah memuat profil uji Wide Boxy dengan transform non-default. HF04 tampil sebagai pilihan aktif setelah file fisik selesai dimuat. Panel katalog tidak terverifikasi terbuka kembali pada percobaan reload dari alur pemilihan pertama.

Pemeriksaan ray mencakup permukaan mahkota dan area mata. Pose uji mencakup yaw, pitch, dan roll kepala. Setiap variasi pakaian, kombinasi ekstrem gerakan bahu, perangkat Safari atau iPhone fisik, dan beban kerumunan dengan banyak model unik berada di luar cakupan uji.

TypeScript dan production build lulus. Server produksi memverifikasi 468 file statis secara byte-identik dan 57 URL registri lama. Seluruh 20 checksum GLB baru dan 20 WebP diulang melalui HTTP. Sebanyak 191 checksum aset lama tetap cocok. Pemeriksaan rig mencakup empat frame kepala untuk setiap pasangan model dan tipe tubuh, sebanyak 720 pemeriksaan transform.

## Reproduksi

Sumber geometri dan skrip uji tersedia di [assets-src/p2.4b](../../assets-src/p2.4b). Jalankan `node --import tsx assets-src/p2.4b/generate.mjs` dari root repositori untuk menghasilkan GLB dan manifest. Jalankan `node --import tsx assets-src/p2.4b/verify.mjs` untuk memeriksa geometri. Bundel `render.ts` dengan esbuild ke `/tmp/p24b-render.js`, jalankan aplikasi, dan panggil `python assets-src/p2.4b/capture.py` dengan Chromium, Playwright, dan Pillow. Argumen `6` mengulang pemeriksaan pose rig.
