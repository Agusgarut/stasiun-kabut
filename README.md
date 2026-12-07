# Stasiun Kabut: Kereta Terakhir

[![make.fun · best-point-and-click-game-20261206-2000](https://make.fun/badge/best-point-and-click-game-20261206-2000.svg)](https://make.fun/bounty/best-point-and-click-game-20261206-2000?utm_source=github&utm_medium=readme&utm_campaign=best-point-and-click-game-20261206-2000)
[![rank](https://make.fun/badge/best-point-and-click-game-20261206-2000/Agusgarut/stasiun-kabut/rank.svg)](https://make.fun/bounty/best-point-and-click-game-20261206-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-point-and-click-game-20261206-2000)
[![reward](https://make.fun/badge/best-point-and-click-game-20261206-2000/Agusgarut/stasiun-kabut/reward.svg)](https://make.fun/bounty/best-point-and-click-game-20261206-2000?utm_source=github&utm_medium=readme&utm_campaign=best-point-and-click-game-20261206-2000)

Game point-and-click untuk bounty [best-point-and-click-game-20261206-2000](https://make.fun/bounty/best-point-and-click-game-20261206-2000).

## Cerita

Stasiun Halimun, stasiun kecil di pegunungan Priangan. Kabut tebal, jam dinding
berhenti pukul 23:45, loket tiket terkunci, dan kereta terakhir berangkat pukul
00:00. Kau adalah **Penumpang Terakhir**. Nyalakan lampu sinyal hijau, lalu
naik kereta terakhir sebelum tengah malam.

## Cara Bermain

Buka `game/index.html` di browser desktop (Chrome). Tanpa build, tanpa
internet — semua visual digambar dengan kode (canvas 2D) dan semua suara
prosedural (Web Audio API).

- **Klik** hotspot yang bercahaya untuk berinteraksi; arahkan kursor untuk
  melihat namanya.
- **Bicara** dengan Ratna, penumpang berselendang di dekat jendela.
- **Inventaris** (strip bawah): klik item untuk memilih, lalu klik hotspot
  untuk memakai. Klik kanan item untuk memeriksa deskripsinya. Dukung juga
  drag item ke hotspot.
- **Jurnal (📖 Catatan)**: petunjuk otomatis tercatat saat ditemukan.
- **Petunjuk (💡)**: petunjuk bertingkat tentang langkah berikutnya.
- **Bahasa**: tombol EN/ID mengganti semua teks UI dan dialog.
- **Suara**: tombol 🔊/🔇 menyalakan/mematikan efek suara.

## Alur Teka-teki

1. Bicara dengan Ratna, lalu periksa **bangku kayu** — temukan sepotong tiket:
   "Peron 4, Kursi 7, Gerbong 2".
2. Buka **koper kulit tua** dengan kombinasi **4-7-2** — dapatkan Kunci Sinyal
   dan sebuah surat.
3. Ke **Ruang Kepala Stasiun**: baca **mesin telegraf** ("TIGA · SATU · DUA")
   dan periksa **laci meja** untuk catatan tuas.
4. Ke **peron**: buka **kotak tuas** dengan Kunci Sinyal, lalu atur tuas —
   tuas 1 **ATAS**, tuas 2 **BAWAH**, tuas 3 **TENGAH**.
5. Lampu sinyal menyala **hijau**, kereta terakhir tiba. Naiklah!

Ada juga hotspot tersembunyi: papan lantai longgar di ruang tunggu dan laci
meja di ruang kepala stasiun.

## Screenshot

- `screenshots/01-cover.jpg` — Ruang Tunggu, Ratna, dan dialog pembuka
- `screenshots/02-office.jpg` — Ruang Kepala Stasiun, mesin telegraf
- `screenshots/03-platform.jpg` — Peron, tiga tuas sinyal, lampu merah
- `screenshots/04-finale.jpg` — Lampu hijau, kereta terakhir tiba

## Teknologi

Vanilla HTML/CSS/JS, canvas 2D, Web Audio API. Nol dependensi, nol network
request. `main.ts` di root menyalin `game/` dan `screenshots/` ke direktori
output dan menulis `dossier.json` lewat `vendor/makefun-game.ts`.

Jalankan lokal: `python3 -m http.server` dari root repo, lalu buka
`http://localhost:8000/game/index.html`. Parameter `?shot=cover|office|platform|finale`
melompat langsung ke state untuk screenshot.
