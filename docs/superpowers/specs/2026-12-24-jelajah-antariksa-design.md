# Desain — Jelajah Antariksa

Tanggal: 2026-12-24
Status: disetujui (2026-12-24)

Catatan: bagian pesawat prosedural dan non-tujuan "Mendarat dan berjalan di permukaan planet" pada dokumen ini digantikan oleh `docs/superpowers/specs/2026-12-25-pesawat-dan-bumi-design.md`, yang menambahkan model pesawat Quaternius (CC0) dengan fallback prosedural dan mode terbang permukaan Bumi (bukan pendaratan atau berjalan kaki).

## 1. Intent dan Alasan

Jelajah Antariksa adalah game eksplorasi antariksa 3D yang berjalan langsung di browser, tanpa unduhan dan tanpa akun. Pemain mengemudikan pesawat luar angkasa dengan bebas, mendekati planet-planet Tata Surya, dan menikmati pemandangan tanpa tekanan.

Yang membuatnya berbeda: suasana **tenang dan realistis**. Planet tampil dengan warna dan permukaan yang mendekati aslinya, HUD terasa seperti instrumen yang nyaman dipakai, dan tidak ada bahan bakar, timer, skor, atau misi wajib. Semua progres tersimpan otomatis di perangkat pemain.

## 2. Tujuan, Non-Tujuan, Anti-Tujuan

**Tujuan**
- Menghadirkan ketiga fase PRD dalam satu rilis: eksplorasi + kendali pesawat, HUD navigasi, serta pilihan pesawat + simpan/lanjutkan.
- Planet (Matahari + 8 planet Tata Surya) terlihat realistis dengan warna sesuai aslinya.
- Nyaman dimainkan di desktop (keyboard + mouse) dan mobile (layar sentuh), dengan HUD yang tetap terbaca di layar kecil.
- Muat cepat dan ringan: satu situs statis, tanpa backend, tanpa langkah build.
- Progres tidak hilang saat tab ditutup dan bisa dilanjutkan keesokan hari.
- Planet mudah ditemukan lewat bantuan navigasi ringan, dan pemain bisa membaca penjelasan serta data nyata tiap planet.

**Non-Tujuan**
- Multiplayer, akun, backend, database, atau sinkronisasi antarperangkat.
- Tempur, musuh, misi, ekonomi, atau progres berbasis grinding.
- Mendarat dan berjalan di permukaan planet, simulasi orbit/gravitasi penuh, atau dunia prosedural tak terbatas.
- Aplikasi native, VR, atau dukungan browser tanpa WebGL.

**Anti-Tujuan**
- Tidak ada bahan bakar, nyawa, skor, timer, papan peringkat, atau kondisi game over.
- Tidak ada layar loading bertele-tele atau aset berukuran puluhan MB.
- Tidak ada login, cookie iklan, atau pelacakan.
- HUD tidak menutupi pemandangan atau memaksa pemain membaca tutorial panjang.

## 3. Batasan dan Keputusan yang Sudah Ditetapkan

- **Teknologi:** HTML5, CSS3, Vanilla JavaScript (ES6+, ES modules). Three.js diimpor via CDN (unpkg/jsdelivr, versi dipin). Tanpa framework, tanpa bundler, tanpa langkah build.
- **Arsitektur:** 100% client-side SPA statis. Semua logika, render, dan penyimpanan di browser.
- **Penyimpanan:** `localStorage` dengan kunci dan skema persis seperti PRD:
  - `gameState`: `{ position: {x,y,z}, rotation: {x,y,z}, lastSaved: ISO-8601 }`
  - `playerSettings`: `{ selectedShip: "ship_01" | "ship_02" | "ship_03", soundEnabled: boolean, hudOpacity: 0.4–1.0 }`
  - Operasi baca/tulis sinkron. Tidak ada enkripsi.
- **Bahasa UI:** Indonesia.
- **Arah visual dari pemilik:** tenang, realistis, planet berwarna sesuai aslinya, HUD nyaman, dapat dipakai di mobile.
- **Target perangkat:** desktop modern + mobile. Di ponsel, permainan berjalan dalam orientasi **landscape**; orientasi portrait menampilkan ajakan memutar perangkat. Browser mobile yang ditargetkan: Chrome Android dan Safari iOS versi modern.
- **Bantuan navigasi:** penanda arah 8 planet di kompas + daftar 8 planet (jarak, pilihan tujuan, info) di menu jeda. Planet tujuan hanya disimpan selama sesi dan tidak ditambahkan ke skema localStorage.
- **Penjelasan planet:** panel info berisi deskripsi singkat dan data nyata tiap planet yang bersumber dari lembar fakta NASA.
- **Pendekatan 3D yang dipilih:** A — peta tekstur ekuirektangular realistis berbasis data NASA (Solar System Scope 2K, CC BY 4.0, diatribusikan di `CREDITS.md`) disimpan lokal + langit dan nebula prosedural.

## 4. Pendekatan yang Dipertimbangkan

**A. Tekstur planet asli + ruang prosedural (dipilih)**
- Peta tekstur ekuirektangular 2K untuk 8 planet + Matahari dari set Solar System Scope (CC BY 4.0, berbasis data NASA) diunduh dari Wikimedia Commons, diperkecil ke 1024×512 dan disimpan lokal di `assets/textures/`. Cincin Saturnus memakai peta alpha dari sumber yang sama. Matahari, bintang, nebula, dan pesawat dibuat prosedural/geometri ringan.
- Kelebihan: paling mendekati "sesuai aslinya", total tetap ringan (~1–2 MB), tidak ada permintaan jaringan ke server luar saat bermain (selain modul Three.js dan font dari CDN).
- Kekurangan: ada file gambar yang ikut di-deploy; material perlu sedikit penyetelan.

**B. Semua prosedural saat runtime (tidak dipilih)**
- Tekstur planet digambar lewat canvas. Nol file aset dan bisa offline penuh, tetapi detail permukaan terbatas sehingga kesan realistisnya kalah.

**C. Aset glTF/PBR resolusi tinggi (tidak dipilih)**
- Paling detail, tetapi 10 MB+, lambat dimuat di mobile, dan sumber/lisensinya merepotkan. Bertabrakan dengan syarat performa di PRD.

**Keputusan lain yang sudah disepakati:** ketiga fase dikerjakan sekaligus; kendali desktop mouse + keyboard, kendali mobile joystick sentuh; planet yang tersedia adalah Matahari + 8 planet Tata Surya.

## 5. Arah Visual (ringkasan DESIGN.md)

- **Design Read:** game eksplorasi antariksa untuk pemain santai yang ingin menikmati pemandangan, dengan bahasa visual instrumen antariksa yang tenang dan realistis. Dial: **ENERGY 1 / RHYTHM 1 / MOTION 1**.
- **Palet:**
  - `--space-0: #03050A` (latar luar angkasa), `--space-1: #070B14` (panel HUD).
  - `--ink: #E8EDF3` (teks utama), `--ink-muted: #93A0B4` (teks sekunder), `--line: rgba(232,237,243,0.14)`.
  - `--accent: #E8B15C` (amber instrumen; hanya untuk status aktif, boost, dan fokus).
  - Warna planet berasal dari tekstur aslinya dan menjadi sumber warna utama layar.
- **Tipografi:** `Barlow` untuk label UI (netral, sedikit teknis, tidak seperti font default AI) dan `IBM Plex Mono` untuk angka readout (kecepatan, koordinat, jarak). Dimuat dari Google Fonts dengan fallback system font; `display=swap`.
- **Motif identitas:** panel instrumen sudut-layar dengan garis tipis 1px, radius kecil (4–6px), dan tanda tick pada kompas. Tidak ada glassmorphism, tidak ada glow di UI, tidak ada gradien dekoratif. Glow hanya pada Matahari dan halo atmosfer planet yang tipis.
- **Fokus layar:** pemandangan planet/pesawat selalu menjadi fokus; HUD menjadi lapisan sekunder yang tenang.
- **Gerak UI:** hanya transisi opacity/translate singkat (150–200ms). Menghormati `prefers-reduced-motion`.

## 6. Desain Pengalaman

### 6.1 Layar dan Alur

1. **Loading:** overlay gelap dengan nama game dan progress bar saat tekstur dimuat dan scene disiapkan.
2. **Layar Mulai:** judul, satu baris tagline, pemilih 3 bentuk pesawat, dan tombol utama:
   - Tanpa simpanan: **"Mulai Penjelajahan"**.
   - Ada simpanan valid: **"Lanjutkan Petualangan"** (utama, menampilkan waktu `lastSaved`) + **"Mulai Baru"** (sekunder, dengan konfirmasi).
   - Ikon pengaturan (suara, opasitas HUD, pilih pesawat).
   - Latar layar mulai adalah scene 3D hidup: pesawat berputar pelan di luar angkasa dekat titik spawn; kamera mengorbit pelan.
3. **Bermain:** pesawat bisa dikendalikan, HUD aktif, autosave berjalan.
4. **Jeda (Esc / tombol pause):** Lanjutkan, Pengaturan, Mulai Ulang Posisi (konfirmasi), Kembali ke Menu. Pointer lock dilepas.
5. **Lanjutkan:** posisi dan rotasi dari `gameState` dipulihkan; kecepatan nol; pengaturan dari `playerSettings` diterapkan.

Di perangkat sentuh, jika perangkat dalam orientasi portrait, tampil overlay satu layar **"Putar perangkat ke landscape untuk bermain"**; game menunggu sampai perangkat diputar. Semua menu, HUD, dan kontrol mobile dirancang untuk layar pendek (tinggi 360–390px) dengan area aman kiri-kanan (notch).

### 6.2 Dunia

- **Benda langit:** Matahari di pusat + 8 planet: Merkurius, Venus, Bumi, Mars, Jupiter, Saturnus, Uranus, Neptunus. Skala tidak proporsional terhadap Tata Surya asli agar perjalanan terasa nyaman; warna, tekstur, dan ciri khas (pita Jupiter, cincin Saturnus, atmosfer Bumi/Uranus/Neptunus) tetap sesuai aslinya.
- **Ukuran radius (unit scene, 1 unit = 1 km untuk tampilan):** Matahari 1600; Merkurius 60; Venus 140; Bumi 150; Mars 90; Jupiter 420; Saturnus 360 (cincin luar 720); Uranus 200; Neptunus 190.
- **Penempatan:** tersebar di ruang 3D dalam radius 4.000–16.000 unit dari Matahari, tidak sejajar bidang datar, ditentukan statis di `config.js`. Planet berputar pelan pada porosnya; tidak ada simulasi orbit. Titik spawn pemain berada di dekat Bumi (sekitar 1.200 unit dari pusat Bumi) menghadap ruang terbuka.
- **Matahari:** bola emissive + sprite glow hangat, menjadi sumber `DirectionalLight` dan `AmbientLight` rendah.
- **Latar:** starfield partikel (~5.000 titik, variasi warna dan ukuran) dan 2–3 bidang nebula prosedural lembut (biru-teal, sedikit hangat) beropasitas rendah agar tidak mengganggu kesan realistis.
- **Material planet:** `MeshStandardMaterial` dengan tekstur NASA, tone mapping `ACESFilmicToneMapping`, output sRGB. Halo atmosfer tipis (shader Fresnel) untuk Bumi, Venus, Uranus, Neptunus. Cincin Saturnus berupa `RingGeometry` bertekstur alpha.
- **Fallback tekstur:** jika tekstur gagal dimuat, planet memakai warna rata sesuai planetnya dan game tetap berjalan.
- **Batas dunia:** tidak ada dinding; pemain bebas terbang ke mana pun. Bintang dan nebula mengikuti kamera sehingga tidak pernah "habis".

### 6.3 Pesawat, Kendali, dan Fisika Terbang

- **Tiga pesawat kosmetik** (tanpa statistik berbeda, agar tidak ada klaim keseimbangan palsu): `ship_01` "Penjelajah" (ramping, putih tulang + slate gelap), `ship_02` "Perintis" (delta wing ringkas dengan aksen amber), `ship_03` "Komet" (badan panjang, dua mesin). Dibangun dari geometri Three.js ringan (kerucut, silinder, kotak, bidang); tidak memakai glTF. Semua punya glow mesin amber tipis.
- **Model gerak:** posisi 3D + yaw/pitch (radian) + kemiringan visual (bank) saat berbelok; translasi 6 arah relatif terhadap pesawat dan dunia. "Atas/turun" relatif terhadap sumbu Y dunia. Tidak ada roll manual agar kendali tetap mudah di mobile.
- **HUD / fisika:** akselerasi halus, redaman "flight assist" agar pesawat berhenti perlahan saat input dilepas (tidak melayang tak terkendali). Kecepatan maksimum normal ~320 km/s, boost ~900 km/s, mundur ~160 km/s. Kamera chase orang ketiga di belakang-atas pesawat dengan follow teredam dan FOV melebar halus saat boost.
- **Desktop:**
  - Klik kanvas → pointer lock. Gerakan mouse → yaw/pitch. `Esc` → jeda dan lepas pointer lock.
  - `W`/`S` maju/mundur, `A`/`D` geser kiri/kanan, `Spasi` naik, `C` turun, `Shift` boost, tombol panah sebagai alternatif rotasi.
  - Petunjuk kontrol singkat ditampilkan sekali di awal bermain dan bisa ditutup.
- **Mobile:**
  - Joystick kiri (bawah-kiri): translasi maju/mundur/kiri/kanan.
  - Joystick kanan (bawah-kanan): rotasi yaw/pitch.
  - Tombol **Naik** dan **Turun** bertumpuk di atas joystick kiri; tombol **Boost** di atas joystick kanan.
  - Aktif hanya pada perangkat sentuh (`pointer: coarse` / deteksi pointer event); area sentuh ≥ 48px, menghormati safe-area. Multi-touch didukung (dua joystick + tombol sekaligus).
  - Tombol jeda di kanan-atas.
- **Tabrakan lunak:** pesawat tidak bisa menembus permukaan planet/Matahari. Saat menyentuh batas radius + margin kecil, posisi dijepit di permukaan dan komponen kecepatan yang mengarah ke dalam dinolkan secara halus.

### 6.4 HUD

Semua elemen HUD adalah overlay DOM di atas kanvas, memakai palet dan tipografi bagian 5, serta opasitas dari `hudOpacity`.

- **Kiri-atas — Planet terdekat:** nama planet + jarak ke permukaan (km). Muncul dengan fade saat jarak permukaan terdekat ≤ 2.500 km; tersembunyi jika lebih jauh. Chip ini dapat diklik/ditap (tombol info kecil) untuk membuka panel penjelasan planet terdekat. Label 3D kecil di atas planet (diproyeksikan dari posisi dunia) muncul saat jarak pusat ≤ 3.000 km.
- **Kiri-bawah — Kecepatan:** angka besar dalam km/s (satu desimal) + bar throttle/boost tipis.
- **Kanan-bawah — Kompas:** pita/lingkaran arah hadap dengan tick, derajat, dan arah mata angin Indonesia (U/T/S/B). Arah `+Z` dunia = Utara (0°). Di tepi kompas ada penanda arah untuk 8 planet berupa tick kecil netral; planet terdekat tampak lebih terang, dan planet yang dipilih sebagai tujuan berwarna amber dengan label namanya. Disertai indikator pitch kecil.
- **Kanan-atas — Koordinat:** `X`, `Y`, `Z` dalam km, font monospace.
- **Tengah — Reticle:** titik bidik sangat halus (tidak mengganggu).
- **Mobile:** dirancang untuk landscape (lebar 740–932px, tinggi 360–430px). Elemen dipadatkan: planet terdekat di kiri-atas, koordinat di kanan-atas dengan ukuran lebih kecil, tombol pause di kanan-atas, kecepatan di atas joystick kiri, kompas di atas joystick kanan. Tidak boleh ada overflow horizontal, teks terpotong, atau HUD saling menutupi pada tinggi 360px.

### 6.5 Menu, Pengaturan, Personalisasi, dan Info Planet

- Pemilih pesawat muncul di layar mulai dan di menu jeda; pilihan langsung disimpan ke `selectedShip`.
- Pengaturan: toggle suara (`soundEnabled`), slider opasitas HUD 0,4–1,0 (`hudOpacity`, default 0,8).
- Menu jeda memuat **daftar 8 planet**: nama, jarak permukaan dari posisi pesawat saat ini, tombol **"Jadikan Tujuan"** (menandai planet itu sebagai tujuan di kompas; hanya berlaku selama sesi), dan tombol **"Info"**.
- **Panel info planet** menampilkan nama, deskripsi 2–3 kalimat, dan 4 data nyata: diameter, jarak dari Matahari, panjang hari, dan panjang tahun. Semua angka dan deskripsi bersumber dari lembar fakta NASA dan dicatat di `CREDITS.md`; tidak ada fakta karangan. Panel dapat dibuka dari daftar planet di menu jeda atau dari chip planet terdekat di HUD. Saat panel terbuka, kendali pesawat dijeda sementara; panel ditutup dengan tombol tutup atau `Esc`.
- Suara bersifat opsional dan disintesis lewat WebAudio tanpa file aset: pad ambient pelan, dengung mesin yang mengikuti kecepatan, dan whoosh boost. Tidak berbunyi sebelum interaksi pemain (kebijakan autoplay browser; di iOS dibuka lewat gesture pertama).
- Semua kontrol dapat dijangkau keyboard dengan fokus terlihat; dialog konfirmasi bisa ditutup dengan `Esc`.

### 6.6 Simpan dan Lanjutkan

- `gameState` ditulis sinkron ke localStorage:
  - otomatis setiap 5 detik saat bermain;
  - saat tab disembunyikan (`visibilitychange`), `pagehide`, `beforeunload`, dan saat jeda.
- `rotation` menyimpan yaw dan pitch dalam radian pada `x` (pitch) dan `y` (yaw); `z` = 0.
- `playerSettings` ditulis setiap kali pengaturan/pesawat berubah.
- Saat memuat: validasi ketat. JSON rusak atau field tidak valid diabaikan dan jatuh ke default; `hudOpacity` dijepit ke 0,4–1,0; `selectedShip` harus salah satu dari tiga id; `soundEnabled` boolean.
- **"Lanjutkan Petualangan"** memulihkan posisi dan rotasi, kecepatan nol. **"Mulai Baru"** mengembalikan ke spawn default, mempertahankan pengaturan pemain, dan menimpa `gameState` pada autosave berikutnya.
- Jika localStorage tidak tersedia (mode privat/penuh): game tetap berjalan dengan penyimpanan di memori dan menampilkan pemberitahuan sekali bahwa progres tidak dapat disimpan.

### 6.7 State Kosong, Loading, dan Error

- **Loading:** progress bar berdasarkan jumlah tekstur yang selesai dimuat; maksimum 10 detik sebelum lanjut dengan fallback.
- **Error WebGL:** layar pesan "Browser ini belum mendukung WebGL" dengan tombol "Coba Lagi" (muat ulang).
- **Error CDN Three.js:** pesan "Gagal memuat mesin 3D. Periksa koneksi lalu muat ulang." dengan tombol coba lagi.
- **Error tekstur:** fallback warna planet, tanpa menghentikan game.
- **Empty state simpanan:** tombol "Lanjutkan Petualangan" tidak ditampilkan bila tidak ada `gameState` valid.

## 7. Arsitektur dan Struktur File

Situs statis di folder proyek `jelajah-antariksa/`:

```
index.html              # struktur DOM: kanvas, HUD, overlay menu/loading/error
styles.css              # token desain, HUD, menu, responsif, reduced-motion
js/
  main.js               # bootstrap, state machine (loading/menu/playing/paused), loop rAF
  config.js             # konstanta dunia, definisi planet (fisik, posisi, deskripsi, fakta), 3 pesawat, tuning terbang
  storage.js            # load/save/validate gameState & playerSettings
  scene.js              # renderer, kamera, cahaya, starfield, nebula, Matahari, resize
  planets.js            # membangun planet/cincin/atmosfer, rotasi, query planet terdekat, arah planet untuk kompas
  ship.js               # geometri 3 varian pesawat, sinkronisasi state ke mesh, kamera chase
  flight.js             # fisika terbang & tabrakan lunak (murni, tanpa Three.js, dapat diuji di Node)
  navigation.js         # jarak planet terdekat, heading kompas, arah relatif planet, format angka (murni)
  controls.js           # keyboard, mouse/pointer lock, joystick sentuh, multi-touch
  hud.js                # update kecepatan, koordinat, kompas + penanda planet, planet terdekat, label 3D
  ui.js                 # layar mulai, jeda, pengaturan, daftar planet, panel info planet, konfirmasi, toast, transisi
  audio.js              # WebAudio prosedural (ambient, mesin, boost)
assets/textures/        # tekstur planet (JPG 1024×512) + cincin Saturnus PNG
tests/
  unit/                 # node --test untuk config, storage, navigation, flight
  e2e/                  # skrip Playwright (playwright-core + Chromium sistem)
package.json            # "type": "module", skrip test; tanpa dependency runtime
CREDITS.md              # sumber tekstur, lisensi CC BY 4.0, sumber data NASA
```

- Three.js dimuat lewat import map ke CDN dengan versi dipin; modul JS lokal memakai `import`.
- Renderer: `antialias: true`, `powerPreference: "high-performance"`, pixel ratio dibatasi `min(devicePixelRatio, 2)`, resize responsif.
- Loop `requestAnimationFrame` dengan delta time dijepit (maks 0,05 detik) agar tidak melompat setelah tab tidak aktif.
- Tanpa post-processing composer; efek cukup lewat material, sprite, dan shader ringan.
- Tidak ada file build; `index.html` bisa dibuka lewat server statis apa pun (mis. `python3 -m http.server`).

## 8. Aset dan Sumber

- Tekstur planet: set Solar System Scope 2K (CC BY 4.0, berbasis data NASA) diunduh dari Wikimedia Commons saat pengembangan, diperkecil ke 1024×512; atribusi dan tautan dicatat di `CREDITS.md`.
- Data dan deskripsi planet: lembar fakta NASA (`nssdc.gsfc.nasa.gov/planetary/factsheet/`), dicatat di `CREDITS.md`.
- Font: Google Fonts (`Barlow`, `IBM Plex Mono`) dengan fallback sistem.
- Suara: disintesis WebAudio, tanpa file.
- Tidak ada ilustrasi stok, ikon library default, atau aset 3D pihak ketiga.

## 9. Performa dan Verifikasi

**Target performa**
- Total muatan aset (di luar Three.js dan font CDN) ≤ 2,5 MB.
- 4.000–5.000 titik bintang, sphere planet 48×32 segmen (32×24 untuk planet kecil), tanpa bayangan real-time.
- 60 fps di desktop kelas menengah; minimal 30 fps di mobile kelas menengah.

**Cara verifikasi**
- Target uji: Chromium desktop + emulasi Chrome Android dan Safari iOS modern (landscape 844×390 dan 740×360). Penanganan khusus iOS (audio unlock lewat gesture, safe-area, tinggi viewport dinamis) diterapkan dan diverifikasi lewat emulasi + inspeksi kode; tidak ada perangkat fisik di lingkungan pengembangan.
- Jalankan lewat server statis lokal, uji di Chromium desktop dan emulasi mobile landscape, plus cek konsol bebas error.
- Klik-lalui setiap kontrol: mulai, pilih pesawat, pengaturan, slider, toggle suara, jeda/lanjut, mulai ulang, kembali ke menu, lanjutkan setelah reload, mulai baru dengan konfirmasi, kontrol keyboard, pointer lock, joystick sentuh, tombol Naik/Turun/Boost, daftar planet, "Jadikan Tujuan" + penanda di kompas, panel info planet (buka/tutup dengan tombol dan `Esc`), tombol error/retry.
- Uji state: tanpa simpanan, dengan simpanan, `gameState` rusak, localStorage diblokir, tekstur gagal, WebGL tidak tersedia, perangkat portrait pada ponsel (overlay putar perangkat).
- Uji konten info planet: setiap deskripsi dan angka pada panel cocok dengan data NASA yang dicatat di `CREDITS.md`.
- Uji autosave: reload setelah bermain → posisi/rotasi dan pengaturan kembali; cek isi `gameState`/`playerSettings` sesuai skema (dan tidak ada kunci tambahan di luar skema).
- Uji responsif: tidak ada overflow horizontal, teks terpotong, atau HUD bertumpuk pada landscape 740×360 dan 844×390, serta desktop; overlay portrait muncul di ponsel.
- Fungsi murni (validasi storage, jarak planet terdekat, heading kompas, arah relatif planet) diuji dengan test runner bawaan Node bila Node tersedia.

## 10. Yang Ditinggalkan untuk Builder

- Koordinat persis dan sudut penempatan tiap planet (harus tersebar 3D dalam radius 4.000–16.000 dari Matahari dan spawn dekat Bumi).
- Nilai tuning halus fisika terbang, redaman, kecepatan rotasi, dan parameter kamera.
- Detail mikro komposisi HUD (ukuran font, jarak antar panel) selama tetap sesuai bagian 5–6.4 dan terbaca di landscape 740×360.
- Sumber tekstur NASA konkret per planet (yang jelas berlisensi public domain dan sesuai warna aslinya).
- Sumber lembar fakta NASA dan pilihan kalimat deskripsi tiap planet (harus nyata dan dicatat di `CREDITS.md`).
- Bentuk geometris detail tiap pesawat dan bentuk ikon/siluet pemilih pesawat.
