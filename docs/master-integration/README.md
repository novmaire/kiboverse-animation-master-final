# Audit integrasi Master Final

Master Final sebelum integrasi adalah `bf29cd83d064d8c8bd8d32f208cc28f1481f7d99`. Cadangan tersedia di branch `backup/master-integration-bf29cd8`.

Mobile Stability Fix dibaca pada `0969cd2ee7dec138e703933cc1ca2be0f355f6ac`. Clothing Library cadangan dibaca pada `96ea5e5716eadcb4401b701c252b3afbdb6310a2`. Snapshot sumber tidak berbagi leluhur Git dengan Master Final. Perbandingan tree menunjukkan 86 penghapusan di snapshot Mobile terhadap Master Final, seluruhnya di dokumentasi dan arsip lama. Integrasi mengambil penambahan dan perubahan Mobile yang relevan, mempertahankan seluruh file tersebut di Master Final, lalu mengambil 11 screenshot Clothing dari repositori cadangan. Definisi katalog dan kode P2.2.1 mengikuti Mobile. Dependency dan lockfile sama dengan Master. Dua PDF referensi dipertahankan byte demi byte.

## Integritas dan koleksi

- 191 checksum permanen P2.1 dan 157 checksum arsip Master sesuai. Data fisik Kibo, Lumi dan definisi sembilan tipe tubuh tetap sama.
- Pemindaian registri permanen dan manifest katalog memeriksa 68 URL literal. Semua ada di disk. 18 GLB memiliki header versi dan panjang yang valid. [Laporan file dan duplikat](assets.json)
- GLB rambut yang sama dipertahankan di beberapa jalur publik untuk menjaga kompatibilitas paket. Hash dihitung dari isi berkas. Pemeriksaan ini mencakup struktur header GLB.
- 13 Full Outfit M01–M13 dan 45 komponen teruji untuk ID, slot dan metadata. Katalog dasar total memuat 21 outfit, 68 komponen, 7 aksesori dan satu entri kaus kaki.
- Model outfit bawaan menggunakan geometri prosedural R15 yang tersimpan pada source code. Manifest, material JSON dan thumbnail PNG tersedia. P2.2.1 tidak membawa GLB terpisah untuk setiap outfit.
- Tes otomatis mencakup fit sembilan tipe tubuh, layering, slot lock, Smart Mix & Match, Barefoot, paket ZIP dengan sidecar, serta round-trip M02/M08. Penilaian clipping pada setiap pose dan kombinasi tidak dilakukan.
- 30 tekstur ekspresi NPC dan regresi sinematik P1.3 lulus. Jalur ekspor Full HD tetap 1080 × 1920. Enkode episode penuh dan sinkronisasi audio tidak diuji.

## Stabilitas

Mobile Stability sudah membawa antrean thumbnail yang dapat dibatalkan, penundaan selama scroll, PNG statis untuk koleksi M01–M13, batas cache thumbnail dan tekstur dengan disposal, viewport tetap terpasang selama navigasi, penggabungan resize dalam animation frame, dan pengendalian render saat halaman tersembunyi atau konteks WebGL hilang. Perubahan ini mengurangi beberapa sumber beban, tetapi tanpa iPhone fisik penyebab refresh atau crash perangkat belum terisolasi.

Restore masih menunggu beberapa sumber IndexedDB, registry dan GLB. Permintaan lambat atau kegagalan promise bisa menahan seluruh preview. Integrasi membuka preview sementara dengan snapshot lokal setelah 1,8 detik jika proses restore belum lulus. Pada 12 detik pengguna melihat status dan pilihan mencoba lagi. Proses restore dapat menyelesaikan aset pada latar belakang. Kamera, pose, kepala dan konfigurasi pakaian dasar diambil dari snapshot lokal jika tersedia. GLB yang belum siap masuk saat restore selesai. Transisi ke sesi pulih memasang viewport satu kali dengan data lengkap. Autosave sesi tetap terkunci selama preview sementara.

Preview sentuh pada ponsel dibatasi DPR 1,25 dengan software GL pada DPR 1. Shadow map viewport utama memakai PCF yang didukung versi Three.js terkunci. Renderer ekspor memiliki konfigurasi sendiri. Pelepasan dan pemulihan konteks dengan WEBGL_lose_context berhasil pada canvas yang sama. [Log WebGL](context.txt) Server sekarang memverifikasi panjang dan SHA-256 bila tercatat serta membaca sidecar pakaian berdasarkan jenis file. Sebelumnya sidecar PNG atau BIN ditandai hilang karena dipaksa melewati validasi GLB.

## Bukti visual

- [Baseline katalog mobile](baseline.png)
- [Katalog kandidat mobile](candidate.png)
- [Preview sementara saat pemulihan lambat](restore-fallback.png)
- [Pemasangan outfit M01 pada salinan draft di editor](outfit-m01.png)
- [Lumi pada build final](lumi.png)
- [Kibo pada build final](kibo.png)
- [Barefoot setelah reload](barefoot-restore.png)
- [Contact sheet M01–M13 dari sumber](../../public/assets/catalog/clothing/adult_male/contact-sheet.png)

## Verifikasi tambahan

Server development di checkout uji berhasil menyimpan PNG pendamping dan menolak file dengan panjang sama setelah satu byte berubah. Tes tidak menulis ke workspace Master Final. [Skrip server sidecar](server-sidecar.py)

Uji browser memilih Kibo, memasang M01 pada draft, membuka Storyboard, kembali ke Karakter dan membandingkan canvas yang sama. Reload memulihkan tipe laki-laki serta posisi kamera yang tercatat. Status setiap slot setelah reload tidak diperiksa dalam uji ini. [Log wardrobe](wardrobe.txt) · [Skrip wardrobe](browser-wardrobe.py)

Revisi akhir menerapkan komposisi draft yang tersimpan saat preview siap, dengan syarat outfit dasar masih cocok dan karakter aktif bukan preset permanen. Permintaan pakaian lama yang selesai setelah pilihan baru diabaikan. Uji UI Barefoot, Undo, dan pemulihan indikator slot setelah reload lulus. [Log Barefoot](barefoot.txt) · [Skrip](browser-barefoot.py)

## Metode pengujian

Chromium Linux dengan viewport 390 × 844 dan SwiftShader. Profil browser bersih untuk cold start. Warm menggunakan navigasi berikutnya pada profil sama. Baseline memakai kode Mobile Stability sebelum perbaikan lokal. Waktu diukur sampai canvas muncul dan loading awal hilang. Sampel heap diambil melalui CDP, dalam byte. Angka ini mencakup heap JavaScript dan tidak mengukur VRAM atau memori proses Safari. Jumlah pengukuran startup terbatas. Pengujian simulasi tertunda menjaga satu permintaan katalog selama 16 detik.

| Pengukuran | Baseline | Kandidat |
|---|---:|---:|
| Cold startup | 4,00 dtk | 5,33 dtk |
| Warm startup | 7,44 dtk | 7,57 dtk |
| Heap setelah mulai scroll | 51,90 MB | 23,53 MB |
| Heap baseline setelah 10,2 dtk | 21,35 MB | lihat sampel |

Sampel heap diambil pada waktu berbeda dan garbage collection berjalan alami. Selisih ini tidak membuktikan penurunan memori. Target warm 2–3 detik belum tercapai. Pada simulasi tertunda canvas sementara muncul dalam 6,6 detik, autosave fallback tidak terjadi, dan sesi pulih setelah respons diteruskan. Baseline memunculkan canvas pertama setelah 29,61 detik dengan penundaan katalog yang sama. [Pengukuran baseline tertunda](baseline-restore.json)

- [Sampel baseline](baseline.json) · [Sampel kandidat](candidate.json) · [Simulasi restore](restore.json)
- [Tes P2.2.1](integration-adult-male-p221.txt) · [Tes Clothing V2](integration-clothing-library-v2.txt) · [Tes stabilitas](integration-stability-performance.txt) · [Tes NPC](integration-npc-faces.txt) · [Tes sinematik](integration-cinematic.txt)
- [Skrip scroll](browser-scroll.py) · [Skrip restore](browser-restore.py)

Safari iPhone fisik dan pembacaan memori GPU belum diuji. Binary WebKit tidak terpasang pada lingkungan ini. Ketahanan terhadap tab yang dihentikan oleh sistem operasi tetap perlu diuji di perangkat. Hidrasi penuh masih mengambil beberapa aset yang tidak aktif.

## Screenshot dari cadangan Clothing Library

- [desktop-fit-material](../p2.2.0-desktop-fit-material.png)
- [desktop-library](../p2.2.0-desktop-library.png)
- [desktop-mixmatch](../p2.2.0-desktop-mixmatch.png)
- [final-barefoot-3d](../p2.2.0-final-barefoot-3d.png)
- [final-mobile-slots](../p2.2.0-final-mobile-slots.png)
- [final-shoe-picker](../p2.2.0-final-shoe-picker.png)
- [final-shoes-3d](../p2.2.0-final-shoes-3d.png)
- [final-slot-aktif](../p2.2.0-final-slot-aktif.png)
- [final-smart-mix](../p2.2.0-final-smart-mix.png)
- [mobile-iphone](../p2.2.0-mobile-iphone.png)
- [mobile-panel](../p2.2.0-mobile-panel.png)

## Pengulangan di server terisolasi

Median tiga navigasi per kondisi dengan server baseline dan integrasi terpisah. Beban software GPU mencakup uji scroll yang berjalan bersamaan.

| Skenario | Mobile Stability | Integrasi |
|---|---:|---:|
| cold · canvas | 4.82 dtk | 4.11 dtk |
| cold · restored | 4.94 dtk | 4.28 dtk |
| warm · canvas | 10.81 dtk | 9.84 dtk |
| warm · restored | 10.91 dtk | 9.95 dtk |

[Laporan startup per navigasi](startup-repeat.json) · [Skrip](browser-startup.py)

## Cakupan pemeriksaan

| Bagian | Bukti | Sisa verifikasi |
|---|---|---|
| Kibo dan Lumi | Hash aset, API verifikasi fisik, screenshot browser | Perbandingan frame per frame pada semua pencahayaan |
| NPC | 30 PNG RGBA, 270 kombinasi snapshot, kurva kedip | Lip-sync dialog episode panjang |
| Pakaian | Material dan thumbnail fisik, mode Full Outfit dan Mix & Match, fitting numerik, ZIP M02/M08 | Inspeksi mesh dan gerak semua 13 outfit pada semua 9 tipe tubuh |
| Clip, celah, ketebalan | Contact sheet sumber dan satu pemasangan nyata pada M01 | Pose ekstrem, posisi sepatu dan aksesori pada seluruh koleksi |
| Camera, lighting, motion | Regresi preset, framing portrait dan antarmuka navigasi | Semua mode kamera secara visual |
| Storyboard dan ekspor | Navigasi tanpa pergantian canvas. Jalur ekspor dipertahankan | Rendering episode, audio, dan kualitas enkode Full HD |
| Lifecycle WebGL | Pelepasan/pemulihan konteks terkontrol, resize jitter dan eviction cache pada tes otomatis | Pemulihan setelah Safari menghentikan proses, kebocoran memori GPU lintas perangkat |
| IndexedDB dan autosave | Restore biasa dan respons katalog tertunda, perlindungan penulisan preview sementara | Quota penuh, database lama yang macet, banyak tab |
| Scroll | Scroll berulang oleh skrip, bukan gesture sentuh fisik | Scroll inersia dan perubahan toolbar Safari |

Rasio piksel dan konfigurasi bayangan yang ditambahkan berlaku pada preview editor. Material dan desain pakaian asli tetap dipakai. Angka heap Chromium tidak menunjukkan penggunaan cache WebKit.

Build produksi akhir lulus TypeScript dan `npm run build`. HTTP akhir menyajikan 388 file statis dengan isi identik dan 27 URL registri valid. Sesi ekspor proyek kosong menghasilkan satu frame 1080 × 1920 tanpa kehilangan konteks. [HTTP akhir](http-final.txt) · [Frame ekspor](export-frame.txt)

Vite masih memperingatkan ukuran bundle aplikasi sekitar 3,53 MB sebelum gzip. Pengujian instalasi menggunakan lockfile repositori. `npm ci` dan `npm ls --all` lulus.

Untuk mengulang soak dari akar repositori, jalankan server produksi kemudian `python docs/master-integration/browser-scroll.py 3000 ulang 900` dengan Python Playwright dan Chromium terpasang. Skrip menyimpan screenshot dan sampel heap serta memeriksa identitas canvas setiap putaran.

Uji kandidat berlangsung **900.1 detik** setelah katalog terbuka. Canvas tetap sama pada setiap putaran dan hanya dua navigasi startup yang tercatat. Heap JavaScript pada akhir uji **19.83 MB**, dari 23.53 MB pada sampel pertama. Soak memakai kandidat sebelum penjagaan urutan pemasangan pakaian dan DPR khusus ponsel. Perubahan DPR tidak memengaruhi jalur software GL yang digunakan. [Sampel lengkap](candidate.json)

Uji scroll singkat build final lulus. [Data](final-smoke.json) · [Screenshot](final-smoke.png)
