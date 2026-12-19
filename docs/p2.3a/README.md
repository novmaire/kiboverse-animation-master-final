# P2.3A · Head, Face & Hair Prototype

Tahap ini menguji empat wajah baru, delapan warna kulit, dan empat GLB rambut. Prototipe hanya tersedia pada jalur review `/prototypes/p2.3a/` setelah `npm run build` dan `npm start`. Lab memakai renderer Three.js, rig R15, pose, material kulit, lip-sync, serta cahaya interior dan eksterior dari aplikasi. Kontrol review bekerja di memori. Katalog permanen, penyimpanan studio, dan registri Kibo serta Lumi tetap memakai aset dan konfigurasi semula.

| Bukti render aktual | File |
|---|---|
| Empat wajah tanpa rambut, depan dan 45° | [Wajah](faces.png) |
| Delapan warna kulit pada rig berpakaian | [Palet kulit](skin.png) |
| Contoh ekspresi dan bentuk mulut | [Ekspresi](expressions.png) |
| Lima sudut rambut NPC laki-laki dan perempuan | [Rambut NPC](hair-npc.png) |
| Lima sudut rambut Kibo asli dan prototipe | [Kibo A/B](hair-kibo.png) |
| Lima sudut rambut Lumi asli dan prototipe | [Lumi A/B](hair-lumi.png) |
| Empat NPC dan dua karakter asli, seluruh tubuh | [Rig penuh](body.png) |
| Satu frame vertikal 1080 × 1920 | [Full HD](full-hd.png) |

Finalisasi tahap ini mendaftarkan empat preset NPC di Character Library pada [P2.4](../p2.4/README.md). Kedua varian rambut karakter utama tetap tersedia khusus untuk review.

## Keputusan desain

- Semua NPC memakai Classic Rounded pada 0.82 × 0.74 × 0.76, top curvature 0.76 dan corner roundness 0.165. Tipe anak menggunakan profil dan skala anak yang sudah tersedia.
- Variasi dewasa mengacu ke Netral Tegas dan Netral Elegan. Wajah anak memakai mata lebih bulat, alis lebih pendek dan bukaan mata yang lebih besar. Gambar referensi dipakai sebagai acuan bentuk.
- Delapan nilai hex diterapkan melalui jalur pewarnaan kulit rig, termasuk tekstur kulit yang dikelola rig. Pencahayaan ACES Filmic memengaruhi RGB akhir pada screenshot.
- Rambut NPC terdiri dari permukaan kulit kepala dan helaian 3D beralur, berlapis, dan meruncing. Keduanya dipasang pada HairAnchor menggunakan satuan rig Classic Rounded. Tidak ada aksesori atau outfit baru.
- Prototipe Kibo dan Lumi mempertahankan posisi verteks, normal geometris, indeks, warna verteks dan tekstur warna asli. Perubahannya berada di material, dengan normal map dan roughness map beralur. Lumi memperoleh UV tambahan untuk material. Kamera, skala, ekspresi profil, transform rambut dan pencahayaan sama di setiap pasangan A/B. Pada halaman uji, kedua sisi A/B memakai aturan bayangan rambut yang sama.

## Batas verifikasi

Render dan uji dilakukan di Chromium Linux dengan SwiftShader. Uji headroom memeriksa sampel sinar pada mahkota dan satu jalur pandang ke pusat wajah. Cakupan ini belum membuktikan bahwa setiap ujung rambut bebas clipping pada semua pose, outfit, bentuk kepala dan sembilan tipe tubuh. Model NPC dipasang khusus pada Classic Rounded. Ekspresi dan input bukaan mulut diuji dengan frame statis. Audio dialog berjalan, Safari/iPhone, fisika rambut, dan enkode video penuh belum diuji.

Empat GLB, PNG wajah RGBA 1024 × 1024, dan manifest berada di [direktori aset prototipe](../../public/assets/prototypes/p2.3a). Generator sumber dan skrip capture ada di [direktori review](../../prototypes/p2.3a). Untuk mengulang capture, jalankan build produksi pada port 3123, lalu jalankan `python prototypes/p2.3a/capture.py` dengan Chromium dan Playwright. Untuk uji aset, jalankan `node --import tsx prototypes/p2.3a/verify.mjs`.

## Hasil pemeriksaan sementara

Render awal mengungkap ujung helaian yang terlalu rata serta ponytail Lumi yang
terpotong kamera. Ujung helaian dibuat lebih meruncing dan kamera pasangan
Lumi dijauhkan dengan jarak yang sama pada versi asli dan prototipe.
[Pratinjau laki-laki awal](initial/npc-male.png) ·
[Pratinjau perempuan awal](initial/npc-female.png) ·
[Pratinjau Lumi awal](initial/lumi.png)

Uji rig mencakup 32 kombinasi wajah dan warna kulit, 36 kombinasi wajah dan
tipe tubuh, empat perubahan bentuk mulut dan empat perubahan kelopak. RGB
dasar wajah cocok dengan material kulit yang dipakai lengan dan tangan.
[Hasil uji rig](rig-check.txt)
