# P2.5C.2 · Verifikasi implementasi

Commit dasar dan branch pemulihan GitHub menggunakan `6b5e75ecc9157277f008b2a4b2afa54a9af8a38a`. Pemeriksaan diff mempertahankan file aset permanen, manifest karakter, sumber aset, dan file asli 40 motion manusia. Inventaris saat diuji tetap 267 aset dan preset, termasuk 20 hewan dan 10 monster. Kibo dan Lumi dimuat dari sumber permanen saat renderer membuat demo.

## Hasil pengujian

| Skenario | Yang diperiksa |
|---|---|
| A · Aktivitas kamar | `lie_down` dan `wake_up` terhubung dengan permukaan kasur. Alarm berubah status setelah kontak. Pose duduk dan berdiri memakai motion lama. Posisi jalan dan ketinggian telapak diuji. |
| B · Ponsel | Prop berpindah dari meja ke Kibo, lalu ke Lumi. Anchor genggam diuji terhadap telapak penerima. Pemilik dan posisi dapat dievaluasi ulang pada timecode yang sama. |
| C · Transportasi | Pada pikap, panggul pengemudi mengikuti seat anchor dan telapak mengarah ke setir. Posisi pada lift mengikuti kenaikan platform dan eskalator mengikuti tread. Pengujian numerik mencakup 18 kendaraan dengan rute, collider dan seat anchor. |
| D · Hewan dan monster | Kucing berjalan, burung terbang, ikan berenang, laba-laba menggerakkan delapan kaki dan makhluk bayangan berjalan. Dua fase pose dan ketersediaan anchor diperiksa untuk masing-masing 30 creature. |
| E · Fenomena | Portal, perubahan ukuran, levitasi, freeze target, teleport dan shadow offset diperiksa saat timeline bergerak. Dua belas jenis fenomena diuji pada level evaluator. |

Impor mencakup lima Structured Storyboard JSON, round-trip JSON dan ZIP, PDF dengan JSON tersemat, remap ID saat duplikasi, serta preflight yang menolak anchor target yang tidak tersedia. Tiga puluh sampel memberikan hasil yang sama dalam urutan maju dan mundur. Pengujian tambahan memeriksa kendaraan berhenti saat clearance yang diberi pada rute bertemu penghalang. Hasil numerik dan pengukuran disimpan pada [validation.json](./validation.json).

TypeScript, production build dan 16 suite lulus, termasuk 15 suite regresi P0–P2.5C.1. Checksum 337 file koleksi World Library dan 18 file bukti P2.5C.1 cocok. Sesi Chromium bersih pada viewport mobile 430 × 900 berhasil mengimpor skenario C dan melakukan seek pikap → lift → eskalator → pikap. Posisi kamera untuk timecode yang dikunjungi ulang identik, tanpa error JavaScript atau aset hilang. [Bukti pengujian UI Chromium](./chromium-ui.json)

## Bukti render

Video menggunakan 143 frame yang dirender oleh production stage aplikasi melalui Chromium WebGL2 dengan SwiftShader. Resolusi pengujian 288 × 512, 9:16. File demonstrasi H.264 berjalan 23,83 detik pada 6 fps. Audio belum menjadi bagian demonstrasi. Contact sheet memuat 20 frame. Pengambilan ulang dilakukan khusus pada segmen kendaraan, lift dan eskalator saat framing awal terhalang. [Video demonstrasi](./demonstrasi-renderer.mp4) · [Contact sheet](./contact-sheet.webp) · [Metadata render](./render-results.json)

## Performa dan batas verifikasi

- Pengujian CPU mencakup 25 evaluasi lokasi perluasan dengan 28 pemeran, 226 properti aktif, dan 1.352 modul. Hasil median, P95 dan heap Node tercatat dalam keluaran tes. Pengukuran dijalankan pada lingkungan Cloud yang juga menjalankan Chromium. Angka ini mengukur evaluator CPU, sedangkan 6 fps pada video adalah cadence pengambilan sampel. FPS perangkat dan pemakaian VRAM belum diukur.
- Preview melewati pembaruan rig NPC latar yang jauh sekaligus berada di belakang kamera saat playback. Tahap ekspor tetap mengevaluasi semua pemeran aktif. Chromium berbasis software digunakan untuk bukti visual. Safari dan iPhone fisik belum diuji.
- IK dibatasi untuk menghindari koreksi sendi berlebihan. Contact sheet membuktikan rangkaian gerakan sampel. Clearance dan arah tubuh masih perlu ditentukan oleh storyboard untuk aksi kompleks, tangga dengan permukaan bertingkat, handoff yang jauh atau kabin sempit. Beberapa komposisi kamar, kabin dan tepi frame masih menyisakan occlusion atau crop visual. Sweep terrain, interaksi kursi dan perataan telapak menggunakan pendekatan rig yang tersedia.
- Lalu lintas mengikuti rute tetap dengan pengaturan jarak, penjadwalan berhenti dan pemeriksaan clearance opsional. Persimpangan dengan right-of-way otomatis serta interaksi dinamis banyak kendaraan belum diverifikasi. Pose pedaling hanya berlaku pada model dengan anchor kaki yang sesuai. Rute langkah creature memerlukan waypoint XYZ untuk permukaan vertikal.
- Gravitasi fantasi dijalankan sebagai translasi dan rotasi yang diarahkan storyboard. Perubahan bentuk dan lipatan memakai pivot serta kanal mekanik yang diekspos oleh aset. Bayangan independen berupa siluet, sementara bayangan fisik tetap dihitung oleh pencahayaan. Simulasi gravitasi dunia penuh, morphing bebas, dan kontak semua anggota tubuh terhadap fisika dunia berada di luar cakupan implementasi yang diuji.
- Pemrosesan VO, subtitle serta ekspor MP4 ber-audio ujung ke ujung tetap tahap berikutnya. Tahap ini memeriksa frame dari renderer produksi dan mengemasnya sebagai demonstrasi video senyap.

## Cara mengulang pengujian

Jalankan `npm ci`, `npm run lint`, `npm run build`, `node --import tsx tests/cinematic-system.mjs`, dan `node --import tsx tests/export-cinematic-contract.mjs --verify`. Setelah server produksi tersedia, capture aktual dapat diulang dengan esbuild, Playwright Chromium dan FFmpeg.

```sh
PORT=3128 npm start
```

```sh
npx esbuild tests/cinematic-system-render.ts --bundle --format=iife --platform=browser --alias:@=. --outfile=/tmp/kiboverse-cinematic.js
CINEMATIC_RENDER_BUNDLE=/tmp/kiboverse-cinematic.js python tests/cinematic-system-capture.py
```
