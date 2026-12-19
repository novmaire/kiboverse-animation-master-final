# Universal NPC Face

| Rig uji tanpa rambut | Perempuan | Laki-laki |
|---|---|---|
| 15 ekspresi | [Lembar ekspresi](npc_female-expressions.png) | [Lembar ekspresi](npc_male-expressions.png) |
| Depan, tiga perempat, samping, warna kulit, cahaya | [Sudut](npc_female-angles.png) | [Sudut](npc_male-angles.png) |
| 9 kepala | [Bentuk](npc_female-heads.png) | [Bentuk](npc_male-heads.png) |
| Kedipan, bicara, tertawa | [Urutan frame](npc_female-motion.png) | [Urutan frame](npc_male-motion.png) |
| 1080 × 1920 | [Eksterior](npc_female-full.png) | [Eksterior](npc_male-full.png) |

Di tab Karakter buka Wajah lalu Universal NPC Face. Untuk cast NPC gunakan
`faceStyle` bernilai `npc_female` atau `npc_male` dan kunci `expression` dari
expressions.json. Gunakan profil NPC baru untuk menghindari perubahan pada
profil aktif. Pilihan wajah tidak memasang rambut.

PNG RGBA di public/assets/catalog/face menyimpan lapisan transparan. Renderer
menggambar ulang bentuk vektor dari src/studio/npcFace.ts di atas warna kulit
untuk menginterpolasi gerak, mengatur rasio UV dan menerima lip-sync. ZIP
menyimpan ID, ekspresi dan tekstur kepala komposit. Gerak interaktif memerlukan
versi aplikasi yang mengenal ID ini.

## Uji

Jalankan `node --import tsx tests/npc-faces.mjs` dan `node tests/permanent-assets.mjs`.
Bundel `tests/npc-render.js` dengan esbuild untuk browser. Muat bundel di
halaman uji kosong dengan WebGL2. Panggil `window.makeFaces(0)` untuk perempuan
atau `window.makeFaces(1)` untuk laki-laki. Hasil berupa data URL PNG.
`await window.testPackages()` memeriksa snapshot dan ZIP dalam memori,
lalu `window.testLips()` menguji input mulut. Lembar gerak berisi sampel
waktu dari renderer. Tidak ada audio rekaman atau episode yang dibuat.
