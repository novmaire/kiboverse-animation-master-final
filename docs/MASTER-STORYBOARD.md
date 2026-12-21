# KIBOVERSE · Master Storyboard produksi

Gunakan `kiboverse-structured-storyboard-v2`, `schemaVersion: 2`, dan satuan sentimeter. Impor storyboard v1 dan PDF dengan JSON tersemat tetap tersedia. Untuk memindahkan proyek beserta VO dan audio lokal, ekspor ZIP episode. Untuk dokumen naratif baru, mulai dari JSON storyboard.

## Kontrak dan katalog

| Bagian | Referensi |
|---|---|
| Field inti, default, satuan, asset resolution, cast, Smart NPC, denah, Auto Expansion dan validasi | [Master Storyboard P2.5C.1](./p2.5c1/README.md) dan [referensi field](./p2.5c1/field-reference.md) |
| Motion manusia dan creature, gesture, IK, anchor, kamera, interaksi, kendaraan, cuaca, VFX dan fenomena | [Master Storyboard P2.5C.2](./p2.5c2/README.md) |
| Audio, alignment, subtitle, cover, preview dan ekspor | [Kontrak produksi P2.5C.3](./p2.5c3/README.md) |
| ID karakter, aset, motion, cuaca, fenomena, kamera dan file audio | [Production catalog yang dapat dibaca mesin](./p2.5c3/production-catalog.json) |
| Tipe terkini di aplikasi | [Model produksi](../src/types/productionLayout.ts), [kontrak impor](../src/studio/episodeCastIntegration.ts), [evaluator sinematik](../src/studio/cinematicTimeline.ts) |

## Posisi dan kontak tubuh

Koordinat dunia memakai +X ke kanan, +Y ke atas, dan +Z ke depan. `positionCm` adalah posisi root, umumnya titik pijak. `yawDeg: 0` menghadap +Z. Untuk menghadap sebuah titik, tentukan `yawDeg` dari `atan2(target.x - position.x, target.z - position.z)` dalam derajat. `lookAtActorId` dan `lookAtTargetCm` mengarahkan kepala dan tatapan. Gunakan cue atau rotasi root untuk mengubah arah badan.

- Untuk berbaring, isi `targetPropInstanceId` dengan ID instance kasur, letakkan root di dalam panjang kasur dan gunakan `initialPose: "lie_down"`. Periksa arah kepala terhadap bantal dari tampak samping. Gunakan `wake_up` untuk transisi, kemudian pindahkan titik pijak keluar sisi kasur saat gerakan berjalan dimulai.
- Untuk duduk, pakai cue `sit` yang merujuk `targetRef.propInstanceId` dan anchor kursi. Pada kendaraan gunakan `world.cinematicCues` jenis `ride` dengan `driver_seat` atau anchor penumpang sesuai aset serta anchor naik dan turun. ID anchor berasal dari definisi aset.
- Untuk mengambil atau memberikan barang, tulis posisi kedua pemeran dan arah badan terlebih dahulu. Gunakan `propCues.contactTimeSec`, target `anchorId`, dan bila diperlukan `contactPositionCm`. `motionCues.targetRef.contactMode: "palm"` cocok untuk memegang, sedangkan `tip` untuk menekan. Pertahankan target dalam jangkauan dan beri waktu untuk mendekat.
- Untuk kamera, tulis `positionCm`, `targetCm`, FOV atau lensa, dan `fallbackWaypointsCm` bila diperlukan. Gunakan establishing shot agar konteks terlihat. Jaga karakter tetap pada skala aslinya. Tinjau hasil preflight untuk obstruction, framing, dan perubahan garis aksi.
- Untuk kontinuitas, gunakan ulang ID instance pemeran, prop dan lokasi. Gunakan `preserveContinuity` atau pose awal eksplisit sesuai kebutuhan cut. Tulis waktu absolut dalam detik kecuali cue memakai `timeBase: "shot"` atau kontrak cue yang memang menyatakan waktu relatif terhadap shot.

## Memulai episode baru

1. Impor JSON melalui **Storyboard → Impor Otomatis Storyboard**. Periksa hasil resolusi, cue, lokasi dan kamera sebelum menyetujui.
2. Di **Audio Studio**, impor VO tunggal atau masuk ke multi-voice untuk memetakan file per pembicara atau per cue. Impor timestamp bila tersedia. Tinjau hasil estimasi alignment dan gunakan penyesuaian durasi timeline sebelum mengunci timing.
3. Pilih musik dan ambience dari katalog. Kaitkan ambience ke adegan bila diperlukan. Tambahkan SFX manual atau dari cue storyboard, lalu periksa volume, ducking, dan meter.
4. Di **Pemutar**, periksa audio, blocking, transisi kamera dan subtitle pada beberapa timecode. Koreksi cue, pilih preset subtitle atau impor konfigurasi sendiri. Gunakan **Sampul** untuk membuat cover dari frame 3D.
5. Ekspor ZIP untuk backup. Untuk publikasi, pilih MP4 **Final 1080 × 1920** 30 fps dan periksa hasil bersuara. Mode draft 540 × 960 tersedia untuk peninjauan.

[Contoh storyboard Kibo dan Lumi](./p2.5c3/storyboard-produksi.json) · [Pemetaan berkas VO contoh](./p2.5c3/storyboard-produksi-vo.json) · [MP4 demo produksi](./p2.5c3/demo.mp4) · [Storyboard verifikasi 120 detik](./p2.5c3/storyboard-120-detik.json) · [Laporan verifikasi](./p2.5c3/VERIFICATION.md)
