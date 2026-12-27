# Jelajah Antariksa

Game eksplorasi Tata Surya 3D di browser. Kamu terbang bebas di antara delapan planet dan Matahari, melihat tekstur asli planet, memilih pesawat, membaca info tiap planet, dan memakai kompas untuk menuju planet tujuan. Pesawat memakai model Quaternius (CC0) yang tersimpan lokal di `assets/ships/`; bila addon atau berkas OBJ gagal dimuat, pesawat prosedural cadangan yang dibangun di dalam proyek dipakai sebagai gantinya. Mendekati Bumi di orbit juga membuka mode permukaan untuk terbang di atas lanskap prosedural. Semua berjalan di sisi klien tanpa build dan tanpa backend.

## Menjalankan

Sajikan folder proyek sebagai file statis, lalu buka di browser:

```bash
python3 -m http.server 8080
```

Buka `http://localhost:8080`. Tidak ada proses build; semua berkas HTML, CSS, dan JavaScript dimuat langsung.

Kebutuhan jaringan:

- **Wajib:** Three.js 0.188.0 dari jsDelivr, dipetakan lewat `importmap` di `index.html`. Tanpa koneksi ke CDN ini, halaman menampilkan layar "Gagal memuat mesin 3D".
- **Addon pesawat:** `three/addons/` (OBJLoader untuk model Quaternius) juga dimuat dari jsDelivr dengan versi yang sama, 0.188.0. Jika addon atau berkas OBJ gagal dimuat, pesawat prosedural cadangan dipakai dan permainan tetap berjalan tanpa layar error; Three.js sendiri tetap wajib.
- **Opsional:** font Barlow dan IBM Plex Mono dari Google Fonts. Font dimuat tanpa memblokir tampilan; jika gagal, teks memakai font sistem.
- Tekstur planet dan tekstur detail Bumi tersimpan lokal di `assets/textures/` (total di bawah 2,5 MB). Model pesawat Quaternius tersimpan lokal di `assets/ships/`.

Browser yang dituju: Chrome/Edge/Firefox/Safari modern dengan WebGL. Jika WebGL tidak tersedia, halaman menampilkan layar "Browser ini belum mendukung WebGL".

## Kontrol

### Desktop

- `W` / `S`: maju dan mundur
- `A` / `D`: geser kiri dan kanan
- `Spasi`: naik, `C`: turun
- `Shift`: boost
- Klik kanvas lalu gerakkan mouse untuk mengarahkan kamera (pointer lock)
- Tombol panah juga bisa mengarahkan kamera
- `Esc`: jeda; `Esc` lagi saat jeda untuk lanjut

### Mobile (landscape)

- Joystick kiri: bergerak
- Joystick kanan: mengarahkan kamera
- Tombol **Naik** / **Turun**: mengatur ketinggian
- Tombol **Boost**: kecepatan penuh
- Orientasi portrait menampilkan overlay "Putar perangkat" dan menjeda permainan sampai perangkat diputar kembali

Mode kontrol dipilih dari jenis pointer utama: pointer kasar (`pointer: coarse`) memakai kontrol sentuh, sedangkan laptop layar sentuh dengan mouse atau trackpad memakai kontrol desktop dan pointer lock.

### Mode permukaan Bumi

Saat terbang di orbit, mendekati Bumi hingga jarak ke permukaan 260 km atau kurang membuat pesawat masuk mode permukaan Bumi secara otomatis, tanpa tombol dan tanpa kunci pintas. Di permukaan, kontrol yang sama dipakai untuk terbang di atas lanskap prosedural, dan HUD menampilkan kecepatan dalam km/j serta koordinat dalam m. Petunjuk permukaan muncul sekali saat pertama kali masuk. Menu jeda di permukaan menawarkan **Kembali ke Orbit** untuk kembali ke luar angkasa.

Di menu jeda tersedia daftar delapan planet beserta jaraknya, tombol **Jadikan Tujuan** / **Batalkan Tujuan**, dan tombol **Info**. Planet terdekat juga bisa dibuka infonya lewat chip di HUD.

## Simpan Otomatis dan Penyimpanan Lokal

Posisi dan arah pesawat disimpan otomatis setiap 5 detik saat bermain, saat menjeda, saat berpindah ke menu, dan saat tab disembunyikan atau ditutup. Pengaturan juga langsung disimpan saat diubah. Saat berada di mode permukaan, autosave dan semua penyimpanan tetap menulis posisi orbit kembali; koordinat permukaan tidak pernah disimpan. Memuat ulang halaman saat di permukaan lalu memilih Lanjutkan Petualangan akan kembali ke orbit pada posisi orbit kembali tersebut.

Kunci `localStorage` yang dipakai:

- `gameState`: `{ "position": { "x": number, "y": number, "z": number }, "rotation": { "x": number, "y": number, "z": number }, "lastSaved": "ISO-8601" }`
- `playerSettings`: `{ "selectedShip": "ship_01" | "ship_02" | "ship_03", "soundEnabled": boolean, "hudOpacity": 0.4-1.0 }`

Nilai rusak atau tidak valid diganti dengan bawaan tanpa membuat halaman gagal. Jika `localStorage` diblokir browser, permainan tetap berjalan dengan simpanan sementara di memori tab dan menampilkan pemberitahuan satu kali.

## Pengujian

Butuh Node.js modern (modul `node:test`), `npm`, Chromium, dan akses jaringan ke jsDelivr untuk memuat Three.js saat E2E berjalan.

```bash
npm install
npm run test:unit
npm run test:e2e
npm test
```

- `npm run test:unit`: tes unit untuk konfigurasi, data planet, navigasi, fisika terbang orbit dan permukaan, pemicu masuk mode permukaan, terrain, aset pesawat dan tekstur Bumi, kredit, dan sanitasi penyimpanan.
- `npm run test:e2e`: tes end-to-end Playwright yang menjalankan server statis lokal dan Chromium headless. Mencakup alur mulai, terbang, jeda, dan simpan, HUD, kontrol sentuh mobile, audio WebAudio, mode permukaan Bumi (masuk otomatis, HUD permukaan, Kembali ke Orbit, fallback pesawat), serta kegagalan penyimpanan, tekstur, CDN, WebGL, dan batas waktu pemuatan. Seluruh berkas E2E dijalankan berurutan dan memakan beberapa menit.
- `npm test`: menjalankan unit lalu E2E.

Variabel lingkungan yang dikenali:

- `CHROMIUM_PATH`: lokasi biner Chromium; bawaannya `/usr/bin/chromium`.
- `TEST_URL`: alamat yang dibuka E2E bila tidak memakai server lokal bawaan.

Tangkapan layar hasil inspeksi visual disimpan di `artifacts/` (tidak di-commit).

### Catatan emulasi mobile

Pengujian mobile memakai konteks Chromium dengan emulasi perangkat sentuh (viewport landscape 844×390 dan 740×360, `isMobile`, `hasTouch`, `deviceScaleFactor: 2`, serta event sentuh multi-titik). Perilaku Chrome Android dan Safari iOS diemulasikan dengan cara ini dan **belum diuji di perangkat fisik**. Perbedaan nyata seperti notch, safe-area, atau perilaku pointer capture browser mobile bisa berbeda.

## Aset, Data, dan Lisensi

Tekstur planet berasal dari Solar System Scope (CC BY 4.0), data planet dari NASA NSSDC Planetary Fact Sheet, dan deskripsi dari ringkasan NASA Solar System Exploration. Tekstur detail Bumi (peta siang 4K, relief, dan awan) berasal dari Solar System Scope (CC BY 4.0) dan NASA (domain publik). Model pesawat berasal dari Quaternius Ultimate Spaceships Pack (CC0 1.0) dan disimpan di `assets/ships/`; pesawat prosedural cadangan dibuat di dalam proyek. Lanskap permukaan adalah bentang alam prosedural orisinal yang dibuat di dalam proyek dan bukan lokasi geografis nyata. Font memakai SIL Open Font License 1.1, dan Three.js memakai lisensi MIT. Daftar lengkap sumber, perubahan, dan tautan verifikasi ada di [`CREDITS.md`](CREDITS.md).

## Batasan yang Diketahui

- Tidak ada backend, akun, atau sinkronisasi antarperangkat; semua data tinggal di `localStorage` browser.
- Planet berada di posisi tetap dan hanya berputar pada porosnya; tidak ada orbit, revolusi, atau simulasi gravitasi realistis.
- Tidak ada pendaratan atau berjalan kaki di permukaan planet. Mode permukaan hanya untuk terbang di atmosfer Bumi di atas lanskap prosedural, dan hanya Bumi yang memiliki mode permukaan.
- Posisi permukaan tidak disimpan; semua simpanan selalu berisi posisi orbit, dan memuat ulang dari permukaan kembali ke orbit.
- Lanskap permukaan bersifat prosedural dan fiktif, bukan lokasi geografis nyata.
- Planet tujuan bersifat per sesi: tidak ikut tersimpan di `gameState` dan hilang saat halaman dimuat ulang.
- Suara (pad ambien, mesin, boost) dibuat prosedural dengan WebAudio; tidak ada berkas audio dan suara baru aktif setelah interaksi pengguna.
- Mobile hanya didukung dalam orientasi landscape dan belum diuji di perangkat fisik.
