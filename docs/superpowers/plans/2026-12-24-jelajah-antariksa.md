# Jelajah Antariksa Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Membangun game web 3D Jelajah Antariksa yang tenang dan realistis: terbang bebas di Tata Surya, planet bertekstur sesuai aslinya, HUD navigasi, tiga pesawat, simpan/lanjutkan di localStorage, info planet berbasis data NASA, serta kendali sentuh landscape.

**Architecture:** SPA statis tanpa build. Modul murni (`config.js`, `storage.js`, `flight.js`, `navigation.js`) diuji dengan test runner Node; modul browser (`scene.js`, `planets.js`, `ship.js`, `controls.js`, `hud.js`, `ui.js`, `audio.js`, `main.js`) dirender dengan Three.js 0.188.0 dari CDN lewat import map dan diuji end-to-end dengan `playwright-core` + `/usr/bin/chromium`. `index.html` memuat markup semua layar; `main.js` memegang state machine `loading → start → playing ⇄ paused` dan overlay info/pengaturan/konfirmasi.

**Tech Stack:** HTML5, CSS3, Vanilla JavaScript ES modules, Three.js 0.188.0 (jsDelivr), WebAudio, localStorage; pengujian: `node --test` dan `playwright-core@1.66.1` (devDependency saja).

**Spec:** `docs/superpowers/specs/2026-12-24-jelajah-antariksa-design.md`

## Global Constraints

- Situs statis 100% client-side; tanpa framework, bundler, langkah build, backend, akun, database, atau pelacakan. Three.js dipin ke `https://cdn.jsdelivr.net/npm/three@0.188.0/build/three.module.js` lewat import map.
- Bahasa UI: Indonesia. Tidak ada bahan bakar, nyawa, skor, timer, papan peringkat, atau game over.
- `localStorage` hanya memakai dua kunci dengan skema persis: `gameState` = `{ position: {x,y,z}, rotation: {x,y,z}, lastSaved: ISO-8601 }`; `playerSettings` = `{ selectedShip: "ship_01"|"ship_02"|"ship_03", soundEnabled: boolean, hudOpacity: 0.4–1.0 }`. Operasi sinkron. Objek tujuan planet hanya di memori sesi. Jika localStorage gagal, pakai memori dan beri tahu sekali.
- Token visual: `--space-0:#03050A`, `--space-1:#070B14`, `--ink:#E8EDF3`, `--ink-muted:#93A0B4`, `--line:rgba(232,237,243,0.14)`, `--accent:#E8B15C`; font `Barlow` (label) + `IBM Plex Mono` (angka) via Google Fonts dengan fallback sistem. Tanpa glassmorphism, gradien dekoratif, atau glow UI; radius panel 4–6px; garis 1px; transisi UI 150–200ms; hormati `prefers-reduced-motion`.
- Dunia: Matahari radius 1600 di `(0,0,0)`; 8 planet dengan radius dan posisi persis di bagian **Pinned Planet Content**; semua berjarak 4.000–16.000 dari Matahari; spawn di `(6000,-300,6100)`, 1.208 unit dari pusat Bumi, menghadap `+Z`; tidak ada simulasi orbit; planet berputar pelan.
- Arah kompas: `+Z` dunia = Utara 0°, putar kanan menaikkan heading; "kanan" pesawat = `cross(forward, up)` sehingga pada yaw 0 (menghadap `+Z`) kanan adalah `-X`. `rotation` tersimpan: `x = pitch`, `y = yaw`, `z = 0`.
- Ambang HUD: chip planet terdekat tampil saat jarak permukaan ≤ 2.500 km; label 3D planet tampil saat jarak pusat ≤ 3.000 km. Kompas menandai 8 planet; planet terdekat lebih terang; planet tujuan amber + label namanya.
- Batas terbang: kecepatan normal ±320 km/s, boost 900 km/s, mundur maksimum 160 km/s; tepi tabrakan lunak 12 km; `dt` dijepit 0,05 detik; pixel ratio ≤ 2. Spawn/gesekan tidak boleh menembus bola Matahari/planet.
- Mobile: Chrome Android + Safari iOS modern, hanya landscape; portrait menampilkan overlay "Putar perangkat ke landscape untuk bermain" dan menjeda permainan. Target uji emulasi 844×390 dan 740×360, area sentuh ≥ 48px, `env(safe-area-inset-*)`, `100dvh`, multi-touch.
- Aset: 9 tekstur planet/Matahari + cincin Saturnus dari Solar System Scope 2K (CC BY 4.0) diunduh dari Wikimedia Commons, diperkecil ke 1024×512 (cincin 1024×63), total aset ≤ 2,5 MB; atribusi dan sumber data NASA wajib di `CREDITS.md`.
- Fakta panel info: 4 data nyata per planet (diameter, jarak dari Matahari, panjang hari, panjang tahun) persis seperti **Pinned Planet Content**; deskripsi 2–3 kalimat. Tidak ada fakta karangan.

## Review Focus

1. **Input macet saat fokus hilang** — pemain menahan `W`/`Shift`, lalu pindah tab, kehilangan pointer lock, atau membuka overlay; setelah kembali kapal tidak boleh terus melaju atau berputar. Test: unit/Playwright di Task 4 (keyboard + pointer-lock loss + blur) dan Task 6 (touch cancel).
2. **Sentuhan ganda dan pointer bocor** — dua joystick + Boost/Naik ditekan bersamaan, atau jari bergeser keluar tombol saat orientasi berubah; tidak boleh ada pointer yang saling menimpa ID atau joystick tersangkut. Test: Playwright multi-touch + `pointercancel`/rotasi di Task 6.
3. **Aktivasi ganda dan urutan Esc/pointer lock** — klik ganda "Mulai Baru"/konfirmasi, atau `Esc` menutup info/pengaturan tepat saat pointer lock dilepas, tidak boleh memicu dua transisi atau langsung melanjutkan permainan. Test: Playwright rapid-input di Task 4.
4. **Viewport berubah saat bermain** — address bar mobile menyusut/membesar, rotasi perangkat, DPR berubah, atau lebar sangat pendek; kanvas harus tetap mengisi layar dan HUD tidak bertumpuk/overflow. Test: Playwright resize/orientasi di Task 6.
5. **localStorage bermusuhan atau gagal di tengah sesi** — angka `NaN`/string/`Infinity`, `hudOpacity` di luar rentang, JSON `null`/array, kunci hilang, atau `setItem` melempar saat autosave; game harus tetap berjalan dengan default/memori dan hanya satu toast. Test: unit di Task 1 dan Playwright di Task 8.

## File Structure

```
jelajah-antariksa/
  index.html              # markup semua layar + import map + bootstrap error statis
  styles.css              # token, HUD, menu, responsif, mobile pendek, reduced-motion
  package.json            # "type":"module", skrip test, devDependency playwright-core
  package-lock.json
  .gitignore
  README.md               # cara menjalankan, menguji, lisensi aset
  CREDITS.md              # atribusi tekstur, lisensi, sumber NASA + tabel data
  assets/textures/        # sun.jpg mercury.jpg venus.jpg earth.jpg mars.jpg jupiter.jpg saturn.jpg saturn-ring.png uranus.jpg neptune.jpg
  js/
    config.js             # STORAGE_KEYS, LIMITS, SHIPS, SUN, PLANETS, WORLD (murni)
    storage.js            # validasi + baca/tulis localStorage dengan fallback memori (murni)
    navigation.js         # planet terdekat, heading kompas, bearing relatif, format angka (murni)
    flight.js             # fisika terbang + tabrakan lunak (murni)
    scene.js              # renderer, kamera, cahaya, starfield, nebula, Matahari, resize
    planets.js            # muat tekstur, mesh planet/cincin/atmosfer, rotasi, proyeksi label
    ship.js               # 3 varian pesawat primitif, sinkron state, kamera chase & menu
    controls.js           # keyboard, mouse/pointer lock, joystick sentuh multi-touch, reset
    hud.js                # update HUD: kecepatan, koordinat, kompas + penanda, chip, label 3D
    ui.js                 # visibilitas layar/overlay, pengaturan, info, konfirmasi, focus, toast
    audio.js              # WebAudio prosedural: ambient, mesin, boost
    main.js               # bootstrap, state machine, loop rAF, autosave, orientasi
  tests/
    unit/                 # config.test.js storage.test.js navigation.test.js flight.test.js credits.test.js
    e2e/                  # helpers.js boot.test.js game.test.js hud.test.js mobile.test.js audio.test.js failures.test.js
```

**Module ownership rule:** `config.js`, `storage.js`, `navigation.js`, `flight.js` tidak boleh mengimpor Three.js atau DOM. `scene.js`/`planets.js`/`ship.js` mengimpor `three`. `ui.js` hanya menyentuh DOM overlay; `hud.js` menyentuh DOM HUD; `controls.js` menyentuh input + knob joystick. `main.js` satu-satunya yang mengoordinasikan semuanya.

## Pinned Planet Content

Format fakta di UI: label `Diameter`, `Jarak dari Matahari`, `Panjang hari`, `Panjang tahun`. Sumber: NASA NSSDC Planetary Fact Sheet (Metric, diperbarui 13 November 2026) untuk keempat angka; deskripsi disusun dari ringkasan NASA Solar System Exploration. `Panjang hari` memakai kolom NASA **Length of Day** (hari surya); `Panjang tahun` memakai **Orbital Period**. Nilai konversi hari Bumi: jam ÷ 24, satu desimal (Indonesia memakai koma). Tulis persis:

- **Merkurius** — "Merkurius adalah planet terkecil di Tata Surya dan yang paling dekat ke Matahari. Permukaannya penuh kawah, dengan suhu siang yang sangat panas dan malam yang sangat dingin karena atmosfernya nyaris tidak ada. Merkurius tidak memiliki bulan."
  - Diameter: `4.879 km` · Jarak dari Matahari: `57,9 juta km` · Panjang hari: `4.222,6 jam (175,9 hari Bumi)` · Panjang tahun: `88,0 hari Bumi`
- **Venus** — "Venus adalah planet terpanas di Tata Surya, dengan atmosfer tebal yang sebagian besar terdiri atas karbon dioksida dan awan asam sulfat. Tekanan permukaannya sangat tinggi dan efek rumah kaca membuat suhu permukaannya cukup panas untuk melelehkan timbal. Venus berputar terbalik dan tidak memiliki bulan."
  - Diameter: `12.104 km` · Jarak dari Matahari: `108,2 juta km` · Panjang hari: `2.802,0 jam (116,8 hari Bumi)` · Panjang tahun: `224,7 hari Bumi`
- **Bumi** — "Bumi adalah satu-satunya planet yang diketahui memiliki kehidupan, dengan air cair di permukaannya dan atmosfer kaya nitrogen serta oksigen. Medan magnetnya melindungi permukaan dari sebagian besar partikel bermuatan dari Matahari. Bumi memiliki satu satelit alami, Bulan."
  - Diameter: `12.756 km` · Jarak dari Matahari: `149,6 juta km` · Panjang hari: `24,0 jam` · Panjang tahun: `365,2 hari Bumi`
- **Mars** — "Mars adalah planet berbatu yang dingin dan gersang, dengan permukaan berwarna kemerahan akibat oksida besi. Mars memiliki gunung berapi terbesar di Tata Surya, Olympus Mons, serta ngarai Valles Marineris. Planet ini memiliki dua bulan kecil, Phobos dan Deimos."
  - Diameter: `6.792 km` · Jarak dari Matahari: `228,0 juta km` · Panjang hari: `24,7 jam` · Panjang tahun: `687,0 hari Bumi`
- **Jupiter** — "Jupiter adalah planet terbesar di Tata Surya, tersusun terutama dari hidrogen dan helium. Bintik Merah Raksasa adalah badai raksasa yang lebih besar dari Bumi dan telah berlangsung selama ratusan tahun. Jupiter memiliki puluhan bulan, termasuk empat bulan besar yang ditemukan Galileo Galilei."
  - Diameter: `142.984 km` · Jarak dari Matahari: `778,5 juta km` · Panjang hari: `9,9 jam` · Panjang tahun: `4.331 hari Bumi (11,9 tahun Bumi)`
- **Saturnus** — "Saturnus adalah planet bercincin yang tersusun terutama dari hidrogen dan helium. Cincinnya terdiri atas miliaran bongkahan es dan batuan, dengan lebar ratusan ribu kilometer tetapi sangat tipis. Saturnus memiliki ratusan bulan, dengan Titan sebagai bulan terbesarnya dan satu-satunya bulan di Tata Surya yang memiliki atmosfer tebal."
  - Diameter: `120.536 km` · Jarak dari Matahari: `1.432,0 juta km` · Panjang hari: `10,7 jam` · Panjang tahun: `10.747 hari Bumi (29,4 tahun Bumi)`
- **Uranus** — "Uranus adalah planet es raksasa yang berputar miring hampir 98 derajat terhadap bidang orbitnya. Warna biru kehijauan berasal dari metana di atmosfernya yang menyerap cahaya merah. Uranus memiliki cincin tipis dan puluhan bulan yang mengelilinginya."
  - Diameter: `51.118 km` · Jarak dari Matahari: `2.867,0 juta km` · Panjang hari: `17,2 jam` · Panjang tahun: `30.589 hari Bumi (83,8 tahun Bumi)`
- **Neptunus** — "Neptunus adalah planet terjauh dari Matahari dan berwarna biru karena metana di atmosfernya. Planet ini adalah yang paling berangin di Tata Surya, dengan angin yang dapat mencapai lebih dari 2.000 km/jam. Neptunus ditemukan melalui perhitungan matematis sebelum diamati langsung pada tahun 1846."
  - Diameter: `49.528 km` · Jarak dari Matahari: `4.515,0 juta km` · Panjang hari: `16,1 jam` · Panjang tahun: `59.800 hari Bumi (163,7 tahun Bumi)`

> Catatan copy: konversi tahun = hari ÷ 365,25, dibulatkan satu desimal; konversi hari = jam ÷ 24, dibulatkan satu desimal.

### Pinned World Values

| Planet | radius | position (x,y,z) | jarak dari pusat | spinSeconds | warna fallback | atmosfer |
|---|---:|---|---:|---:|---|---|
| Merkurius `mercury` | 60 | (-5200, 900, 2600) | 5.883 | 90 | `0x9c8e84` | — |
| Venus `venus` | 140 | (3100, -1500, 5200) | 6.237 | -140 | `0xd9b774` | `0xffd08a`, 0.8 |
| Bumi `earth` | 150 | (6000, -800, 5000) | 7.851 | 60 | `0x4b7cc9` | `0x5aa7ff`, 1.0 |
| Mars `mars` | 90 | (-7200, 2600, -6800) | 10.239 | 70 | `0xc1643d` | — |
| Jupiter `jupiter` | 420 | (5200, 4200, -8600) | 10.892 | 35 | `0xc8a27a` | — |
| Saturnus `saturn` | 360 | (-8800, -3600, 9200) | 13.230 | 40 | `0xd7c18b` | — |
| Uranus `uranus` | 200 | (11200, 4800, 7600) | 14.361 | -100 | `0x8fd4d8` | `0x9be7f0`, 0.8 |
| Neptunus `neptune` | 190 | (-9600, -5600, -10600) | 15.358 | 55 | `0x3f5fd6` | `0x4f7bff`, 1.0 |

- Matahari: `radius 1600`, `position (0,0,0)`, `texture sun.jpg`, `color 0xffc65c`.
- Cincin Saturnus: `innerRadius 430`, `outerRadius 720`, `texture saturn-ring.png`.
- Spawn: `{x:6000, y:-300, z:6100}`, `yaw 0`, `pitch 0` (Bumi + `(0,500,1100)`; pusat 1.208 km, permukaan 1.058 km).
- Nama UI: `Merkurius`, `Venus`, `Bumi`, `Mars`, `Jupiter`, `Saturnus`, `Uranus`, `Neptunus`; id: `mercury`, `venus`, `earth`, `mars`, `jupiter`, `saturn`, `uranus`, `neptune`.
- Pesawat: `ship_01` "Penjelajah", `ship_02` "Perintis", `ship_03` "Komet".

---

### Task 1: Fondasi proyek, shell statis, config, dan storage

**Files:**
- Create: `package.json`, `.gitignore`, `index.html`, `styles.css`
- Create: `js/config.js`, `js/storage.js`
- Test: `tests/unit/config.test.js`, `tests/unit/storage.test.js`

**Interfaces:**
- Consumes: **Pinned Planet Content** dan **Pinned World Values** di atas; PRD schema localStorage.
- Produces:
  - `config.js`: `STORAGE_KEYS`, `LIMITS`, `SHIPS` (`[{id,name}]`), `SUN`, `PLANETS` (8 objek: `id,name,radius,position:{x,y,z},color,texture,spinSeconds,atmosphere:{color,intensity}|null,ring:{innerRadius,outerRadius,texture}|null,description,facts:{diameter,distanceFromSun,dayLength,yearLength}`), `WORLD` (`sunRadius, starCount, spawn:{x,y,z}, spawnYaw, spawnPitch, cameraNear, cameraFar, fov, boostFov, chaseDistance, chaseHeight, menuOrbit:{radius,height,speed}, nearestChipSurfaceKm:2500, labelCenterKm:3000, collisionMargin:12`).
  - `LIMITS`: `maxNormalSpeed:320, boostSpeed:900, reverseSpeed:160, acceleration:2.4, damping:1.8, turnSpeed:1.5, mouseSensitivity:0.0022, pitchLimit:1.45, bankMax:0.38, bankSmoothing:6, autosaveMs:5000, deltaClamp:0.05, loadingTimeoutMs:10000, hudOpacityMin:0.4, hudOpacityMax:1, hudOpacityDefault:0.8, joystickDeadzone:0.12`.
  - `storage.js`: `DEFAULT_SETTINGS`, `validateGameState(value) → GameState|null`, `parseGameState(json) → GameState|null`, `sanitizeSettings(value) → PlayerSettings`, `parsePlayerSettings(json) → PlayerSettings`, `createStorage(backend?, { now? }?) → { persistent (getter), loadGameState(), saveGameState({position,rotation}) → {state,persisted}, loadPlayerSettings(), savePlayerSettings(settings) → {settings,persisted} }`.
  - DOM statis dengan ID final untuk semua task berikut: `#scene`, `#loading-screen`, `#loading-bar`, `#error-screen`, `#error-title`, `#error-message`, `#error-retry`, `#start-screen`, `#btn-primary`, `#btn-new`, `#btn-settings-start`, `#start-save-meta`, `.ship-picker[data-context="start"]`, `#hud`, `#nearest-chip`, `#nearest-name`, `#nearest-distance`, `#planet-labels`, `#speed-panel`, `#speed-value`, `#speed-bar-fill`, `#coord-panel`, `#coord-x`, `#coord-y`, `#coord-z`, `#compass`, `#compass-heading`, `#compass-cardinals`, `#compass-markers`, `#compass-target-label`, `#pitch-indicator`, `#reticle`, `#pause-button`, `#hint`, `#hint-text`, `#hint-dismiss`, `#touch-controls`, `#joystick-left`, `#joystick-right` (masing-masing berisi `.joystick-knob`), `#btn-up`, `#btn-down`, `#btn-boost`, `#pause-menu`, `#btn-resume`, `#btn-restart`, `#btn-menu`, `#btn-settings-pause`, `.ship-picker[data-context="pause"]`, `#planet-list`, `#settings-panel`, `#settings-close`, `#setting-sound`, `#setting-hud-opacity`, `#hud-opacity-value`, `#info-panel`, `#info-close`, `#info-name`, `#info-description`, `#info-facts`, `#confirm-dialog`, `#confirm-title`, `#confirm-message`, `#confirm-ok`, `#confirm-cancel`, `#rotate-overlay`, `#toast`.

- [ ] **Step 1: Inisialisasi repo dan skrip test**

Buat `package.json` (`"type":"module"`, `devDependencies: {"playwright-core":"1.66.1"}`, scripts: `"test:unit":"node --test tests/unit/*.test.js"`, `"test:e2e":"node --test --test-concurrency=1 tests/e2e/*.test.js"`, `"test":"npm run test:unit && npm run test:e2e"`), `.gitignore` (`node_modules/`, `test-results/`, `artifacts/`), lalu `git init` dan `npm install`. Expected: `package-lock.json` dibuat, tidak ada dependency runtime.

- [ ] **Step 2: Tulis test config yang gagal**

`tests/unit/config.test.js` mengimpor `PLANETS, SHIPS, SUN, WORLD, LIMITS` dari `../../js/config.js` dan menguji: `PLANETS.length === 8` dengan id unik; setiap radius/nama/deskripsi/4 fakta/texture terisi; deskripsi 2–3 kalimat; posisi tiap planet berjarak 4.000–16.000 dari origin; `SUN.radius === 1600`; spawn berjarak 1.208±1 dari pusat Bumi (toleransi 1), permukaan 1.058±1, dan tidak berada di dalam benda mana pun; `SUN.position` = `{x:0,y:0,z:0}`; `SHIPS.map(s=>s.id)` sama dengan `['ship_01','ship_02','ship_03']`; `Saturnus.ring.outerRadius === 720`; fakta persis sama dengan **Pinned Planet Content** (tulis nilai yang diharapkan di test, misal `facts.diameter === '4.879 km'` untuk Merkurius dan `'59.800 hari Bumi (163,7 tahun Bumi)'` untuk Neptunus); `LIMITS.autosaveMs === 5000`, `maxNormalSpeed === 320`, `boostSpeed === 900`, `reverseSpeed === 160`.

- [ ] **Step 3: Jalankan test untuk memastikan gagal**

Run: `node --test tests/unit/config.test.js`
Expected: FAIL karena `js/config.js` belum ada.

- [ ] **Step 4: Implementasi `js/config.js`**

Tulis konstanta sesuai **Pinned Planet Content** dan **Pinned World Values** persis. `LIMITS` memakai nilai di Interfaces. `WORLD` memakai `sunRadius:1600, starCount:5000, spawn:Earth.position + (0,500,1100), spawnYaw:0, spawnPitch:0, cameraNear:0.1, cameraFar:80000, fov:62, boostFov:76, chaseDistance:16, chaseHeight:5.5, menuOrbit:{radius:20,height:5.5,speed:0.16}, nearestChipSurfaceKm:2500, labelCenterKm:3000, collisionMargin:12`. `SHIPS` = `[{id:'ship_01',name:'Penjelajah'},{id:'ship_02',name:'Perintis'},{id:'ship_03',name:'Komet'}]`. `SUN = {id:'sun', name:'Matahari', radius:1600, position:{x:0,y:0,z:0}, color:0xffc65c, texture:'sun.jpg'}`. Planet `texture` = `mercury.jpg`, `venus.jpg`, `earth.jpg`, `mars.jpg`, `jupiter.jpg`, `saturn.jpg`, `uranus.jpg`, `neptune.jpg`; Venus memakai `venus.jpg` (peta `venus_atmosphere`).

- [ ] **Step 5: Tulis test storage yang gagal**

`tests/unit/storage.test.js` membuat `FakeStorage` in-memory (getItem/setItem/removeItem, bisa dibuat melempar) dan menguji:
- `saveGameState({position:{x:1,y:2,z:3},rotation:{x:0.1,y:-0.2,z:0}})` dengan `now: () => new Date('2026-12-24T10:30:00.000Z')` menghasilkan JSON `gameState` berisi hanya `position, rotation, lastSaved` (tanpa kunci ekstra), `lastSaved === '2026-12-24T10:30:00.000Z'`; `loadGameState()` mengembalikannya; `backend` hanya berisi kunci `gameState`.
- `validateGameState` menolak: `null`, array, `{}`, angka `NaN`/`Infinity`, angka berbentuk string, `lastSaved` tidak bisa di-parse, dan `rotation.z` hilang; mengembalikan objek bertipe benar.
- `sanitizeSettings`: `{selectedShip:'ship_09',soundEnabled:'ya',hudOpacity:5}` → `{selectedShip:'ship_01',soundEnabled:true,hudOpacity:1}`; `hudOpacity:0` → `0.4`; `hudOpacity:'0.6'` → `0.8`; objek parsial mempertahankan field valid; `parsePlayerSettings('{rusak')` → default.
- `savePlayerSettings` menulis objek dengan tepat 3 kunci; `backend` hanya berisi `playerSettings`.
- `backend` yang melempar saat setItem: `persistent` menjadi `false` setelah save gagal, save tetap mengembalikan state/settings, `loadGameState()` membaca salinan memori, dan setelah `saveGameState` lalu `savePlayerSettings`, backend tidak mendapat kunci tambahan.
- Saat `backend` tidak diberikan dan global localStorage tidak ada, atau getter `window.localStorage` melempar (mis. `SecurityError`), `createStorage()` tetap berfungsi dengan memori.

- [ ] **Step 6: Implementasi `js/storage.js`**

`createStorage` mengambil backend lewat try/catch (`globalThis.localStorage`); bila undefined atau melempar, langsung mode memori. Jika ada, periksa dengan menulis lalu menghapus kunci uji `__jelajah_probe__`; jika gagal, `persistent=false` dan semua baca/tulis memakai salinan memori. Setiap tulis selalu memperbarui memori lebih dulu, lalu `setItem` dengan `STORAGE_KEYS`; jika `setItem` melempar, set `persistent=false` dan kembalikan `persisted:false`. `saveGameState` membuat `lastSaved: now().toISOString()`; memvalidasi input dan melempar `TypeError` bila koordinat/rotasi tidak finite. `loadGameState` mengembalikan `null` untuk JSON rusak/tidak valid. `sanitizeSettings` memvalidasi per field (bukan all-or-nothing). `savePlayerSettings` selalu menyimpan hasil `sanitizeSettings`.

- [ ] **Step 7: Tulis markup `index.html` dan token/layout `styles.css`**

Struktur `index.html`: `<html lang="id">`, meta viewport `width=device-width, initial-scale=1, viewport-fit=cover`, `<link rel="icon" href="data:,">` (mencegah 404 favicon di konsol), Google Fonts `Barlow:wght@400;500;600` + `IBM Plex Mono:wght@400;500` dengan `display=swap`, import map `{"imports":{"three":"https://cdn.jsdelivr.net/npm/three@0.188.0/build/three.module.js"}}`. Body: `<canvas id="scene">`; `#hud hidden`; `#touch-controls hidden`; semua overlay dengan `hidden` kecuali `#loading-screen`; `<div id="toast" role="status" aria-live="polite">`; skrip inline non-modul yang mendefinisikan `window.__showBootError(kind)` (menyembunyikan loading, mengisi `#error-title`/`#error-message` dengan teks di bawah, menampilkan `#error-screen`) dan listener `#error-retry` → `location.reload()`; skrip inline `<script type="module">import('./js/main.js').catch(() => window.__showBootError('cdn'));</script>`. Teks error persis: WebGL → judul `Browser ini belum mendukung WebGL`, pesan `Aktifkan WebGL atau gunakan browser modern lain, lalu coba lagi.`; CDN → judul `Gagal memuat mesin 3D`, pesan `Periksa koneksi internet lalu muat ulang.`; tombol retry berlabel `Coba Lagi`.

Markup overlay penting:
- Loading: nama `Jelajah Antariksa`, `#loading-bar` (track + fill), teks `Menyiapkan Tata Surya…`.
- Start: judul `Jelajah Antariksa`, tagline `Terbang bebas menjelajahi Tata Surya. Tanpa tekanan, tanpa batas waktu.`, `#btn-primary`, `#btn-new` (tersembunyi default), meta `#start-save-meta`, tombol ikon pengaturan `#btn-settings-start` dengan `aria-label="Pengaturan"`, wadah `.ship-picker[data-context="start"]`, catatan kecil kontrol.
- HUD: chip `#nearest-chip` (`button`, berisi nama + jarak + `aria-label` yang diperbarui `Buka info planet terdekat`), `#planet-labels`, `#speed-value` (`0,0 km/s`), bar `#speed-bar-fill`, `#coord-x/y/z`, `#reticle`, `#pause-button` (`aria-label="Jeda"`), `.compass` dengan `#compass-heading`, `#compass-cardinals`, `#compass-markers`, `#compass-target-label`, `#pitch-indicator`, `#hint` berisi `#hint-text` (tambahkan ID ini) dan `#hint-dismiss`.
- Touch: joystick kiri/kanan (role `group`, `aria-label`), tombol `Naik`, `Turun`, `Boost`.
- Pause: judul `Jeda`, `#btn-resume` `Lanjutkan`, `#btn-restart` `Mulai Ulang Posisi`, `#btn-menu` `Kembali ke Menu`, `#btn-settings-pause` `Pengaturan`, `.ship-picker[data-context="pause"]`, daftar `#planet-list` (`aria-label="Daftar planet"`).
- Settings: `#settings-close`, `#setting-sound` checkbox + label `Suara`, `#setting-hud-opacity` range min 0.4 max 1 step 0.05, `#hud-opacity-value`, catatan `Pengaturan tersimpan otomatis di perangkat ini.`
- Info: `#info-close` (`aria-label="Tutup info planet"`), `#info-name`, `#info-description`, `<dl id="info-facts">`.
- Confirm: `role="alertdialog"`, `#confirm-title`, `#confirm-message`, `#confirm-ok`, `#confirm-cancel` (`Batal`).
- Rotate overlay: `Putar perangkat`, `Putar perangkat ke landscape untuk bermain.`

CSS: definisikan token di `:root`; `html,body` tanpa margin, `height:100%`, overflow hidden, background `--space-0`, color `--ink`, font Barlow; kanvas `position:fixed; inset:0; width:100%; height:100%; display:block`; `[hidden]{display:none!important}`; panel memakai `background: color-mix(in srgb, var(--space-1) 92%, transparent)` atau `rgba(7,11,20,.92)`, border `1px solid var(--line)`, radius 6px; tombol minimal 44px (48px untuk kontrol sentuh), focus-visible outline 2px amber offset 2px. Tulis layout desktop HUD `position:fixed; inset:0; pointer-events:none` dengan anak interaktif `pointer-events:auto`; speed kiri-bawah, kompas kanan-bawah 148px, koordinat kanan-atas di bawah tombol jeda, chip kiri-atas. Tulis layout mobile pendek (`.touch-mode` + `@media (max-height:460px), (pointer:coarse)`): joystick 88px di bawah kiri/kanan, tombol Naik/Turun tersusun vertikal di atas joystick kiri, Boost di atas joystick kanan, semua tombol/knob ≥48px; speed HUD di atas cluster kiri (bottom `calc(env(safe-area-inset-bottom) + 216px)`), kompas 86px di atas cluster kanan (bottom `calc(env(safe-area-inset-bottom) + 164px)`); koordinat ringkas di kanan-atas; padding memakai `env(safe-area-inset-*)`; `overflow:auto` hanya di panel menu yang tinggi; `@media (prefers-reduced-motion: reduce)` mematikan transisi/animasi. `html.touch-mode #hint` tidak menampilkan instruksi keyboard. Semua `#hud` dan anak non-interaktifnya memakai `pointer-events:none` (hanya `#nearest-chip` dan `#pause-button` yang `pointer-events:auto`); `#hint` juga `pointer-events:none` dengan `#hint-dismiss` `pointer-events:auto`, sehingga klik kanvas di tengah/luar panel HUD selalu mengenai `#scene`.

- [ ] **Step 8: Verifikasi unit + shell statis**

Run: `node --test tests/unit/config.test.js tests/unit/storage.test.js`
Expected: semua PASS. Jalankan `python3 -m http.server 8080` di root proyek, buka `http://127.0.0.1:8080` dengan Chromium: `#loading-screen` terlihat, tidak ada error sintaks konsol dari HTML/CSS (kegagalan impor `main.js` wajar karena belum ada; marker error statis boleh muncul), `document.documentElement.scrollWidth <= innerWidth` pada 740×360 dan 1280×800.

- [ ] **Step 9: Commit**

```bash
git add docs package.json package-lock.json .gitignore index.html styles.css js/config.js js/storage.js tests/unit/config.test.js tests/unit/storage.test.js
git commit -m "feat: add static shell, game config, and storage validation"
```

---

### Task 2: Aset tekstur, CREDITS, dunia 3D, dan boot

**Files:**
- Create: `assets/textures/` (10 file), `CREDITS.md`
- Create: `js/scene.js`, `js/planets.js`, `js/main.js` (boot + loop sementara)
- Test: `tests/e2e/helpers.js`, `tests/e2e/boot.test.js`, `tests/unit/credits.test.js`

**Interfaces:**
- Consumes: `PLANETS`, `SUN`, `WORLD`, `LIMITS`; `window.__showBootError(kind)` dari `index.html`.
- Produces:
  - `scene.js`: `createScene(canvas, textures = new Map()) → { renderer, scene, camera, sun, resize(), render(), dispose() }`. `render()` memanggil `resize()` bila ukuran kanvas berubah, memindahkan latar (starfield+nebula) mengikuti `camera.position`, dan mengarahkan directional light dari arah Matahari menuju kamera.
  - `planets.js`: `TEXTURE_FILES` (array 10 nama file), `loadPlanetTextures({ onProgress, timeoutMs } = {}) → Promise<Map<string, THREE.Texture>>`, `createPlanets(scene, textures = new Map()) → { group, planets: Map<id, { id, position: THREE.Vector3, radius }>, update(dt), projectPlanet(id, camera, width, height) → { x, y, visible } }`.
  - `main.js` sementara: memeriksa WebGL, memuat tekstur dengan progress bar, membuat scene + planet, menyembunyikan loading, menampilkan `#start-screen`, loop rAF mengorbitkan kamera di sekitar spawn dan merender.

- [ ] **Step 1: Unduh dan perkecil tekstur**

Unduh sumber berikut dengan `curl -L -A "Mozila/5.0"` (jeda ±0,5 detik antar-unduhan; ulangi sekali bila 429). Simpan hasil akhir ke `assets/textures/` dengan nama di kolom pertama; semua JPG diperkecil ke **1024×512**, cincin PNG ke **1024×63**, JPG kualitas 82 progressive/optimize memakai Pillow.

| Output | Sumber langsung (Wikimedia Commons) |
|---|---|
| `sun.jpg` | `https://upload.wikimedia.org/wikipedia/commons/c/cb/Solarsystemscope_texture_2k_sun.jpg` |
| `mercury.jpg` | `https://upload.wikimedia.org/wikipedia/commons/9/92/Solarsystemscope_texture_2k_mercury.jpg` |
| `venus.jpg` | `https://upload.wikimedia.org/wikipedia/commons/6/63/Solarsystemscope_texture_2k_venus_atmosphere.jpg` |
| `earth.jpg` | `https://upload.wikimedia.org/wikipedia/commons/c/c3/Solarsystemscope_texture_2k_earth_daymap.jpg` |
| `mars.jpg` | `https://upload.wikimedia.org/wikipedia/commons/4/46/Solarsystemscope_texture_2k_mars.jpg` |
| `jupiter.jpg` | `https://upload.wikimedia.org/wikipedia/commons/b/be/Solarsystemscope_texture_2k_jupiter.jpg` |
| `saturn.jpg` | `https://upload.wikimedia.org/wikipedia/commons/e/ea/Solarsystemscope_texture_2k_saturn.jpg` |
| `saturn-ring.png` | `https://upload.wikimedia.org/wikipedia/commons/7/7d/Solarsystemscope_texture_2k_saturn_ring_alpha.png` |
| `uranus.jpg` | `https://upload.wikimedia.org/wikipedia/commons/9/95/Solarsystemscope_texture_2k_uranus.jpg` |
| `neptune.jpg` | `https://upload.wikimedia.org/wikipedia/commons/1/1e/Solarsystemscope_texture_2k_neptune.jpg` |

Verifikasi: `du -cb assets/textures/* | tail -1` ≤ 2.500.000 dan tiap file > 1 KB. (Sumber adalah set Solar System Scope 2K, penulis Solar System Scope, lisensi CC BY 4.0; halaman Commons: `https://commons.wikimedia.org/wiki/File:Solarsystemscope_texture_2k_<nama>.jpg` atau `..._2k_saturn_ring_alpha.png`.)

- [ ] **Step 2: Tulis test `credits.test.js` yang gagal**

Test hanya mengimpor `PLANETS`/`SUN` dari `config.js` (jangan mengimpor `planets.js` karena memakai specifier `three`), membaca `CREDITS.md` dan isi `assets/textures/`, lalu asserts: 10 nama file tekstur yang diharapkan (`sun.jpg`, `mercury.jpg`, `venus.jpg`, `earth.jpg`, `mars.jpg`, `jupiter.jpg`, `saturn.jpg`, `saturn-ring.png`, `uranus.jpg`, `neptune.jpg`) serta semua `texture` di `PLANETS`/`SUN` muncul; setiap URL Commons, `Solar System Scope`, `CC BY 4.0`, `creativecommons.org/licenses/by/4.0`, URL fact sheet, dan 8 URL NASA overview muncul; setiap nilai `facts` keempat planet muncul verbatim di `CREDITS.md`; tidak ada string `TBD`/`TODO`; setiap file di `assets/textures` berukuran ≥ 1 KB. Jalankan `node --test tests/unit/credits.test.js` — Expected: FAIL karena `CREDITS.md` belum ada.

- [ ] **Step 3: Implementasi `CREDITS.md`**

Isi wajib:
1. Bagian **Tekstur** — judul `Solar System Scope` + tautan `https://www.solarsystemscope.com/textures/`, penulis `Solar System Scope`, lisensi `CC BY 4.0` + tautan `https://creativecommons.org/licenses/by/4.0/`, pernyataan perubahan: "Diperkecil ke 1024×512 (cincin 1024×63) dan dikompresi ulang ke JPEG kualitas 82." Tabel 10 file: nama file lokal, nama file Commons, URL halaman Commons, URL sumber langsung dari Step 1.
2. Bagian **Data planet** — NASA NSSDC Planetary Fact Sheet (Metric), `https://nssdc.gsfc.nasa.gov/planetary/factsheet/`, penulis Dr. David R. Williams, NASA Goddard Space Flight Center, diperbarui 13 November 2026; kolom yang dipakai: Diameter, Distance from Sun (10^6 km), Length of Day, Orbital Period. Tabel 8 planet berisi empat fakta persis seperti di `config.js` (32 string) dan nilai mentah NASA (termasuk `Panjang hari` = Length of Day; konversi hari Bumi = jam ÷ 24).
3. Bagian **Deskripsi** — tautan sumber ringkasan NASA: `https://science.nasa.gov/mercury/`, `https://science.nasa.gov/venus/`, `https://science.nasa.gov/solar-system/planets/earth/`, `.../mars/`, `.../jupiter/`, `.../saturn/`, `.../uranus/`, `.../neptune/`; pernyataan bahwa deskripsi adalah ringkasan bebas dalam bahasa Indonesia dari materi NASA tersebut.
4. Bagian **Font dan mesin** — Google Fonts (Barlow, IBM Plex Mono), Three.js 0.188.0 (MIT, jsDelivr).

- [ ] **Step 4: Implementasi `js/scene.js`**

Buat `WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" })`; lempar error bila gagal. `setPixelRatio(Math.min(devicePixelRatio || 1, 2))`, `outputColorSpace = SRGBColorSpace`, `toneMapping = ACESFilmicToneMapping`, `toneMappingExposure = 1.15`, tanpa shadow map. `PerspectiveCamera(WORLD.fov, 1, WORLD.cameraNear, WORLD.cameraFar)`. `scene.background = Color(0x03050A)`. Cahaya: `AmbientLight(0x7086aa, 0.55)` + `DirectionalLight(0xfff0d8, 3.4)` dengan target di scene. Matahari: `SphereGeometry(SUN.radius, 64, 48)` + `MeshBasicMaterial` (map `textures.get('sun.jpg')` bila ada, warna `SUN.color` bila tidak); sprite glow radial-gradient dari canvas 256×256, `AdditiveBlending`, `depthWrite:false`, skala sekitar 3,2× diameter Matahari. Latar: grup `background` berisi dua `Points` (total 5.000 bintang, radius 30.000–50.000, `sizeAttenuation:false`, size 1,6 dan 2,8, warna putih/biru/hangat) dan 3 `Sprite` nebula lembut buatan canvas (biru-teal, teal, amber redup; opacity 0,08–0,16; additive; depthWrite false; radius 40.000–55.000). `resize()` membaca `canvas.clientWidth/Height`; abaikan bila 0; `setSize(w,h,false)`; perbarui aspect + projection. `render()`: panggil `resize()` bila ukuran berubah, `background.position.copy(camera.position)`; arahkan directional light: `camMinusSun = camera.position.clone().sub(new THREE.Vector3(SUN.position.x, SUN.position.y, SUN.position.z)).normalize()`, `light.position.copy(camera.position).addScaledVector(camMinusSun, 1000)`, `light.target.position.copy(camera.position)`, `target.updateMatrixWorld()`, lalu `renderer.render(scene, camera)`. `dispose()` melepas listener resize dan `renderer.dispose()`.

- [ ] **Step 5: Implementasi `js/planets.js`**

`TEXTURE_FILES = ['sun.jpg','mercury.jpg','venus.jpg','earth.jpg','mars.jpg','jupiter.jpg','saturn.jpg','saturn-ring.png','uranus.jpg','neptune.jpg']`. `loadPlanetTextures`: `TextureLoader.loadAsync(new URL('../assets/textures/' + file, import.meta.url).href)`; setiap promise di-`catch(() => null)`; `onProgress(settled / TEXTURE_FILES.length)` dipanggil setiap selesai; balapan dengan `setTimeout(timeoutMs)`; hasil hanya tekstur yang sudah selesai, yang gagal tidak dimasukkan; bersihkan timer. Texture sukses: `colorSpace = SRGBColorSpace`, `wrapS = RepeatWrapping`.
`createPlanets`: untuk tiap `PLANETS` buat `Group` di `planet.position`; `SphereGeometry(radius, radius >= 150 ? 48 : 32, radius >= 150 ? 32 : 24)`; `MeshStandardMaterial({ map: texture ?? null, color: texture ? 0xffffff : planet.color, roughness: 0.95, metalness: 0 })` (material fallback berwarna rata jika tekstur null); mesh disimpan, `mesh.rotation.y` awal berbeda per indeks agar tidak seragam. Atmosfer: jika `planet.atmosphere`, tambah sphere `radius*1.035` dengan `ShaderMaterial` Fresnel (`AdditiveBlending`, `transparent`, `depthWrite:false`, `side: BackSide` atau FrontSide yang menghasilkan halo tipis; intensitas dari `planet.atmosphere.intensity`, warna dari `planet.atmosphere.color`). Saturnus: `RingGeometry(430, 720, 128, 1)` dengan `MeshBasicMaterial({ map: ringTexture ?? null, color: ringTexture ? 0xffffff : 0xd9c9a3, transparent: true, alphaTest: 0.05, side: DoubleSide, depthWrite: false })`, dimasukkan ke grup miring (`rotation.z = 0.42`) bersama mesh planet; cincin dirotasi `x = -Math.PI/2` di dalam grup miring. `update(dt)`: `mesh.rotation.y += (Math.PI * 2 / spinSeconds) * dt`. `projectPlanet(id, camera, width, height)`: posisi dunia planet diproyeksikan; `visible` hanya bila titik berada di depan kamera (dot vektor ke planet dengan arah depan kamera > 0), `x`/`y` berada dalam `0..width`/`0..height`; kembalikan `{x,y,visible:false}` untuk id tak dikenal.

- [ ] **Step 6: Tulis `tests/e2e/helpers.js` dan `boot.test.js`**

`helpers.js`: server HTTP statis Node (`http.createServer`) yang melayani file dari root proyek dengan MIME (`html,js,css,jpg,png,md,json`), port ephemeral (`listen(0)`), mengembalikan `{ url, close }`. `launchBrowser()`: `chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-dev-shm-usage'] })`. `openPage(browser, { viewport = {width:1280,height:800}, contextOptions = {} } = {})`: buat context + page, kumpulkan semua `console` bertipe error dan `pageerror` tanpa filter, `goto(url)`; kembalikan `{context,page,errors,pageErrors}`. `waitForStart(page)`: tunggu `#start-screen:not([hidden])` dengan timeout 30 detik.

`boot.test.js` (satu test): buka halaman desktop; `waitForStart`; asserts `#loading-screen` hidden, judul `Jelajah Antariksa` terlihat, `#btn-primary` berteks `Mulai Penjelajahan`, `#hud` hidden, `#scene` bounding box = viewport, screenshot area kanvas (setelah overlay start disembunyikan sementara lewat evaluate) panjangnya > 30.000 byte; simpan screenshot ke `artifacts/boot-scene.png` untuk inspeksi; `errors` kosong. Jalankan `npm run test:e2e` — Expected: FAIL karena `main.js`/scene belum ada.

- [ ] **Step 7: Implementasi boot `js/main.js` sementara**

Langkah: ambil `#loading-screen`, `#loading-bar`; fungsi `boot()`: (1) cek WebGL dengan canvas sementara `getContext('webgl2') || getContext('webgl')`; jika null panggil `window.__showBootError('webgl')` dan return. (2) `await loadPlanetTextures({ onProgress: f => loadingBar.style.width = Math.round(f*100)+'%' })`. (3) `try { const world = createScene(canvas, textures); const created = createPlanets(world.scene, textures); } catch { window.__showBootError('webgl'); return; }`. (4) sembunyikan loading (`.hidden = true`), tampilkan `#start-screen`; mulai loop rAF: `t` detik; kamera `x = spawn.x + sin(t*0.16)*24`, `y = spawn.y + 7`, `z = spawn.z + cos(t*0.16)*24`, `lookAt(spawn)`; `created.update(dt)` dengan dt dibatasi 0,05; `world.render()`. Simpan referensi `world`, `created` untuk diganti Task 4. Pastikan `window.__showBootError` tetap dipakai untuk boot error; `window.__bootError` tidak perlu.

- [ ] **Step 8: Jalankan test dan inspeksi visual**

Run: `node --test tests/unit/credits.test.js && npm run test:e2e`
Expected: PASS; buka `artifacts/boot-scene.png` dan pastikan terlihat bintang, nebula redup, Bumi bertekstur, dan Matahari/planet lain sesuai arah kamera; tidak ada error konsol. Jika Swiftshader gagal membuat konteks WebGL, sesuaikan flag Chromium sampai WebGL benar-benar aktif (jangan menonaktifkan assertion).

- [ ] **Step 9: Commit**

```bash
git add assets/textures CREDITS.md js/scene.js js/planets.js js/main.js tests/e2e tests/unit/credits.test.js
git commit -m "feat: add planet textures, 3D world, credits, and boot screen"
```

---

### Task 3: Logika murni navigasi dan terbang

**Files:**
- Create: `js/navigation.js`, `js/flight.js`
- Test: `tests/unit/navigation.test.js`, `tests/unit/flight.test.js`

**Interfaces:**
- Consumes: `PLANETS`, `LIMITS`, `WORLD`.
- Produces:
  - `navigation.js`: `distance3(a,b) → number`, `surfaceDistance(position, planet) → number` (≥ 0), `nearestPlanet(position, planets = PLANETS) → { planet, centerDistance, surfaceDistance }`, `compassHeading(yaw) → number` (0–360, `+Z`=0, timur=`-X`=90), `relativeBearing(from, yaw, to) → number` (−180..180, kanan positif), `formatNumber(value, decimals = 0) → string` (locale `id-ID`), `formatKm(value, decimals = 0) → string` (`"1.234 km"`), `formatHeading(deg) → string` (tiga digit + `°`, mis. `"045°"`).
  - `flight.js`: `createFlightState(position = WORLD.spawn, yaw = WORLD.spawnYaw, pitch = WORLD.spawnPitch) → FlightState` (selalu menyalin `position`, `yaw`, `pitch`, `rotation` tidak berbagi referensi dengan `WORLD`/`PLANETS`, `velocity` nol, `bank` 0), `forwardVector(yaw, pitch) → {x,y,z}`, `rightVector(yaw) → {x,y,z}`, `stepFlight(state, input, dt, bodies = []) → FlightState & { collided: boolean }`.
    - `FlightState = { position:{x,y,z}, velocity:{x,y,z}, yaw:number, pitch:number, bank:number }`.
    - `input = { forward, strafe, vertical, yawDelta, pitchDelta, boost }`; semua angka dijepit/diabaikan aman bila `undefined` (default 0/false).

- [ ] **Step 1: Tulis test navigasi yang gagal**

`tests/unit/navigation.test.js`:
- `distance3({x:0,y:0,z:0},{x:3,y:4,z:0}) === 5`; `surfaceDistance({x:200,y:0,z:0}, {radius:150, position:{x:0,y:0,z:0}})` = 50; di dalam planet = 0.
- `nearestPlanet(WORLD.spawn, PLANETS).planet.id === 'earth'`, `centerDistance ≈ 1208.3` (toleransi 0,2), `surfaceDistance ≈ 1058.3`.
- `compassHeading(0) === 0`, `compassHeading(-Math.PI/2) === 90` (menghadap `-X` = timur), `compassHeading(-Math.PI) === 180`, `compassHeading(-3*Math.PI/2) === 270`, hasil selalu 0..<360.
- `relativeBearing({x:0,y:0,z:0}, 0, {x:-10,y:0,z:0}) === 90` (kanan), `relativeBearing(..., {x:10,y:0,z:0}) === -90` (kiri), target tepat di belakang = 180 (bukan −180), target tepat di utara = 0; bearing tidak terpengaruh `y` target.
- `formatNumber(1234.5, 1) === '1.234,5'`, `formatNumber(-300, 0) === '-300'`, `formatKm(1208.3, 0) === '1.208 km'`, `formatHeading(45) === '045°'`.
Run: `node --test tests/unit/navigation.test.js` — Expected: FAIL (modul belum ada).

- [ ] **Step 2: Implementasi `js/navigation.js`**

`compassHeading(yaw)` = `wrap` dari `-yaw` dalam derajat. `relativeBearing(from, yaw, to)`: `dx = to.x - from.x`, `dz = to.z - from.z`; heading target = `atan2(-dx, dz)` dalam derajat (karena timur `-X`); `relative = normalizeSigned(targetHeading - compassHeading(yaw))` ke rentang `(−180, 180]` (gunakan `((a + 540) % 360) - 180`, lalu ubah `-180` menjadi `180`). `formatNumber` memakai `Intl.NumberFormat('id-ID', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })` dan fallback manual bila perlu.

- [ ] **Step 3: Tulis test terbang yang gagal**

`tests/unit/flight.test.js` (helper `run(state, input, seconds, bodies=[])` melangkah `1/60` detik):
- `forwardVector(0,0)` = `{x:0,y:0,z:1}`; `forwardVector(0, Math.PI/2)` ≈ `{x:0,y:1,z:0}`; `rightVector(0)` = `{x:-1,y:0,z:0}`; `rightVector(-Math.PI/2)` = `{x:0,y:0,z:-1}`.
- Dari diam, `forward:1` selama 6 detik: kecepatan akhir 315–320, tidak pernah > 320+1e-6; dengan `boost:true` 6 detik: 880–900; `forward:-1` 6 detik: ≤160 dan mendekati 160; `strafe:1, boost:true` 6 detik: ≤900.
- Lepas input setelah maju penuh, lanjut 5 detik: kecepatan < 1 km/s; posisi tetap berubah (flight assist melambat, bukan langsung berhenti).
- `yawDelta: 0.2` menambah yaw 0,2; `pitchDelta` besar (10 rad) dijepit ke `±LIMITS.pitchLimit`; `stepFlight` tidak memutasi state/input.
- Bank: `yawDelta` negatif (berbelok kanan) menghasilkan bank positif; `strafe:1` menghasilkan bank positif; nilai selalu dalam `±0.38`.
- Tabrakan (pakai `dt = 1/60` satu langkah): state `{position:{x:161,y:0,z:-25/60}, velocity:{x:-100,y:0,z:25}, yaw:0, pitch:0, bank:0}` terhadap badan `{radius:150, position:{x:0,y:0,z:0}}` — sebelum resolusi posisi = `(159.333,0,0)` (di dalam 162), normal tepat `(+1,0,0)`, sehingga setelah step: `position.x ≈ 162` (toleransi 1e-6, `y=z=0`), `velocity.x ≈ 0` (komponen ke dalam hilang), `velocity.z ≈ 25` (tangensial dipertahankan), `collided === true`. Badan Matahari radius 1600: posisi awal `{x:1500,y:0,z:-25/60}`, kecepatan sama → didorong ke `x ≈ 1612`, `vx ≈ 0`, `vz ≈ 25`, `collided === true`. Di luar batas (mis. `{x:200,y:0,z:0}`, kecepatan nol) → `collided === false`.
- `dt` besar (10 detik) dengan kecepatan awal 100 dan input kosong tidak memindahkan lebih dari `100 * 0.05 + 1e-6`; input `forward: 99` tidak menghasilkan kecepatan > 320.
Run: `node --test tests/unit/flight.test.js` — Expected: FAIL.

- [ ] **Step 4: Implementasi `js/flight.js`**

Algoritma yang menentukan (ikuti persis):
1. `dt = clamp(dt, 0, LIMITS.deltaClamp)`; `forward, strafe, vertical` dijepit `[-1,1]`; `boost = Boolean(input.boost)`.
2. `fwd = forwardVector(yaw, pitch)`, `right = rightVector(yaw)`, `up = (0,1,0)`.
3. `lateralMax = boost ? boostSpeed : maxNormalSpeed`; `fwdMax = forward >= 0 ? lateralMax : reverseSpeed`; `raw = fwd*forward*fwdMax + right*strafe*lateralMax + up*vertical*lateralMax`; bila panjang `raw` > `lateralMax`, skala ke `lateralMax`; `desired = raw`.
4. `rate = panjang(desired) > 1e-9 ? acceleration : damping`; `velocity += (desired - velocity) * (1 - exp(-rate * dt))`.
5. `yaw += yawDelta`; `pitch = clamp(pitch + pitchDelta, -pitchLimit, pitchLimit)`.
6. `yawRate = dt > 1e-6 ? (yawDelta / dt) : 0`; `bankTarget = clamp(-yawRate * 0.2 + strafe * 0.12, -bankMax, bankMax)`; `bank += (bankTarget - bank) * (1 - exp(-bankSmoothing * dt))`.
7. `position += velocity * dt`.
8. Untuk tiap badan di `bodies`: `d = position - body.position`, `dist = |d|`, `minDist = body.radius + LIMITS.collisionMargin`; bila `dist < minDist`: normal = `d` ternormalisasi (atau `(0,1,0)` bila `dist < 1e-6`), `position = body.position + normal * minDist`, `vn = dot(velocity, normal)`; bila `vn < 0`, `velocity -= normal * vn`; `collided = true`.
9. Kembalikan objek state baru + `collided`; jangan mutasi input/state lama.

- [ ] **Step 5: Jalankan test terbang dan seluruh unit**

Run: `node --test tests/unit/*.test.js`
Expected: semua PASS (config, storage, credits, navigation, flight).

- [ ] **Step 6: Commit**

```bash
git add js/navigation.js js/flight.js tests/unit/navigation.test.js tests/unit/flight.test.js
git commit -m "feat: add pure navigation and flight simulation modules"
```

---

### Task 4: Inti desktop — pesawat, kendali, UI, loop, dan persistensi

**Files:**
- Create: `js/ship.js`, `js/controls.js`, `js/ui.js`
- Modify: `js/main.js` (ganti boot sementara dengan state machine lengkap)
- Test: `tests/e2e/game.test.js`

**Interfaces:**
- Consumes: `config.js`, `storage.js`, `flight.js`, `navigation.js`, `scene.js`, `planets.js`; semua ID DOM Task 1.
- Produces:
  - `ship.js`: `createShip(scene) → { object, setVariant(id), sync(state), resetCamera(), updateChaseCamera(camera, state, dt, { boosting } = {}), updateMenuCamera(camera, elapsedSeconds) }`.
  - `controls.js` (desktop; touch dilengkapi Task 6): `createControls(canvas, { onPointerLockLost = () => {}, onGesture = () => {} } = {}) → { setEnabled(enabled), isTouch(), isPointerLocked(), requestPointerLock(), exitPointerLock(), getInput(dt), reset(), dispose() }`.
    - `getInput(dt)` → `{ forward, strafe, vertical, yawDelta, pitchDelta, boost }`; `dt` dalam detik.
    - `setEnabled(false)` otomatis `reset()` + keluar pointer lock tanpa memicu `onPointerLockLost`.
    - `onGesture` dipanggil sekali pada interaksi pertama (keydown/pointerdown) untuk unlock audio nanti.
  - `ui.js`: `createUI(actions) → UI` dengan `actions = { onNewGame, onContinue, onResume, onRestart, onBackToMenu, onPause, onSelectShip(id), onSettingsChange(settings), onSelectTarget(id), onInfoClose() }` (semua fungsi; gunakan no-op sebagai default).
    - `UI` methods: `showLoadingProgress(fraction)`, `hideLoading()`, `showStart({ hasSave, lastSaved, settings })`, `hideStart()`, `showPause({ rows, targetId, settings })`, `hidePause()`, `updatePausePlanets(rows, targetId)`, `setTarget(targetId)`, `openInfo(planetId)`, `closeInfo()`, `openSettings(settings)`, `closeSettings()`, `openConfirm({ title, message, confirmLabel, onConfirm })`, `closeConfirm()`, `handleEscape() → boolean`, `setSettings(settings)`, `showHint(text)`, `hideHint()`, `toast(message)`, `setRotateOverlay(visible)`.
    - `rows = [{ id, name, distanceText }]`; `settings = PlayerSettings`.
  - `main.js`: state machine `mode: 'loading'|'start'|'playing'|'paused'`, `blocked` (info dari HUD), `targetId`, `settings`, `flight`; loop rAF; autosave; callback UI; siap menerima `hud` di Task 5.

- [ ] **Step 1: Tulis E2E inti desktop yang gagal**

Buat `tests/e2e/game.test.js` memakai `helpers.js`; tiap test membuka context baru (storage bersih) dan menunggu start. Test wajib:
1. **Mulai → terbang → jeda → autosave → lanjut setelah reload.** Tanpa simpanan: `#btn-new` hidden, primary `Mulai Penjelajahan`; pilih `ship_02` di `[data-context="start"] [data-ship="ship_02"]` → `playerSettings.selectedShip === 'ship_02'`; klik primary → `#hud` visible; klik `#scene` → `document.pointerLockElement.id === 'scene'`; tahan `KeyW` 700 ms lalu lepas; tahan `ArrowLeft` 300 ms dan `ArrowUp` 150 ms; tekan `Escape` → `#pause-menu` visible dan pointer lock lepas; baca `localStorage`: `gameState` hanya punya kunci `position,rotation,lastSaved`, `position.z > 6100`, `rotation.y > 0`, `rotation.x > 0`; `Object.keys(localStorage)` tepat `gameState,playerSettings`. Klik `#btn-resume`; tunggu 5.300 ms (autosave periodik) dan pastikan `lastSaved` berubah. Reload; start menampilkan primary `Lanjutkan Petualangan`, `#btn-new` visible, `#start-save-meta` berisi waktu; klik primary lalu `Escape`; posisi/rotasi `gameState` sama dengan sebelum reload (toleransi 1e-6 untuk posisi dan sudut). Hint terlihat saat mulai pertama dan hilang setelah `#hint-dismiss`.
2. **Pengaturan, target, info, restart, menu, mulai baru.** Buka pengaturan dari start: matikan `#setting-sound`, ubah `#setting-hud-opacity` ke `0.5` (dispatch `input`), tutup; `playerSettings.soundEnabled === false`, `hudOpacity === 0.5`, `#hud-opacity-value` = `50%`; mulai → computed opacity `#hud` = `0.5`. Jeda: 8 baris `#planet-list`, tiap baris nama, jarak (`/\d/`), `.btn-target`, `.btn-info`; klik target Saturnus → `aria-pressed="true"` + teks `Batalkan Tujuan`; klik lagi → `false` + `Jadikan Tujuan`; pilih Mars; klik Info Jupiter → `#info-panel` visible, `#info-name` `Jupiter`, deskripsi non-kosong, 4 pasang `dt/dd` dengan label `Diameter`, `Jarak dari Matahari`, `Panjang hari`, `Panjang tahun`; `#info-close` kembali ke pause. Buka info Bumi dari pause, tekan `Escape` sekali → info tertutup, pause tetap terlihat (tidak resume); tekan `Escape` lagi → resume. Jeda → `#btn-restart` → `#confirm-dialog` visible → `#confirm-cancel` → tetap pause, posisi tidak berubah. Ulangi dan `#confirm-ok` → HUD visible; jeda lagi → `gameState.position` = spawn. `#btn-menu` → konfirmasi → `#confirm-ok` → start visible dengan `Lanjutkan Petualangan`. Klik primary → bermain. Jeda → menu → kembali ke start; `#btn-new` → konfirmasi → batal; `#btn-new` → konfirmasi → `#confirm-ok` → mulai di spawn dan `playerSettings` tetap `{selectedShip:'ship_02',soundEnabled:false,hudOpacity:0.5}` (setelah jeda, `gameState.position` = spawn).
3. **Input tidak macet saat blur/pointer lock hilang.** Mulai; tahan `KeyW` dan `ArrowLeft` 300 ms; `page.evaluate(() => window.dispatchEvent(new Event('blur')))`; lepas tombol Playwright; `Escape` → jeda; `#btn-resume`; tunggu 500 ms tanpa input; `Escape` → jeda; posisi dan `rotation.y` sama dengan nilai jeda sebelumnya (toleransi 1e-6). Klik `#btn-resume`; klik kanvas sampai pointer lock; tekan `Escape` sekali → pause menu terlihat satu kali, tidak ada confirm/info yang terbuka, tidak langsung resume.
4. **Aktivasi ganda.** Dengan simpanan: di start klik `#btn-new`, lalu `page.evaluate(() => { const b = document.querySelector('#confirm-ok'); b.click(); b.click(); })`; tunggu; `#hud` visible, `#confirm-dialog` hidden, `#pause-menu` hidden; `Escape` berikutnya membuka pause normal. Uji juga `b.click()` ganda pada `#confirm-cancel`/tombol target tidak menumpuk overlay.

Run: `node --test --test-concurrency=1 tests/e2e/game.test.js` — Expected: FAIL (modul belum ada).

- [ ] **Step 2: Implementasi `js/ship.js`**

Bangun tiga `THREE.Group` varian di dalam `ship.object` memakai geometri primitif (Cylinder/Cone/Box/Sphere) dengan sumbu hidung **+Z**, panjang total sekitar 7–9 unit, warna utama putih tulang `0xe8e3d8`, slate `0x26303d`, aksen amber `0xe8b15c`; mesin memakai `MeshBasicMaterial` amber tipis. `ship_01` "Penjelajah": badan ramping + sayap kecil + 1 mesin; `ship_02` "Perintis": sayap delta lebar + aksen amber + 2 mesin; `ship_03` "Komet": badan panjang + 2 mesin di sayap. `setVariant(id)` hanya menyalakan grup yang cocok.
`sync(state)`: `object.position.set(...)`; `object.rotation.order = 'YXZ'`; `object.rotation.set(-state.pitch, state.yaw, state.bank)`.
Kamera chase: simpan `anchor` (Vector3) dan `initialized`; `resetCamera()` mengosongkan `initialized`. `updateChaseCamera(camera, state, dt, { boosting } = {})`: `back = (-sin(yaw), 0, -cos(yaw))`; `desired = pos + back*WORLD.chaseDistance + (0, WORLD.chaseHeight, 0)`; bila belum initialized `anchor.copy(desired)` else `anchor.lerp(desired, 1 - exp(-6*dt))`; `camera.position.copy(anchor)`; `forward = forwardVector(yaw, pitch)`; `lookTarget = pos + forward*6 + (0,1.4,0)`; `camera.lookAt(lookTarget)`; FOV target `boosting ? WORLD.boostFov : WORLD.fov`, `camera.fov += (target-camera.fov)*(1-exp(-5*dt))`, `camera.updateProjectionMatrix()`.
`updateMenuCamera(camera, elapsed)`: `camera.fov` menuju `WORLD.fov`; posisi orbit `shipPos + (sin(a)*r, h, cos(a)*r)` dengan `a = elapsed * WORLD.menuOrbit.speed`, `r = menuOrbit.radius`, `h = menuOrbit.height`; `camera.lookAt(shipPos + (0, 0.8, 0))`; `ship.object` sudah di spawn dan di-sync dengan state diam.

- [ ] **Step 3: Implementasi `js/controls.js` (desktop)**

Deteksi sentuh: `matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0`; tambahkan `document.documentElement.classList.toggle('touch-mode', touch)`. State `enabled`, `keys = new Set()`, `pendingYaw`, `pendingPitch`, `locked`, `hadLock`. Listener:
- `keydown`: panggil `onGesture()` (sekali); bila `!enabled` atau `event.repeat` abaikan; bila target adalah `input/textarea/select` abaikan; catat `event.code`; `preventDefault()` untuk Space dan panah; **jangan** tangani Escape di sini.
- `keyup`: hapus `event.code`.
- `pointerdown` di dokumen: `onGesture()`.
- `click` pada `canvas`: bila `enabled && !touch && !locked` panggil `requestPointerLock()`.
- `mousemove`: hanya bila `document.pointerLockElement === canvas`; `pendingYaw -= movementX * LIMITS.mouseSensitivity`; `pendingPitch -= movementY * LIMITS.mouseSensitivity`.
- `pointerlockchange`: `nowLocked = document.pointerLockElement === canvas`; bila `hadLock && !nowLocked && enabled` panggil `onPointerLockLost()`; `hadLock = nowLocked`; `locked = nowLocked`.
- `window.blur`, `visibilitychange` (hidden), `pagehide`: `reset()` (hapus semua keys, pending, dan sentuh nanti).
`requestPointerLock()`: bila sudah lock abaikan; panggil `canvas.requestPointerLock()` dalam try/catch; bila mengembalikan Promise tambahkan `.catch(() => {})`. `exitPointerLock()`: bila `document.pointerLockElement === canvas` panggil `document.exitPointerLock()`.
`setEnabled(v)`: set boolean; bila `false` → `reset()`, `exitPointerLock()`; bila `true` → `reset()`.
`getInput(dt)`: bila `!enabled` kembalikan nol dan kosongkan pending. `strafe = (D?1:0) - (A?1:0)`, `forward = (W?1:0) - (S?1:0)`, `vertical = (Space?1:0) - (C?1:0)`; `yawDelta = pendingYaw + ((ArrowLeft?1:0) - (ArrowRight?1:0)) * LIMITS.turnSpeed * dt`; `pitchDelta = pendingPitch + ((ArrowUp?1:0) - (ArrowDown?1:0)) * LIMITS.turnSpeed * dt`; `boost = ShiftLeft || ShiftRight`; reset `pendingYaw/pendingPitch = 0`. `reset()` menghapus keys, pending, dan state joystick (Task 6). `isPointerLocked()` mengembalikan `document.pointerLockElement === canvas`.

- [ ] **Step 4: Implementasi `js/ui.js`**

Markup Task 1 dipakai apa adanya. Detail perilaku:
- **Helper overlay**: `show(el)` = `el.hidden = false`; `hide(el)`; sebelum mengosongkan fokus, simpan `document.activeElement` per panel; saat membuka panel/overlay, fokuskan elemen pertama yang cocok (`#btn-primary` untuk start, `#btn-resume` untuk pause, `#settings-close` untuk settings, `#info-close` untuk info, `#confirm-cancel` untuk confirm). Saat menutup, bila pemicu masih terlihat fokuskan kembali; bila tidak, `blur()`. Jangan pernah `display:none` pada panel yang masih fokus tanpa memindah fokus.
- **Loading**: `#loading-bar.style.width = `${Math.round(clamp(fraction)*100)}%``. `hideLoading()` menyembunyikan `#loading-screen`.
- **Start**: simpan `hasSave`; `#btn-primary.textContent = hasSave ? 'Lanjutkan Petualangan' : 'Mulai Penjelajahan'`; `#btn-new.hidden = !hasSave`; meta: bila `hasSave` → `Terakhir disimpan: ${formatLastSaved(lastSaved)}`, else kosong + hidden. Klik primary → `hasSave ? actions.onContinue() : actions.onNewGame()`. Klik `#btn-new` → `openConfirm({ title:'Mulai dari awal?', message:'Posisi tersimpan saat ini akan diganti dengan posisi awal di dekat Bumi. Pengaturan dan pilihan pesawat tetap dipertahankan.', confirmLabel:'Mulai Baru', onConfirm: actions.onNewGame })`. `formatLastSaved` memakai `Intl.DateTimeFormat('id-ID', { dateStyle:'medium', timeStyle:'short' })`, fallback string asli bila invalid. Klik `#btn-settings-start` → `openSettings(currentSettings)`.
- **Ship picker**: bangun tombol `.ship-option[data-ship]` di kedua `.ship-picker` dari `SHIPS` (jika belum ada), masing-masing `aria-pressed`; klik → `actions.onSelectShip(id)`. `setSettings(settings)` memperbarui `aria-pressed` kedua picker, checkbox suara, slider, label `#hud-opacity-value` = `${Math.round(opacity*100)}%`, dan menyimpan `currentSettings`.
- **Settings**: `openSettings(settings)` isi kontrol dari settings + tampilkan; `#setting-sound` change → emit `{...currentSettings, soundEnabled: checked}`; `#setting-hud-opacity` input → emit `{...currentSettings, hudOpacity: Number(value)}`; setiap emit memanggil `actions.onSettingsChange(next)` dan `setSettings(next)` (main juga memanggil `ui.setSettings`; idempoten). `#settings-close` → `closeSettings()`. Jangan tutup settings saat klik backdrop (hanya tombol/Esc) agar tidak ada perubahan tak sengaja.
- **Pause**: `showPause({rows,targetId,settings})` → set settings, `updatePausePlanets`, tampilkan `#pause-menu`. `updatePausePlanets(rows,targetId)` isi `#planet-list` (satu baris per planet, urutan `rows`): nama, `distanceText`, tombol `.btn-target[data-planet]` teks `targetId === id ? 'Batalkan Tujuan' : 'Jadikan Tujuan'` + `aria-pressed`, tombol `.btn-info[data-planet]` teks `Info` + `aria-label="Info ${name}"`. Klik target → `actions.onSelectTarget(id)` (main yang mengubah state lalu memanggil `ui.setTarget`). Klik info → `openInfo(id)` (pause tetap di belakang). `setTarget(targetId)` memperbarui semua `.btn-target` di `#planet-list` (tidak rebuild DOM). `#btn-resume` → `actions.onResume()`, `#btn-restart` → confirm `{ title:'Mulai ulang posisi?', message:'Pesawat akan dikembalikan ke posisi awal di dekat Bumi.', confirmLabel:'Mulai Ulang', onConfirm: actions.onRestart }`, `#btn-menu` → confirm `{ title:'Kembali ke menu?', message:'Progres posisi saat ini sudah tersimpan dan bisa dilanjutkan lagi.', confirmLabel:'Kembali ke Menu', onConfirm: actions.onBackToMenu }`, `#btn-settings-pause` → `openSettings(currentSettings)`.
- **Info**: `openInfo(planetId)` cari di `PLANETS`; isi `#info-name`, `#info-description`, dan `#info-facts` dengan 4 `<div class="fact"><dt>…</dt><dd>…</dd></div>` (atau `<dt>/<dd>` langsung) berurutan `Diameter`, `Jarak dari Matahari`, `Panjang hari`, `Panjang tahun` memakai nilai `facts` dari config; tampilkan `#info-panel`. `closeInfo()` sembunyikan lalu panggil `actions.onInfoClose()` (hanya bila info tadi terlihat). `#info-close` → `closeInfo()`.
- **Confirm**: `openConfirm(opts, onConfirm)`; bila confirm sudah terbuka abaikan panggilan kedua; simpan callback + set `confirmLocked=false`; isi judul/pesan/label; tampilkan; fokus `#confirm-cancel`. Klik `#confirm-ok`: bila `confirmLocked` return; set `confirmLocked=true`; sembunyikan; panggil callback sekali. Klik `#confirm-cancel` → `closeConfirm()`. `closeConfirm()` membersihkan callback.
- **Esc**: `handleEscape()` urut prioritas: confirm terlihat → `closeConfirm()`, return true; settings terlihat → `closeSettings()`, return true; info terlihat → `closeInfo()`, return true; selain itu return false. Tidak pernah memanggil aksi resume/pause.
- **Hint & toast**: `showHint(text)` set `#hint-text.textContent = text`, tampil; `#hint-dismiss` → `hideHint()`; `#hint` punya `role="note"`. `hideHint()` sembunyikan. `toast(message)` set `#toast.textContent = message`, tambahkan kelas `is-visible`; timer 5 detik lalu hapus (simpan timer, reset bila dipanggil lagi). `setRotateOverlay(v)` toggle `#rotate-overlay`.
- Semua listener pasang sekali di `createUI`; tombol yang bisa diklik ganda harus idempoten (lihat confirm lock).

- [ ] **Step 5: Implementasi `js/main.js` lengkap (desktop)**

Struktur wajib:
- Inisialisasi sinkron: `const ui = createUI(actions)`, `const storage = createStorage()`, `let settings = storage.loadPlayerSettings()`, `applySettings()` (set `--hud-opacity`, simpan string; siapkan `ship` nanti). Refresh `hasSave/lastSaved` dari `storage.loadGameState()`.
- **Boot** `async function boot()`: cek WebGL seperti Task 2; `ui.showLoadingProgress(0)`; `const textures = await loadPlanetTextures({ onProgress: ui.showLoadingProgress })`; `try { world = createScene(canvas, textures); } catch { window.__showBootError('webgl'); return; }`; `planets = createPlanets(world.scene, textures)`; `ship = createShip(world.scene)`; `ship.setVariant(settings.selectedShip)`; `controls = createControls(canvas, { onPointerLockLost: handlePointerLockLost, onGesture: () => {} })`; `ui.hideLoading()`; `enterStart()`; mulai `requestAnimationFrame(frame)`. Bila `storage.persistent === false`, panggil `notifyStorageOnce()` setelah start tampil.
- **`enterStart()`**: `mode='start'`; `blocked=false`; `targetId=null`; `ui.setTarget(null)`; `flight = createFlightState()`; `ship.sync(flight)`; `ship.resetCamera()`; `controls.setEnabled(false)`; `$('#hud').hidden = true`; `$('#touch-controls').hidden = true`; `ui.hidePause(); ui.hideHint(); ui.closeInfo(); ui.closeConfirm(); ui.closeSettings();` refresh save; `ui.showStart({ hasSave, lastSaved, settings })`; update `ui.setSettings(settings)`.
- **`beginPlay(state, { fresh })`**: `flight = state`; `mode='playing'`; `blocked=false`; `controls.setEnabled(true)`; `controls.reset()`; `ship.sync(flight)`; `ship.resetCamera()`; `ui.hideStart(); ui.hidePause(); ui.hideHint();`; `$('#hud').hidden = false`; `$('#touch-controls').hidden = !controls.isTouch()`; `document.activeElement?.blur?.()`; `lastFrame = null`; `autosaveAcc = 0`; tampilkan hint sekali per halaman bila `!hintShown`: desktop `W A S D bergerak · Spasi naik · C turun · Shift boost · Mouse mengarahkan · Esc jeda`; touch `Joystick kiri bergerak · joystick kanan mengarahkan · Naik/Turun mengatur ketinggian`; `hintShown = true`.
- **`startNew()`**: `beginPlay(createFlightState(), { fresh: true })`; `targetId=null`; `ui.setTarget(null)`; jangan langsung menulis `gameState`.
- **`continueGame()`**: `const saved = storage.loadGameState()`; bila null → `startNew()`; else `beginPlay(createFlightState(saved.position, saved.rotation.y, saved.rotation.x), { fresh: false })` (kecepatan nol; `rotation.z` diabaikan).
- **`pauseGame()`**: guard `if (mode !== 'playing' || blocked) return`; `mode='paused'`; `flight.velocity = {x:0,y:0,z:0}`; `controls.setEnabled(false)` (otomatis lepas pointer lock); `ui.hideHint()`; `saveSnapshot()`; `ui.showPause({ rows: buildPlanetRows(flight.position), targetId, settings })`.
- **`resumeGame()`**: guard `mode==='paused' && !blocked`; `ui.hidePause()`; `mode='playing'`; `flight.velocity = zero`; `controls.setEnabled(true)`; `ship.resetCamera()`; `lastFrame=null`; `autosaveAcc=0`.
- **`saveSnapshot()`**: bila `!flight` return; `const res = storage.saveGameState({ position: flight.position, rotation: { x: flight.pitch, y: flight.yaw, z: 0 } })`; bila `!res.persisted` `notifyStorageOnce()`; return `res.state`.
- **`openInfoFromPlay(planetId)`** (disiapkan untuk HUD Task 5): bila `mode!=='playing' || blocked` return; `blocked=true`; `infoFromPlay=true`; `flight.velocity = zero`; `controls.setEnabled(false)`; `ui.openInfo(planetId)`.
- **`handleInfoClose()`** (aksi `onInfoClose`): bila `infoFromPlay`: `infoFromPlay=false`; `blocked=false`; bila `mode==='playing'` → `controls.setEnabled(true)`; `ship.resetCamera()`; `lastFrame=null`; `autosaveAcc=0`. Bila dari pause: hanya biarkan pause.
- **`handlePointerLockLost()`**: bila `mode==='playing' && !blocked` → `pauseGame()`.
- **Aksi UI**: `onNewGame: startNew`; `onContinue: continueGame`; `onResume: resumeGame`; `onRestart`: `flight=createFlightState(); targetId=null; ui.setTarget(null); saveSnapshot(); ui.hidePause(); beginPlay(flight,{fresh:false})`; `onBackToMenu`: `enterStart()` (state sudah tersimpan saat pause); `onPause: pauseGame`; `onSelectShip(id)`: `settings = sanitizeSettings({ ...settings, selectedShip: id })`; `applySettingsAndPersist()`; `onSettingsChange(next)`: `settings = sanitizeSettings(next)`; `applySettingsAndPersist()`; `onSelectTarget(id)`: `targetId = targetId === id ? null : id`; `ui.setTarget(targetId)`; (Task 5: `hud.setTarget`); `onInfoClose: handleInfoClose`.
- **`applySettingsAndPersist()`**: `document.documentElement.style.setProperty('--hud-opacity', String(settings.hudOpacity))`; `document.getElementById('hud').style.opacity = String(settings.hudOpacity)`; `ship?.setVariant(settings.selectedShip)`; `ui.setSettings(settings)`; `const res = storage.savePlayerSettings(settings)`; bila `!res.persisted` `notifyStorageOnce()`. `notifyStorageOnce()`: bila sudah pernah, return; set flag; `ui.toast('Penyimpanan lokal tidak tersedia. Progres hanya disimpan selama tab ini terbuka.')`.
- **`buildPlanetRows(position)`**: `PLANETS.map(p => ({ id:p.id, name:p.name, distanceText: formatKm(surfaceDistance(position, p), 0) }))`.
- **Keyboard global**: `window.addEventListener('keydown', e => { if (e.code !== 'Escape' || e.repeat) return; if (ui.handleEscape()) { e.preventDefault(); return; } if (mode === 'playing' && !blocked) { e.preventDefault(); pauseGame(); } else if (mode === 'paused' && !blocked) { e.preventDefault(); resumeGame(); } });` Escape saat start tanpa overlay tidak melakukan apa-apa.
- **Autosave & lifecycle**: di loop saat aktif (`mode==='playing' && !blocked`) `autosaveAcc += dt; if (autosaveAcc >= LIMITS.autosaveMs/1000) { autosaveAcc = 0; saveSnapshot(); }`. `visibilitychange` (hidden): `controls.reset()`; bila `mode==='playing'` `saveSnapshot()`. `pagehide` dan `beforeunload`: bila `flight && (mode==='playing' || mode==='paused')` `saveSnapshot()`. `window.addEventListener('blur', () => controls?.reset())` (controls juga punya listener sendiri; idempoten).
- **Loop `frame(now)`**: `dt = lastFrame == null ? 0 : Math.min((now-lastFrame)/1000, LIMITS.deltaClamp)`; `lastFrame = now`; `if (mode==='start' || !controls)`: `planets.update(dt)`; bila `ship`: `ship.updateMenuCamera(world.camera, now/1000)`; `world.render()`; jadwalkan frame berikut; return. Bila `mode==='playing' && !blocked`: `const input = controls.getInput(dt)`; `flight = stepFlight(flight, input, dt, collisionBodies())` dengan `collisionBodies = [SUN, ...PLANETS]`; `ship.sync(flight)`; `ship.updateChaseCamera(world.camera, flight, dt, { boosting: input.boost && speed > 1 })`; `planets.update(dt)`; `world.render()`; autosave. Bila `mode==='paused' || blocked`: `planets.update(dt * 0.35)`; `world.render()`. Selalu `requestAnimationFrame(frame)`.
- **Type safety**: `speed` dihitung dari `flight.velocity` dengan `Math.hypot`; jangan mengimpor `hud.js` dulu.

- [ ] **Step 6: Verifikasi test inti desktop**

Jalankan `node --test --test-concurrency=1 tests/e2e/game.test.js`. Expected: keempat test PASS; tidak ada `pageerror`; pointer lock didapat di headless Chromium. Bila pointer lock headless tidak tersedia di lingkungan, jangan hapus test: ganti hanya cara mendapatkan lock (mis. tambahkan flag Chromium yang diperlukan) dan buktikan `document.pointerLockElement.id === 'scene'`.

- [ ] **Step 7: Inspeksi visual desktop**

Jalankan server statis dan ambil screenshot 1280×800 dari start, settings, pause, info, dan confirm (simpan di `artifacts/`): pastikan panel tidak saling menumpuk, fokus terlihat, teks Indonesia terbaca, dan tidak ada overflow.

- [ ] **Step 8: Commit**

```bash
git add js/ship.js js/controls.js js/ui.js js/main.js tests/e2e/game.test.js
git commit -m "feat: add desktop play loop, ship variants, UI flow, and persistence"
```

---

### Task 5: HUD, kompas navigasi, target, dan info dari HUD

**Files:**
- Create: `js/hud.js`
- Modify: `js/main.js` (integrasi HUD, target, chip info)
- Test: `tests/e2e/hud.test.js`

**Interfaces:**
- Consumes: `PLANETS`, `SUN`, `WORLD`, `LIMITS`, `nearestPlanet`, `compassHeading`, `relativeBearing`, `formatKm`, `formatNumber`, `formatHeading`; `planets.projectPlanet`.
- Produces `hud.js`: `createHud({ onOpenInfo }) → { setVisible(v), setOpacity(value), setTarget(planetId|null), update({ flight, camera, viewport, boosting }), dispose() }`.
  - `onOpenInfo(planetId)` dipanggil saat `#nearest-chip` diklik/ditekan.
  - `viewport = { width, height }` dalam CSS piksel; `camera` kamera Three.js aktif.

- [ ] **Step 1: Tulis E2E HUD yang gagal**

`tests/e2e/hud.test.js`:
1. Mulai permainan; HUD menampilkan `#speed-value` awal `0,0 km/s` dan `#coord-x/#coord-y/#coord-z` awal `6.000`, `-300`, `6.100` (format `id-ID`, nol desimal). Tahan `KeyW` 800 ms → speed > 0 dan `coord-z` bertambah; lepas dan tunggu 2 detik → speed menurun. Tahan `ShiftLeft` + `KeyW` 1,5 detik → `#speed-value` > 320 (sampai mendekati 900). Kompas `#compass-heading` awal `000°` dan berubah setelah `ArrowLeft`; `#pitch-indicator` bergerak setelah `ArrowUp`. `#speed-bar-fill` lebarnya > 0 saat bergerak dan mengikuti kecepatan.
2. Chip planet terdekat: di spawn `#nearest-chip` visible, `#nearest-name` `Bumi`, jarak permukaan ±1.058 km, `aria-label` memuat `Bumi`; klik chip → `#info-panel` visible untuk Bumi; selama panel terbuka tahan `KeyW` 400 ms → `#coord-z` tidak berubah; tekan `Escape` sekali → info tertutup, HUD aktif kembali, tahan `KeyW` 300 ms → koordinat berubah. Label 3D `.planet-label[data-planet="earth"]` terlihat di dekat Bumi; untuk planet yang sangat jauh labelnya hidden.
3. Kompas target: pause → pilih target Saturnus → resume; `#compass-markers` punya 8 penanda `.compass-marker[data-planet]`; penanda Saturnus berkelas `.is-target` dan `#compass-target-label` menampilkan `Saturnus`; chip planet terdekat (Bumi) berkelas `.is-nearest`; pilih target lain → hanya satu `.is-target`. Kembali ke pause → klik target Saturnus lagi (batalkan) → resume → `#compass-target-label` hidden dan tidak ada `.is-target`.
4. `hudOpacity`: ubah slider ke 0.4 saat jeda → `#hud` computed opacity 0.4; ke 1.0 → 1.
Run: `node --test --test-concurrency=1 tests/e2e/hud.test.js` — Expected: FAIL (`hud.js` belum ada).

- [ ] **Step 2: Implementasi `js/hud.js`**

Struktur DOM final (dibangun sekali di `createHud`, menggunakan elemen Task 1):
- `#speed-value`: `${formatNumber(speed, 1)} km/s`; `#speed-bar-fill.style.width = `${clamp(speed / LIMITS.boostSpeed, 0, 1) * 100}%``; `#speed-panel` diberi kelas `is-boosting` bila `boosting` (warna aksen amber tipis).
- `#coord-x/#coord-y/#coord-z`: `formatNumber(nilai, 0)` (tanpa satuan di tiap angka; `#coord-panel` memuat label `km`).
- `#nearest-chip`: `nearest = nearestPlanet(flight.position, PLANETS)`; tampil bila `nearest.surfaceDistance <= WORLD.nearestChipSurfaceKm`; isi `#nearest-name` = nama, `#nearest-distance` = `${formatKm(nearest.surfaceDistance, 0)} ke permukaan`; `aria-label` = `Buka info ${nearest.planet.name}, jarak ${formatKm(...)} ke permukaan`; klik → `onOpenInfo(nearest.planet.id)`. Simpan `nearestId` untuk kelas `.is-nearest` pada penanda kompas.
- **Label 3D**: untuk tiap planet, buat `div.planet-label[data-planet]` di `#planet-labels`; setiap update hitung `centerDistance = distance3(flight.position, planet.position)`; bila `<= WORLD.labelCenterKm` dan `projectPlanet(id, camera, width, height).visible`, tampil di `transform: translate(${x}px, ${y}px) translate(-50%, -140%)` dengan teks nama planet + jarak permukaan (`formatKm`); selain itu `hidden = true`. Label tidak menangkap pointer (`pointer-events:none`).
- **Kompas**: lingkaran tetap 148px (CSS 86px mobile) dengan `#compass-heading` = `formatHeading(compassHeading(flight.yaw))`. Bangun 8 `.compass-marker[data-planet]` sekali di `#compass-markers`; tiap update `rel = relativeBearing(flight.position, flight.yaw, planet.position)`; marker diposisikan pada tepi lingkaran dengan `transform: rotate(${rel}deg) translateY(-var(--compass-radius)) rotate(${-rel}deg)` (CSS custom property radius dari ukuran kompas; bila memakai SVG, set koordinat polar ekuivalen). Marker target (`id === targetId`) diberi `.is-target`; marker planet terdekat (`id === nearestId`) diberi `.is-nearest`; target label `#compass-target-label` tampil di dekat marker target dengan nama planet (jika target di belakang, tetap di sisi yang benar). Arah mata angin Indonesia: buat 4 elemen kecil U/T/S/B pada `#compass-cardinals` dengan bearing dunia 0/90/180/270 dan rotasi relatif yang sama; heading 0 berarti U di atas, T di kanan.
- **Pitch indicator** `#pitch-indicator`: posisikan vertikal dalam kompas / di sampingnya mengikuti `-flight.pitch / LIMITS.pitchLimit` (atas = pitch positif).
- `setTarget(id)`: perbarui kelas marker + label target segera (tidak menunggu frame). `setOpacity(value)`: `#hud.style.opacity = String(value)` (animasi opacity via CSS bila perlu). `setVisible(v)`: `#hud.hidden = !v`; saat hidden, label 3D ikut hidden. Klik `#nearest-chip` hanya memicu `onOpenInfo` bila chip tidak hidden.
- Throttle/boost: `boosting = Boolean(boosting && speed > 1)` dari main; kecepatan dihitung `Math.hypot(vx,vy,vz)`. `dispose()` melepas listener chip. Pastikan semua angka memakai locale Indonesia dan tidak ada `NaN` bila state nol.

- [ ] **Step 3: Integrasi ke `js/main.js`**

Buat `hud = createHud({ onOpenInfo: openInfoFromPlay })` sekali saat boot (setelah scene). Ganti manipulasi `#hud.hidden` langsung dengan `hud.setVisible(false/true)`; `applySettingsAndPersist` memanggil `hud?.setOpacity(settings.hudOpacity)`. Di `beginPlay` panggil `hud.setVisible(true); hud.setTarget(targetId)`. Saat jeda/biarkan HUD tetap terlihat di belakang menu (tetap terlihat, tidak update). Di loop aktif setelah `ship.updateChaseCamera`: `hud.update({ flight, camera: world.camera, viewport: { width: canvas.clientWidth, height: canvas.clientHeight }, boosting: input.boost });`. Di `onSelectTarget`: setelah `ui.setTarget(targetId)`, panggil `hud.setTarget(targetId)`. Di `enterStart` panggil `hud.setVisible(false); hud.setTarget(null)`. Saat `openInfoFromPlay`, HUD tetap terlihat (panel menimpa). Saat info ditutup, aktifkan kembali kontrol dan reset frame seperti Task 4. Jangan memanggil `hud.update` saat `blocked`/paused.

- [ ] **Step 4: Jalankan test HUD dan regresi**

Run: `node --test --test-concurrency=1 tests/e2e/hud.test.js tests/e2e/game.test.js`
Expected: semua PASS. Bila test HUD gagal karena format locale (mis. spasi tak terputus), perbaiki `formatNumber`/`formatHeading`, bukan longgarkan test menjadi tidak memeriksa format.

- [ ] **Step 5: Inspeksi visual HUD**

Screenshot 1280×800 saat bermain (dekat Bumi, target Saturnus, boost) dan saat chip/info terbuka; simpan di `artifacts/`. Pastikan: HUD tenang dan tidak menutupi pusat pemandangan; chip kiri-atas dan koordinat kanan-atas tidak bertabrakan; kecepatan kiri-bawah dan kompas kanan-bawah tidak tumpang tindih; 8 penanda kompas terbaca; label planet tidak menutupi HUD.

- [ ] **Step 6: Commit**

```bash
git add js/hud.js js/main.js tests/e2e/hud.test.js
git commit -m "feat: add HUD readouts, compass navigation markers, and nearest planet info"
```

---

### Task 6: Mobile sentuh, layout landscape pendek, dan orientasi

**Files:**
- Modify: `js/controls.js`, `js/main.js`, `styles.css` (dan copy hint di `main.js`)
- Test: `tests/e2e/mobile.test.js`

**Interfaces:**
- Consumes: ID `#touch-controls`, `#joystick-left`, `#joystick-right`, `.joystick-knob`, `#btn-up`, `#btn-down`, `#btn-boost`, `#pause-button`, `#rotate-overlay`.
- Produces: `controls.getInput(dt)` menggabungkan keyboard + joystick + tombol; `controls.isTouch()`; `main.updateOrientation()`; `#rotate-overlay` fungsional.

- [ ] **Step 1: Tulis E2E mobile yang gagal**

`tests/e2e/mobile.test.js` memakai context Chromium `{ viewport:{width:844,height:390}, isMobile:true, hasTouch:true, deviceScaleFactor:2 }` (ulangi untuk 740×360 di test layout). Helper CDP: `const cdp = await context.newCDPSession(page)`; `touch(type, points)` memanggil `Input.dispatchTouchEvent` dengan `touchPoints` berisi `{x,y,id,radiusX:8,radiusY:8,force:1}`. Test:
1. **Landscape 844×390 mulai dan kontrol.** `waitForStart`; `document.documentElement.scrollWidth <= innerWidth`; `#start-screen` terlihat dan semua kontrol utama di dalam viewport horizontal; klik primary → `#touch-controls` visible (bukan `hidden`), `html.touch-mode` ada. Ukur bounding box `#joystick-left`, `#joystick-right`, `#btn-up`, `#btn-down`, `#btn-boost`, `#pause-button`: semua lebar dan tinggi ≥ 48px. Tidak ada overflow horizontal. Ambil screenshot `artifacts/mobile-playing-844.png`.
2. **Dua joystick simultan + Boost + Naik/Turun.** Dari posisi main, ambil pusat joystick kiri/kanan dan tombol. `touchStart` dengan dua titik di pusat kedua joystick; `touchMove` dengan titik kiri digeser ke atas (−30 px) dan kanan ke kanan (+28 px); tahan 700 ms sambil mengirim move yang sama; assert `#speed-value` > 0 dan heading (`#compass-heading`) berubah; `coord-y`/posisi berubah. Sambil dua jari masih di joystick, tambahkan titik ketiga di `#btn-boost` (touchMove dengan 3 titik; boost di pointerdown) dan tahan 1,5 detik → kecepatan > 320 km/s. Lepas boost; tambahkan titik di `#btn-up`, tahan 400 ms → `coord-y` naik; `#btn-down` → turun. Akhiri dengan `touchEnd` tanpa titik; knob kembali ke `translate(0px, 0px)` (atau tidak ada transform) dan kecepatan menurun setelah 2 detik. Ambil screenshot `artifacts/mobile-playing-740.png` pada viewport 740×360 setelah resize.
3. **Tidak ada tumpang tindih HUD/kontrol pada 844×390 dan 740×360.** Untuk kedua ukuran, cek pasangan bounding box dari elemen terlihat: `#nearest-chip`, `#speed-panel`, `#coord-panel`, `#compass`, `#pause-button`, `#joystick-left`, `#joystick-right`, `#btn-up`, `#btn-down`, `#btn-boost` — tidak ada irisan persegi (toleransi 0 px). Cek `scrollWidth <= clientWidth + 1` dan `scrollHeight <= clientHeight + 1` untuk panel HUD/chip/tombol (kecuali `#planet-list`/panel yang memang dapat di-scroll). Cek `document.documentElement.scrollWidth <= innerWidth` saat start, pause, settings, info, dan play. Pause menu harus dapat dijangkau dengan scroll vertikal pada 740×360; tombol dengan tetap ≥ 44px (target sentuh utama ≥ 48px).
4. **Pointer cancel dan blur mereset sentuhan.** Mulai drag joystick kiri ke atas dan tombol Boost ditekan; panggil `touchCancel`/`pointercancel` (atau `page.evaluate` melepas fokus via `window.dispatchEvent(new Event('blur'))`); tunggu 1,5 detik tanpa kecepatan tambahan; knob kembali netral; setelah blur, jeda lalu lanjut, tanpa input, kecepatan turun menuju 0 dan koordinat tidak bertambah lagi. Long-press/klik ganda pada `#btn-boost` tidak membuat boost tersangkut.
5. **Portrait memblokir hanya di perangkat sentuh.** Saat bermain di 844×390, `page.setViewportSize({width:390,height:844})` → `#rotate-overlay` visible, permainan otomatis dijeda (`#pause-menu` visible), tidak ada input yang masuk. Kembali ke `844×390` → overlay hidden, `#pause-menu` tetap terlihat (tidak auto-resume); klik `#btn-resume` → bermain. Di context desktop (`hasTouch:false`) viewport 800×1000: overlay tidak pernah tampil. Di context sentuh portrait sejak boot: overlay tampil di atas loading/start dan tetap tampil sampai diputar ke landscape.
Run: `node --test --test-concurrency=1 tests/e2e/mobile.test.js` — Expected: FAIL.

- [ ] **Step 2: Lengkapi `js/controls.js` untuk sentuh**

Saat `touch` true, pasang listener pointer pada joystick dan tombol (elemen ada di DOM sejak Task 1; boleh dicari di `createControls`). Semua target sentuh memakai `touch-action: none` dan `setPointerCapture`.
- **Joystick** (kiri dan kanan): pointerdown menyimpan `{pointerId}` bila belum ada pointer aktif untuk joystick itu dan `enabled`; `preventDefault()`; hitung pusat dari `getBoundingClientRect()`; `maxTravel = rect.width / 2 - knob.width / 2`; pointermove hanya untuk `pointerId` yang sama: `dx = clientX - cx`, `dy = clientY - cy`, clamp vektor ke panjang `maxTravel`; simpan ternormalisasi `nx = dx/maxTravel`, `ny = dy/maxTravel`; pindahkan knob dengan `style.transform = translate(${dx}px, ${dy}px)`; pointerup/pointercancel/lostpointercapture menghapus state dan `knob.style.transform = ''`. Terapkan deadzone: `mag = hypot(nx,ny)`; bila `mag <= LIMITS.joystickDeadzone` → `(0,0)`; else `scaled = (mag - deadzone)/(1 - deadzone)`, `nx = nx/mag*scaled`, `ny = ny/mag*scaled`.
- **Tombol** `#btn-up`, `#btn-down`, `#btn-boost`: masing-masing `Set` pointerId aktif; pointerdown saat enabled → add + capture + `preventDefault()`; pointerup/pointercancel/lostpointercapture → delete. Keadaan tombol = set tidak kosong. Blokir context menu (`contextmenu` preventDefault) pada `#touch-controls`.
- **`getInput(dt)`** (bila enabled dan touch): `left = joyL`, `right = joyR`; `forward = clamp(keyForward + (-left.ny), -1, 1)`; `strafe = clamp(keyStrafe + left.nx, -1, 1)`; `vertical = clamp(keyVertical + (up?1:0) - (down?1:0), -1, 1)`; `boost = shift || btnBoost`; `yawDelta = pendingMouse + keyYaw*LIMITS.turnSpeed*dt - right.nx*LIMITS.turnSpeed*dt`; `pitchDelta = pendingPitch + keyPitch*LIMITS.turnSpeed*dt - right.ny*LIMITS.turnSpeed*dt` (joystick kanan ke atas: ny negatif → pitch naik). Pada perangkat sentuh, mouse/pointer lock tidak dipakai; `requestPointerLock` dan klik kanvas tidak melakukan apa pun. Saat `!enabled` semua output nol dan `reset()` tidak dipanggil otomatis tiap frame. `reset()` mengosongkan joystick, semua set tombol, semua key, pending, dan transform knob.
- `setEnabled(false)` sudah memanggil `reset()` (Task 4); pastikan juga terjadi saat overlay/info terbuka dan orientasi portrait.

- [ ] **Step 3: Integrasi orientasi dan chrome bermain di `js/main.js`**

Tambahkan `updateOrientation()`: `const blockedPortrait = Boolean(controls?.isTouch() && window.matchMedia('(orientation: portrait)').matches)`; `ui.setRotateOverlay(blockedPortrait)`; bila `blockedPortrait && mode === 'playing' && !blocked` → `pauseGame()` (pause menu di belakang overlay). Panggil `updateOrientation()` setelah `controls` dibuat, di listener `resize`, `orientationchange`, dan perubahan `matchMedia('(orientation: portrait)')` (pakai `addEventListener('change', updateOrientation)` dengan fallback `addListener`). Jangan auto-resume saat kembali landscape. Saat `mode==='paused'` atau overlay, `#touch-controls` harus `hidden`; atur di `enterStart`/`pauseGame`/`resumeGame`/`beginPlay`: `touchControls.hidden = !(controls?.isTouch() && mode === 'playing')` (bila `blocked`/info, biarkan overlay menutupi; kontrol sudah `setEnabled(false)`). Pastikan `#pause-button` memanggil `actions.onPause` dan tidak terlihat saat bukan playing (HUD visible hanya playing; pause overlay di atas). Saat mulai permainan di perangkat sentuh, hint memakai teks sentuh Task 4 dan bisa ditutup; jangan menampilkan instruksi keyboard.

- [ ] **Step 4: Rapikan CSS mobile**

Lengkapi `styles.css` mengikuti ukuran Task 1: joystick 88×88 px (knob 40×40), tombol Naik/Turun/Boost minimal 48×48 px, jarak aman `env(safe-area-inset-*)`, `#touch-controls` fixed inset 0 `pointer-events:none` dengan anak `pointer-events:auto`, `user-select:none`, `-webkit-user-select:none`, `-webkit-touch-callout:none`. Pastikan `#pause-button` 48×48 di kanan-atas, `#coord-panel` tidak menabraknya, `#speed-panel` di atas cluster kiri, `#compass` 86px di atas cluster kanan, `#hint` tidak menutupi kontrol saat tampil (letakkan di tengah-atas atau di atas panel kecepatan; harus dapat ditutup dan tidak menghalangi joystick). Mulai/pause/settings/info/confirm memakai `max-height:100dvh; overflow:auto` dan lebar `min(..., calc(100vw - 2*safe))`. Uji dan sesuaikan nilai sampai test non-overlap lulus; jangan menyembunyikan elemen yang diwajibkan hanya agar test lulus.

- [ ] **Step 5: Jalankan test mobile, HUD, inti, dan unit**

Run: `npm run test:unit && node --test --test-concurrency=1 tests/e2e/mobile.test.js tests/e2e/hud.test.js tests/e2e/game.test.js`
Expected: semua PASS. Periksa screenshot `artifacts/mobile-playing-844.png` dan `artifacts/mobile-playing-740.png`: tidak ada teks terpotong, HUD terbaca, joystick dan tombol tidak bertumpuk, pemandangan tetap dominan. Ulangi inspeksi untuk start dan pause mobile 740×360.

- [ ] **Step 6: Commit**

```bash
git add js/controls.js js/main.js styles.css tests/e2e/mobile.test.js
git commit -m "feat: add landscape touch controls, short mobile HUD layout, and portrait guard"
```

---

### Task 7: Audio prosedural WebAudio

**Files:**
- Create: `js/audio.js`
- Modify: `js/main.js`
- Test: `tests/e2e/audio.test.js`

**Interfaces:**
- Consumes: gesture pertama via `controls` `onGesture`; settings `soundEnabled`; loop state.
- Produces: `audio.js`: `createAudio() → { unlock(), setEnabled(bool), update({ active, speedRatio, boosting }), dispose() }`. Tidak pernah melempar bila `AudioContext` tidak tersedia (kembalikan no-op). `unlock()` idempoten dan satu-satunya fungsi yang membuat/melanjutkan `AudioContext`; hanya dipanggil dari handler gesture pengguna (`onGesture` dan saat pengguna menyalakan suara). `setEnabled(bool)` hanya mengubah flag + gain master bila context sudah ada, tidak pernah membuat context (aman dipanggil saat boot).

- [ ] **Step 1: Tulis E2E audio dengan AudioContext palsu yang gagal**

`tests/e2e/audio.test.js`: `context.addInitScript` memasang `window.__audio = { contexts: [], resumes: 0, gains: [], oscillators: 0, buffers: 0 }` dan kelas `FakeAudioContext` minimal (properti `currentTime=0`, `sampleRate=48000`, `state='suspended'`, `destination={}`, `resume()` menambah counter dan mengembalikan Promise.resolve, `close()`; `createGain()` mengembalikan objek dengan `gain` berupa `{value, setValueAtTime, setTargetAtTime, linearRampToValueAtTime}` yang mencatat target ke `window.__audio.gains`; `createBuffer(ch, len)` mengembalikan `{getChannelData: () => new Float32Array(len)}`; `createOscillator` mengembalikan `{type, frequency:{value, setValueAtTime}, detune:{value}, connect(){}, start(){}, stop(){}}`; `createBiquadFilter` `{type, frequency:{value, setValueAtTime, setTargetAtTime}, Q:{value}, connect(){}, disconnect(){}}`; `createBufferSource` `{buffer, loop, connect(){}, start(){}, stop(){}}`, semua mencatat penghitung `oscillators`/`buffers`). Pasang `window.AudioContext = FakeAudioContext; window.webkitAudioContext = FakeAudioContext;`.
Test 1: buka halaman → sebelum interaksi, `window.__audio.contexts.length === 0`; klik `#btn-primary` (mulai) → contexts ≥ 1 dan resumes ≥ 1; `window.__audio.oscillators >= 2`, `buffers >= 1`. Buka pengaturan (pause) → matikan `#setting-sound` → panggilan gain master terakhir memiliki target 0 (atau nilai saat ini 0); `localStorage.playerSettings.soundEnabled === false`. Nyalakan lagi → gain > 0.
Test 2: context baru, sebelum halaman dimuat set `localStorage.playerSettings` `{"selectedShip":"ship_01","soundEnabled":false,"hudOpacity":0.8}` via `addInitScript`; buka, klik primary → `window.__audio.contexts.length === 0` (tidak membuat konteks saat suara dimatikan); mainkan sebentar → tetap 0; buka pengaturan dan nyalakan suara (gesture) → konteks dibuat dan resume. Tidak ada `pageerror`.
Run: `node --test --test-concurrency=1 tests/e2e/audio.test.js` — Expected: FAIL.

- [ ] **Step 2: Implementasi `js/audio.js`**

`let ctx = null, master, padGain, engineGain, engineFilter, boostGain, enabled=true, unlocked=false`. `ensureContext()`: cari `window.AudioContext || window.webkitAudioContext`; bila tidak ada return null; buat context + graph:
- master `Gain` (nilai awal `enabled ? 1 : 0` → `destination`).
- Ambient pad: 2 oscillator gelombang `sine`/`triangle` pada ±55 Hz dan ±82,5 Hz (detune halus), lewat lowpass (~320 Hz) → `padGain` (~0.06) → master; satu LFO `sine` 0,07 Hz → gain LFO (~0.015) → `padGain.gain`; semua `start()`. Suara pelan, tanpa klik.
- Mesin: oscillator `sawtooth` 46 Hz + lowpass 160 Hz → `engineGain` (awal 0,0001) → master; tambahan oscillator `triangle` 92 Hz opsional.
- Boost: buffer noise 1 detik (loop) → bandpass 700 Hz Q 0,7 → `boostGain` (awal 0,0001) → master; source loop start.
Semua node disimpan untuk `dispose()`. `unlock()`: bila `!enabled` return; bila context belum ada, buat; panggil `ctx.resume().catch(() => {})`; set `unlocked = true`; jangan membuat context kedua. `setEnabled(v)`: `enabled = Boolean(v)`; bila context ada, `master.gain.setTargetAtTime(enabled ? 1 : 0, ctx.currentTime, 0.08)`; tidak membuat context. `update({ active, speedRatio, boosting })`: bila context belum ada return; `now = ctx.currentTime`; target `padGain` = `enabled && active ? 0.06 : 0.0001`; `engineGain` = `enabled && active ? 0.012 + 0.05 * clamp(speedRatio,0,1) : 0.0001`; `engineFilter.frequency` = `120 + 380 * speedRatio`; `boostGain` = `enabled && active && boosting ? 0.09 : 0.0001`; gunakan `setTargetAtTime(target, now, 0.12)`; jangan panggil `setTargetAtTime` identik setiap frame bila nilai target sama (opsional, hemat). `dispose()`: hentikan node, tutup context, reset. Tidak ada file audio.

- [ ] **Step 3: Integrasi `js/main.js`**

`const audio = createAudio()` saat boot. `controls` menerima `onGesture: () => audio.unlock()`. `applySettingsAndPersist` memanggil `audio.setEnabled(settings.soundEnabled)` (tidak membuat context). `onSettingsChange(next)` juga memanggil `audio.unlock()` bila `next.soundEnabled` true (handler change = gesture pengguna, jadi menyalakan suara langsung berbunyi). `onGesture` dari controls memanggil `audio.unlock()`; bila `soundEnabled` false, `unlock()` tidak membuat context. Di loop aktif panggil `audio.update({ active: true, speedRatio: Math.min(speed / LIMITS.boostSpeed, 1), boosting })`; di luar aktif (`start`/`paused`/`blocked`) panggil `audio.update({ active:false, speedRatio:0, boosting:false })` paling banyak sekali per frame/perubahan mode. Saat `onNewGame`/`onContinue` dipicu klik primary, gesture listener `pointerdown` sudah memanggil `audio.unlock()` sebelum `click`, jadi audio siap. Hentikan suara mesin/boost saat jeda/info. Suara mengikuti `settings.soundEnabled` dan tidak berbunyi sebelum gesture.

- [ ] **Step 4: Jalankan test audio + regresi**

Run: `node --test --test-concurrency=1 tests/e2e/audio.test.js tests/e2e/game.test.js && node --test tests/unit/*.test.js`
Expected: semua PASS. Bila `FakeAudioContext` kurang method, lengkapi fake (bukan menghapus pemanggilan di `audio.js`).

- [ ] **Step 5: Commit**

```bash
git add js/audio.js js/main.js tests/e2e/audio.test.js
git commit -m "feat: add optional procedural WebAudio ambience and engine sound"
```

---

### Task 8: Pengerasan error, dokumentasi, audit AFTER, dan Delivery Gate

**Files:**
- Create: `tests/e2e/failures.test.js`, `README.md`
- Modify: file yang ditemukan bermasalah oleh test/audit (termasuk `CREDITS.md`, `styles.css`, `js/*` bila perlu)

**Interfaces:**
- Consumes: semua modul dan error statis `window.__showBootError`.
- Produces: bukti akhir bahwa state kosong/rusak, storage gagal, tekstur gagal, CDN gagal, WebGL gagal, timeout loading, dan seluruh alur berjalan; dokumentasi; laporan audit.

- [ ] **Step 1: Tulis E2E kegagalan yang gagal (bila ada perilaku belum benar)**

`tests/e2e/failures.test.js`:
1. **Simpanan rusak.** `addInitScript`: `localStorage.setItem('gameState', '{rusak')`; `localStorage.setItem('playerSettings', JSON.stringify({selectedShip:'ship_99', soundEnabled:'ya', hudOpacity:9}))`. Buka → start menampilkan primary `Mulai Penjelajahan`, `#btn-new` hidden (tidak crash), picker start `[data-ship="ship_01"]` ber-`aria-pressed="true"`; buka pengaturan → `#setting-sound` checked, slider `1` (clamp 9→1) dan label `100%`; tutup; main berjalan. Unit `storage.test.js` sudah menutup field `NaN`/string/`Infinity`; tambahkan di sini kasus `gameState` JSON `null`/array → dianggap tidak ada simpanan.
2. **localStorage tidak tersedia.** `addInitScript` membuat getter `window.localStorage` melempar `SecurityError` (atau `Storage.prototype.getItem/setItem/removeItem` melempar). Buka → start tampil, main berjalan; `#toast` muncul sekali dengan teks `Penyimpanan lokal tidak tersedia. Progres hanya disimpan selama tab ini terbuka.`; tunggu > 5 detik / jeda / lanjut → toast tidak bertumpuk/berulang (teks sama, satu elemen); tidak ada `pageerror`. Main tetap bisa pause/resume/new.
3. **Tekstur gagal.** `page.route('**/assets/textures/**', route => route.abort())`; buka → `#start-screen` tampil < 12 detik (tekstur gagal cepat, bukan menunggu timeout), loading hidden; mulai → scene tetap merender planet berwarna fallback; screenshot area kanvas > 20.000 byte; tidak ada `pageerror` (error resource jaringan yang diharapkan dicatat terpisah dan tidak dihitung sebagai uncaught).
4. **CDN Three.js gagal.** `page.route('**/three.module.js', route => route.abort())`; buka → `#error-screen` visible, `#loading-screen` hidden, `#error-title` `Gagal memuat mesin 3D`, `#error-message` `Periksa koneksi internet lalu muat ulang.`, tombol `#error-retry` `Coba Lagi`. Klik retry → halaman memuat ulang (tunggu navigasi/`load`); error tetap tampil karena route masih memblokir.
5. **WebGL tidak tersedia.** `addInitScript` menimpa `HTMLCanvasElement.prototype.getContext` agar mengembalikan `null` untuk `webgl`/`webgl2`/`experimental-webgl`; buka → `#error-screen` visible dengan judul `Browser ini belum mendukung WebGL` dan pesan `Aktifkan WebGL atau gunakan browser modern lain, lalu coba lagi.`; tombol retry memuat ulang halaman.
6. **Batas waktu loading 10 detik.** `page.route('**/assets/textures/earth.jpg', async route => { await new Promise(r => setTimeout(r, 12000)); await route.abort(); })`; buka; catat waktu hingga `#start-screen` visible; harus ≤ 12 detik (timeout 10 detik + toleransi) dan `#loading-screen` hidden; main tetap berjalan dengan Bumi berwarna fallback. (Tutup context setelah selesai agar route yang tertunda tidak menggantung test.)
Run: `node --test --test-concurrency=1 tests/e2e/failures.test.js` — Expected: FAIL bila ada perilaku yang belum diimplementasikan; perbaiki kode sampai PASS.

- [ ] **Step 2: Perbaiki implementasi sampai semua skenario lulus**

Petunjuk jika gagal: error CDN harus ditangani skrip inline `index.html` (bukan hanya `main.js`); error WebGL dari probe atau `new WebGLRenderer` harus memanggil `window.__showBootError('webgl')`; `loadPlanetTextures` harus mengembalikan hasil parsial saat timeout dan membersihkan timer; `createPlanets` harus memakai material warna rata untuk tekstur null; `createStorage` harus menangkap error getter localStorage maupun `setItem`; `notifyStorageOnce` harus idempoten; retry selalu `location.reload()`. Jangan menambah dependency runtime.

- [ ] **Step 3: Tulis `README.md`**

Isi: deskripsi singkat; cara menjalankan (`python3 -m http.server 8080` lalu buka `http://localhost:8080`, tanpa build); kebutuhan jaringan untuk Three.js CDN + Google Fonts; kontrol desktop dan mobile; simpan otomatis & kunci localStorage; cara test (`npm install`, `npm run test:unit`, `npm run test:e2e`, `npm test`; butuh Node modern, Chromium di `/usr/bin/chromium` atau `CHROMIUM_PATH`, dan akses jaringan ke jsDelivr); catatan emulasi mobile (Chrome Android & Safari iOS diemulasikan via Chromium mobile context; belum diuji di perangkat fisik); lisensi aset merujuk `CREDITS.md`; batasan yang diketahui (tanpa backend, tanpa orbit realistis, tujuan sesi tidak dipersistenkan). Bahasa Indonesia.

- [ ] **Step 4: Audit AFTER dan Delivery Gate (wajib sebelum menyatakan selesai)**

Muat skill `antislop` beserta skill pendamping yang relevan (UI, copywriting, human, layoutmobile) dan ikuti mode **AFTER** yang ditetapkan instruksi global: audit dilakukan setelah proyek selesai, lalu perbaiki temuan, lalu jalankan ulang seluruh test dan inspeksi screenshot final (desktop 1280×800, mobile 844×390 & 740×360, start/pause/info/settings/playing). Pastikan tidak ada pelanggaran arah visual (glassmorphism, gradien dekoratif, glow UI, unicode emoji sebagai ikon, kontras < WCAG AA untuk teks, target sentuh < 44px), copy tidak typo, dan HUD tidak menumpuk. Perbaiki temuan di kode/CSS/test, commit perbaikan, lalu jalankan ulang `npm test` dan simpan ringkasan bukti (output lulus, path screenshot) untuk laporan Delivery Gate. Jika ada temuan yang sengaja tidak diperbaiki, catat alasannya di laporan akhir; jangan mengklaim lulus tanpa bukti.

- [ ] **Step 5: Verifikasi akhir lengkap**

Run:
```bash
npm run test:unit
npm run test:e2e
du -cb assets/textures/* | tail -1
git status --short
```
Expected: unit PASS; seluruh file E2E PASS dengan ringkasan `fail 0`; total tekstur ≤ 2.500.000 byte; `git status` bersih setelah commit. Lakukan satu putaran manual click-through di Chromium desktop dan emulasi mobile landscape untuk daftar di spec §9 (termasuk tombol error/retry, panel info semua 8 planet via daftar, target + kompas, pengaturan, restart/menu/new/continue, joystick + tombol, portrait overlay). Simpan screenshot final di `artifacts/final/` (tidak di-commit).

- [ ] **Step 6: Commit akhir**

```bash
git add README.md tests/e2e/failures.test.js CREDITS.md styles.css index.html js tests
git commit -m "test: harden failure states and complete docs and final audit"
```

---

## Catatan Eksekusi

- Jalankan task berurutan; tiap task harus lulus test dan commit sebelum task berikutnya.
- Jika menemukan bug yang memengaruhi task sebelumnya, perbaiki di task yang sedang berjalan dan sertakan regresi test-nya; jangan menunda ke task 8.
- Semua file berada di root proyek `jelajah-antariksa/`; `docs/` ikut di-commit pada commit pertama.
- Jangan menambahkan dependency runtime; satu-satunya devDependency adalah `playwright-core`.
- Setelah task 4 selesai, `main.js` sudah memiliki state machine lengkap; task 5–7 terutama menambah modul dan menghubungkannya, bukan menulis ulang.
