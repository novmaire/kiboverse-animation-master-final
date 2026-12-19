# P2.4 · Smart NPC System

Gunakan **NPC Episode Baru → Pilih aset otomatis** di editor pemeran untuk membuat satu NPC. Isi usia, gender, peran dan lingkungan jika tersedia. Pilihan manual tetap tersedia. Di impor storyboard JSON, aktifkan `smartNpc: true` pada entri NPC. [Contoh storyboard dua adegan](storyboard-example.json)

Untuk kelompok, gunakan `kind: "npc"`, `castId` unik dan `count` dari 2 sampai 24. Misalnya `students` menjadi `students_01`, `students_02`, dan seterusnya. Referensi kelompok pada scene dan shot dikembangkan menjadi referensi anggota. Jika placement punya titik awal, anggota ditempatkan pada kisi R15 dengan jarak 95 cm dan tetap dapat diarahkan satu per satu. Maksimum 48 Smart NPC per impor. Batas impor mengendalikan jumlah rig yang perlu diproses saat impor.

## Penyimpanan dan pilihan

- Empat template terkunci ada di Character Library. Template mereferensikan wajah dan dua GLB NPC yang sudah dirender dan diverifikasi pada P2.3A. Empat thumbnail merupakan potongan dari lembar render tubuh penuh yang sudah tersedia. Prototipe material rambut Kibo dan Lumi hanya dapat diperiksa di halaman review.
- Pemilihan memakai metadata terstruktur usia, gender, profesi, lingkungan, dan gaya. Sembilan tipe tubuh tetap tersedia melalui pilihan eksplisit. ID pemeran menentukan variasi warna kulit dan pemilihan katalog yang konsisten saat nama tampilan berubah.
- Smart Mix & Match memilih komponen bawaan yang kompatibel. Smart Auto Outfit Fit menghasilkan konfigurasi per slot dan tipe tubuh, tanpa mengubah skala tubuh. Snapshot episode menyimpan hasil aktual. Jika kombinasi tidak lengkap, gunakan full outfit kompatibel sebagai fallback. Ketidaksesuaian permintaan ditandai sebagai `missing_asset`.
- Untuk mengatur `profession` dan `environment`, gunakan tag atau label yang ada di Clothing Library. Input gaya memakai opsi Smart Mix & Match. `shoeStyle` dapat merujuk ID atau nama komponen footwear yang kompatibel pada pemilihan otomatis. Aksesori leher yang kompatibel dipilih saat tag profesi dan lingkungan cocok. Gunakan `accessoryId` untuk meminta komponen aksesori bawaan tertentu. Permintaan yang tidak dikenal dicatat pada validasi. `hairId: null` mengizinkan NPC tanpa rambut.
- Rig R15 menjalankan gesture, ekspresi, gerak, dan sinkronisasi mulut melalui engine produksi yang sama. Override pakaian shot mengesampingkan komposisi bawaan untuk shot tersebut. Runtime menggunakan pose dan mekanisme interaksi dunia yang sudah ada.
- Preview memuat rig Smart NPC yang terlihat pada shot aktif. Resolusi dua GLB rambut dibagi per ID di aplikasi. Setiap aktor memiliki transform serta material sendiri dengan geometri bersama. Master export memakai pengaturan kualitas yang sama seperti sebelum tahap ini.

## Bukti

- [Empat NPC, scene pertama](group.png)
- [Identitas yang sama, scene berikutnya](continuity.png)
- [Empat profil pada Character Library](character-library.png)
- [Data render](browser-result.json)
- [Catatan verifikasi](verification.txt)
- [Review wajah, rambut, palet dan ekspresi P2.3A](../p2.3a/README.md)

## Pengujian dan batas

`node --import tsx tests/smart-npc.mjs` memeriksa sembilan tipe tubuh, identitas stabil, validasi aset, ekspansi grup, rehidrasi JSON, override shot, dan integritas dua profil utama. Build produksi dan TypeScript lulus. Server produksi mengirim 427 file statis dengan isi byte yang sama dan 57 URL registri yang valid. Pemeriksaan lokal memverifikasi 191 checksum aset lama, arsip bukti visual, dua karakter permanen, 30 tekstur ekspresi lama, 13 Full Outfit dan 45 komponen pakaian. Uji regresi pakaian meliputi fitting sembilan tipe tubuh, aturan slot dan round-trip ZIP.

Uji visual menggunakan pipeline ekspor 1080 × 1920 di Chromium SwiftShader dan episode QA baru. Hasil ini mencakup sampel empat aktor. Performa kerumunan 24–48 NPC, WebKit/iPhone fisik, semua interaksi properti, dan sinkronisasi berbasis audio sepanjang episode belum diukur. Pemilihan otomatis menggunakan koleksi bawaan yang sudah kompatibel dengan pipeline scene. Aset GLB pakaian impor dapat dipilih melalui alur manual yang sudah ada.

Input storyboard menggunakan kontrak JSON terstruktur. Sistem tidak mengekstraksi daftar pemeran dari naskah naratif bebas. Prototipe kepala memiliki fitting rambut native pada Classic Rounded. Bentuk kepala lain tetap tersedia dan jalur yang belum mempunyai data fitting yang sesuai dilaporkan saat resolusi.

## Mengulang bukti

Jalankan production build dan server di port 3124. Bundel fixture dengan `node_modules/.bin/esbuild tests/smart-npc-render.ts --bundle --outfile=/tmp/p24-render.js`. Jalankan `python tests/smart-npc-browser.py` dengan Playwright dan Chromium. Variabel `NPC_TEST_ORIGIN` mengatur URL server.
