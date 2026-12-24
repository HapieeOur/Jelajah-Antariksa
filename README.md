# Jelajah Antariksa

Game eksplorasi Tata Surya 3D di browser. Kamu terbang bebas di antara delapan planet dan Matahari, melihat tekstur asli planet, memilih pesawat, membaca info tiap planet, dan memakai kompas untuk menuju planet tujuan. Semua berjalan di sisi klien tanpa build dan tanpa backend.

## Menjalankan

Sajikan folder proyek sebagai file statis, lalu buka di browser:

```bash
python3 -m http.server 8080
```

Buka `http://localhost:8080`. Tidak ada proses build; semua berkas HTML, CSS, dan JavaScript dimuat langsung.

Kebutuhan jaringan:

- **Wajib:** Three.js 0.188.0 dari jsDelivr, dipetakan lewat `importmap` di `index.html`. Tanpa koneksi ke CDN ini, halaman menampilkan layar "Gagal memuat mesin 3D".
- **Opsional:** font Barlow dan IBM Plex Mono dari Google Fonts. Font dimuat tanpa memblokir tampilan; jika gagal, teks memakai font sistem.
- Tekstur planet tersimpan lokal di `assets/textures/` (total di bawah 2,5 MB).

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

Di menu jeda tersedia daftar delapan planet beserta jaraknya, tombol **Jadikan Tujuan** / **Batalkan Tujuan**, dan tombol **Info**. Planet terdekat juga bisa dibuka infonya lewat chip di HUD.

## Simpan Otomatis dan Penyimpanan Lokal

Posisi dan arah pesawat disimpan otomatis setiap 5 detik saat bermain, saat menjeda, saat berpindah ke menu, dan saat tab disembunyikan atau ditutup. Pengaturan juga langsung disimpan saat diubah.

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

- `npm run test:unit`: tes unit murni untuk konfigurasi, data planet, navigasi, fisika terbang, dan sanitasi penyimpanan.
- `npm run test:e2e`: tes end-to-end Playwright yang menjalankan server statis lokal dan Chromium headless. Mencakup alur mulai, terbang, jeda, dan simpan, HUD, kontrol sentuh mobile, audio WebAudio, serta kegagalan penyimpanan, tekstur, CDN, WebGL, dan batas waktu pemuatan. Seluruh berkas E2E dijalankan berurutan dan memakan beberapa menit.
- `npm test`: menjalankan unit lalu E2E.

Variabel lingkungan yang dikenali:

- `CHROMIUM_PATH`: lokasi biner Chromium; bawaannya `/usr/bin/chromium`.
- `TEST_URL`: alamat yang dibuka E2E bila tidak memakai server lokal bawaan.

Tangkapan layar hasil inspeksi visual disimpan di `artifacts/` (tidak di-commit).

### Catatan emulasi mobile

Pengujian mobile memakai konteks Chromium dengan emulasi perangkat sentuh (viewport landscape 844×390 dan 740×360, `isMobile`, `hasTouch`, `deviceScaleFactor: 2`, serta event sentuh multi-titik). Perilaku Chrome Android dan Safari iOS diemulasikan dengan cara ini dan **belum diuji di perangkat fisik**. Perbedaan nyata seperti notch, safe-area, atau perilaku pointer capture browser mobile bisa berbeda.

## Aset, Data, dan Lisensi

Tekstur planet berasal dari Solar System Scope (CC BY 4.0), data planet dari NASA NSSDC Planetary Fact Sheet, dan deskripsi dari ringkasan NASA Solar System Exploration. Font memakai SIL Open Font License 1.1, dan Three.js memakai lisensi MIT. Daftar lengkap sumber, perubahan, dan tautan verifikasi ada di [`CREDITS.md`](CREDITS.md).

## Batasan yang Diketahui

- Tidak ada backend, akun, atau sinkronisasi antarperangkat; semua data tinggal di `localStorage` browser.
- Planet berada di posisi tetap dan hanya berputar pada porosnya; tidak ada orbit, revolusi, atau simulasi gravitasi realistis.
- Planet tujuan bersifat per sesi: tidak ikut tersimpan di `gameState` dan hilang saat halaman dimuat ulang.
- Suara (pad ambien, mesin, boost) dibuat prosedural dengan WebAudio; tidak ada berkas audio dan suara baru aktif setelah interaksi pengguna.
- Mobile hanya didukung dalam orientasi landscape dan belum diuji di perangkat fisik.
