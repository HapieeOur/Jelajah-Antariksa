# Pesawat CC0, Bumi Detail, dan Mode Terbang Permukaan: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Mengganti tiga pesawat prosedural dengan model Quaternius CC0 yang jelas terlihat di layar, membuat Bumi orbit lebih tajam dengan tekstur 4K, relief, dan awan, serta menambahkan mode terbang di permukaan Bumi yang dimasuki otomatis saat pesawat mendekat, lengkap dengan lanskap pegunungan hijau prosedural dan tombol jeda Kembali ke Orbit.

**Architecture:** Tetap SPA statis tanpa build. Modul murni baru `js/terrain.js` (generator pulau deterministik tanpa Three.js) dan tambahan fungsi murni di `js/flight.js` (`stepSurfaceFlight`, aturan pemicu, posisi orbit kembali) diuji langsung di Node. Modul browser `ship.js` (pemuat OBJ + fallback), `planets.js` (detail Bumi malas), `scene.js` (grup orbit yang bisa dimatikan), `surface.js` (grup langit, laut, terrain, awan, cahaya), `hud.js`, `ui.js`, dan `main.js` diuji lewat Playwright. Satu `WebGLRenderer` dan satu `Scene`; grup orbit dan grup permukaan diaktifkan bergantian lewat `visible`, objek pesawat dipindah ke induk aktif. Masuk permukaan dipicu otomatis di cabang permainan aktif, tanpa tombol masuk, dengan tirai `#scene-fade`.

**Tech Stack:** HTML5, CSS3, vanilla ES modules, Three.js 0.188.0 (jsDelivr + addons `OBJLoader` lewat import map dan dynamic import), WebAudio, localStorage; pengujian `node --test` dan `playwright-core@1.66.1` dengan `/usr/bin/chromium`.

**Spec:** `docs/superpowers/specs/2026-12-25-pesawat-dan-bumi-design.md`

## Global Constraints

- Bahasa UI Indonesia. Tanpa em dash atau en dash di `index.html`, `styles.css`, `js/`, `README.md`, `CREDITS.md`. Tanpa emoji, tanpa `innerHTML`, tanpa `backdrop-filter`, tanpa `box-shadow`, tanpa gradien CSS dekoratif, tanpa tombol atau kunci pintas masuk atmosfer.
- Teks error yang sudah dipin tidak boleh berubah: toast penyimpanan `Penyimpanan lokal tidak tersedia. Progres hanya disimpan selama tab ini terbuka.`; judul WebGL `Browser ini belum mendukung WebGL`; pesan WebGL `Aktifkan WebGL atau gunakan browser modern lain, lalu coba lagi.`; judul CDN `Gagal memuat mesin 3D`; pesan CDN `Periksa koneksi internet lalu muat ulang.`; tombol `Coba Lagi` memanggil `location.reload()`. Toast kegagalan permukaan persis: `Mode permukaan Bumi tidak dapat dimuat di perangkat ini.`
- Skema `localStorage` tidak berubah. `selectedShip` tetap `ship_01|ship_02|ship_03`; `gameState` tetap posisi dan arah orbit, tidak pernah berisi koordinat lokal permukaan.
- `THREE` dipin `three@0.188.0`; addon dimuat lewat `import('three/addons/loaders/OBJLoader.js')` di dalam `try/catch`, bukan impor statis.
- Tampilan: token UI yang ada tidak berubah, fokus 2px solid `#E8B15C`, tombol baru hanya `#btn-orbit` bergaya `.btn` yang ada. Semua warna alam baru hanya di scene 3D. Hormati `prefers-reduced-motion` (tirai seketika, gerak awan berhenti).
- Tidak ada perubahan perilaku pada `stepFlight` orbit, `controls.js`, `audio.js`, `storage.js`. `scene.js` hanya diubah seperlunya untuk mengelompokkan lampu/langit orbit dan fog permukaan.
- Jalankan test E2E berurutan karena memori mesin terbatas. Jangan menulis ulang riwayat git; commit konvensional lalu push ke `origin/main`.
- Angka yang dipin: `WORLD.chaseDistance=12.5`, `WORLD.chaseHeight=4.2`, `WORLD.chaseLookOffset=1.2`, `WORLD.menuOrbit={ radius: 15.5, height: 4.5, speed: 0.16 }`; `EARTH_APPROACH={ triggerRadius: 260, returnRadius: 360, detailDistance: 2000, detailTimeoutMs: 10000 }`; `SURFACE={ worldSize: 5200, gridSegments: 220, seaLevel: 0, mainPeak: 560, spawn: { x: 140, z: 1500, yaw: Math.PI, pitch: -0.08, heightOffset: 140 }, maxSpeed: 95, boostSpeed: 240, reverseSpeed: 55, acceleration: 2.6, damping: 2.0, collisionHeight: 9, cameraClearance: 4, cloudHeight: 760, skyHorizon: 0xb9d2e2, skyZenith: 0x2a6fb0, fogNear: 1100, fogFar: 5600 }`.

## Review Focus

1. **Pemicu otomatis vs overlay dan kegagalan** - pemicu hanya di cabang aktif (`playing`, tidak `blocked`, tidak `transitioning`, `environment === 'orbit'`). Pause, info, pengaturan, konfirmasi, start, atau tirai transisi tidak boleh memicu. Jika scene permukaan gagal dibuat, posisi orbit tidak berubah, toast muncul sekali per crossing, dan pemicu dicegah sampai pesawat keluar dari radius 260. Test: unit `shouldEnterSurface` di Task 3, E2E skenario 8 di Task 9.
2. **Posisi orbit kembali dan simpanan** - masuk permukaan harus langsung menulis posisi orbit kembali di 360 unit permukaan dengan yaw/pitch terjaga; semua autosave, pause, tab disembunyikan, dan pagehide selama di permukaan harus menulis posisi itu, bukan koordinat lokal. Keluar ke orbit, Kembali ke Menu, Muat Ulang, lalu Lanjutkan tidak boleh memicu masuk lagi maupun menimpa simpanan dengan koordinat permukaan. Test: unit Task 3, E2E skenario 3 sampai 7 dan 9 di Task 9.
3. **Transisi tanpa layar kosong** - setelah tirai terbuka, lanskap sudah dirender di balik tirai, HUD sudah `data-environment="surface"`, dan tidak ada frame hitam. `prefers-reduced-motion` membuat tirai seketika. Test: E2E skenario 2, screenshot Task 10.
4. **Fallback pesawat dan batas waktu boot** - `OBJLoader` atau OBJ yang rusak, tekstur gagal, atau CDN lambat tidak boleh melempar error ke konsol atau menggantung boot lebih dari 10 detik; pesawat prosedural lama dipakai untuk ID yang gagal; hasil yang tiba terlambat dibuang dan di-dispose. Test: E2E skenario 10 dan 11 di Task 9.
5. **Beban render dan tata letak mobile** - terrain 220x220, awan, dan langit harus tetap jalan di SwiftShader dan emulasi sentuh 844x390 dan 740x360; HUD permukaan (km/j, m, kompas) tidak overflow dan tidak menumpuk; tidak ada tombol baru di HUD. Jika terlalu berat, turunkan `gridSegments` ke 180 sampai 200 dan perbarui test terkait. Test: E2E skenario 9, screenshot Task 10.

## File Structure

```
assets/
  ships/                      # baru: omen.obj, omen.jpg, challenger.obj, challenger.jpg, striker.obj, striker.jpg
  textures/                   # tambah: earth_day_4k.jpg, earth_topo_2k.jpg, earth_clouds_2k.jpg
js/
  config.js                   # SHIPS metadata model; EARTH diekspor; EARTH_APPROACH, SURFACE; nilai kamera baru
  terrain.js                  # baru: generator pulau deterministik + heightAt, colors (murni, tanpa Three)
  flight.js                   # tambah: createSurfaceFlightState, stepSurfaceFlight, shouldEnterSurface, hasExitedTrigger, computeOrbitReturnPosition, createOrbitReturnState
  ship.js                     # createShip() tanpa scene; loadModels OBJLoader + fallback; kamera dengan ground clamp
  planets.js                  # loadEarthDetail malas: 4K map, bumpMap topografi, bola awan, dispose
  scene.js                    # grup orbit (bintang, Matahari, lampu) + setEnvironment toggle background/fog
  surface.js                  # baru: grup langit, laut, terrain, awan, cahaya; update(dt, camera)
  hud.js                      # setEnvironment; unit km/j dan m; sembunyikan penanda planet di permukaan
  ui.js                       # showPause environment; #btn-orbit; ACTION_KEYS onOrbit; catatan permukaan
  main.js                     # environment, pemicu, transisi #scene-fade, orbitReturn, saveSnapshot, exit/restart/menu
  navigation.js, audio.js, controls.js, storage.js  # tidak berubah
index.html                    # importmap addons, #scene-fade, #coord-unit, #btn-orbit, catatan jeda permukaan
styles.css                    # .scene-fade, aturan HUD permukaan, tombol/catatan jeda
README.md, CREDITS.md         # mode permukaan, aset dan lisensi baru
tests/unit/
  config.test.js              # diperbarui
  credits.test.js             # diperbarui
  assets.test.js              # baru: OBJ bbox, JPEG, total ukuran, kredit
  terrain.test.js             # baru
  surface.test.js             # baru: stepSurfaceFlight, spawn, pemicu, orbit kembali
tests/e2e/
  earth.test.js               # baru: 11 skenario
  helpers.js, boot.test.js, game.test.js, hud.test.js, mobile.test.js, audio.test.js, failures.test.js  # tetap lulus
```

Aset siap pakai di mesin ini:
- OBJ sumber: `/tmp/opencode/ship-candidates/quaternius/Ultimate Spaceships - May 2021/{Omen/OBJ/Omen.obj, Challenger/OBJ/Challenger.obj, Striker/OBJ/Striker.obj}`.
- JPEG 1024 q82: `/tmp/opencode/ship-candidates/{omen_1024.jpg, challenger_1024.jpg, striker_1024.jpg}`.
- Tekstur Bumi: `/tmp/opencode/earth-assets/{earth_day_4k.jpg, earth_topo_2k.jpg, earth_clouds_2k.jpg}`.

---

### Task 1: Aset, metadata, konfigurasi, dan kredit

**Files:**
- Create: `assets/ships/omen.obj`, `assets/ships/omen.jpg`, `assets/ships/challenger.obj`, `assets/ships/challenger.jpg`, `assets/ships/striker.obj`, `assets/ships/striker.jpg`
- Create: `assets/textures/earth_day_4k.jpg`, `assets/textures/earth_topo_2k.jpg`, `assets/textures/earth_clouds_2k.jpg`
- Modify: `js/config.js`
- Modify: `CREDITS.md`
- Create: `tests/unit/assets.test.js`
- Modify: `tests/unit/config.test.js`, `tests/unit/credits.test.js`

**Interfaces:**
- Consumes: `PLANETS` di `config.js`; berkas aset sumber di `/tmp/opencode`.
- Produces: `SHIPS` tiap entri `{ id, name, model: { obj, texture, scale } }`; `export const EARTH = PLANETS.find(p => p.id === 'earth')`; `EARTH_APPROACH`, `SURFACE` dengan nilai persis di Global Constraints; `WORLD.chaseLookOffset = 1.2`.

- [ ] Salin aset ke proyek:
  ```bash
  cd /home/hapiee/Documents/jelajah-antariksa
  mkdir -p assets/ships
  cp "/tmp/opencode/ship-candidates/quaternius/Ultimate Spaceships - May 2021/Omen/OBJ/Omen.obj" assets/ships/omen.obj
  cp "/tmp/opencode/ship-candidates/quaternius/Ultimate Spaceships - May 2021/Challenger/OBJ/Challenger.obj" assets/ships/challenger.obj
  cp "/tmp/opencode/ship-candidates/quaternius/Ultimate Spaceships - May 2021/Striker/OBJ/Striker.obj" assets/ships/striker.obj
  cp /tmp/opencode/ship-candidates/omen_1024.jpg assets/ships/omen.jpg
  cp /tmp/opencode/ship-candidates/challenger_1024.jpg assets/ships/challenger.jpg
  cp /tmp/opencode/ship-candidates/striker_1024.jpg assets/ships/striker.jpg
  cp /tmp/opencode/earth-assets/earth_day_4k.jpg assets/textures/earth_day_4k.jpg
  cp /tmp/opencode/earth-assets/earth_topo_2k.jpg assets/textures/earth_topo_2k.jpg
  cp /tmp/opencode/earth-assets/earth_clouds_2k.jpg assets/textures/earth_clouds_2k.jpg
  ls -l assets/ships assets/textures
  ```
  Expected: 6 berkas kapal dan 3 tekstur Bumi baru ada; total `assets/textures/*` sekitar 1,79 MB (di bawah 2.500.000 byte).

- [ ] Tulis test lebih dulu. Di `tests/unit/assets.test.js`, baca `SHIPS` dari `config.js`; untuk tiap kapal pastikan `assets/ships/{obj,texture}` ada dengan ukuran wajar (OBJ 50.000 sampai 600.000 byte, JPEG 100.000 sampai 300.000 byte), parse dimensi JPEG dari marker SOF (harus 1024x1024), parse baris `v x y z` OBJ, hitung bounding box lalu kalikan `model.scale`; assert lebar 5,5 sampai 9,5, tinggi 2,0 sampai 3,3, panjang 8,5 sampai 10,0 (nilai terverifikasi: Omen 9.20 x 2.26 x 9.06; Challenger 8.93 x 2.57 x 8.65; Striker 5.78 x 3.08 x 9.69, toleransi 0,05). Pastikan total byte semua `assets/textures/*` < 2.500.000 dan tiga tekstur baru ada dengan dimensi 4096x2048, 2048x1024, 2048x1024. Pastikan `CREDITS.md` memuat `Quaternius`, `Ultimate Spaceships Pack`, `CC0`, `https://quaternius.com/packs/ultimatespaceships.html`, `https://opengameart.org/content/lowpoly-spaceships-pack`, `earth_day_4k.jpg`, `earth_topo_2k.jpg`, `earth_clouds_2k.jpg`, `NASA Blue Marble`, `gebco_08_rev_elev_5400x2700.jpg`, `Solar System Scope`, dan frasa perubahan tekstur 2048 ke 1024 JPEG kualitas 82.
- [ ] Perbarui `tests/unit/config.test.js`: `SHIPS` deepEqual dengan metadata model; `WORLD.chaseDistance=12.5`, `chaseHeight=4.2`, `chaseLookOffset=1.2`, `menuOrbit` baru; blok `EARTH_APPROACH` dan `SURFACE` deepEqual; `EARTH.id === 'earth'`. Perbarui `tests/unit/credits.test.js` agar daftar tekstur mencakup tiga berkas Bumi baru dan kredit kapal.
- [ ] Jalankan test (harus gagal karena config dan kredit belum diubah):
  ```bash
  node --test tests/unit/config.test.js tests/unit/credits.test.js tests/unit/assets.test.js
  ```
- [ ] Ubah `js/config.js`: tambah `model` pada tiap `SHIPS`, ekspor `EARTH`, tambah `EARTH_APPROACH` dan `SURFACE` persis nilai Global Constraints, ubah `WORLD.chaseDistance`, `chaseHeight`, tambah `chaseLookOffset`, ubah `menuOrbit`.
- [ ] Perbarui `CREDITS.md`: bagian baru `## Pesawat` (Quaternius, paket, CC0 1.0, dua URL sumber, daftar berkas, perubahan: tekstur diperkecil 2048 ke 1024 JPEG kualitas 82, geometri OBJ tidak diubah, skala dan pusat disetel di mesin); tambah tiga berkas Bumi di bagian tekstur beserta sumber, lisensi (CC BY 4.0 untuk hari dan awan, domain publik NASA untuk topografi), dan perubahan; sebut `earth.jpg` tetap dipakai saat boot dan fallback. Tanpa em dash atau en dash.
- [ ] Jalankan:
  ```bash
  node --test tests/unit/config.test.js tests/unit/credits.test.js tests/unit/assets.test.js
  ```
  Expected: semua lulus.
- [ ] Commit: `feat: add CC0 ship assets, earth detail textures, and surface config`

---

### Task 2: Generator terrain murni

**Files:**
- Create: `js/terrain.js`
- Create: `tests/unit/terrain.test.js`

**Interfaces:**
- Consumes: `SURFACE` dari `config.js`.
- Produces:
  ```js
  export const TERRAIN_SEED = 20261225;
  export function createTerrain({ size = SURFACE.worldSize, segments = SURFACE.gridSegments, seed = TERRAIN_SEED } = {}) {
    // return { size, segments, seed, heights, colors, minHeight, maxHeight, heightAt(x, z) }
  }
  ```
  `heights` dan `colors` adalah `Float32Array`; indeks baris `iz = 0..segments` (z dari `-size/2` ke `+size/2`), kolom `ix = 0..segments` (x dari `-size/2` ke `+size/2`), `colors` berisi RGB linear 0..1 per vertex. `heightAt(x, z)` adalah interpolasi bilinear dari grid, di luar batas memakai nilai tepi.

- [ ] Tulis `tests/unit/terrain.test.js` lebih dulu: deterministik (`createTerrain()` dua kali menghasilkan `heights` dan `colors` identik); seed berbeda menghasilkan heights berbeda; `heights.length === 221*221`; `minHeight < 0`; `maxHeight` antara 520 dan 600; tinggi di keempat sudut dunia negatif; `heightAt(0,0) >= 510`; `heightAt(SURFACE.spawn.x, SURFACE.spawn.z)` antara 5 dan 140 (daratan rendah); `heightAt(99999, 99999) < 0` (di luar grid memakai tepi laut); `colors.length === heights.length * 3`; semua kanal warna 0..1 dan nilai maksimum kanal < 0,8 (tidak ada salju putih); `heightAt` mengembalikan nilai antara min dan max.
- [ ] Jalankan `node --test tests/unit/terrain.test.js` (gagal karena modul belum ada).
- [ ] Implementasikan `js/terrain.js` tanpa impor Three.js: hash noise 2D berbasis integer dengan seed, fbm 4 oktaf, pulau radial satu pusat dengan tepi laut di bawah 0; gunung utama di `(0,0)` dengan tinggi puncak ~560 dan kawah kecil; dua gunung sekunder sekitar `(-880, 380)` tinggi ~420 dan `(820, -520)` tinggi ~390; punggungan dan lembah dari fbm; penurunan landai ke laut mulai radius ~1650 sampai ~2150; dasar laut tepi sekitar -60. Warna vertex dari ketinggian, kemiringan lereng dari selisih tinggi tetangga, dan variasi noise: pasir di dekat laut, hijau tropis rendah, hijau hutan lebih gelap di ketinggian menengah, batu cokelat keabu-abuan di lereng curam atau ketinggian 300 sampai 460, batu pucat di atas 460 (maksimum ~0,62, tanpa salju). Pastikan titik spawn `(140, 1500)` berada di daratan rendah.
- [ ] Jalankan `node --test tests/unit/terrain.test.js`; expected lulus. Bila tinggi spawn di luar 5 sampai 140 atau puncak di luar rentang, setel fungsi bentuk (bukan test) sampai lulus.
- [ ] Commit: `feat: add deterministic archipelago terrain generator`

---

### Task 3: Penerbangan permukaan dan aturan pemicu murni

**Files:**
- Modify: `js/flight.js`
- Create: `tests/unit/surface.test.js`

**Interfaces:**
- Consumes: `LIMITS`, `SURFACE`, `EARTH_APPROACH`, `EARTH` dari `config.js`; `surfaceDistance` dari `navigation.js`; `createTerrain` untuk test.
- Produces di `js/flight.js`:
  ```js
  export function createSurfaceFlightState(terrain)
  export function stepSurfaceFlight(state, input = {}, dt = 0, heightAt = () => SURFACE.seaLevel)
  export function shouldEnterSurface({ mode, blocked, environment = 'orbit', position, failed = false, earth = EARTH } = {})
  export function hasExitedTrigger(position, earth = EARTH)
  export function computeOrbitReturnPosition(position, earth = EARTH)
  export function createOrbitReturnState(state, earth = EARTH)
  ```
  `stepSurfaceFlight` mengembalikan bentuk yang sama dengan `stepFlight` (`position, velocity, yaw, pitch, bank, collided`). `shouldEnterSurface` true hanya jika `mode === 'playing'`, `!blocked`, `environment === 'orbit'`, `!failed`, dan `surfaceDistance(position, earth) <= EARTH_APPROACH.triggerRadius`. `hasExitedTrigger` true jika jarak permukaan > radius pemicu. `createOrbitReturnState` mengembalikan state penerbangan baru dengan posisi radial di `earth.radius + EARTH_APPROACH.returnRadius` dari pusat Bumi, `velocity` nol, `yaw` dan `pitch` dari state masukan, `bank: 0`.

- [ ] Tulis `tests/unit/surface.test.js`: batas kecepatan normal ≤ 95 + toleransi setelah 200 langkah `dt=0.05` maju penuh, boost ≤ 240, mundur ≤ 55; akselerasi/redaman memakai `SURFACE.acceleration`/`damping`; pitch dijepit ±`LIMITS.pitchLimit`; bank dalam ±`LIMITS.bankMax`; `heightAt` datar 30 dengan state awal di bawah `30 + 9` dijepit ke 39 dan komponen kecepatan ke bawah menjadi 0; `heightAt` -50 (di bawah laut) dijepit ke `SURFACE.seaLevel + 9 = 9`; `heightAt` 30 dengan state tinggi 100 dan kecepatan turun setelah `dt` cukup menjadi `y === 39`, `velocity.y === 0`, `collided === true`; `heightAt` tidak pernah menerima koordinat non-finite; `createSurfaceFlightState(createTerrain())` menghasilkan `y = heightAt(spawn) + 140`, `x/z/yaw/pitch` sesuai `SURFACE.spawn`, dan di atas daratan; `stepFlight` orbit tidak berubah (jalankan juga `tests/unit/flight.test.js`); `shouldEnterSurface` untuk jarak permukaan 259,9 benar, 260 benar, 260,1 salah, mode `paused`/`start` salah, `blocked` benar salah, `environment: 'surface'` salah, `failed: true` salah; `hasExitedTrigger` di posisi orbit kembali (360) benar dan di 100 salah; `createOrbitReturnState` mempertahankan arah radial, jarak pusat = radius Bumi + 360 ± 0,01, yaw/pitch sama, velocity nol, bank 0; kasus posisi tepat di pusat Bumi tidak menghasilkan NaN.
- [ ] Jalankan `node --test tests/unit/surface.test.js tests/unit/flight.test.js` (gagal karena fungsi belum ada).
- [ ] Implementasikan di `js/flight.js`. `stepSurfaceFlight` memakai rumus input, batas kecepatan (`SURFACE.maxSpeed`, `SURFACE.boostSpeed`, `SURFACE.reverseSpeed`), `SURFACE.acceleration`, `SURFACE.damping`, batas pitch/bank `LIMITS` yang sama dengan orbit; setelah integrasi posisi, `floor = Math.max(finiteOrZero(heightAt(px, pz)), SURFACE.seaLevel) + SURFACE.collisionHeight`; jika `py < floor`, set `py = floor`, dan jika `vy < 0` set `vy = 0`, `collided = true`. Jangan mengubah `stepFlight`. Untuk `computeOrbitReturnPosition`, arah radial dari pusat Bumi; jika jarak pusat < 1e-6 pakai arah `(0, 1, 0)`.
- [ ] Jalankan `node --test tests/unit/surface.test.js tests/unit/flight.test.js`; expected lulus.
- [ ] Commit: `feat: add surface flight physics and earth approach helpers`

---

### Task 4: Pemuat model pesawat dan kamera lebih besar

**Files:**
- Modify: `index.html` (importmap `three/addons/`)
- Modify: `js/ship.js`
- Modify: `js/main.js` (hanya boot: `createShip()` tanpa argumen, `world.scene.add(ship.object)` setelah scene ada, panggil `ship.loadModels`)
- Modify: `js/scene.js` (tambahkan grup `orbit` dan `setEnvironment('orbit'|'surface')`, `scene.fog`, `orbit.visible`)

**Interfaces:**
- Consumes: `SHIPS`, `WORLD`, `LIMITS`, `SURFACE` dari `config.js`; `forwardVector` dari `flight.js`.
- Produces:
  ```js
  // js/ship.js
  export function createShip() // tanpa parameter scene, tidak menambah ke scene
  // Kembalian createShip():
  // {
  //   object, setVariant(id), sync(state), resetCamera(),
  //   updateChaseCamera(camera, state, dt, { boosting = false, groundHeightAt = null } = {}),
  //   updateMenuCamera(camera, elapsedSeconds),
  //   loadModels({ onProgress = () => {}, timeoutMs = LIMITS.loadingTimeoutMs } = {})
  //     -> Promise<{ loaded: string[], fallback: string[] }>
  // }
  // js/scene.js tambahan pada nilai kembalian createScene:
  // setEnvironment(environment) // 'orbit' | 'surface'
  ```
  `loadModels` mengatur `document.documentElement.dataset.shipModels` ke jumlah model yang berhasil dimuat sebagai string (`'0'` sampai `'3'`). `setEnvironment('surface')` menyembunyikan grup orbit (bintang, nebula, Matahari, ambient, directional), menyetel `scene.background` ke `SURFACE.skyHorizon`, dan memasang `new THREE.Fog(SURFACE.skyHorizon, SURFACE.fogNear, SURFACE.fogFar)`; `'orbit'` mengembalikan semuanya seperti semula tanpa fog.

- [ ] Ubah `index.html` importmap:
  ```json
  {
    "imports": {
      "three": "https://cdn.jsdelivr.net/npm/three@0.188.0/build/three.module.js",
      "three/addons/": "https://cdn.jsdelivr.net/npm/three@0.188.0/examples/jsm/"
    }
  }
  ```
- [ ] Ubah `js/scene.js`: buat `const orbit = new THREE.Group()` dan masukkan `ambient`, `light`, `light.target`, `sun`, `background` ke dalamnya; tambahkan ke `scene`. `scene.background` awal `0x03050a`, `scene.fog = null`. Tambah `setEnvironment(environment)` dan kembalikan di objek hasil. Di `render()`, pembaruan posisi `background` dan `light` mengikuti kamera hanya saat `orbit.visible`.
- [ ] Ubah `js/ship.js`: pertahankan tiga builder prosedural sebagai `fallbackBuilders` dan material lama. Buat `createShip()` yang membuat `object` (`rotation.order = 'YXZ'`), tiga grup fallback, `setVariant`, `sync` dengan `lookTarget` y offset `WORLD.chaseLookOffset`, `updateChaseCamera` dengan clamp tanah opsional:
  ```js
  // setelah desired dihitung dan sebelum lerp:
  if (typeof groundHeightAt === 'function') {
    const floor = Math.max(finite(groundHeightAt(desired.x, desired.z)), SURFACE.seaLevel) + SURFACE.cameraClearance;
    if (desired.y < floor) desired.y = floor;
  }
  // setelah anchor dibuat/di-lerp:
  if (typeof groundHeightAt === 'function') {
    const floor = Math.max(finite(groundHeightAt(anchor.x, anchor.z)), SURFACE.seaLevel) + SURFACE.cameraClearance;
    if (anchor.y < floor) anchor.y = floor;
  }
  camera.position.copy(anchor);
  ```
  `updateMenuCamera` otomatis memakai `WORLD.menuOrbit` baru. Tambah `loadModels`: di dalam `try`, `const { OBJLoader } = await import('three/addons/loaders/OBJLoader.js')`; untuk tiap ship di `SHIPS` secara paralel muat OBJ lewat `fetch` + `loader.parse(text)` (atau `loader.loadAsync`) dan tekstur lewat `new THREE.TextureLoader().loadAsync(new URL(`../assets/ships/${model.texture}`, import.meta.url).href)`; set `texture.colorSpace = THREE.SRGBColorSpace`. Validasi hasil parse punya anak dan `Box3` tidak kosong. Normalisasi: `box.getCenter(center)`, `center` dikurangkan dari objek di dalam pivot, `pivot.scale.setScalar(model.scale)` (bbox dihitung dari geometri mentah; hasil skala harus cocok rentang test). Ganti material semua mesh anak dengan `new THREE.MeshStandardMaterial({ map: texture, roughness: 0.55, metalness: 0.25 })`. Jika berhasil, ganti grup fallback untuk ID itu di `object`, samakan `visible` dengan pilihan saat ini, dispose geometri/material fallback. Jika satu gagal, biarkan fallback ID itu; jangan melempar keluar. Gunakan satu timer `timeoutMs` untuk seluruh batch: setelah timer habis, resolve dengan yang sudah siap, tandai `timedOut`, dan hasil yang tiba kemudian wajib dispose tekstur/geometrinya dan tidak mengganti apa pun. Setelah selesai set `document.documentElement.dataset.shipModels = String(loaded.length)`. Jangan `console.error`.
- [ ] Ubah `js/main.js` bagian boot: buat `ship = createShip()` sebelum menunggu aset; jalankan bersamaan `ship.loadModels({ timeoutMs: sisaWaktu, onProgress: p => ui.showLoadingProgress(p * 0.5) })` dan `loadPlanetTextures({ onProgress: p => ui.showLoadingProgress(0.5 + p * 0.5), timeoutMs: sisaWaktu })` dengan `sisaWaktu = Math.max(0, LIMITS.loadingTimeoutMs - navNow)`; setelah keduanya selesai buat `createScene`, `createPlanets`, lalu `world.scene.add(ship.object)` dan `ship.setVariant(settings.selectedShip)`. Pastikan `createScene` gagal tetap memanggil `window.__showBootError('webgl')`. Tidak ada permintaan tambahan setelah boot selesai.
- [ ] Verifikasi cepat: jalankan server statis, buka di Chromium, pastikan `html[data-ship-models="3"]`, tidak ada console error, dan screenshot mulai menampilkan pesawat Quaternius. (Screenshot formal di Task 10; jika perlu, pakai skrip Playwright singkat di `/tmp/opencode`.)
- [ ] Jalankan `npm run test:unit`; expected tetap lulus semua (test unit tidak mengimpor `ship.js`).
- [ ] Commit: `feat: load Quaternius ship models with procedural fallback and closer camera`

---

### Task 5: Detail Bumi malas di orbit

**Files:**
- Modify: `js/planets.js`

**Interfaces:**
- Consumes: `EARTH_APPROACH`, `PLANETS` dari `config.js`; tekstur `earth_day_4k.jpg`, `earth_topo_2k.jpg`, `earth_clouds_2k.jpg`.
- Produces: tambahan pada hasil `createPlanets`:
  ```js
  loadEarthDetail({ timeoutMs = EARTH_APPROACH.detailTimeoutMs } = {}) -> Promise<'ready' | 'fallback'>
  ```
  Idempoten: panggilan kedua mengembalikan promise yang sama. Mengatur `document.documentElement.dataset.earthDetail` ke `'loading'`, lalu `'ready'` atau `'fallback'`. `update(dt)` juga memutar mesh awan sedikit lebih cepat dari permukaan (`spinSeconds * 0.82`).

- [ ] Implementasi di `js/planets.js`: simpan referensi entri Bumi (`spinGroup`, `mesh`, tekstur dasar). `loadEarthDetail` memuat ketiga tekstur paralel dengan `TextureLoader.loadAsync` dan `Promise.race` terhadap timer `timeoutMs`; setelah sukses: `day.colorSpace = THREE.SRGBColorSpace`, `day.wrapS = repeat`; `topo.wrapS = repeat` tanpa konversi sRGB; set `earth.mesh.material.map = day`, `.bumpMap = topo`, `.bumpScale = EARTH_BUMP_SCALE` (konstanta awal `0.12`), `.needsUpdate = true`; dispose tekstur `earth.jpg` lama. Tambah bola awan radius `planet.radius * 1.012`, segmen 48x32, `MeshStandardMaterial({ color: 0xffffff, alphaMap: clouds, transparent: true, depthWrite: false, roughness: 1, metalness: 0 })`, masukkan ke `spinGroup` dan simpan di entri untuk rotasi di `update`. Jika salah satu gagal atau timeout: jangan ubah material Bumi, set `earthDetail = 'fallback'`, dispose tekstur yang telat tiba, tidak ada `console.error`. `clouds` jangan diset sRGB (dibaca sebagai alpha linear).
- [ ] Verifikasi cepat di browser: setelah mulai bermain (spawn 1058 unit dari permukaan Bumi, di bawah 2000), tunggu `html[data-earth-detail="ready"]`, pastikan tidak ada console error dan Bumi tampak lebih tajam (screenshot sementara). Jika koneksi CDN lokal lambat, pastikan tetap `'ready'` dalam 10 detik.
- [ ] Commit: `feat: lazily load 4k earth detail, relief, and cloud layer`

---

### Task 6: Scene permukaan prosedural

**Files:**
- Create: `js/surface.js`

**Interfaces:**
- Consumes: `THREE`, `SURFACE`, `createTerrain` dari `terrain.js`.
- Produces:
  ```js
  export function createSurface(scene) -> {
    group,      // THREE.Group, sudah ditambahkan ke scene, visible = false
    terrain,    // hasil createTerrain() dengan heightAt(x, z)
    update(dt, camera), // sky mengikuti kamera; awan bergeser pelan kecuali prefers-reduced-motion
  }
  ```
  Tidak ada renderer atau scene baru.

- [ ] Implementasi `js/surface.js`:
  - Langit: `SphereGeometry(7000, 48, 32)` dengan atribut warna vertex gradien berdasarkan `position.y` ternormalisasi: ufuk `new THREE.Color(SURFACE.skyHorizon)` ke zenith `new THREE.Color(SURFACE.skyZenith)`, `MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false })`, `frustumCulled = false`, `renderOrder = -1`. Di `update`, `sky.position.copy(camera.position)`.
  - Laut: `PlaneGeometry(16000, 16000)` diputar `-Math.PI / 2`, `y = SURFACE.seaLevel`, `MeshStandardMaterial({ color: 0x2c7d8a, roughness: 0.38, metalness: 0.08 })`.
  - Terrain: `PlaneGeometry(SURFACE.worldSize, SURFACE.worldSize, SURFACE.gridSegments, SURFACE.gridSegments)` diputar `-Math.PI / 2`; setelah rotasi, set atribut posisi `Y` dari `terrain.heights[i]` (urutan vertex PlaneGeometry setelah rotasi: x bertambah per kolom, z bertambah per baris, cocok dengan indeks `iz * (segments + 1) + ix`), set atribut `color` dari `terrain.colors`, `computeVertexNormals()`; material `MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 })`.
  - Cahaya permukaan di dalam `group`: `HemisphereLight(0xbfe0f5, 0x3a5b2e, 1.1)`, `DirectionalLight(0xfff1d6, 2.4)` di posisi `(1500, 2400, 1200)`, `AmbientLight(0xffffff, 0.25)`.
  - Awan: bidang `PlaneGeometry(8000, 8000)` di `y = SURFACE.cloudHeight` dengan tekstur alpha prosedural dari canvas 256x256 (gumpalan putih lembut deterministik, `wrapS/T = RepeatWrapping`, `repeat(3,3)`), material `MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.4, depthWrite: false })`; geser `texture.offset.x` pelan di `update`. Tambah 10 `Sprite` awan lembut (tekstur radial canvas 128x128, opasitas 0,45 sampai 0,6, ukuran 300 sampai 700) tersebar deterministik di antara y 420 sampai 720 di sekitar lembah dan puncak; tiap `update` geser x pelan (sekitar 6 unit/detik) dan bungkus di rentang -1800 sampai 1800.
  - Hormati `prefers-reduced-motion`: baca `window.matchMedia('(prefers-reduced-motion: reduce)')`, pasang listener `change` bila ada; saat aktif jangan geser awan sama sekali.
  - `group.visible = false` sebelum dikembalikan; `scene.add(group)`.
- [ ] Verifikasi cepat: buat halaman uji sementara di `/tmp/opencode` atau panggil lewat konsol setelah Task 8; minimal pastikan modul tidak melempar error sintaks dengan `node --check js/surface.js`.
- [ ] Commit: `feat: add procedural island surface scene`

---

### Task 7: HUD permukaan dan menu jeda Kembali ke Orbit

**Files:**
- Modify: `index.html`
- Modify: `styles.css`
- Modify: `js/hud.js`
- Modify: `js/ui.js`

**Interfaces:**
- Consumes: `SURFACE` dari `config.js`.
- Produces:
  - `index.html`: `#scene-fade` (setelah `<canvas>`), `<span id="coord-unit" class="unit">km</span>`, `#btn-orbit` di `.pause-actions` dengan teks `Kembali ke Orbit`, `#pause-planets-title` pada `<h3 class="section-title">` dan `#pause-surface-note` (`class="panel-note"`, tersembunyi) dengan teks `Pesawat sedang berada di atmosfer Bumi. Pilih Kembali ke Orbit untuk kembali ke luar angkasa.`
  - `hud.js`: `setEnvironment(environment)` (`'orbit' | 'surface'`) mengatur `#hud[data-environment]` dan `#coord-unit`. `update` di permukaan: `speedValue` berformat `${Math.round(speed * 3.6)} km/j` (pakai `formatNumber(..., 0)`), bar `speed / SURFACE.boostSpeed`, koordinat tetap `formatNumber(pos, 0)`, kompas/heading/cardinal/pitch tetap; penanda planet, label planet 3D, target label, dan chip planet terdekat tidak dihitung dan disembunyikan. Di orbit semua perilaku lama persis.
  - `ui.js`: `showPause({ rows = [], targetId = null, settings = null, environment = 'orbit' } = {})`; di permukaan: `#btn-orbit` terlihat, `#pause-surface-note` terlihat, `#pause-planets-title` dan `#planet-list` tersembunyi serta `#planet-list` dikosongkan; di orbit kebalikannya. Tambah `onOrbit` ke `ACTION_KEYS`, listener klik `#btn-orbit` memanggil `handler.onOrbit()`.
  - CSS: `.scene-fade` `position: fixed; inset: 0; background: #03050a; opacity: 0; pointer-events: none; transition: opacity 120ms linear; z-index: 15;` dan `.scene-fade.is-opaque { opacity: 1; }` (di atas HUD z-index 10 dan di bawah overlay z-index 20; pastikan tidak ada `backdrop-filter`, `box-shadow`, atau gradien). Aturan `#hud[data-environment="surface"] .compass-marker`, `... #planet-labels`, `... #compass-target-label`, `... #nearest-chip` `{ display: none; }`. Aturan `html.touch-mode` tetap; jangan menambah radius pil. `@media (prefers-reduced-motion: reduce)` yang ada sudah memaksa durasi transisi 0,01 ms.

- [ ] Ubah `index.html` dan `styles.css` sesuai Interfaces.
- [ ] Ubah `js/hud.js`: tambah `let environment = 'orbit'`; `setEnvironment`; di `update` cabang permukaan dan orbit; guard `handleChipClick` agar tidak berjalan di permukaan. Pada `setEnvironment('surface')` paksa `nearestChip.hidden = true`, `targetLabel.hidden = true`, semua `labels` hidden, `labelsContainer` tetap ada.
- [ ] Ubah `js/ui.js`: simpan referensi `btnOrbit`, `pausePlanetsTitle`, `pauseSurfaceNote`; `showPause` menangani environment; `setEnvironment` tidak diperlukan di UI selain parameter `showPause`.
- [ ] Pastikan teks baru tanpa em dash, en dash, emoji, atau `innerHTML`.
- [ ] Jalankan `node --check js/hud.js js/ui.js` dan `npm run test:unit` (expected lulus; tidak ada test DOM unit).
- [ ] Commit: `feat: add surface HUD units and pause return-to-orbit control`

---

### Task 8: Orkestrasi main: pemicu otomatis, transisi, simpan, keluar

**Files:**
- Modify: `js/main.js`

**Interfaces:**
- Consumes: semua modul di atas; `EARTH`, `EARTH_APPROACH`, `SURFACE` dari `config.js`; `createSurfaceFlightState`, `stepSurfaceFlight`, `shouldEnterSurface`, `hasExitedTrigger`, `createOrbitReturnState` dari `flight.js`; `createSurface` dari `surface.js`; `createHud(...).setEnvironment`; `ui.showPause({ ..., environment })`.
- Produces: state `environment` (`'orbit' | 'surface'`), `transitioning`, `orbitReturn`, `surface`, `surfaceBlocked`, `surfaceHintShown`; aksi `onOrbit` di objek `actions`; fungsi `enterSurfaceMode()`, `exitSurfaceToOrbit()`, `applyEnvironment(next)`, `maybeLoadEarthDetail(position)`, `fadeScene(opaque, durationMs)`.

- [ ] Implementasikan di `js/main.js`:
  - `applyEnvironment(next)`: set `environment`; `world.setEnvironment(next)`; `planets.group.visible = next === 'orbit'`; jika ada `surface`, `surface.group.visible = next === 'surface'`; pindahkan `ship.object` ke `surface.group` (permukaan) atau `world.scene` (orbit) dengan `.add(...)`; `hud?.setEnvironment(next)`; `hud?.setTarget(next === 'orbit' ? targetId : null)`.
  - `saveSnapshot()`: jika `flight` kosong, state = `environment === 'surface' ? orbitReturn : flight`; jika state kosong kembalikan `null`; simpan `position: state.position`, `rotation: { x: state.pitch, y: state.yaw, z: 0 }`. Jadi selama di permukaan `gameState` selalu posisi orbit kembali.
  - `fadeScene(opaque, durationMs)`: pakai `#scene-fade`; jika `prefers-reduced-motion` atau `durationMs <= 0`, set `transitionDuration = '0ms'` dan toggle `is-opaque` lalu resolve seketika; selain itu set durasi inline `${durationMs}ms`, toggle `is-opaque`, resolve pada `transitionend` (`propertyName === 'opacity'`, target fade) dengan fallback timer `durationMs + 80`.
  - `maybeLoadEarthDetail(position)`: jika `environment !== 'orbit'` atau `earthDetailRequested` atau `surfaceDistance(position, EARTH) > EARTH_APPROACH.detailDistance` return; set `earthDetailRequested = true`; panggil `planets.loadEarthDetail({ timeoutMs: EARTH_APPROACH.detailTimeoutMs })` tanpa `await` dan tangkap rejection agar tidak ada unhandled rejection. Panggil di `beginPlay` saat environment orbit, dan di cabang aktif orbit tiap frame sebelum render.
  - `enterSurfaceMode()` async:
    1. Guard: jangan jalan jika `transitioning`, `environment !== 'orbit'`, atau `!flight`. Set `transitioning = true`; `controls.reset()`; `hud?.setBoosting(false)`; `syncPlayChrome()`.
    2. Hitung `const returnState = createOrbitReturnState(flight, EARTH)` di memori (belum diterapkan).
    3. `await fadeScene(true, 120)`.
    4. Coba buat `surface` jika belum ada: `try { surface = createSurface(world.scene); } catch { surface = null; }`. Jika gagal: `surfaceBlocked = true; transitioning = false; await fadeScene(false, 120); controls.reset(); syncPlayChrome(); ui.toast('Mode permukaan Bumi tidak dapat dimuat di perangkat ini.');` lalu return tanpa mengubah `flight`, `orbitReturn`, atau simpanan. (Pemicu dicegah sampai `hasExitedTrigger`; di cabang aktif reset `surfaceBlocked = false` saat `hasExitedTrigger(flight.position)`.)
    5. Sukses: `orbitReturn = returnState; flight = returnState; applyEnvironment('surface'); saveSnapshot();` lalu `flight = createSurfaceFlightState(surface.terrain)` (velocity nol), `targetId` tidak dihapus tetapi HUD tidak menampilkannya di permukaan, `ship.sync(flight)`, `ship.resetCamera()`, `controls.reset()`.
    6. Di balik tirai: `ship.updateChaseCamera(world.camera, flight, 0, { boosting: false, groundHeightAt: surface.terrain.heightAt })`; `hud.update({ flight, camera: world.camera, viewport: { width: canvas.clientWidth, height: canvas.clientHeight }, boosting: false })`; `world.render()`. Pastikan HUD sudah `data-environment="surface"` sebelum tirai dibuka.
    7. Tampilkan petunjuk permukaan sekali per sesi (`surfaceHintShown`) setelah tirai mulai membuka atau tepat setelah selesai: desktop `'Pesawat berada di atmosfer Bumi · Esc atau menu jeda untuk Kembali ke Orbit'`; sentuh `'Pesawat berada di atmosfer Bumi · menu jeda untuk Kembali ke Orbit'`. `ui.showHint(...)`.
    8. `await fadeScene(false, 300)`; `transitioning = false; controls.reset(); lastFrame = null; autosaveAcc = 0; syncPlayChrome();`. Jangan memanggil `controls.setEnabled(false)` agar pointer lock desktop tidak lepas; cabang frame aktif di-gate oleh `!transitioning`. Guard `handlePointerLockLost` dan `pauseGame` agar tidak jalan saat `transitioning`.
  - `syncPlayChrome()`: `touchControlsEl.hidden = !(controls?.isTouch() && playing && !blocked && !transitioning)`; `pauseButton.hidden = !(playing && !blocked && !transitioning)`.
  - Cabang frame aktif (`mode === 'playing' && !blocked && !transitioning && flight`):
    - Orbit: `flight = stepFlight(flight, input, dt, COLLISION_BODIES)`; `ship.sync(flight)`; sebelum/after HUD update panggil cek pemicu `if (shouldEnterSurface({ mode, blocked, environment, position: flight.position, failed: surfaceBlocked })) { enterSurfaceMode(); return; }`; reset `surfaceBlocked = false` bila `hasExitedTrigger(flight.position)`; panggil `maybeLoadEarthDetail(flight.position)`. Jangan render frame ini setelah memicu transisi (biarkan `enterSurfaceMode` yang mengatur).
    - Permukaan: `flight = stepSurfaceFlight(flight, input, dt, surface.terrain.heightAt)`; `ship.sync(flight)`; `ship.updateChaseCamera(world.camera, flight, dt, { boosting, groundHeightAt: surface.terrain.heightAt })`; `hud.update(...)`; audio `speedRatio: Math.min(speed / SURFACE.boostSpeed, 1)`; `surface.update(dt, world.camera)`; `world.render()`; autosave tetap memanggil `saveSnapshot()` (menulis `orbitReturn`).
    - Orbit tetap memanggil `planets.update(dt)` dan `world.render()`.
  - Cabang non-aktif (`transitioning` atau paused/blocked): tetap render environment aktif; jika permukaan panggil `surface?.update(dt, world.camera)`; jangan memproses input.
  - `pauseGame()`: pakai `ui.showPause({ rows: environment === 'orbit' ? buildPlanetRows(flight.position) : [], targetId: environment === 'orbit' ? targetId : null, settings, environment })`. `saveSnapshot()` tetap dipanggil. Guard `environment === 'surface' && !surface` tidak mungkin terjadi.
  - `exitSurfaceToOrbit()` (dipanggil dari aksi `onOrbit`): hanya jika `mode === 'paused' && environment === 'surface' && orbitReturn && !blocked`. Set `flight = { ...orbitReturn, velocity: { x: 0, y: 0, z: 0 } }`; `orbitReturn = null`; `applyEnvironment('orbit')`; `ui.hidePause()`; `mode = 'playing'`; `blocked = false`; `controls.reset(); controls.setEnabled(true);` `ship.sync(flight); ship.resetCamera();` `hud.setEnvironment('orbit'); hud.setTarget(targetId);` `syncPlayChrome()`; `lastFrame = null; autosaveAcc = 0; saveSnapshot();`. Karena 360 > 260 tidak ada masuk beruntun; pemain berbelok dan mendekat untuk masuk lagi. Posisi orbit kembali simpan yaw/pitch asli; di test dipakai yaw `Math.PI` agar menghadap Bumi.
  - `restartRun()`: jika `environment === 'surface' && surface`: `flight = createSurfaceFlightState(surface.terrain)`; `targetId = null; ui.setTarget(null);` `saveSnapshot()` (menulis orbitReturn), `ui.hidePause()`, `beginPlay(flight)` (tanpa mengubah environment). Orbit tetap seperti lama.
  - `enterStart()`: jika `environment === 'surface'`: `saveSnapshot()` dulu (writes orbitReturn), lalu `applyEnvironment('orbit')`, `orbitReturn = null`, `surface = null`? Jangan buang `surface` agar tidak membangun ulang; cukup `applyEnvironment('orbit')` dan set `orbitReturn = null`. Lanjut alur lama: `flight = createFlightState()`, `hud.setEnvironment('orbit')`, `ui.setTarget(null)`, dsb. (urutan panggilan `applyEnvironment` sebelum `flight` diganti). `beginPlay` tetap memanggil `hud.setEnvironment(environment)` (orbit pada startNew/continue) dan `hud.setTarget(environment === 'orbit' ? targetId : null)`.
  - `continueGame()` selalu mulai di orbit (`environment = 'orbit'`), jadi muat ulang di permukaan kembali ke orbit posisi orbit kembali. Pastikan `enterStart` juga mereset `transitioning = false`, `surfaceBlocked = false`; `surfaceHintShown` tidak direset dalam sesi.
  - `openInfoFromPlay` guard `environment !== 'orbit'` return. Aksi `onOrbit: () => exitSurfaceToOrbit()`.
  - `onGlobalKeyDown`: tidak berubah (Escape menutup overlay lalu pause/resume); selama `transitioning` jangan pause.
  - `createHud` diberi `onOpenInfo: openInfoFromPlay`, `projectPlanet: planets.projectPlanet` seperti lama; `hud.setEnvironment('orbit')` saat boot.
- [ ] Jalankan `node --check js/main.js` lalu `npm run test:unit` (expected lulus). Smoke test manual di browser: mulai baru, dekatkan pesawat ke Bumi (tahan W dengan yaw ke arah Bumi atau pakai simpanan dekat Bumi), lihat transisi ke permukaan, Esc, Kembali ke Orbit.
- [ ] Commit: `feat: auto-enter earth surface mode with fade, save-safe orbit return, and exit`

---

### Task 9: E2E baru `tests/e2e/earth.test.js`

**Files:**
- Create: `tests/e2e/earth.test.js`

**Interfaces:**
- Consumes: `startServer`, `launchBrowser`, `openPage`, `waitForStart` dari `helpers.js`; `WORLD`, `PLANETS`, `EARTH`, `SURFACE`, `EARTH_APPROACH` dari `config.js` (untuk koordinat dan nilai harapan).
- Produces: 11 test yang lulus berurutan (`node --test --test-concurrency=1 tests/e2e/earth.test.js`).

Pola bersama: `before` membuat server + browser; helper `openEarthPage` menerima `initScripts` untuk menanam `gameState` valid (misal `seedSaved(position, yaw, pitch)` dengan `lastSaved: new Date().toISOString()`); `waitForStart(page)`; klik `#btn-primary` (tombol berbunyi `Lanjutkan Petualangan` saat ada simpanan); `waitSurface(page)` menunggu `#hud[data-environment="surface"]` dan transisi selesai (`getComputedStyle(#scene-fade).opacity < 0.05`); `waitOrbit(page)`. Koordinat simpanan dekat Bumi contoh: `x: 6000, y: -800, z: 5000 + 150 + 180 = 5330`, `yaw: Math.PI`, `pitch: 0` (jarak permukaan 180, menghadap Bumi). Posisi orbit kembali yang diharapkan dari simpanan ini: `z = 5000 + 150 + 360 = 5510`, `x=6000, y=-800`, `yaw=Math.PI`, `pitch=0` (toleransi 0,05). Untuk simpanan di 360 unit: `z = 5510`.

- [ ] Test 1 `spawn awal tetap di orbit, detail Bumi dimuat, tanpa tombol masuk`: buka tanpa simpanan, mulai (`#btn-primary`), tunggu HUD, tunggu `html[data-earth-detail="ready"]` (timeout 15000), tunggu 600 ms, assert `#hud[data-environment="orbit"]`; assert tidak ada tombol masuk: `page.locator('button', { hasText: /masuk|atmosfer|permukaan/i }).count() === 0` dan `#btn-orbit` tidak ada di HUD; `#scene-fade` opacity 0; tidak ada console/page error.
- [ ] Test 2 `simpanan dekat Bumi langsung masuk permukaan otomatis`: seed posisi 180 unit dengan yaw `Math.PI`; buka, tunggu start, klik primary (Lanjutkan), tunggu surface. Assert `#coord-unit` text `m`, `#speed-value` cocok `/km\/j$/`, `#hud[data-environment="surface"]`, semua `.compass-marker` tidak terlihat (`isVisible() === false` atau `getComputedStyle display === 'none'`), `#planet-labels .planet-label` tersembunyi, `#compass-target-label` tersembunyi, `#nearest-chip` tersembunyi, `#reticle` terlihat, `#pause-button` terlihat. Catat koordinat awal, tahan `KeyW` 900 ms lalu lepas, assert kecepatan > 0 dan salah satu koordinat berubah. Assert `#scene-fade` opacity < 0.05 dan screenshot kanvas > 25.000 byte (bukan frame kosong). Assert `errors` dan `pageErrors` kosong. Assert `gameState` di localStorage sudah posisi orbit kembali (bukan koordinat lokal): `position.z ≈ 5510`, `x = 6000`, `y = -800`, `rotation.y ≈ Math.PI`. Assert atribut `data-ship-models="3"`.
- [ ] Test 3 `jeda permukaan, Kembali ke Orbit, HUD dan gameState`: lanjutkan dari Test 2 atau buka halaman baru seed 180 unit; masuk surface; klik `#pause-button`; tunggu `#pause-menu:not([hidden])`; assert `#btn-orbit` terlihat dengan teks `Kembali ke Orbit`, `#pause-surface-note` terlihat, `#planet-list` tersembunyi dan kosong (`childElementCount === 0`), `#pause-planets-title` tersembunyi. Klik `#btn-orbit`; tunggu pause hidden dan `#hud[data-environment="orbit"]`. Assert `#coord-unit` text `km`, speed cocok `/km\/s$/`, chip planet terdekat terlihat (jarak 360 di bawah 2500), `gameState` posisi orbit kembali (`z ≈ 5510`, `x=6000`, `y=-800`, `rotation.y ≈ Math.PI`), bukan koordinat lokal. Tidak ada error.
- [ ] Test 4 `tidak masuk berulang, mendekat lagi memicu masuk lagi`: mulai dari orbit kembali di 360 unit dengan yaw `Math.PI` (bisa lanjut dari langkah Test 3 atau halaman baru seed `z=5510`, `yaw=Math.PI`; jarak permukaan 360 > 260 sehingga mulai di orbit). Tunggu HUD orbit, tunggu 800 ms, assert masih orbit dan tidak ada transisi. Tahan `KeyW` sampai `#hud[data-environment="surface"]` muncul (timeout 8000), segera lepas `KeyW`; assert masuk surface dan `gameState` kembali di posisi orbit kembali (jarak permukaan 360 pada arah radial yang sama).
- [ ] Test 5 `Mulai Ulang Posisi di permukaan`: masuk surface dari seed 180 unit; baca koordinat permukaan; terbangkan dengan `KeyW` 700 ms; pause; klik `#btn-restart`; tunggu `#confirm-dialog:not([hidden])`; klik `#confirm-ok`; tunggu pause hidden; assert HUD tetap `surface`, koordinat X ≈ `140`, Z ≈ `1500` (format `m`, parse dengan membuang titik ribuan), berbeda dari posisi sebelum restart, dan `gameState` tetap posisi orbit kembali `(6000,-800,5510)` bukan koordinat lokal. Tunggu 500 ms tetap surface.
- [ ] Test 6 `Kembali ke Menu dari permukaan lalu Lanjutkan tetap di orbit`: masuk surface; pause; klik `#btn-menu`; tunggu konfirmasi; klik `#confirm-ok`; tunggu `#start-screen:not([hidden])` dan `#btn-primary` teks `Lanjutkan Petualangan`; `gameState` berisi posisi orbit kembali; klik `#btn-primary`; tunggu HUD; assert `#hud[data-environment="orbit"]`; tunggu 700 ms tetap orbit (tidak masuk lagi); koordinat orbit kembali.
- [ ] Test 7 `muat ulang saat di permukaan kembali ke orbit`: masuk surface; `await page.reload({ waitUntil: 'load' })`; tunggu start; klik primary; tunggu HUD; assert orbit, koordinat ≈ orbit kembali, tunggu 700 ms tetap orbit, `#coord-unit` text `km`.
- [ ] Test 8 `pemicu tidak jalan saat jeda atau panel info terbuka`: seed posisi 180 unit yaw `Math.PI`; buka halaman; sesudah `waitForStart`, jalankan satu evaluasi sinkron: klik `#btn-primary` lalu langsung `window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', bubbles: true }))` sebelum frame rAF berikutnya; tunggu `#pause-menu:not([hidden])`; tunggu 500 ms; assert `#hud[data-environment="orbit"]` (belum masuk) dan `gameState` belum berubah ke posisi orbit kembali (atau belum ada perubahan posisi). Di menu jeda, klik tombol Info Bumi `#planet-list .btn-info[data-planet="earth"]`; tunggu `#info-panel:not([hidden])`; tunggu 400 ms; assert masih orbit. Tutup info dengan `#info-close`; masih pause dan orbit. Klik `#btn-resume`; tunggu `#hud[data-environment="surface"]` (pemicu jalan di frame aktif berikutnya). Tidak ada error.
- [ ] Test 9 `mobile 844x390 dan 740x360`: loop dua viewport dengan konteks `{ isMobile: true, hasTouch: true, deviceScaleFactor: 2 }`; seed 180 unit; buka, tunggu start (tombol mulai terlihat), ketuk `#btn-primary`; tunggu surface; cek `document.documentElement.scrollWidth <= window.innerWidth + 1`; cek kotak `#coord-panel`, `#speed-panel`, `#compass`, `#pause-button` semuanya di dalam viewport dengan `getBoundingClientRect` (left ≥ 0, right ≤ innerWidth, top ≥ 0, bottom ≤ innerHeight) dan tidak saling menumpuk untuk panel HUD utama; `#btn-orbit` tidak terlihat di HUD permukaan; `#btn-enter`/tombol masuk tidak ada; ketuk `#pause-button`; tunggu pause; assert `#btn-orbit` terlihat dan berada di dalam panel/scrollable, `#pause-surface-note` terlihat; ketuk `#btn-orbit`; tunggu pause hidden dan `#hud[data-environment="orbit"]`. Simpan screenshot `artifacts/earth-mobile-844x390-surface.png` dan `earth-mobile-740x360-surface.png` sebelum pause. Tidak ada error.
- [ ] Test 10 `OBJ rusak memakai fallback tanpa error konsol`: buka halaman dengan route `**/assets/ships/omen.obj` handler `route.fulfill({ status: 200, contentType: 'text/plain', body: 'bukan objek' })`; tunggu start; tunggu `html[data-ship-models="2"]`; assert `consoleErrors` kosong dan `pageErrors` kosong; klik primary; tunggu HUD orbit; pilih `ship_01` lewat picker pause atau langsung pastikan permainan berjalan (canvas screenshot > 20.000 byte). Tidak ada error.
- [ ] Test 11 `boot tetap selesai saat aset pesawat lambat`: route `**/assets/ships/omen.obj` handler menahan Promise sampai gate yang dilepas timer 12 detik (seperti test batas waktu loading di `failures.test.js`), `await page.goto(server.url, { waitUntil: 'commit' })`; ukur waktu sampai `#start-screen:not([hidden])`; assert ≤ 11.500 ms dan route belum dilepas; assert `html[data-ship-models="2"]` atau `"0"` bila aset lain juga lambat; `pageErrors` kosong; klik primary, HUD tampil; cleanup melepas gate dan menutup context.
- [ ] Jalankan `node --test --test-concurrency=1 tests/e2e/earth.test.js`; perbaiki implementasi sampai semua 11 lulus; catat durasi.
- [ ] Commit: `test: cover automatic earth surface mode and ship fallbacks end to end`

---

### Task 10: Regresi penuh, click-through visual, docs, delivery gate, push

**Files:**
- Modify: `README.md`, `CREDITS.md` (bila belum final)
- Modify: `/tmp/opencode/final-evidence.mjs` (skrip bukti, tidak di-commit)
- Modify: `docs/superpowers/specs/2026-12-24-jelajah-antariksa-design.md` (tambah satu catatan di awal bahwa bagian pesawat prosedural dan non-tujuan pendaratan digantikan spec 2026-12-25)
- Create (artifacts, tidak di-commit): screenshot baru di `artifacts/final/`, `artifacts/final/click-through.log`, `/tmp/opencode/final5-evidence.txt`

- [ ] Perbarui `README.md`: sebut pesawat Quaternius CC0 dan mode permukaan Bumi; kebutuhan jaringan tambah addon `three/addons/` (jika gagal, pesawat prosedural cadangan dipakai); kontrol sama, tambah penjelasan masuk permukaan otomatis saat dekat Bumi (tanpa tombol), HUD permukaan km/j dan m, menu jeda `Kembali ke Orbit`, petunjuk muncul sekali; simpan otomatis di permukaan tetap menyimpan posisi orbit kembali; muat ulang di permukaan kembali ke orbit; daftar test menyebut test terrain, permukaan, dan E2E Bumi; aset menyebut Quaternius, tekstur Bumi detail, dan lanskap prosedural orisinal yang bukan lokasi geografis nyata; batasan tambah tidak ada pendaratan/berjalan kaki, mode permukaan hanya Bumi, posisi permukaan tidak disimpan. Tanpa em dash atau en dash.
- [ ] Perbarui `/tmp/opencode/final-evidence.mjs`: tambah alur desktop (ketiga pesawat di layar mulai dan sedang bermain, detail Bumi `data-earth-detail="ready"`, pendekatan otomatis hingga permukaan, screenshot surface desktop, pause permukaan, Kembali ke Orbit), mobile 844x390 dan 740x360 (masuk otomatis, HUD tanpa overflow, pause, Kembali ke Orbit), dan kegagalan yang sudah ada. Tulis screenshot ke `artifacts/final/` dengan nama baru (misal `desktop-1280-surface.png`, `desktop-1280-surface-pause.png`, `desktop-1280-earth-detail.png`, `mobile-844-surface.png`, `mobile-740-surface.png`, `desktop-1280-ship-01.png` dst.) dan log ke `artifacts/final/click-through.log`.
- [ ] Jalankan seluruh unit: `npm run test:unit`; catat jumlah lulus/gagal.
- [ ] Jalankan seluruh E2E berurutan: `npm run test:e2e`; catat jumlah lulus, gagal, dan durasi total (`duration_ms`). Semua test lama (26) dan 11 test baru harus lulus.
- [ ] Jalankan skrip click-through `node /tmp/opencode/final-evidence.mjs` dan periksa screenshot secara visual (baca gambar): ukuran pesawat kira-kira seperempat sampai sepertiga bagian tengah layar dan tidak menutupi reticle; relief dan awan Bumi terlihat; lanskap permukaan memperlihatkan gunung, lembah, laut, langit biru, kabut, awan; HUD tidak bertumpuk di desktop dan mobile; menu jeda permukaan rapi. Setel `EARTH_BUMP_SCALE`, warna terrain, awan, atau kamera bila perlu lalu ulangi test yang terdampak.
- [ ] Delivery gate antislop (catat hasil di `/tmp/opencode/final5-evidence.txt`):
  ```bash
  grep -nP "[\x{2013}\x{2014}]" index.html styles.css js/*.js README.md CREDITS.md ; echo "dash_exit=$?"
  grep -n "innerHTML\|backdrop-filter\|box-shadow" index.html styles.css js/*.js ; echo "forbidden_exit=$?"
  grep -n "linear-gradient\|radial-gradient" styles.css ; echo "gradient_exit=$?"
  grep -n "btn-enter\|Masuk Atmosfer\|Masuk Permukaan" index.html js/*.js ; echo "entry_button_exit=$?"
  grep -n "textarea\|<input" index.html | head
  ```
  Expected: `dash_exit=1`, `forbidden_exit=1`, `gradient_exit=1`, `entry_button_exit=1` (tidak ada temuan). Periksa fokus `#btn-orbit` memakai aturan `:focus-visible` 2px solid `#E8B15C` yang sudah ada; kontras catatan `.panel-note` (`#93A0B4` di atas `#070B14` jauh di atas AA) dan tombol memakai `.btn`/`.btn-primary` yang sudah ada. Tidak ada emoji di teks baru. Blok gate hanya boleh PASS; jika ada FAIL, perbaiki lalu ulangi test terkait.
- [ ] Commit docs: `docs: document earth surface mode, ship assets, and new credits` (gabungkan dengan perubahan README/CREDITS dan catatan spec lama).
- [ ] Cek `git status` bersih (artifacts dan `.superpowers` tetap diabaikan), lalu `git push origin main`. Jangan force-push atau reset. Catat hash commit terakhir dan hasil push.

---

## Self-Review Checklist

- [ ] Cakupan spec: §4 aset pesawat (Task 1, 4), §4.4 kamera (Task 1, 4), §5 Bumi orbit (Task 1, 5), §6.1 masuk otomatis/keluar/simpan (Task 3, 7, 8), §6.2 lanskap (Task 2, 6), §6.3 pesawat dan kamera permukaan (Task 3, 4, 6, 8), §6.4 HUD/kontrol/kegagalan (Task 3, 7, 8), §7 arsitektur berkas (semua task), §8 aksesibilitas/antislop (Task 7, 10), §9 verifikasi (Task 9, 10).
- [ ] Nama dan tipe konsisten: `EARTH` diekspor dari config; `shouldEnterSurface` menerima `{ mode, blocked, environment, position, failed }`; `createSurfaceFlightState(terrain)`; `createSurface(scene)` mengembalikan `{ group, terrain, update }`; `loadEarthDetail({ timeoutMs })`; `loadModels({ onProgress, timeoutMs })`; `showPause({ rows, targetId, settings, environment })`; aksi `onOrbit`; atribut observabilitas `data-ship-models`, `data-earth-detail`, `data-environment`.
- [ ] Tidak ada test yang mengklaim perilaku yang tidak diimplementasikan; toast kegagalan permukaan dan fallback ditangani di kode, cakupan otomatisnya adalah unit `shouldEnterSurface` dengan `failed: true` dan toast string diperiksa saat review manual.
