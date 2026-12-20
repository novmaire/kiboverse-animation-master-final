# Master Storyboard · P2.5C.1

Gunakan **Storyboard → Impor Otomatis Storyboard (PDF / JSON)**. Aplikasi menampilkan hasil pencarian aset dan rencana lokasi sebelum pengguna memilih **Konfirmasi & Bangun Episode**. Proyek menyimpan hasil yang sudah dibangun, sehingga lokasi yang dipakai ulang tidak berubah ketika shot berganti atau proyek dibuka lagi.

## Kontrak yang digunakan aplikasi

| Topik | Field dan aturan |
| --- | --- |
| Format | Akar berupa objek JSON dengan schema kiboverse-structured-storyboard-v1 atau kiboverse-structured-storyboard-v2 dan schemaVersion 1 atau 2. Pembungkus kiboverse-episode-json-v2 memakai field episode. Format PDF memakai lampiran JSON terstruktur, misalnya kiboverse-storyboard.json. |
| Identitas episode | episodeTitle, cast, dan scenes diperlukan untuk produksi. Isi episodeId dan ID setiap adegan, shot, dan pemeran secara eksplisit agar referensi stabil. draftId, slug, genre, language, premise, hook, targetDurationSec, dan scriptText opsional. Bahasa bawaan id. |
| Narasi | scriptText menyimpan naskah penuh. cues menyimpan setiap potongan dengan id, kind, speakerId, speakerName, text, startSec, endSec, serta sceneId atau shotId bila perlu. kind narration dan dialogue dapat dipakai bersama. |
| Timeline | Durasi shot memakai durationSec positif. Urutan scenes lalu shots menentukan susunan timeline. startSec dan endSec membantu pemeriksaan. Gunakan waktu detik absolut untuk cue narasi dan MM:SS.mmm untuk tampilan. Untuk propCues dan motionCues, timeBase shot memakai detik lokal shot. contactFrame pada propCues menggunakan 30 FPS. |
| Koordinat | X ke kanan, Y ke atas, Z ke depan. Ukuran dan posisi dalam cm, rotasi dalam derajat, scale faktor tanpa satuan. Gunakan bentuk objek dengan x, y, z. |
| Pemeran tetap | Untuk Kibo dan Lumi, gunakan kind library dengan ID sourceCharacterId sesuai katalog. Dalam resep Auto Build, nama persis Kibo atau Lumi juga dikenali bila sumber tidak ditulis. Profil master dipakai seperti tersimpan. |
| NPC | kind npc, castId, name, serta smartNpc true untuk pemilihan profil berdasarkan age, gender, profession, environment, style dan isi pustaka. Lihat daftar profesi dan konteks yang diterima pada katalog. count 2–24 dapat dipakai untuk kelompok yang memiliki castId unik. Pakai ID anggota yang diekspansi saat dibutuhkan. |
| Hewan dan monster | Isi cast[].asset dengan ID, nama, atau permintaan terstruktur untuk resolusi, atau gunakan creature.assetId langsung. creature menerima scale, scaleXYZ, dimensionsCm, proportionsLocked, color, expression, dan instanceSizes menurut actorId. Shot mengatur creatureMotion dan creatureExpression. |
| Denah eksplisit | world.locations, propDefinitions, propInstances, propCues, secondaryCues, assetRefs, fantasyCues, dan defaultLocationId diterima sesuai kontrak yang ada. Lokasi fisik menyimpan ukuran, bounds, modules, openings, walkableAreas, stairs, zones, productionRoutes, dan cameraAnchors. |
| Resep dunia | world.autoBuild.locations menerima locationId, asset, name, seed, sky, lighting, population, expansion, props, effects. autoCamera berlaku di dalam autoBuild dan bernilai true secara bawaan. Resep dikompilasi ke world.locations dan properti kanonis. Simpan satu ID untuk setiap lokasi, lalu gunakan scene.locationId yang sama ketika kembali. |
| Ekspansi | expansion dapat berupa true atau objek dengan blocks, extentCm, direction, population, dan viewDistanceCm. Arah menerima north +Z, south −Z, east +X, dan west −X. Blok panjang 2.650 cm. Tanpa jumlah blok, kebutuhan dihitung dari posisi, waypoint, ukuran pemeran, dan proyeksi cakupan kamera yang dibatasi sesuai anggaran. |
| Populasi | population menerima npc, vehicles, vegetation, buildings, props secara independen. Nilai berupa sepi, rendah, normal, ramai, sangat-ramai, atau angka 0–1 untuk custom. NPC latar ditambahkan hanya jika npc diatur secara eksplisit. Di zona sekolah, rumah sakit, pasar, atau perumahan, peran latar memakai profesi dan konteks Smart NPC yang didukung. |
| Properti | Dalam resep, gunakan instanceId, asset, positionCm, rotationDeg, surfaceId opsional untuk meja, dan relocate sebagai izin menggeser penempatan. Sistem mencoba posisi pada grid dan memeriksa elevasi, overlap, dan zona terbatas. Untuk interaksi, propCues merujuk targetInstanceId, operation, actorId, hand, anchorId, timeBase, startSec, endSec, dan field operasi. |
| Cuaca dan VFX | effects pada resep menerima asset dan parameter FantasyCue. Hasilnya disimpan di world.fantasyCues dengan presetId, positionCm, direction, sizeCm, intensity, speedCmSec, density, color, startSec, durationSec, shotId, dan attachment. Tanpa shotId gunakan waktu episode. |
| Adegan dan shot | scene.locationId merujuk lokasi. castRefs dan castPlacements menghubungkan shot dengan castId. actorId opsional dapat membedakan instans dari satu entri. Gunakan positionCm, yawDeg, visible, lookAtActorId, motionId, rootMode, expression, gesture, atau pathWaypointsCm. routeId mengembangkan rute yang sudah ada menjadi waypoint. Jika posisi dihilangkan ketika pemeran berlanjut dalam adegan yang sama, assembler memakai posisi akhir sebelumnya. |
| Kamera | cameraSpec memakai 15 shot dan 11 mode kamera yang sudah tersedia. Kamera dengan posisi atau keyframe eksplisit dipertahankan. cameraAnchorId dapat berisi ID atau label anchor di lokasi. Saat tidak ada posisi, establishing memakai anchor perluasan jika ada. Format produksi bawaan 9:16. |
| Cahaya dan audio | lightingSpec tersedia pada lokasi, adegan, dan shot. visualSpec menyediakan opsi episode. audioStudio, subtitleConfig, voAssetId, bgmTrackId, sfxCueIds, subtitleChunks, dan wordTimestamps memakai kontrak lama. Gunakan waiting_vo jika rekaman belum disiapkan. |
| Resolusi aset | Katalog diperiksa berdasarkan ID, nama, alias, metadata, kategori, tag, dan batas ukuran. asset dapat berupa string atau objek dengan id, name, category, tags, maxSizeCm, allowAlternative, dan required. ID eksplisit dipertahankan. Alternatif memerlukan allowAlternative true dan ditampilkan di preflight. required bawaan true. Aset penting yang hilang memblokir build otomatis. |

[Referensi semua field dan tipe produksi](field-reference.md) · [Katalog mesin dengan motion, kamera, NPC, makhluk, dan preset](production-catalog.json) · [Metadata dan ID 267 aset dunia](../../public/assets/world/p2.5b/catalog.json)

### Migrasi v1 dan v2

JSON lama yang sudah berisi world.locations dapat langsung diimpor dengan alur sebelumnya. Untuk mengotomatiskan bagian tertentu, pertahankan cast, scenes, cue, dan world yang sah, lalu tambahkan world.autoBuild untuk ID lokasi yang ingin dirakit. Lokasi yang sudah dimaterialisasi dengan ID sama dipakai kembali. Setelah build, ekspor episode JSON atau ZIP menggunakan editor. Hasil ekspor menyimpan data lokasi fisik dan metadata assembly, sehingga membuka ulang tidak menjalankan pembentukan dunia lagi.

Pilih **World Auto Expansion** pada Lokasi & Properti untuk membuat pratinjau denah dan jumlah modul, menerapkan perubahan hanya pada lokasi terpilih, mengunci lokasi atau objek tertentu, atau melakukan undo. Regenerasi hanya mengulang blok pada satu arah. Untuk menyimpan keputusan casting saat impor ulang, kunci pemeran dan pilih **Pertahankan Override Lokal**.

## Contoh produksi yang lulus impor

| Fixture | Cakupan | Contoh JSON | Render aplikasi |
| --- | --- | --- | --- |
| A | Perumahan, pusat kota, 3 adegan, 5 shot, dan lokasi kembali | [v2](test-a-perumahan-kota.json) | [Sebelum dan sesudah](housing-comparison.webp) · [Pusat kota](city.webp) |
| B | Dua ruang rumah, lokasi sekolah, Smart NPC, penempatan properti, dan cue mekanis | [v1](test-b-aktivitas-interior.json) | [Interior](interior.webp) |
| C | Pulau anomali, jalur tambahan, hewan, monster 20 m, hujan, portal, dan VFX attachment | [v2](test-c-dunia-anomali.json) | [Dunia anomali](anomaly.webp) |

## Validasi dan batas tahap

Hasil otomatis mencakup impor tiga storyboard, PDF berlampiran JSON, determinisme seed, sambungan jalur, collision, resolusi alternatif, penyimpanan JSON/ZIP, kontinuitas lokasi dan properti, serta regenerasi dan kunci per lokasi. Bukti visual memakai satu pasangan pembandingan dengan kamera yang sama, ditambah sampel pusat kota, interior, dan dunia anomali. [Hasil pengujian](validation-results.json) · [Uji Chromium, viewport ponsel](ui-results.json)

Auto Build bekerja dari instruksi terstruktur. Perluasan berupa koridor dan blok modular, dengan anggaran delapan blok tambahan per lokasi dan batas 3.900 modul pada perluasan. Diagnostik rute dan framing tetap perlu diperiksa pada shot yang memakai kondisi ekstrem. Kendaraan latar otomatis ditempatkan di luar jalur gerak. Animasi perilaku lalu lintas yang kompleks ditangani tahap lanjutan. Geometri arsitektur dibentuk ketika lokasi aktif, dengan kelompok instancing per blok, geometri dan material bersama, serta batas jarak properti blok saat preview diputar. Renderer ekspor menggunakan detail penuh. Audio final, subtitle final, ekspor final, dan animasi kompleks berada di tahap berikutnya. Safari di iPhone fisik belum diuji.
