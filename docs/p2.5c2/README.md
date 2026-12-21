# P2.5C.2 · Smart Animation & Cinematic System

Perluasan kontrak ini berlaku untuk Structured Storyboard JSON v1 dan v2, termasuk JSON yang tersemat dalam PDF. Proyek tetap menyimpan data di World Builder dan paket episode yang sama. Gunakan referensi dasar P2.5C.1 untuk resolusi aset, identitas, continuity, timecode, preset pencahayaan, VFX dan cuaca. [Master Storyboard P2.5C.1](../p2.5c1/README.md) · [Katalog produksi](./production-catalog.json) · [Tipe produksi](../../src/types/productionLayout.ts)

## Motion manusia dan kontak

Gunakan `castPlacements` untuk `positionCm`, `yawDeg`, `pathWaypointsCm`, `motionId`, `expression`, `lookAtActorId`, `lookAtTargetCm`, `targetPropInstanceId` dan `targetAnchorId`. Gunakan `motionCues` untuk membagi tindakan. ID episode, cast, instance, shot dan lokasi menggunakan ID yang stabil. Penempatan antar-shot bisa memakai `preserveContinuity` dari kontrak dasar atau mendefinisikan titik awal secara eksplisit.

| Field motion | Tipe dan nilai |
|---|---|
| `cueId`, `actorId`, `motionId` | Teks. `actorId` merujuk instance pemeran. Empat puluh ID motion lama tersedia dalam katalog. |
| `startSec`, `endSec`, `timeBase` | Detik. `episode` atau `shot`. Gunakan `shotId` untuk referensi cue per shot. |
| `layer`, `rootMode`, `loop` | `base`, `upper_body`, `head`. `in_place` atau `root_motion`. Default berasal dari motion. |
| `speed`, `intensity` | Angka. Batas impor kecepatan 0,1–3 dan intensitas 0–1,5. |
| `blendInSec`, `blendOutSec` | Detik untuk transisi masuk dan keluar. |
| `targetRef` | Dapat memuat `actorId`, `targetCm`, `propInstanceId`, `anchorId`, `hand` dan `ikEnabled`. `contactMode` menerima `tip` (default) atau `palm`. |
| `expressionCues` | Gunakan field lama, antara lain `expressionId`, `actorId`, waktu, intensitas dan durasi blend. `lookAtActorId` atau `lookAtTargetCm` mengendalikan pandangan. |

Gunakan `prop_bed_single` dengan penempatan `targetPropInstanceId` dan pose awal `lie_down`, kemudian motion `wake_up`. Evaluator menyesuaikan ketinggian torso pada permukaan kasur. Untuk interaksi lain, rangkai motion pendekatan, jangkauan dan aktivitas dengan `world.propCues`. Operasi yang telah tersedia ialah `open`, `close`, `press`, `release`, `slide`, `attach`, `detach`, `set_state`, `visibility`, `mechanical`, dan `move`. Pakai `contactTimeSec` atau `contactFrame` pada 30 FPS untuk menentukan saat kontak. `contactPositionCm` opsional memberi override IK dalam ruang dunia sambil mempertahankan anchor genggam aset. `attach` dengan aktor penerima mengganti pemilik pada kontak, lalu prop mengikuti telapak pemilik. Untuk serah terima, beri kedua pemeran titik pertemuan yang sama dan arah badan yang membuat target terjangkau. `detach.targetPositionCm` menentukan posisi peletakan dengan koreksi tinggi permukaan.

## Cue sinematik `world.cinematicCues`

Gunakan array opsional maksimal 512 cue. Setiap cue wajib memiliki `id` unik, `kind`, `target: {kind:"actor"|"prop", id:string}`, `startSec` dan `endSec`. Waktu dalam detik episode pada rentang 0–14400, atau relatif terhadap awal shot bila `shotId` diberikan. Beri `locationId` untuk membatasi cue ke lokasi. `endSec` harus sesudah `startSec`. Durasi internal paling sedikit 0,05 detik. Field opsi berlaku seperti ini.

| Field | Tipe, default dan aturan |
|---|---|
| `easing` | `linear`, `ease_in`, `ease_out`, `ease_in_out` (default). |
| `intensity` | Angka 0–4, default 1. Pengali amplitudo atau stopwatch. |
| `holdEnd` | Boolean. Default aktif untuk `travel`, `teleport`, `scale`, `modular_shape` dan `fold`. Cue tanpa hold berakhir pada batas waktu. Gunakan cue balik eksplisit untuk mekanisme yang harus menutup atau membuka kembali secara halus. |
| `pointsCm`, `routeId` | `travel` pada properti. Dua hingga 128 titik XYZ, atau ID `location.productionRoutes`. Sepanjang garis rute, posisi mengikuti panjang lintasan dan easing. +X ke kanan, +Y ke atas, +Z ke depan. |
| `mode`, `wheelRadiusCm`, `gapCm` | `road`, `rail`, `water`, `air` atau `rotor`. Default mengikuti jenis kendaraan katalog. Radius roda opsional 0–300 cm. Nilai 0 menggunakan estimasi model. `gapCm` 0–4000 memberi jarak kendaraan yang memakai rute dan interval yang sama. |
| `clearanceCm` | 0–300 cm, default 0. Bila positif, rute berhenti sebelum collider solid pada koridor. Gunakan radius yang sesuai lebar kendaraan. |
| `propInstanceId`, `anchorId`, `exitAnchorId` | `ride` pada pemeran manusia. ID prop pengangkut, anchor duduk atau pijak, dan anchor tujuan opsional. Gunakan `driver_seat`, `passenger_seat_1`, `inside`, `step_on` atau ID nyata yang tercantum pada aset. |
| `enterSec`, `exitSec` | Durasi blend naik dan turun pada `ride`. Masing-masing 0–30 detik, default 0,35. Sinkronkan dengan `doorRatio`, `liftRatio` atau `stepRatio` dari cue mekanisme. |
| `offsetCm` | Posisi relatif atau arah perpindahan. Tiga komponen XYZ, masing-masing dibatasi ke ±100.000 cm. Default {x:0,y:100,z:0}. |
| `scaleXYZ` | Faktor per sumbu, 0,02–25 per cue. Dikalikan ukuran instance dari profil atau Smart Creature Scale. Default 1 per sumbu. |
| `channel`, `from`, `to` | `openRatio`, `slideRatio`, `doorRatio`, `liftRatio`, `stepRatio`, `wheelSpinDeg`, `steeringDeg`, `rotorDeg`. Nilai awal 0 dan akhir 1. Kanal rasio dibatasi 0–1 saat diterapkan. Kanal sudut memakai derajat. |

### Fenomena

| `kind` | Perilaku |
|---|---|
| `hover` | Mengangkat target dengan amplitudo `offsetCm` dan gelombang ringan. |
| `reverse_gravity`, `gravity_direction` | Translasi dan rotasi terarah pada target. Gunakan cue ini untuk ilusi sinematik dan sisakan clearance di jalur. |
| `scale` | Mengubah dimensi instance, pose rig, bounding box, anchor dan framing. Profil sumber dapat tetap digunakan oleh instance lain. |
| `freeze`, `slow_time`, `fast_time` | Menyetel laju jam target. Freeze 0×, slow 1/(1+intensity), fast 1+intensity. Setelah cue berakhir, sampel melanjutkan waktu target dari posisi jam yang telah terintegrasi. Pose pemeran disampel dalam shot aktif. |
| `teleport` | Memindahkan target di tengah progres yang sudah diberi easing. Untuk portal visual, tambahkan `world.fantasyCues` dengan preset `portal` atau `teleport`. |
| `animate_object` | Menggerakkan prop dan/atau memutar kanal mekanisme yang didukung model. Untuk mimic gunakan pemeran `mimic` dan motion `disguise` / `react`. |
| `modular_shape`, `fold` | Menggerakkan bagian yang memang mempunyai kanal pivot, seperti penutup, flap atau panel. |
| `independent_shadow` | Siluet 2D bertekstur di permukaan dunia dengan offset dan timing terpisah. Bayangan material dari key light tetap mengikuti pencahayaan standar. |

Untuk kendaraan, author fase masuk, duduk, jalan, berhenti dan keluar sebagai rangkaian `propCues` serta `travel`/`ride`. Untuk lift, sertakan lantai dan titik turun pada ketinggian tujuan. Untuk eskalator, gunakan `step_on` dan `step_off` serta jalankan `stepRatio` dari 0 ke 1. Gunakan jalur yang sudah bebas geometri, termasuk clearance kendaraan di tikungan. Mode `gapCm` cocok untuk rombongan dengan waktu mulai dan durasi sama.

Gabungkan motion dan mekanisme sesuai fungsi aksi. Mendorong atau menarik memakai `reach` dan `move` dengan easing yang sesuai. Membuka dan menutup pintu memakai `open`/`close` dan anchor gagang. Gunakan `sit` dengan seat anchor untuk posisi kerja, `hold_phone`/`type_phone` untuk smartphone, serta `reach`, `hold_phone` atau `talk` sebagai lapisan tangan dan gesture sesuai storyboard. Posisi laptop, stik game dan meja ditetapkan melalui attachment atau target IK. Motion sementara dapat diganti dengan cue pose lebih spesifik pada shot lain tanpa menambah profil karakter.

## Pemeran nonmanusia

Gunakan `cast[].creature.assetId` dan pengaturan ukuran P2.5C.1. Gunakan `castPlacements[].creatureMotion`, `creatureExpression`, `pathWaypointsCm`, `lookAtActorId`, `lookAtTargetCm` untuk aksi, serta `followActorId` dan `followDistanceCm` (10–10.000 cm, default 90) untuk mengikuti pemeran. Terbang, berenang dan memanjat menggunakan waypoint XYZ. `creatureMotions` dalam katalog mencakup semua ID lama dan tambahan `sit`, `sleep`, `eat`, `land`, `climb`, `reach`, `vanish`, `emerge`, `disguise`. Gunakan gerakan sesuai anatomi. Misalnya `fly` untuk burung, `swim` untuk ikan, `climb` untuk laba-laba dengan lintasan yang sesuai dan `reach` untuk humanoid monster.

## Kamera dan cahaya

Pertahankan 15 jenis shot dan 11 mode kamera. `medium_wide` mencakup medium long. `medium` dengan lensa dan jarak yang sesuai mencakup medium close-up. `close_up` atau `insert` dapat membuat detail ekstrem. `rollDeg` menghasilkan Dutch angle. `pedestal` dengan target/keyframe dapat membentuk crane. Pakai `follow`, `subjectRef` dan `followOffsetCm` untuk tracking, atau keyframe posisi dan target melalui `cameraSpec.keyframes`. Gunakan 9:16, focal length atau FOV, jarak kamera dan anchor lokasi untuk komposisi.

`cameraSpec.tracking` bersifat opsional. `fitSubject` (default true) menyesuaikan jarak terhadap bounds satu atau dua subjek. `dampingSec` 0–1 (default 0,14) dan `leadSec` 0–0,75 (default 0) mengambil sampel waktu terkait dalam shot yang sama agar seek tetap konsisten. `headroom` −0,25–0,35 (default 0,08) adalah fraksi tinggi subjek. `thirds` −1 hingga 1 (default 0) menggeser komposisi secara horizontal. Kamera masih menggunakan `fallbackWaypointsCm` saat jalur ke target terhalang. Shot dengan `allowCrop:true` mengizinkan komposisi yang memotong subjek. Gunakan preset cahaya dan cue VFX asli untuk ruang, eksterior dan anomali. Pengaturan kualitas preview dan render produksi tetap mengikuti pipeline lighting P1.3.

## Lima storyboard yang dapat diimpor

- [A · Aktivitas kamar](./test-a-aktivitas-kamar.json)
- [B · Serah terima smartphone](./test-b-serah-terima.json)
- [C · Pikap, lift dan eskalator](./test-c-transportasi.json)
- [D · Hewan dan monster](./test-d-hewan-monster.json)
- [E · Dunia Aneh](./test-e-dunia-aneh.json)

## Bukti produksi

- [Laporan verifikasi, hasil pengujian, dan batas implementasi](./VERIFICATION.md)
- [Video demonstrasi renderer produksi](./demonstrasi-renderer.mp4)
- [Contact sheet 20 frame](./contact-sheet.webp)
