# KIBOVERSE Animation Studio • Audit P0
19 Desember 2026 menurut jam lingkungan Cloud · target 5 Januari 2027

**Keputusan yang disarankan** — Pertahankan Master Final sebagai fondasi. Tunda rilis dan produksi massal. Aplikasi memiliki mesin yang layak dikembangkan, tetapi server produksi gagal menampilkan UI dan paket Kibo tidak lengkap. Tidak ada perubahan kode, karakter, aset atau riwayat Git. P1 menunggu persetujuan.

## 1. Identitas dan batas bukti

Checkout novmaire/kiboverse-animation-master-final, cabang kerja work, HEAD 4abeb0daa5a6d36b80908fec0568ff0555c3ab9e (feat(animation): complete P3.3 animation features and export). Commit sebelumnya 99a44c8 hanya memuat satu file. Tidak ditemukan penanda eksplisit Episode 01. Satu episode terlacak bernama Episode Baru, 0 detik, tanpa cast atau scene. Ada contoh DUNIA_ANEH_TEST_STORYBOARD di episodeCastIntegration.ts:218 dan sembilan ID episode terhapus di deletedEpisodes.json. Ini dasar pemilihan snapshot pra-Episode 01, tanpa verifikasi tag atau kesamaan dengan HEAD GitHub terkini. Label P3.3 lama tidak membuktikan roadmap baru selesai.

Seluruh uji memakai git archive HEAD di /tmp/p0, tanpa data browser pemilik. Git bersih sebelum dan setelah audit. Tidak melakukan fresh clone lewat jaringan, operasi tulis API, pemulihan ke storage, deployment, atau produksi episode. Bukti berupa berkas pendamping di ZIP laporan. Angka hasil eksekusi dibedakan dari inspeksi kode. Jalur modul tanpa prefiks di bawah mengacu ke src/studio/.

## 2. Arsitektur dan pengujian aktual

221 file terlacak, 75 di src, 138 di public, 8 di akar. Rincian ukuran dan objek Git di git.txt. React 19, App.tsx mengoordinasikan editor dan status, components/ memuat panel dan viewport, types/productionLayout.ts mendefinisikan kontrak, studio/ memisahkan rig, evaluasi frame, penyimpanan dan ekspor. Express server.ts melayani API, file dan proses FFmpeg. Vite + Tailwind membangun frontend. Tidak ditemukan basis data pusat, pipeline CI atau suite tes otomatis khusus di tree. App.tsx melebihi 9.000 baris dan server.ts hampir 4.000, sehingga perubahan lintas panel dan routing perlu tes regresi.

**Uji dependensi** — Node 24.22.3, npm 11.19.1. Tidak ada lockfile terlacak. Instalasi npm dengan skrip instalasi dinonaktifkan gagal ERESOLVE, esbuild 0.25.12 melawan peer opsional Vite 8.4.4 (^0.27 atau ^0.28). Percobaan ulang npm install --ignore-scripts --legacy-peer-deps --no-audit memasang 200 paket. Mode ini melewati pemeriksaan peer dan bukan solusi permanen. npm run lint (tsc --noEmit) keluar 0, npm run build berhasil 5,58 detik, JS utama 3.317 kB atau 1.104 kB gzip. Ada peringatan __dirname di vite.config.ts:22 dan ukuran bundle. Lihat install2, install3, lint, build, npm.txt. Daftar versi langsung lengkap termasuk Three.js dan tipenya 0.187.0, React DOM, Motion, Lucide, empat keluarga font, plugin Vite, TS, tsx, dotenv, Express, pdf-lib dan mp4-muxer. mp4-muxer 5.2.2 sudah deprecated. Belum menguji setiap paket secara terpisah. @google/genai terpasang tanpa impor aktif yang ditemukan di src atau server.ts. Preview Lumi berjalan tanpa kunci Google. Folder aistudio memuat referensi dan kode terpisah. Belum membuktikan seluruh alur offline.

**Uji produksi gagal** — NODE_ENV=production PORT=3131 node server.ts. Chromium 156, profil kosong. GET / 200 namun /assets/index-DUPpa6OM.js dan /assets/index-C4akZ6VF.css 404, tanpa canvas pada kedua ukuran. server.ts:2785–2819 memasang direktori khusus, lalu :3963 memutus semua /assets lain dengan 404 sebelum express.static(dist) di :3979. Pisahkan namespace bundle atau layani file dist yang ada sebelum 404, pertahankan 404 untuk file hilang. Uji ulang JS, CSS, font, GLB dan API bersama. npm start tanpa NODE_ENV=production memilih middleware dev. Hosting statis sendiri tidak menyediakan API.

**Uji pembanding berhasil terbatas** — dist melalui HTTP statis di port 3132. Lumi terlihat dengan rambut, wajah, aksesori dan pakaian pastel pada desktop dan viewport 390×844. Bagian kaki tak terlihat penuh di atas kontrol. Pada layar sempit baris pilihan ekspresi terpotong di kanan dan ruang bawah kosong. Kemampuan menggulir belum diuji. Latar studio polos, warna terang dan bayangan lembut. Ini editor karakter, tidak mewakili pencahayaan shot. API 404 di server statis sesuai konfigurasi. Lihat static-desktop.png, static-mobile.png, static.txt, http.txt. desktop.png dan mobile.png mendokumentasikan kegagalan Express.

**Uji API dan mesin** — GET daftar karakter dan library 200. Endpoint storage mengembalikan filePersistenceSupported=false. Endpoint ekspor mengenali FFmpeg 7.1.5, ffprobe, libx264 dan AAC. Tidak ada video yang dienkode. Impor modul dengan node --import tsx menghasilkan angka katalog di engine.txt. Lensa 24/35/50/85 mm dikonversi ke FOV vertikal dan kembali dengan galat di bawah 0,0001 mm. Easing dunia pada 0,5 menghasilkan 0,5. Konversi 168 cm → 2,964 unit → 168 cm. ZIP episode kosong 8.790 byte, 0 aset, stageAndValidateEpisodeZipImport mengembalikan ok=true tanpa menulis hasil. Lihat browser.txt dan zip-test.txt. Kolom undefined dalam daftar pivot engine.txt berasal dari pembacaan collider.type. Field sebenarnya collider.shape diverifikasi di zip-test.txt.

## 3. Inventaris permanen

Metode — enumerasi file terlacak, parse JSON, header GLB 2 dan panjang, metadata mesh dan SHA-256, registri runtime dan pemeriksaan builder. Hitungan file, entri dan desain unik berbeda. Nol berarti tidak ditemukan koleksi tersendiri di snapshot. Aset khusus browser pemilik **tidak diketahui untuk semua kategori**, termasuk impor, audio dan world GLB. Tidak boleh menjumlahkannya dengan Git.

|Kategori|Jumlah dan jenis|
|---|---|
|Rambut|7 GLB fisik, 2 unik. Ponytail pink Lumi 5 salinan dan 1 salinan Base64 JSON, Perak Kibo 2 salinan. 3 entri termasuk 2 ID Perak|
|Karakter|2 profil terkunci, 1 direktori paket karakter (Lumi), 0 GLB tubuh utuh|
|NPC|0 paket permanen, 2 contoh peran toko, konfigurasi deterministik|
|Tubuh, kepala, wajah|11 entri tubuh = 9 tipe + 2 profil, 9 kepala, 15 desain wajah, 21 preset ekspresi|
|Pakaian|8 set prosedural, 0 GLB pakaian|
|Sepatu|0 model mandiri, bagian outfit, jumlah desain unik terpisah belum teridentifikasi|
|Aksesori|8 pilihan termasuk none, 7 gaya prosedural, 0 GLB|
|Rumah, sekolah, hotel, rumah sakit, pertokoan, apartemen|0 masing-masing|
|Gedung|1 bentuk prosedural sederhana sebagai placeholder, 0 siap syuting|
|Interior|0 paket ruangan lengkap, 1 pembangun lokasi, 3 modul pintu, jendela, tirai|
|Furnitur|4 prosedural, kasur, nakas, meja, kursi|
|Properti kecil|4 prosedural, alarm, cangkir, buku, kotak penyimpanan|
|Jalan, trotoar|1 masing-masing, prosedural|
|Persimpangan, jembatan|0 masing-masing|
|Infrastruktur kota lainnya|2 prosedural, lampu jalan dan pagar|
|Kendaraan|1 mobil kompak prosedural|
|Pohon dan vegetasi|1 pohon prosedural, 0 vegetasi lain mandiri, rumput berupa tekstur|
|Gunung, sungai, danau, terrain berelief|0 masing-masing, ada lantai datar parametrik|
|Langit, awan|1 mekanisme warna latar, 0 skybox, 0 awan|
|Matahari, bulan, bintang|0 objek masing-masing, sumber cahaya arah tersedia|
|Cuaca dan atmosfer|0 sistem cuaca dinamis, 1 fog linear, mendung berupa preset|
|Material dan tekstur|2 material internal GLB (1 per desain), 1 gambar tertanam unik, 0 paket PBR dunia mandiri. 9 motif canvas dunia utama, kaca terpisah, tambahan hazard dan alarm mati|
|Pencahayaan|1 preset induk, 6 suasana, 6 sumber pada stage termasuk lampu lokal|
|Efek visual dan partikel|0 paket VFX dan 0 emitter terdaftar di library dunia, efek bayangan dan kabut dihitung terpisah|
|Environment Library|0 set lokasi siap pakai, 19 definisi properti dunia termasuk 1 blok generik tambahan|
|Modular Asset Library|56 entri registri termasuk karakter, duplikasi, profil dan none, bukan 56 model|

Kontrol jumlah — worldEngine.ts:133–466 memuat 18 parametric dan 1 primitive. Dimensi XYZ seluruh properti di engine.txt. Ada 15 collider aktif berbentuk OBB/AABB menurut shape, empat none (jalan, trotoar, jendela, tirai). Pivot pintu hinge, lainnya bottom_center. worldBuilder.ts:1064–1399 menggunakan primitif juga untuk kotak penyimpanan. Seluruh GLB Git adalah rambut. Dari 38 gambar PNG/JPEG/WebP, 33 di public/assets/aistudio bersama 13 PDF, HTML, JS, MD, Python dan JSON. Tidak dihitung sebagai model atau peta PBR otomatis. Daftar rinci inventaris.txt menyertakan semua ID registri dan hash.

## 4. Karakter dan penyimpanan

**Inspeksi kode** — permanentCharacters.json mencatat Lumi (lumi_default, sweet_anime, lumi_pastel_default) dan Kibo (male_r15_blocky, fierce_slit, peanuts_varsity_casual). Keduanya classic_rounded 0,82 × 0,74 × 0,76 unit rig, skala XYZ 1. bodyProfile.ts:37,148 mengatur standar pria/wanita, dewasa pria/wanita, anak pria/wanita, dewasa netral, lansia pria/wanita. Faktor Y berurutan 1/1/1,08/1,06/0,80/0,78/1,04/0,98/0,96. Acuan motionEngine.ts:35–64 sebesar 168 cm tidak membuktikan tinggi aktual tiap tipe. lumi.ts dan seamlessR15Body.ts menyusun bagian R15 secara programatik. Belum ada bukti kompatibilitas impor rig Roblox atau pengukuran semua pose.

faceEngine.ts:98,205,319 mengatur mata, alis, tatapan, kedipan, mulut dan ekspresi. gltfHairLoader.ts:764 mengacu ke ponytail pink. gltfClothingLoader.ts:933 menginisialisasi skala 1 dan offset nol berdasarkan profil dan cakupan, lalu mounting :965. Uji tembus bahu, rambut, siku, sepatu dan rok pada sembilan tipe diperlukan. Tiap rambut satu mesh tanpa skin atau animasi internal, sekitar 207.073 dan 88.688 segitiga dari indeks. Risiko untuk kerumunan dan iPhone. Pertahankan master dan buat turunan LOD hanya setelah disetujui.

**Kritis** — 16 dari 27 URL unik /assets/ literal dalam permanentCharacters.json dan permanentLibrary.json tidak memiliki file di public. Delapan pada paket Kibo, lima pada library karakter dan tiga pada library rambut impor. Termasuk manifest, rig, thumbnail dan material. GET hair.glb kanonik Kibo 404, /assets/hair/Rambut_Perak.glb 200 (3.018.832 byte). permanentCharacter.ts:124,424–449 menyediakan alternatif dan browser meminta file Perak. Wajah atau rambut akhir Kibo belum dikonfirmasi visual. Jangan mengubah identitas Kibo atau Lumi untuk mengatasi path. Pulihkan berkas yang otoritatif, cocokkan hash dan snapshot sebelum menyatukan alias.

server.ts:684–685 membatasi persistensi file ke nonproduksi. Penulisan lokal :669 dan endpoint simpan :1192,2329,2888 tidak menjalankan commit/push. sessionStorage.ts, episodeStorage.ts, modularLibraryStorage.ts, externalHairStorage.ts, externalAccessoryStorage.ts dan audioStudioEngine.ts menggunakan penyimpanan klien. Refresh di origin sama tidak menjamin perpindahan akun atau perangkat. episodeZipBundle.ts:168–185 hanya menyertakan rambut bila byte ditemukan. :231–343 mengemas episode, manifest, media, cover, GLB dunia dan cast yang berhasil diambil. modularZipBundle.ts terpisah. Risiko ZIP lolos meski referensi belum terpenuhi. Uji pemulihan wajib membandingkan daftar dependensi yang diharapkan dengan isi ZIP dan hasil impor.

**Rencana wajah NPC saja** — Satu template dengan koordinat mata, alis, kelopak, pupil dan mulut relatif terhadap kepala. Parameter warna dan jarak, kedip, arah tatapan, intensitas 21 ekspresi, kontrol viseme dan prioritas dialog terhadap emosi. Batasi pemakaian ke kind=npc di episodeCastIntegration.ts:519,861, simpan versi dan seed per cast, uji frontal, profil dan close-up pada sembilan tipe. Larang migrasi otomatis dua ID terkunci. Bandingkan snapshot sebelum dan sesudah. Belum dibuat.

## 5. Rendering dan penyebab visual sederhana

**Analisis kode, belum diuji pada shot** — productionStageEngine.ts:312–346,419–475,1214–1241 memakai ambient, hemisphere, key/fill/rim, point light, ACES Filmic, exposure, fog, PCFSoftShadowMap dan rasio piksel adaptif. Jalur software dapat mengurangi AA dan bayangan. visualPresetEngine.ts:368 memuat siang outdoor, interior siang, pagi/sore, lampu indoor, malam misteri dan mendung. :1152 memodulasi kontras dan saturasi secara terbatas. Belum ditemukan grading LUT, penajaman khusus atau pantulan lingkungan terkalibrasi pada jalur stage yang ditinjau. DOF tersimpan tetapi effectiveDofActive=false (:1456, VisualSettingsPanel.tsx:625).

worldBuilder.ts:56,354,456,549,645,666–702 membuat warna, tekstur canvas, variasi roughness, MeshStandardMaterial, strip AO dan bayangan kontak lokal. Ini membantu pembacaan volume, namun tidak menjamin oklusi dinamis, pantulan kaca dan cahaya pantul yang meyakinkan. :1271–1280 membuat gedung 520 × 680 × 420 cm dari kotak, pelat atap dan siluet pintu. Tidak ada ruang masuk. :1281 memakai dedaunan polihedral. Jalan datar, variasi vegetasi minim, latar warna dan absennya set berlapis berpotensi membuat dunia kosong. Perbaiki detail geometri, kedalaman bukaan, tepi, variasi roughness, skala tekstur dan pencahayaan ruang sebelum menambah efek. Jangan menyimpulkan kualitas video dari editor.

Target 1080 × 1920 pada 30 fps, bukan hasil ukur. mp4ExportEngine.ts:26–30,240,466–472 memuat jalur FFmpeg/WebCodecs dan validasi H.264/AAC. server.ts:3047–3958 menangani job. Belum diuji FPS aktual, frame drop, memori, detail rambut saat bergerak, banding, clipping, antialiasing hasil akhir atau kesetaraan warna preview dengan ekspor. Safari/iPhone fisik tidak tersedia. Chromium SwiftShader pada lebar 390 tidak menguji WebKit, batas memori GPU, unlock AudioContext, codec, unduhan ZIP, persistensi IndexedDB atau hilangnya konteks WebGL. Uji Safari desktop dan minimal dua kelas iPhone pada mode potret, rotasi, background/resume, reload dan ekspor server.

## 6. Animasi, kamera dan produksi

**Inspeksi kode** — motionLibrary.ts:175 dan lumi.ts:144 menyediakan 40 gerak (13 dasar, 15 interaktif, 12 emosional), termasuk jalan, lari, lompatan dan gestur. motionEngine.ts mengevaluasi pose dan kontinuitas. episodeCastIntegration.ts:409,1163,1227 menyimpan snapshot, cue gerak dan ekspresi. Keyframe kamera tersedia, belum terbukti ada editor kurva per sendi lengkap. ikCollisionEngine.ts:422,798,870,1013,1047,1175 memuat IK lengan dua segmen, lintasan, collision, pemisahan aktor, kontak dan koreksi ketinggian telapak. Koreksi tinggi dapat menyisakan kaki bergeser horizontal. Belum terbukti ada kunci telapak per langkah, genggaman jari atau kontak timbal balik dua aktor. worldEngine.ts:1743,2357–2480 mengatur engsel, buka/tutup, tekan, geser, pasang/lepas, gerak dan visibilitas. Jendela :1243 di worldBuilder hanya kusen dan kaca, belum ditemukan daun bergerak khusus. Uji berjalan berbelok, duduk, meraih cangkir, melewati pintu dan cut saat properti di tangan.

cameraEngine.ts:30–35,71–77,429,795,1217 memakai 9:16, gate vertikal 36 mm, FOV awal 52°, near 4 cm, far 250 m, posisi dan target, keyframe, easing serta validasi. types/productionLayout.ts:222–252 mendefinisikan 15 shot termasuk establishing, extreme wide, wide, full body, medium wide, medium, two shot, OTS, POV, insert, close-up, reaction, high/low angle dan reveal. Ada 11 mode termasuk static, pan, tilt, dolly masuk/keluar, truck, pedestal, orbit, follow, reveal dan zoom. Environmental dapat memakai wide dengan target lokasi. Belum terbukti mode khusus tanpa aktor, tracking bebas jitter, dissolve atau kesinambungan arah pandang. Pertahankan skala dunia dan aktor, atur jarak kamera, target, lensa, ruang kepala dan area aman subtitle. Uji batas frame per cut.

storyboardImportEngine.ts:258,509,1817,2098 memisahkan ekstraksi, preflight, staging dan template. storyboardCrudEngine.ts, ShotProductionPanel, TimelineTrackPanel, PemutarView dan EpisodeManagementPanel mendukung struktur story → scene → shot → cue. episodeCastIntegration.ts:218 berisi contoh khusus. Arsitektur memungkinkan cerita lain lewat data. Belum ada pembuktian dua cerita berbeda tanpa edit kode. Hindari menambah cabang per episode. Uji dua storyboard nonproduksi dengan cast, lokasi dan durasi berbeda setelah persetujuan.

AudioStudioPanel dan audioStudioEngine.ts:1924–2014 memuat narasi, dialog/VO dan kontrol bukaan mulut berbasis intensitas. Belum terbukti sinkronisasi fonem. audioCatalog.ts menyediakan 10 genre BGM dan 32 item SFX, 0 file audio mandiri terlacak. subtitleEngine.ts:116,194 menyusun dan memilih potongan kata. mp4FrameCompositor.ts menangani komposisi. Uji onset, jeda, seek, pergantian pembicara, sinkronisasi subtitle dan audio sampai frame terakhir. Ukur drift terhadap timeline bersama.

## 7. Status fitur

|Kelas|Cakupan|
|---|---|
|Lulus penuh dalam batas kasus uji|Typecheck dan build setelah workaround, pembacaan dua API daftar, konversi cm dan lensa pada nilai uji, ekspor dan validasi awal ZIP kosong, tampilnya Lumi pada dist statis|
|Sebagian atau baru teridentifikasi di kode|Character Library, NPC berbasis konfigurasi, fit otomatis, rig, ekspresi, gerak, IK, kontak, kamera, preset visual, storyboard, timeline, audio, subtitle, penyimpanan dan MP4. Tidak ada alur produksi lengkap yang dinyatakan lulus|
|Placeholder atau kontrol belum aktif|Gedung sederhana, blok generik, diagnostik aset hilang di worldBuilder.ts:969, preview sampul sementara di coverExportEngine.ts:326, DOF nonaktif|
|Gagal diuji|Instalasi standar, UI lewat Express produksi, URL paket rambut Kibo|
|Belum ditemukan|Paket NPC permanen, set gedung dengan interior terhubung, koleksi lingkungan lengkap, pustaka suara fisik, otomasi penyimpanan Git terverifikasi. Kategori nol dirinci di bagian 3|

## 8. Urutan tindakan setelah persetujuan

1. **Blokir rilis** sampai instalasi bersih dan routing produksi lulus. Selaraskan peer, kunci versi, uji build dan server aktual. Pulihkan 16 URL berdasarkan sumber sah. Tambahkan validasi manifest dan gagalkan backup bila byte wajib hilang. Jangan membuka endpoint tulis pengembangan ke publik.
2. **Kontrak aset permanen** — untuk setiap model wajib ada ID stabil dan versi, hak penggunaan, GLB geometri lengkap, lebar/tinggi/kedalaman cm terukur, konversi meter glTF, sumbu dan pivot XYZ, material, warna, tekstur, thumbnail, JSON, collider, socket interaksi, bagian bergerak dan batas gerak, kompatibilitas animasi, hash dan LOD. Uji ukuran bounding box terhadap JSON setelah impor. Bangunan harus bisa dilalui dari luar hingga ruang interior dengan lantai, ketebalan dinding, kusen, pintu, jendela, plafon, furnitur dan kamera yang dapat bergerak.
3. **Git pada tahap produksi** — simpan file fisik beserta konfigurasi dan source melalui commit dan push terverifikasi, catat SHA remote, lakukan clone baru dan cek seluruh hash serta pemuatan tanpa cache. Jika memakai LFS verifikasi objek ikut terunduh. Uji refresh, profil dan akun lain, perangkat lain dan ZIP pulang-pergi tanpa mengandalkan storage lama. Simpan data privat di luar paket publik. Tidak ada operasi Git tulis dalam P0.
4. **Standar gambar** — bandingkan frame acuan close-up, dua aktor, interior siang dan eksterior malam. Ukur clipping, tepi, bayangan, refleksi, frame time dan penggunaan memori. Pertahankan preset ringan untuk editor dan ukur perbedaan terhadap hasil akhir.
5. **Prototipe usulan** — satu NPC universal dengan dua variasi, satu rumah lengkap, satu ruas jalan dengan trotoar, pohon, lampu, satu kendaraan, satu ruang berperabot dan properti interaktif. Gunakan karakter terkunci tanpa revisi. Lanjutkan ke sekolah, toko, apartemen, rumah sakit, hotel, persimpangan, jembatan, kit interior, variasi transportasi, vegetasi, terrain, air dan langit. Produksi rambut, pakaian, sepatu dan aksesori modular berbasis uji sembilan tipe. Tidak memerlukan generator AI.

## 9. Roadmap dan kelayakan

Estimasi perencanaan untuk satu pengembang 3D full-stack dan satu artis 3D penuh waktu, dengan QA/audio paruh waktu. Minggu kalender per fase, sebagian pekerjaan bisa paralel. Kuota aset belum ditetapkan. P4 mengasumsikan gelombang awal terbatas, bukan seluruh katalog tanpa batas.

|Tahap|Estimasi|Syarat keluar|
|---|---|---|
|P0|audit ini|Keputusan pengguna|
|P1|1–2 minggu|Build, jalur aset, pemuatan dua karakter, acuan render dan pengukuran|
|P2|2–4 minggu|NPC, rumah berinterior, modul jalan dan properti tervalidasi|
|P3|1 minggu|10–15 detik, 300–450 frame pada 30 fps, 1080 × 1920, ffprobe, kontak dan drift audio diperiksa|
|P4|8–16+ minggu|Produksi per kelompok, validasi setiap file dan anggaran GPU|
|P5|3–5 minggu|Grounding, IK, interaksi, framing dan kontinuitas lolos tes|
|P6|3–5 minggu|Dua cerita berbeda tanpa perubahan kode, subtitle dan audio sinkron|
|P7|2–3 minggu|Safari/iPhone, optimasi, clone bersih, ZIP, deploy dan rollback teruji|

Total berurutan 20–36+ minggu. Dengan awal segera, kisaran kasar Mei–Agustus 2027 atau lebih lama. Estimasi perlu dihitung ulang setelah P2 mengukur waktu per aset. Jalankan pemeriksaan penyimpanan P7 sejak P1 dan ambil bagian minimum P5/P6 sebelum P3 agar pengujian bermakna. Tunda penggandaan aset P4 sampai P3 lulus.

**5 Januari 2027** berjarak 17 hari kalender dari tanggal audit. Target realistis bersyarat bila segera disetujui adalah stabilisasi P1 dan bukti visual awal. Usulan 20–23 Desember untuk dependensi dan deployment, 24–29 Desember untuk integritas karakter dan baseline render, 30 Desember–5 Januari untuk regresi, perangkat dan keputusan P2. Belum memperhitungkan hari libur atau penundaan persetujuan. Tidak cukup dasar menjanjikan seluruh P1–P7 pada tanggal tersebut.
