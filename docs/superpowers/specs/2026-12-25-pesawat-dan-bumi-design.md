# Desain Tambahan: Pesawat CC0, Bumi Detail, dan Mode Terbang di Permukaan

Tanggal: 2026-12-25
Status: disetujui (revisi masuk otomatis tanpa tombol)
Melanjutkan: `docs/superpowers/specs/2026-12-24-jelajah-antariksa-design.md`

## 1. Permintaan dan Keputusan yang Sudah Dipilih

Pemilik proyek meminta tiga perubahan setelah memainkan versi saat ini:

1. Pesawat terlihat jelek. Cari aset pesawat gratis.
2. Pemain bisa "masuk Bumi" dan melihat pegunungan serta lanskap permukaan.
3. Pesawat terlalu kecil di layar.

Pilihan pemilik pada 2026-12-25:

- **Pengalaman Bumi:** mode terbang di permukaan yang dimasuki **otomatis**. Tidak ada tombol atau tombol pintas untuk masuk. Saat pesawat mendekati Bumi, permainan langsung bertransisi ke lanskap permukaan sehingga tekstur, pegunungan, dan langit langsung terlihat. Pemain bisa kembali ke orbit lewat menu jeda. Bumi dari orbit juga dibuat lebih tajam dengan awan dan relief.
- **Aset pesawat:** Quaternius Ultimate Spaceships Pack (CC0). Tiga kapal dipilih dan menggantikan tiga pesawat prosedural lama.
- **Lanskap permukaan:** pegunungan hijau Nusantara, yaitu gunung berapi hijau dengan lembah berkabut, puncak berbatu, pesisir, laut, dan awan rendah. Tidak mengklaim lokasi geografis nyata.

## 2. Tujuan

- Tiga pesawat baru dari aset CC0 terlihat jelas, detail, dan konsisten dengan palet putih tulang, slate, amber, serta aksen biru atau hijau dari tekstur aslinya.
- Pesawat tampil jauh lebih besar di layar desktop dan mobile tanpa menutupi reticle, HUD, atau jalur pandang.
- Bumi dari orbit memiliki tekstur 4K, relief topografi, lapisan awan, dan atmosfer yang sudah ada. Detail dimuat sebelum pemain mencapai radius masuk sehingga tidak ada tekstur buram tepat sebelum transisi.
- Pemain otomatis masuk ke mode permukaan saat pesawat mencapai radius dekat Bumi. Begitu tirai transisi terbuka, lanskap pegunungan sudah dirender dan langsung terlihat tanpa langkah tambahan.
- Pemain dapat kembali ke orbit lewat menu jeda, lalu mendekati Bumi lagi untuk masuk kembali.
- Semua penambahan mengikuti arah visual yang sudah disetujui: tenang, realistis, ENERGY 1 / RHYTHM 1 / MOTION 1, aksen `#E8B15C`, tanpa glassmorphism, glow UI, atau gradien dekoratif di UI.
- Skema `localStorage` tidak berubah. `gameState` tetap menyimpan posisi dan arah orbit.

## 3. Non-Tujuan

- Tidak ada tombol, menu, atau tombol pintas keyboard untuk masuk atmosfer. Masuk terjadi otomatis karena posisi pesawat.
- Tidak ada pendaratan, berjalan kaki, karakter, atau animasi keluar pesawat.
- Tidak ada mode permukaan untuk planet selain Bumi.
- Tidak ada simulasi atmosfer, gravitasi, orbit, atau fisika terbang realistis baru.
- Lanskap permukaan adalah lanskap orisinal prosedural, bukan rekonstruksi lokasi nyata dan bukan data DEM.
- Tidak ada backend, build step, framework, akun, atau penyimpanan posisi permukaan.
- Tidak ada perubahan audio, kontrol inti, atau alur mulai, jeda, dan lanjutkan yang sudah ada, kecuali penambahan yang disebut di dokumen ini.

## 4. Aset Pesawat

### 4.1 Sumber dan Lisensi

- Paket: **Ultimate Spaceships Pack** (Mei 2021) oleh Quaternius.
- Lisensi: **CC0 1.0 Universal**, boleh dipakai, diubah, dan didistribusikan tanpa atribusi. Atribusi tetap dicantumkan di `CREDITS.md`.
- Sumber: `https://quaternius.com/packs/ultimatespaceships.html` dan unggahan OpenGameArt `https://opengameart.org/content/lowpoly-spaceships-pack`.
- Berkas diunduh: `ultimate_spaceships_-_may_2021.zip` dari OpenGameArt.
- Perubahan yang dicatat di `CREDITS.md`: tekstur diperkecil dari 2048x2048 ke 1024x1024 JPEG kualitas 82; geometri OBJ tidak diubah; skala dan titik pusat disetel di mesin.

### 4.2 Tiga Pesawat Terpilih

| ID tersimpan | Nama UI | Model Quaternius | Berkas aset | Skala model | Ukuran setelah skala (lebar x tinggi x panjang) |
|---|---|---|---|---|---|
| `ship_01` | Penjelajah | Omen | `assets/ships/omen.obj`, `omen.jpg` | 0.72 | 9.20 x 2.26 x 9.06 unit |
| `ship_02` | Perintis | Challenger | `assets/ships/challenger.obj`, `challenger.jpg` | 0.85 | 8.93 x 2.57 x 8.65 unit |
| `ship_03` | Komet | Striker | `assets/ships/striker.obj`, `striker.jpg` | 1.15 | 5.78 x 3.08 x 9.69 unit |

Nama dan ID tidak berubah agar simpanan lama tetap berlaku. Model dinormalisasi agar hidung menghadap `+Z`, atas menghadap `+Y`, dan titik pusat benda berada di pusat kotak pembatasnya.

### 4.3 Pemuatan dan Fallback

- `index.html` menambah pemetaan importmap `"three/addons/": "https://cdn.jsdelivr.net/npm/three@0.188.0/examples/jsm/"`. `js/ship.js` memuat `OBJLoader` lewat `import()` dinamis di dalam `try/catch`, bukan impor statis, agar kegagalan addon CDN tidak menggagalkan seluruh modul permainan dan fallback prosedural benar-benar berjalan.
- Tiap pesawat dimuat sebagai OBJ lokal dan satu tekstur JPEG lokal. Material memakai `MeshStandardMaterial` dengan `map` sRGB, roughness 0.55, metalness 0.25.
- Pemuatan pesawat berjalan paralel dengan tekstur planet di dalam batas waktu boot 10 detik yang sudah ada. Progres loading mencakup keduanya.
- Jika satu atau semua model gagal dimuat atau melewati batas waktu, pesawat lama hasil geometri prosedural dipakai sebagai fallback untuk ID tersebut. Tidak ada error konsol dan permainan tetap bisa dimulai.
- Model yang tiba setelah batas waktu dibuang dan teksturnya di-dispose.

### 4.4 Ukuran dan Kamera

- `WORLD.chaseDistance` turun dari 16 menjadi 12.5 dan `WORLD.chaseHeight` dari 5.5 menjadi 4.2. Titik pandang kamera naik dari `+1.4` menjadi `+1.2` di atas arah terbang.
- `WORLD.menuOrbit` menjadi radius 15.5 dan tinggi 4.5 agar pesawat di layar mulai tetap utuh dan jelas.
- Hasil yang diharapkan: pada 1280x800 pesawat mengisi kira-kira seperempat hingga sepertiga bagian tengah layar dan tetap tidak menutupi reticle di atasnya. Di mobile 844x390 dan 740x360 pesawat tetap terlihat jelas tanpa menutupi joystick.
- Nilai akhir skala dan jarak kamera diverifikasi lewat screenshot dan test E2E; angka di tabel boleh disetel selama panjang model tetap 8.5 sampai 10 unit dan lebar 5.5 sampai 9.5 unit.

## 5. Bumi dari Orbit

### 5.1 Aset Baru

| Berkas lokal | Ukuran | Sumber | Lisensi | Perubahan |
|---|---|---|---|---|
| `assets/textures/earth_day_4k.jpg` | 4096x2048 | Solar System Scope `8k_earth_daymap.jpg` | CC BY 4.0 | Diperkecil, JPEG kualitas 82 |
| `assets/textures/earth_topo_2k.jpg` | 2048x1024 | NASA Blue Marble Topography and Bathymetry, `gebco_08_rev_elev_5400x2700.jpg` | Domain publik NASA | Grayscale, diperkecil, JPEG kualitas 82 |
| `assets/textures/earth_clouds_2k.jpg` | 2048x1024 | Solar System Scope `8k_earth_clouds.jpg` | CC BY 4.0 | Grayscale sebagai peta alpha, diperkecil, JPEG kualitas 80 |

`earth.jpg` lama tetap dipakai saat boot dan sebagai fallback. Total seluruh `assets/textures/*` tetap di bawah 2.500.000 byte.

### 5.2 Perilaku

- Detail Bumi dimuat malas setelah pemain mulai bermain, saat jarak permukaan ke Bumi 2000 unit atau kurang. Di titik spawn jarak ini sekitar 1058 unit sehingga pemuatan dimulai segera setelah bermain dan selesai jauh sebelum radius masuk 260 unit.
- Saat berhasil, material Bumi memakai `earth_day_4k.jpg` sebagai `map`, `earth_topo_2k.jpg` sebagai `bumpMap` dengan `bumpScale` sekitar 0.12 (disetel lewat inspeksi visual), dan menambah bola awan radius 1,012 kali radius Bumi.
- Bola awan memakai `earth_clouds_2k.jpg` sebagai `alphaMap` pada material putih yang terkena cahaya, transparan, tanpa menulis kedalaman. Awan berputar lebih cepat sedikit dari permukaan Bumi.
- Jika pemuatan gagal atau melewati 10 detik, Bumi tetap memakai tekstur dasar tanpa error konsol.
- Atmosfer Bumi yang sudah ada tidak diubah.

## 6. Mode Terbang di Permukaan Bumi

### 6.1 Masuk Otomatis dan Keluar

- Tidak ada tombol masuk, tombol `E`, atau elemen UI baru di luar menu jeda dan tirai transisi.
- Saat mode bermain aktif tanpa overlay, setiap kali posisi pesawat diperbarui, sistem menghitung jarak permukaan pesawat ke permukaan Bumi (jarak ke pusat Bumi dikurangi radius Bumi). Jika jarak 260 unit atau kurang, permainan otomatis mulai masuk ke mode permukaan.
- Pemeriksaan pemicu hanya berjalan di cabang permainan aktif (`playing` dan tidak `blocked`). Saat layar mulai, jeda, panel info, pengaturan, dialog konfirmasi, atau overlay lain terbuka, pemicu tidak berjalan. Menutup overlay saat pesawat masih berada dalam radius pemicu akan langsung memicu masuk pada frame berikutnya.
- Saat pemicu terjadi, posisi pemain disimpan sebagai **posisi orbit kembali**: arah radial dari pusat Bumi dipertahankan, jarak permukaan disetel ke 360 unit, sedangkan yaw dan pitch tetap seperti saat masuk. Kecepatan menjadi nol. Posisi orbit kembali ini juga langsung ditulis ke `gameState` lewat penyimpanan yang sudah ada.
- Transisi memakai tirai gelap (`#scene-fade`). Urutannya: tirai menutup penuh dalam sekitar 120 ms, scene permukaan disiapkan dan dirender sekali di balik tirai, lalu tirai memudar dalam sekitar 300 ms memperlihatkan lanskap yang sudah jadi. Dengan `prefers-reduced-motion`, tirai menjadi seketika.
- Keluar dilakukan lewat tombol **Kembali ke Orbit** di menu jeda. Posisi orbit kembali dipulihkan dengan kecepatan nol, scene orbit aktif, HUD kembali ke mode orbit, dan Bumi detail langsung terlihat di dekat pemain. Karena jarak 360 unit lebih besar dari radius pemicu 260 unit, keluar tidak memicu masuk lagi secara beruntun. Pemain cukup berbelok dan mendekat lagi ke Bumi untuk masuk kembali.
- Menu jeda di permukaan tidak menampilkan daftar planet, tujuan, atau info planet, dan menampilkan catatan singkat bahwa pemain sedang berada di atmosfer Bumi.
- Tombol **Mulai Ulang Posisi** di permukaan mengembalikan pesawat ke titik awal lanskap. **Kembali ke Menu** mengembalikan lingkungan ke posisi orbit kembali lalu membuka layar mulai; **Lanjutkan Petualangan** memakai posisi orbit itu dan tetap berada di orbit.
- Selama di permukaan, autosave tidak menimpa posisi orbit dengan koordinat lokal. `gameState` tetap berisi posisi orbit kembali. Memuat ulang halaman saat di permukaan mengembalikan pemain ke orbit pada posisi orbit kembali, bukan langsung masuk lagi.

### 6.2 Lanskap

- Lanskap dibuat prosedural secara deterministik di `js/terrain.js`, tanpa aset eksternal dan tanpa dependensi Three.js agar bisa diuji unit.
- Bentuk: satu pulau vulkanik di tengah laut. Gunung utama setinggi sekitar 560 unit, dua pegunungan sekunder sekitar 380 sampai 430 unit, punggungan, lembah hijau, pesisir, dan dasar laut di tepi. Seed tetap.
- Ukuran dunia 5200x5200 unit, grid 220x220 segmen (sekitar 96.800 segitiga), tinggi 0 di permukaan laut, tepi dunia berada di bawah permukaan laut.
- Warna vertex dibentuk dari ketinggian, kemiringan lereng, dan variasi noise: pasir pantai, hijau tropis rendah, hijau hutan lebih gelap, batu cokelat keabu-abuan di lereng curam dan ketinggian menengah, serta batu pucat di puncak. Tidak ada salju agar sesuai lanskap Nusantara.
- Laut berupa bidang besar berwarna biru kehijauan pada ketinggian 0, roughness rendah sedang sehingga menangkap kilau matahari, dan tersembunyi oleh kabut di horizon.
- Langit berupa kubah dengan gradien vertikal sebagai pemandangan 3D, dari ufuk biru pucat `#B9D2E2` ke zenith biru `#2A6FB0`. Kabut `#B9D2E2` dari 1100 sampai 5600 unit. Tidak ada bintang karena suasana siang.
- Pencahayaan: HemisphereLight langit dan tanah, DirectionalLight matahari, ambient rendah. Tonemapping dan output warna memakai pengaturan renderer yang sama.
- Awan: satu bidang awan tipis di ketinggian 760 unit dengan tekstur alpha prosedural yang bergeser pelan, ditambah 8 sampai 12 sprite awan lembut di antara lembah dan puncak. Gerak awan berhenti saat `prefers-reduced-motion` aktif.
- Lanskap tidak memiliki tembok tak terlihat. Jika pemain terbang menjauh, laut membentang sampai kabut. Menu jeda selalu menyediakan Kembali ke Orbit.

### 6.3 Pesawat dan Kamera di Permukaan

- Pesawat memakai model terpilih yang sama. Permainan tetap memakai satu `WebGLRenderer` dan satu `Scene`; grup orbit (langit berbintang, planet, Matahari) dan grup permukaan (langit, laut, terrain, awan, cahaya permukaan) diaktifkan bergantian dengan `visible`, dan objek pesawat dipasang ke induk aktif. Tidak ada renderer atau scene kedua.
- Titik awal: di atas daratan rendah menghadap gunung utama, pada ketinggian terrain ditambah 140 unit, pitch sedikit menunduk, sehingga gunung, lembah, dan laut langsung terlihat sejak frame pertama. Nilai tepatnya dikunci di test unit agar lanskap dan spawn konsisten.
- Kamera chase memakai jarak dan tinggi yang sama dengan orbit. Posisi kamera dijepit agar tidak turun di bawah terrain setempat ditambah 4 unit.
- Batas kecepatan permukaan (1 unit = 1 meter): normal 95 unit/detik, boost 240, mundur 55. Akselerasi 2.6, redaman 2.0, kecepatan putar, batas pitch, dan kemiringan sama seperti orbit.
- Pesawat tidak bisa menembus terrain atau permukaan laut. Jika ketinggian di bawah terrain setempat ditambah 9 unit, posisi dijepit dan komponen kecepatan ke bawah dinolkan, mengikuti pola tabrakan lunak yang sudah ada. Mengubah pitch dan yaw tetap bebas.

### 6.4 HUD dan Kontrol di Permukaan

- Kontrol keyboard, mouse, pointer lock, dan sentuh tetap sama. Tidak ada kontrol baru. Petunjuk singkat permukaan tampil sekali per sesi dan menyebut Esc atau menu jeda untuk kembali ke orbit.
- HUD mendapat atribut `data-environment="orbit"` atau `"surface"`.
- Di permukaan:
  - Kecepatan ditampilkan dalam `km/j` dengan nilai `kecepatan x 3,6` dibulatkan, dan bar kecepatan memakai rasio terhadap 240.
  - Koordinat adalah koordinat lokal dalam satuan meter, satuan panel berubah dari `km` menjadi `m`.
  - Kompas tetap menampilkan arah mata angin, heading, dan indikator pitch. Penanda planet, label target, label planet 3D, dan chip planet terdekat disembunyikan.
  - Reticle dan tombol jeda tetap tampil.
- Di orbit, semua perilaku HUD kembali seperti semula.
- Audio tetap berjalan seperti biasa. Rasio kecepatan audio di permukaan memakai kecepatan permukaan dibagi 240.
- Jika scene permukaan gagal dibuat karena keterbatasan perangkat, permainan tetap di orbit, posisi pesawat tidak diubah, dan menampilkan toast: `Mode permukaan Bumi tidak dapat dimuat di perangkat ini.` Pemicu otomatis dicegah berulang sampai pesawat keluar dari radius pemicu.

## 7. Arsitektur dan Berkas

- `index.html`: importmap addons, tirai `#scene-fade`, tombol `#btn-orbit`, catatan jeda permukaan, unit HUD yang dapat diperbarui. Tidak ada tombol masuk atmosfer.
- `styles.css`: gaya tirai transisi dan penyesuaian panel jeda. Tanpa `backdrop-filter`, `box-shadow`, gradien CSS dekoratif, atau radius pil.
- `js/config.js`: metadata pesawat (berkas, skala), konstanta `EARTH_APPROACH` (radius pemicu 260, radius kembali 360, jarak muat detail 2000) dan `SURFACE`, nilai kamera baru.
- `js/ship.js`: pemuat model OBJ dan tekstur, normalisasi, fallback prosedural, material, serta kamera chase dengan opsi batas tanah.
- `js/planets.js`: peningkatan detail Bumi malas, peta bump, lapisan awan, pembuangan tekstur.
- `js/terrain.js`: generator pulau dan sampler tinggi murni.
- `js/surface.js`: grup langit, laut, terrain, awan, pencahayaan, kamera, pembaruan awan.
- `js/flight.js`: integrasi bersama untuk orbit dan permukaan, `stepSurfaceFlight`, serta fungsi murni untuk memeriksa syarat pemicu dan menghitung posisi orbit kembali.
- `js/hud.js`: mode lingkungan, format satuan permukaan, penyembunyian penanda.
- `js/ui.js`: dukungan menu jeda permukaan dan tombol Kembali ke Orbit. Tanpa komponen tombol masuk.
- `js/main.js`: status lingkungan, pemicu otomatis, transisi, tombol Kembali ke Orbit, restart permukaan, pause, autosave yang menjaga posisi orbit.
- `js/audio.js`, `js/controls.js`, `js/storage.js`, `js/scene.js`: tidak perlu perubahan perilaku. Perubahan hanya jika ditemukan kebutuhan nyata saat implementasi.
- `README.md` dan `CREDITS.md`: kontrol baru, mode permukaan dan cara masuk otomatis, sumber dan lisensi aset, batasan.
- Test baru: unit terrain, penerbangan permukaan, aturan pemicu, konfigurasi dan aset; E2E Bumi.

## 8. Aksesibilitas dan Antislop

- Tidak ada tombol baru di HUD. Satu-satunya tombol baru adalah **Kembali ke Orbit** di menu jeda yang memakai gaya `.btn` yang sudah ada: radius 4 sampai 6 px, border tipis, fokus 2 px solid `#E8B15C`, tanpa kapsul atau lencana dekoratif.
- Teks baru berbahasa Indonesia, faktual, tanpa emoji, tanpa em dash atau en dash, tanpa istilah pemasaran.
- Gradien hanya muncul di langit 3D sebagai pemandangan, bukan di UI. Tidak ada gradien CSS dekoratif baru.
- Catatan jeda permukaan memakai `--ink-muted` di atas panel gelap. Tombol Kembali ke Orbit memakai gaya tombol utama atau tombol biasa yang sudah lolos kontras AA.
- Focus trap, pengurutan Tab, dan `inert` pada overlay jeda tetap memakai mekanisme yang sudah ada.
- Transisi otomatis tidak mengandalkan warna atau suara saja: HUD berubah ke satuan permukaan dan petunjuk singkat menyebut bahwa pemain berada di atmosfer Bumi dan bisa kembali lewat Esc.
- Animasi baru hanya transisi tirai dan gerak awan lambat; keduanya berhenti atau menjadi seketika pada `prefers-reduced-motion`.
- Palet UI tidak berubah. Warna alam di scene 3D (biru langit, hijau terrain, biru laut, warna tekstur kapal) adalah konten visual, bukan token UI baru.

## 9. Rencana Verifikasi

### 9.1 Unit

- Metadata tiga pesawat, berkas OBJ dan JPEG ada, ukuran berkas wajar, dan kotak pembatas setelah skala berada dalam rentang yang ditetapkan.
- `CREDITS.md` memuat Quaternius, Ultimate Spaceships Pack, CC0, tautan sumber; memuat sumber baru tekstur Bumi dan perubahannya.
- Seluruh berkas `assets/textures/*` tetap di bawah 2.500.000 byte; tekstur Bumi baru ada dengan dimensi yang diharapkan.
- Terrain: deterministik untuk seed yang sama, memiliki nilai minimum di bawah 0 dan maksimum di atas 400, sudut dunia di bawah permukaan laut, titik spawn di daratan rendah, gunung utama tinggi.
- Penerbangan permukaan: batas kecepatan, boost, pitch, bank, clamp terrain dan laut, kecepatan ke bawah nol saat menyentuh tanah, serta tidak ada perubahan pada `stepFlight` orbit.
- Aturan pemicu: jarak 260 atau kurang memicu hanya saat terbang aktif dan tidak blocked; lebih dari 260 tidak memicu; posisi orbit kembali berada 360 unit dari permukaan pada arah radial yang sama dengan yaw dan pitch terjaga; keluar dari orbit kembali tidak langsung berada dalam radius pemicu.
- Konfigurasi: `WORLD.chaseDistance`, `chaseHeight`, `menuOrbit`, `EARTH_APPROACH`, dan `SURFACE` sesuai kesepakatan.

### 9.2 E2E

Test E2E yang sudah ada harus tetap lulus. Test baru di `tests/e2e/earth.test.js` mencakup:

1. Di titik spawn awal, pemain tetap di orbit dan tidak ada tombol masuk atmosfer di halaman.
2. Dengan `gameState` yang valid di dekat Bumi, menekan Lanjutkan otomatis memasuki mode permukaan tanpa input tambahan; `#hud[data-environment="surface"]`, satuan `km/j` dan `m`, penanda planet dan chip tersembunyi; pesawat bergerak saat `W` ditahan; tidak ada error konsol; tidak ada frame kosong setelah tirai terbuka.
3. Menu jeda di permukaan menampilkan Kembali ke Orbit dan menyembunyikan daftar planet; kembali ke orbit memulihkan posisi orbit di 360 unit dari permukaan dengan arah hadap yang sama, HUD kembali ke mode orbit, dan `gameState` berisi koordinat orbit, bukan koordinat lokal permukaan.
4. Setelah berada di orbit kembali, pemain tidak langsung masuk lagi; mendekat lagi ke Bumi memicu masuk otomatis lagi.
5. Mulai Ulang Posisi di permukaan mengembalikan posisi ke spawn permukaan, bukan ke spawn orbit.
6. Kembali ke Menu dari permukaan membawa ke layar mulai; Lanjutkan Petualangan memakai posisi orbit kembali dan tetap berada di orbit.
7. Memuat ulang halaman saat berada di permukaan lalu memilih Lanjutkan mengembalikan pemain ke orbit pada posisi orbit kembali.
8. Saat dijeda atau panel info terbuka, tidak terjadi perpindahan otomatis; setelah panel info ditutup saat pesawat masih dalam radius pemicu, perpindahan terjadi.
9. Mobile 844x390 dan 740x360: mendekati Bumi otomatis masuk ke mode permukaan, HUD permukaan tidak overflow, tidak ada tombol baru yang menumpuk HUD, jeda dan kembali ke orbit berhasil.
10. Gagal memuat salah satu OBJ pesawat tidak membuat error konsol dan permainan tetap mulai dengan fallback.
11. Boot tetap selesai dalam batas waktu saat aset pesawat lambat.

### 9.3 Bukti Visual dan Delivery Gate

- Jalankan ulang seluruh unit dan E2E, catat jumlah dan durasi.
- Perbarui click-through script agar mencakup ketiga pesawat di layar mulai dan saat bermain, Bumi orbit detail, pendekatan otomatis ke Bumi, mode permukaan desktop, mode permukaan mobile 844x390 dan 740x360, jeda permukaan, kembali ke orbit, serta kondisi gagal yang sudah ada.
- Periksa screenshot baru secara visual: ukuran pesawat, relief Bumi, awan, pegunungan, langit, laut, kabut, HUD, menu jeda, transisi, dan tumpang tindih. Setel bump, skala, kamera, warna terrain, atau waktu muat detail Bumi bila perlu, lalu ulangi test yang terdampak.
- Perbarui laporan Delivery Gate antislop untuk fitur baru dan jalankan ulang pemeriksaan yang relevan: kontras, tanpa em dash, tanpa innerHTML, tanpa gradien UI, tanpa glass atau shadow.
- Commit dalam pesan konvensional dan push ke `origin/main` tanpa menulis ulang riwayat.

## 10. Risiko dan Catatan

- **Beban render permukaan di mobile:** sekitar 97 ribu segitiga ditambah awan dan langit. Jika frame rate atau test di emulasi terlalu berat, resolusi grid dapat diturunkan ke 180 sampai 200 segmen selama siluet gunung tetap jelas.
- **Waktu muat detail Bumi:** jika koneksi lambat, Bumi bisa tampak memakai tekstur dasar saat didekati. Pemicu muat di 2000 unit memberi jarak tempuh yang cukup sebelum radius masuk 260 unit. Jika belum siap saat masuk, lanskap permukaan tetap langsung tampil karena tidak bergantung pada tekstur Bumi.
- **Masuk otomatis saat melintas dekat Bumi:** radius 260 unit dari permukaan cukup dekat sehingga tidak terpicu di spawn atau saat melintas jauh. Pemain yang sengaja mendekat akan langsung masuk, dan bisa keluar lewat menu jeda.
- **Bump Bumi:** nilai bump yang terlalu besar bisa membuat permukaan berkilau atau bergerigi. Nilai akhir ditentukan lewat screenshot dari dekat.
- **Koneksi CDN:** `OBJLoader` berasal dari jsDelivr bersama Three.js. Impor dinamis memastikan kegagalan addon tidak mematikan permainan; fallback prosedural dipakai.
- **Ukuran total aset:** tekstur planet dan detail Bumi tetap di bawah 2,5 MB. Tiga model kapal dan teksturnya menambah sekitar 1,1 MB aset lokal.
- **Bukan geografi nyata:** lanskap permukaan adalah pulau rekaan bergaya Nusantara. README menyatakan hal ini agar tidak ada klaim palsu.
- **Emulasi mobile:** pengujian tetap memakai emulasi Chromium, bukan perangkat fisik, sama seperti sebelumnya.
