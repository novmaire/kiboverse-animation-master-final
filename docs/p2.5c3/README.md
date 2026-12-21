# P2.5C.3 · Kontrak audio, subtitle, dan ekspor

Kontrak ini memperluas storyboard v1/v2 tanpa mengubah tipe scene, shot, cast atau dunia. Referensi lintas tahap ada di [Master Storyboard produksi](../MASTER-STORYBOARD.md).

## Audio dan waktu

| Field | Tipe dan perilaku |
|---|---|
| `audioStudio.voMode` | `single` untuk VO tunggal, `multi_voice` untuk cue/pembicara. File MP3, WAV, M4A, dan AAC dapat dipilih sejauh decoder perangkat mendukung. |
| `audioStudio.singleVo` | `mediaId`, `startOffsetSec`, `trimInSec`, `trimOutSec`, `volume`, `pan`, `fadeInSec`, `fadeOutSec`, `muted`. Trim adalah keputusan pengguna. |
| `audioStudio.speakers[]` | `speakerId` stabil mengikuti `castId` untuk dialog. Narator luar layar memakai `narrator`. Ada gain, mute, solo, offset, trim dan fade per track. |
| `audioStudio.cueVoMap` | Pasangan `cue.id` → `mediaId`. `cue.voAssetId` juga diterima. Hubungkan media yang sudah ada di proyek atau impor WAV per cue dari UI. ZIP menyertakan media yang digunakan. |
| `cues[]` | `id`, `kind`, `speakerId`, `speakerName`, `text`, `startSec`, `endSec`, referensi shot/scene opsional dan kontrol VO. Cue dengan file tersendiri dapat memperpanjang durasi episode sampai ujung media yang dipilih. Preflight menandai perbedaan timing. |
| `wordTimestamps[]` | `{word,startSec,endSec}`, waktu episode. Dukung impor timestamp dan penyesuaian manual. Waktu di dalam kata diperkirakan bila belum ada timestamp per grapheme. |
| `graphemeTimestamps[]` | `{index,startSec,endSec}`, indeks 0-based pada grapheme Unicode teks asli, termasuk spasi dan tanda baca. Waktu episode. Waktu kelompok diambil dari grapheme terlihat pertamanya bila tersedia. |
| `timingSource` | `planned`, `estimated_local` atau `imported_timestamp`. Analisis envelope lokal membantu alignment segmen. Label estimasi tetap ditampilkan. |
| `timingLocked` | Boolean pada cue atau shot. Mengunci koreksi otomatis yang didukung. Editor subtitle memisahkan `subtitleText` dan `subtitleSegments` dari narasi asli. |
| `audioStudio.bgmTracks[]` | Pilih `genreId` dari katalog. `sceneId` membatasi track ke rentang scene. `bus: "ambience"` juga terpasang otomatis untuk ID awalan `amb_`. Ada loop, offset, trim, volume, pan, mute, solo, fade dan crossfade. |
| `audioStudio.sfxCues[]` | Pilih `catalogId`, beri `startSec` dan `durationSec`, dengan gain, pan, trim, mute, solo dan fade opsional. |
| `audioStudio.autoPlaceSfx` | Opsional saat impor. Menurunkan SFX dari marker langkah pada motion yang didukung, cue properti, travel, teleport, scale, dan preset VFX tertentu. Setelah dihasilkan, edit seperti cue SFX biasa. |
| `audioStudio.mixer` | Master, narasi, dialog, musik, efek suara, ambience, solo, limiter dan ducking. Audio master menggunakan waktu episode yang sama dengan gambar. |

Pengaturan subtitle memakai kanvas referensi 1080 × 1920. Mode default `character-by-character` membagi teks asli dalam kelompok minimal dua grapheme terlihat dan menggabungkan sisa satu grapheme. Segmen yang memang hanya satu grapheme ditampilkan sekaligus. Mode `word-by-word` dan `line-by-line` tersedia. `revealSpeed` 0,25–4, `positionXPercent`, `positionYPercent`, `maxWidthPercent`, `safeMarginPercent`, dan `maxLines` mengatur tata letak. Style mencakup font, ukuran, weight, warna, outline, alignment, opasitas, spasi huruf dan baris, bayangan dan latar. Preview dan burn-in menggunakan compositor bersama. SRT/VTT membawa teks dan waktu per segmen. Preset style dapat diunduh dan diimpor sebagai JSON.

## Katalog audio

Koleksi berisi **80 WAV aktual**, terdiri dari **13 BGM**, **52 SFX** dan **15 ambience**. Seluruh 32 ID SFX asli dipertahankan. Penambahan mengisi kebutuhan efek yang belum terdaftar. BGM mencakup fantasi, petualangan dan cinematic dengan tetap mempertahankan ID lama. File katalog adalah sintesis original tanpa sampel pihak ketiga dan tersedia di bawah CC0 1.0. [Manifest audio](../../public/assets/audio/catalog.json) · [Lisensi](../../public/assets/audio/LICENSE.md) · [Generator](../../assets-src/audio/generate.py)

Berkas `vo-*.wav` dalam folder ini adalah dialog dan narasi Bahasa Indonesia untuk pengujian, disintesis lokal dengan eSpeak NG 1.52, suara `id`, dari naskah fixture. Aplikasi menerima VO eksternal, termasuk hasil Google AI Studio, tanpa memerlukan API TTS. Audio VO contoh digunakan untuk pengujian, bukan bagian dari katalog 80 aset.

## Ekspor dan batas

Preset final H.264/AAC stereo 48 kHz, 1080 × 1920, 30 fps dan preset bitrate awal 10 Mbps. Draft 540 × 960 memakai timeline serta tata letak subtitle yang sama. Server FFmpeg tersedia bila dikonfigurasi. Browser dapat memilih WebCodecs hanya setelah probe H.264 dan AAC berhasil. Batas job saat ini 240 detik, dengan storage, CPU dan memori yang memadai. Jalur server memakai batch kecil dan cleanup pada pembatalan. Set kosong dengan kamera tetap dapat menyimpan perubahan gambar saja dan mengisi frame yang sama hingga cue berikutnya.

Alignment lokal berbasis envelope dan batas file. Lip-sync berbasis amplitudo dan bentuk mulut prosedural untuk pembicara yang dipetakan. Keduanya belum menyediakan forced alignment atau viseme fonetik. Pitch SFX, sidechain berbasis fonem, dan jaminan decode untuk seluruh kombinasi kontainer/codec belum tersedia. Peringatan kamera adalah sampel evaluasi per shot, sehingga periksa gerakan antara sampel melalui preview. Safari iPhone fisik memerlukan pengujian perangkat.
