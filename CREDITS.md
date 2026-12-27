# Kredit dan Atribusi Jelajah Antariksa

Semua aset dan data di proyek ini berasal dari sumber terbuka berikut. Halaman ini mencantumkan atribusi yang diwajibkan lisensi serta tautan sumber untuk verifikasi.

## Tekstur

- **Sumber:** [Solar System Scope: Textures](https://www.solarsystemscope.com/textures/)
- **Penulis:** Solar System Scope
- **Lisensi:** [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)
- **Perubahan:** Diperkecil ke 1024×512 (cincin 1024×63) dan dikompresi ulang ke JPEG kualitas 82. Cincin Saturnus dipertahankan sebagai PNG dengan kanal alfa.

| File lokal | File Commons | Halaman Commons | Sumber langsung |
|---|---|---|---|
| `sun.jpg` | Solarsystemscope_texture_2k_sun.jpg | https://commons.wikimedia.org/wiki/File:Solarsystemscope_texture_2k_sun.jpg | https://upload.wikimedia.org/wikipedia/commons/c/cb/Solarsystemscope_texture_2k_sun.jpg |
| `mercury.jpg` | Solarsystemscope_texture_2k_mercury.jpg | https://commons.wikimedia.org/wiki/File:Solarsystemscope_texture_2k_mercury.jpg | https://upload.wikimedia.org/wikipedia/commons/9/92/Solarsystemscope_texture_2k_mercury.jpg |
| `venus.jpg` | Solarsystemscope_texture_2k_venus_atmosphere.jpg | https://commons.wikimedia.org/wiki/File:Solarsystemscope_texture_2k_venus_atmosphere.jpg | https://upload.wikimedia.org/wikipedia/commons/6/63/Solarsystemscope_texture_2k_venus_atmosphere.jpg |
| `earth.jpg` | Solarsystemscope_texture_2k_earth_daymap.jpg | https://commons.wikimedia.org/wiki/File:Solarsystemscope_texture_2k_earth_daymap.jpg | https://upload.wikimedia.org/wikipedia/commons/c/c3/Solarsystemscope_texture_2k_earth_daymap.jpg |
| `mars.jpg` | Solarsystemscope_texture_2k_mars.jpg | https://commons.wikimedia.org/wiki/File:Solarsystemscope_texture_2k_mars.jpg | https://upload.wikimedia.org/wikipedia/commons/4/46/Solarsystemscope_texture_2k_mars.jpg |
| `jupiter.jpg` | Solarsystemscope_texture_2k_jupiter.jpg | https://commons.wikimedia.org/wiki/File:Solarsystemscope_texture_2k_jupiter.jpg | https://upload.wikimedia.org/wikipedia/commons/b/be/Solarsystemscope_texture_2k_jupiter.jpg |
| `saturn.jpg` | Solarsystemscope_texture_2k_saturn.jpg | https://commons.wikimedia.org/wiki/File:Solarsystemscope_texture_2k_saturn.jpg | https://upload.wikimedia.org/wikipedia/commons/e/ea/Solarsystemscope_texture_2k_saturn.jpg |
| `saturn-ring.png` | Solarsystemscope_texture_2k_saturn_ring_alpha.png | https://commons.wikimedia.org/wiki/File:Solarsystemscope_texture_2k_saturn_ring_alpha.png | https://upload.wikimedia.org/wikipedia/commons/7/7d/Solarsystemscope_texture_2k_saturn_ring_alpha.png |
| `uranus.jpg` | Solarsystemscope_texture_2k_uranus.jpg | https://commons.wikimedia.org/wiki/File:Solarsystemscope_texture_2k_uranus.jpg | https://upload.wikimedia.org/wikipedia/commons/9/95/Solarsystemscope_texture_2k_uranus.jpg |
| `neptune.jpg` | Solarsystemscope_texture_2k_neptune.jpg | https://commons.wikimedia.org/wiki/File:Solarsystemscope_texture_2k_neptune.jpg | https://upload.wikimedia.org/wikipedia/commons/1/1e/Solarsystemscope_texture_2k_neptune.jpg |

### Detail Bumi

| File lokal | Ukuran | Sumber | Lisensi | Perubahan |
|---|---|---|---|---|
| `earth_day_4k.jpg` | 4096x2048 | Solar System Scope `8k_earth_daymap.jpg` | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | Diperkecil dan dikompresi ulang ke JPEG kualitas 82 |
| `earth_topo_2k.jpg` | 2048x1024 | NASA Blue Marble Topography and Bathymetry, `gebco_08_rev_elev_5400x2700.jpg` | Domain publik NASA | Grayscale, diperkecil, JPEG kualitas 82 |
| `earth_clouds_2k.jpg` | 2048x1024 | Solar System Scope `8k_earth_clouds.jpg` | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | Grayscale sebagai peta alpha, diperkecil, JPEG kualitas 80 |

Sumber tekstur detail Bumi: [Solar System Scope: Textures](https://www.solarsystemscope.com/textures/) dan [NASA Blue Marble](https://earthobservatory.nasa.gov/features/BlueMarble). `earth.jpg` lama tetap dipakai saat boot dan sebagai fallback bila tekstur detail gagal dimuat. Tiga tekstur detail dimuat malas saat pesawat mendekati Bumi di orbit.

## Pesawat

- **Sumber:** [Quaternius: Ultimate Spaceships Pack](https://quaternius.com/packs/ultimatespaceships.html) dan unggahan OpenGameArt [Low Poly Spaceships Pack](https://opengameart.org/content/lowpoly-spaceships-pack)
- **Penulis:** Quaternius
- **Lisensi:** CC0 1.0 Universal (domain publik)
- **Paket:** Ultimate Spaceships Pack (Mei 2021)
- **Berkas:** `omen.obj`, `omen.jpg`, `challenger.obj`, `challenger.jpg`, `striker.obj`, `striker.jpg` di `assets/ships/`.
- **Perubahan:** tekstur diperkecil dari 2048 ke 1024 piksel dan dikompresi ulang ke JPEG kualitas 82. Geometri OBJ tidak diubah. Skala dan titik pusat disetel di mesin agar hidung menghadap sumbu +Z dan pusat benda berada di pusat kotak pembatas.

## Karya prosedural dalam proyek

- Lanskap permukaan Bumi (terrain, gradien langit, tekstur awan prosedural, dan kabut) dibuat secara prosedural di dalam proyek (`js/terrain.js` dan `js/surface.js`). Bentang alam ini orisinal, bukan lokasi geografis nyata, dan bukan aset pihak ketiga.
- Pesawat prosedural cadangan dibangun di dalam proyek dari geometri Three.js dan dipakai bila addon OBJLoader atau berkas OBJ Quaternius gagal dimuat.

## Data planet

- **Sumber:** [NASA NSSDC Planetary Fact Sheet (Metric)](https://nssdc.gsfc.nasa.gov/planetary/factsheet/)
- **Penulis:** Dr. David R. Williams, NASA Goddard Space Flight Center
- **Diperbarui:** 13 November 2026
- **Kolom yang dipakai:** Diameter, Distance from Sun (10^6 km), Length of Day, Orbital Period.
- **Konversi:** `Panjang hari` memakai kolom NASA **Length of Day** (hari surya); `Panjang tahun` memakai **Orbital Period**. Nilai hari Bumi dihitung dari jam ÷ 24, satu angka desimal dengan koma desimal Indonesia. Tahun Bumi dihitung dari hari ÷ 365,25, satu angka desimal. Satuan ribuan memakai titik dan desimal memakai koma sesuai kaidah Indonesia.

| Planet | Diameter (NASA, km) | Diameter | Jarak dari Matahari (NASA, 10^6 km) | Jarak dari Matahari | Length of Day (NASA, jam) | Panjang hari | Orbital Period (NASA, hari) | Panjang tahun |
|---|---|---|---|---|---|---|---|---|
| Merkurius | 4879 | 4.879 km | 57.9 | 57,9 juta km | 4222.6 | 4.222,6 jam (175,9 hari Bumi) | 88.0 | 88,0 hari Bumi |
| Venus | 12,104 | 12.104 km | 108.2 | 108,2 juta km | 2802.0 | 2.802,0 jam (116,8 hari Bumi) | 224.7 | 224,7 hari Bumi |
| Bumi | 12,756 | 12.756 km | 149.6 | 149,6 juta km | 24.0 | 24,0 jam | 365.2 | 365,2 hari Bumi |
| Mars | 6792 | 6.792 km | 228.0 | 228,0 juta km | 24.7 | 24,7 jam | 687.0 | 687,0 hari Bumi |
| Jupiter | 142,984 | 142.984 km | 778.5 | 778,5 juta km | 9.9 | 9,9 jam | 4331 | 4.331 hari Bumi (11,9 tahun Bumi) |
| Saturnus | 120,536 | 120.536 km | 1432.0 | 1.432,0 juta km | 10.7 | 10,7 jam | 10,747 | 10.747 hari Bumi (29,4 tahun Bumi) |
| Uranus | 51,118 | 51.118 km | 2867.0 | 2.867,0 juta km | 17.2 | 17,2 jam | 30,589 | 30.589 hari Bumi (83,8 tahun Bumi) |
| Neptunus | 49,528 | 49.528 km | 4515.0 | 4.515,0 juta km | 16.1 | 16,1 jam | 59,800 | 59.800 hari Bumi (163,7 tahun Bumi) |

## Deskripsi

Deskripsi planet di bagian info adalah ringkasan bebas dalam bahasa Indonesia dari materi ringkasan NASA Solar System Exploration berikut:

- Merkurius: https://science.nasa.gov/mercury/
- Venus: https://science.nasa.gov/venus/
- Bumi: https://science.nasa.gov/solar-system/planets/earth/
- Mars: https://science.nasa.gov/mars/
- Jupiter: https://science.nasa.gov/jupiter/
- Saturnus: https://science.nasa.gov/saturn/
- Uranus: https://science.nasa.gov/uranus/
- Neptunus: https://science.nasa.gov/neptune/

## Font dan mesin

- **Font:** Barlow dan IBM Plex Mono melalui Google Fonts (SIL Open Font License 1.1).
- **Mesin 3D:** Three.js 0.188.0 (lisensi MIT), dimuat melalui jsDelivr (`https://cdn.jsdelivr.net/npm/three@0.188.0/build/three.module.js`).
