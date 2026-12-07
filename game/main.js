/* ============================================================================
   STASIUN KABUT: KERETA TERAKHIR — game point-and-click
   Stasiun Halimun, pegunungan Priangan. Kereta terakhir berangkat 00:00.
   Nyalakan lampu sinyal hijau, lalu naik kereta terakhir sebelum tengah malam.
   Visual v3.2: backdrop + sprite ilustrasi lukisan gaya Seventh Tide (file
   lokal di game/assets + font di game/assets/fonts — offline, tanpa network).
   Elemen interaktif + teks + animasi tetap digambar kode di atas backdrop.
   Suara prosedural Web Audio.
   ========================================================================== */
'use strict';

const W = 1280, H = 720;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

/* ---------------- Util ---------------- */
const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rand = (a, b) => a + Math.random() * (b - a);
function rr(x, y, w, h, r) { // rounded rect path
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function ell(x, y, rx, ry) { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); }
function line(x1, y1, x2, y2) { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); }

/* ---------------- Flat vector — palet senja pelabuhan (ref: The Lantern Wharf) ----
   Warna disampling dari gambar referensi (terverifikasi, file
   LANTERN-WHARF-REFERENCE.md): langit navy #101E27 → #19344F, pita senja
   oranye-peach #B88A68/#BB8F6A, amber kunci #F7C36F (titik paling terang),
   lantai batu abu-biru #53524D/#2C3437, panel UI navy #141E2A. Ambient dingin,
   hangat hanya di sumber cahaya. Dinding campuran bata cokelat + batu biru-abu.
   Gradien hanya untuk langit & kaca jendela. */
const PAL = {
  sky: '#101E27', horizon: '#19344F', fogFlat: '#223E56',
  brick0: '#4B3831', brick1: '#424D4F', brick2: '#555553', mortar: '#241a14',
  wood: '#2b1d12', woodLine: '#14100a',
  panel: '#141E2A', panelLine: '#2a3550',
  gold: '#F7C36F', ink: '#0b1220', cream: '#f2e8d5',
};

/* ---------------- Aset ilustrasi lukisan (v3.2) ----------------
   Backdrop scene + sprite Ratna/kereta/syal adalah ilustrasi bergaya
   Seventh Tide (file lokal di game/assets, offline, tanpa network).
   Sprite disimpan sebagai PNG ber-alpha (latar hijau dihapus saat persiapan
   aset). Kalau sebuah gambar gagal dimuat, scene tetap jalan dengan isi
   gelap + objek kode di atasnya (tidak pernah blank total). */
const ASSETS = {
  bg: { waiting: 'assets/bg-waiting.jpg', office: 'assets/bg-office.jpg', platform: 'assets/bg-platform.jpg' },
  ratna: 'assets/ratna.png', scarf: 'assets/scarf.png', train: 'assets/train.png',
};
const IMG = { bg: {}, ratna: null, scarf: null, train: null };
function loadImage(src) {
  return new Promise(res => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = () => res(null);
    im.src = src;
  });
}
const assetsReady = (async () => {
  const [bw, bo, bp, rb, sc, tr] = await Promise.all([
    loadImage(ASSETS.bg.waiting), loadImage(ASSETS.bg.office), loadImage(ASSETS.bg.platform),
    loadImage(ASSETS.ratna), loadImage(ASSETS.scarf), loadImage(ASSETS.train),
  ]);
  if (bw) IMG.bg.waiting = bw;
  if (bo) IMG.bg.office = bo;
  if (bp) IMG.bg.platform = bp;
  if (rb) IMG.ratna = rb;
  if (sc) IMG.scarf = sc;
  if (tr) IMG.train = tr;
})();
/* Font bundel dimuat eksplisit supaya frame pertama sudah memakai serif baru
   (bukan fallback sistem) — gagal muat tidak menghentikan game. */
const fontsReady = (async () => {
  try {
    await Promise.all([
      document.fonts.load('700 16px "Stasiun Display"'),
      document.fonts.load('16px Georgia'),
      document.fonts.load('700 16px Georgia'),
    ]);
  } catch (e) { /* fallback serif sistem */ }
})();
/* Geometri sprite (fraksi dari ukuran gambar, diukur dari aset):
   Ratna: figur x 0.150-0.786, y 0.051-0.969; mata (0.412,0.127) & (0.492,0.121);
   lentera (0.19,0.34). Kereta: lampu depan (0.19,0.74) & (0.44,0.63);
   cerobong (0.365,0.03); lentera kondektur (0.85,0.508). Syal: ekor kanan
   x 0.70-0.99, y 0.30-0.62. */
const RATNA_IMG = { x: 886, y: 257, w: 125.5, h: 251 }; // kaki figur di (945,500)
const RATNA_EYE_L = { x: 945, y: 300 }, RATNA_EYE_R = { x: 960, y: 300 };
const RATNA_LANTERN = { x: 910, y: 342 };
const SCARF_IMG = { x: 870, y: 306, w: 135, h: 90 }; // di atas bahu Ratna

/* ---------------- Bahasa / i18n ---------------- */
const T = {
  id: {
    title: 'STASIUN KABUT', subtitle: 'Kereta Terakhir',
    journal: '📖 Catatan', hint: '💡 Petunjuk', soundOn: '🔊 Nyala', soundOff: '🔇 Mati',
    bag: 'Tas', invHint: 'Klik item lalu klik tempat untuk memakai · Klik kanan item untuk memeriksa',
    next: 'Klik atau tekan Spasi', close: 'Tutup',
    goal: 'Tujuan: Nyalakan lampu hijau & naik kereta terakhir', emptySlot: 'Kosong',
    scene_waiting: 'Ruang Tunggu — Stasiun Halimun', scene_platform: 'Peron — Rel ke Kabut', scene_office: 'Ruang Kepala Stasiun',
    narrator: 'Narasi', ratna: 'Ratna — Penumpang', stationmaster: 'Catatan Kepala Stasiun', telegraph: 'Mesin Telegraf',
    toPlatform: 'Ke Peron →', toOffice: 'Ruang Kepala Stasiun', toWaiting: '← Ruang Tunggu',
    journalTitle: 'Catatan Perjalanan', journalEmpty: 'Belum ada catatan. Jelajahi stasiun dan periksa benda-benda di sekelilingmu.',
    item_lantern: 'Lentera', item_ticket: 'Tiket Sobek', item_key: 'Kunci Sinyal', item_letter: 'Surat', item_padlock: 'Gembok',
    desc_lantern: 'Lentera amber peninggalan ayah. Apinya hangat, tak pernah padam di kabut.',
    desc_ticket: 'Sepotong tiket lusuh: “Peron 4, Kursi 7, Gerbong 2”.',
    desc_key: 'Kunci kuningan berukir “SINYAL”. Pasti membuka kotak tuas di peron.',
    desc_letter: 'Surat dari Kepala Stasiun untuk penjaga sinyal: “Bila kabut menelan rel, ingat urutan telegraf.”',
    desc_padlock: 'Gembok kombinasi tiga roda kuningan. Sudah terbuka.',
    hintTitle: 'Petunjuk',
    finaleTitle: 'KERETA TERAKHIR TIBA',
    finaleText: 'Lampu sinyal hijau menembus kabut. Dari kejauhan, dua cahaya kuning muncul — kereta terakhir Halimun akhirnya datang.',
    finaleBtn: 'Naik Kereta →',
    victoryTitle: 'SELAMAT',
    victoryText: 'Kau naik kereta terakhir Stasiun Halimun, tepat sebelum tengah malam. Di balik kabut, Priangan menunggu dengan lampu-lampu kecilnya.',
    victorySub: 'Terima kasih sudah bermain — Stasiun Kabut: Kereta Terakhir',
    again: 'Main Lagi',
    needKey: 'Kotak tuas terkunci. Butuh kunci kuningan.',
    boxOpen: 'Kunci Sinyal berputar — kotak tuas terbuka! Atur ketiga tuas sesuai sandi telegraf.',
    leverWrong: 'Sinyal masih merah. Urutannya belum benar — periksa lagi pesan telegraf.',
    leverRight: 'KLIK! Lampu sinyal berubah HIJAU!',
    suitcaseTitle: 'Koper Kulit Tua — Gembok Kombinasi',
    suitcaseNote: 'Tiga roda kuningan. Petunjuknya ada di stasiun ini…',
    openBtn: 'Buka Koper', wrongCode: 'Gembok tidak bergerak. Bukan kombinasi itu.',
    useWhere: 'Pilih dulu ke mana item ini dipakai.',
    noItem: 'Kau belum punya itu.',
    minLeft: 'mnt lagi', stepsWord: 'langkah',
    obj0: 'Bicara dengan Ratna', obj1: 'Cari tiket di bangku', obj2: 'Buka koper (4-7-2)',
    obj3: 'Baca mesin telegraf', obj4: 'Periksa laci meja', obj5: 'Buka kotak tuas (kunci)',
    obj6: 'Atur tuas 3-1-2', obj7: 'Naik kereta terakhir', obj8: 'Selamat — kau berhasil!',
    memTitle: 'Ratna ingat:', memTicket: 'Tiket 4-7-2', memSuitcase: 'Koper terbuka',
    memKey: 'Kunci Sinyal', memTelegraph: 'Sandi 3-1-2', memSignal: 'Sinyal hijau',
    ratnaKey: '“Kau punya Kunci Sinyal dan suratnya. Kepala Stasiun pasti meninggalkan petunjuk di kantornya — coba baca mesin telegraf itu.”',
    ratnaTelegraph: '“TIGA, SATU, DUA — itu sandi telegrafnya. Tapi tuas itu ada tiga posisi… pasti ada catatan di laci meja Kepala Stasiun.”',
    ratnaDrawer: '“ATAS, BAWAH, TENGAH — sekarang kau tahu posisinya. Kotak tuas di peron menunggu kuncimu.”',
    ratnaBox: '“Kotak tuas sudah terbuka. Atur tuasnya: pertama ATAS, kedua BAWAH, ketiga TENGAH — lalu lihat lampunya.”',
    ratnaGreen: '“Lampu hijau! Dengar — kereta sedang mendekat dari kabut. Kau berhasil… terima kasih sudah menemaniku menunggu.”',
    ratnaTrain: '“Kereta sudah di sini. Naiklah — dan sampaikan salamku pada Bandung.”',
    jRatnaT: 'Ratna — Penumpang',
    jRatnaX: 'Perempuan berselendang di dekat jendela, menunggu kereta terakhir sepertiku. Ia menyuruhku memeriksa bangku kayu.',
    jBoxT: 'Kotak Tuas Terbuka',
    jBoxX: 'Kunci Sinyal membuka kotak tuas di peron. Tiga tuas menunggu — urutannya dari telegraf: 3-1-2.',
    jSignalT: 'Sinyal Hijau',
    jSignalX: 'Tuas 3-1-2 benar! Lampu sinyal menyala hijau menembus kabut. Kereta sedang dalam perjalanan.',
    jTrainT: 'Kereta Tiba',
    jTrainX: 'Kereta terakhir muncul dari kabut tepat pukul 00:00. Waktunya naik.',
  },
  en: {
    title: 'MIST STATION', subtitle: 'The Last Train',
    journal: '📖 Journal', hint: '💡 Hints', soundOn: '🔊 On', soundOff: '🔇 Off',
    bag: 'Bag', invHint: 'Click an item, then click a place to use it · Right-click an item to inspect it',
    next: 'Click or press Space', close: 'Close',
    goal: 'Goal: Light the green signal & board the last train', emptySlot: 'Empty',
    scene_waiting: 'Waiting Room — Halimun Station', scene_platform: 'Platform — Rails into the Fog', scene_office: 'Station Master’s Office',
    narrator: 'Narration', ratna: 'Ratna — Passenger', stationmaster: 'Station Master’s Note', telegraph: 'Telegraph Machine',
    toPlatform: 'To the Platform →', toOffice: 'Station Master’s Office', toWaiting: '← Waiting Room',
    journalTitle: 'Travel Journal', journalEmpty: 'No notes yet. Explore the station and examine the things around you.',
    item_lantern: 'Lantern', item_ticket: 'Torn Ticket', item_key: 'Signal Key', item_letter: 'Letter', item_padlock: 'Padlock',
    desc_lantern: 'An amber lantern from my father. Its flame is warm and never dies in the fog.',
    desc_ticket: 'A worn ticket stub: “Platform 4, Seat 7, Carriage 2”.',
    desc_key: 'A brass key engraved “SIGNAL”. Surely it opens the lever box on the platform.',
    desc_letter: 'A letter from the Station Master to the signal keeper: “When fog swallows the rails, remember the telegraph order.”',
    desc_padlock: 'A three-wheel brass combination padlock. Already open.',
    hintTitle: 'Hint',
    finaleTitle: 'THE LAST TRAIN ARRIVES',
    finaleText: 'The green signal light pierces the fog. In the distance, two yellow lights appear — the last train of Halimun is finally here.',
    finaleBtn: 'Board the Train →',
    victoryTitle: 'YOU MADE IT',
    victoryText: 'You board the last train from Halimun Station, just before midnight. Beyond the fog, Priangan waits with its little lights.',
    victorySub: 'Thank you for playing — Mist Station: The Last Train',
    again: 'Play Again',
    needKey: 'The lever box is locked. You need a brass key.',
    boxOpen: 'The Signal Key turns — the lever box is open! Set the three levers to the telegraph code.',
    leverWrong: 'The signal is still red. The order is not right yet — check the telegraph message again.',
    leverRight: 'CLICK! The signal lamp turns GREEN!',
    suitcaseTitle: 'Old Leather Suitcase — Combination Padlock',
    suitcaseNote: 'Three brass wheels. The clue is somewhere in this station…',
    openBtn: 'Open Suitcase', wrongCode: 'The padlock does not move. That is not the combination.',
    useWhere: 'First choose where to use this item.',
    noItem: 'You do not have that yet.',
    minLeft: 'min left', stepsWord: 'steps',
    obj0: 'Talk to Ratna', obj1: 'Find the ticket on the bench', obj2: 'Open the suitcase (4-7-2)',
    obj3: 'Read the telegraph machine', obj4: 'Check the desk drawer', obj5: 'Open the lever box (key)',
    obj6: 'Set the levers 3-1-2', obj7: 'Board the last train', obj8: 'You made it!',
    memTitle: 'Ratna remembers:', memTicket: 'Ticket 4-7-2', memSuitcase: 'Suitcase open',
    memKey: 'Signal Key', memTelegraph: 'Code 3-1-2', memSignal: 'Green signal',
    ratnaKey: '“You have the Signal Key and the letter. The Station Master must have left a clue in his office — try reading that telegraph machine.”',
    ratnaTelegraph: '“THREE, ONE, TWO — that is the telegraph code. But the levers have three positions… there must be a note in the Station Master’s desk drawer.”',
    ratnaDrawer: '“UP, DOWN, MIDDLE — now you know the positions. The lever box on the platform is waiting for your key.”',
    ratnaBox: '“The lever box is open. Set the levers: first UP, second DOWN, third MIDDLE — then watch the lamp.”',
    ratnaGreen: '“The green light! Listen — the train is coming through the fog. You did it… thank you for keeping me company while we waited.”',
    ratnaTrain: '“The train is here. Board it — and give my regards to Bandung.”',
    jRatnaT: 'Ratna — Passenger',
    jRatnaX: 'A woman with a shawl by the window, waiting for the last train like me. She told me to check the wooden bench.',
    jBoxT: 'Lever Box Open',
    jBoxX: 'The Signal Key opens the lever box on the platform. Three levers wait — their order from the telegraph: 3-1-2.',
    jSignalT: 'Green Signal',
    jSignalX: 'Levers 3-1-2 correct! The signal lamp shines green through the fog. The train is on its way.',
    jTrainT: 'Train Arrived',
    jTrainX: 'The last train emerges from the fog at exactly 00:00. Time to board.',
  }
};
const t = k => (T[state.lang] && T[state.lang][k]) || T.id[k] || k;

/* ---------------- State ---------------- */
const state = {
  lang: 'id', sound: true, scene: 'waiting',
  flags: {
    talkedRatna: false, ticketFound: false, telegraphRead: false,
    drawerOpen: false, floorboardOpen: false, suitcaseOpen: false,
    hasKey: false, leverBoxOpen: false, signalGreen: false,
    trainArrived: false, won: false,
  },
  inv: ['lantern'],           // item ids
  selected: null,             // selected inventory item id
  levers: [1, 1, 1],          // posisi tuas: 1 bawah, 2 tengah, 3 atas
  journal: [],                // {title, text}
  dialogQueue: [], dialogOpen: false,
  hover: null,                // hotspot id di bawah kursor
  mouse: { x: 0, y: 0 },      // posisi kursor dalam koordinat game (1280x720)
  hintGlow: false,            // sorot halus semua hotspot (tombol Petunjuk)
  tapGlow: 0,                 // glow ketuk sesaat 1..0 (~0,7 detik) — umpan balik sentuhan di HP
  tapGlowId: null,            // hotspot id yang terakhir diketuk
  trainT: 0,                  // progres kereta mendekat 0..1
  trainApproaching: false,    // kereta sedang mendekat di peron
  signalFlash: 0,             // kilat lampu sinyal 1..0 (~1,2 detik) saat berubah hijau
  signalWash: 0,              // bias hijau ke seluruh scene 0..1 (menyala ~1,5 detik saat sinyal hijau)
  suitcaseAnim: 0,            // animasi tutup koper terangkat 1..0 (~0,8 detik)
  drawerAnim: 0,              // animasi kertas laci meluncur masuk 1..0 (~0,8 detik)
  fade: 0, fadeDir: 0, fadeTarget: null,
  time: 0,
};

/* ---------------- v3: jam game, progres & HUD sistem ---------------- */
/* Jam dinding BERJALAN: mulai 23:45, tiap langkah puzzle +2 menit, kereta
   tiba tepat 00:00 (total 15 menit). Jam diturunkan dari flags — jadi preset
   screenshot (?shot=) yang menyetel flags langsung menunjukkan jam/progres
   yang konsisten, tanpa log terpisah. */
const MILESTONES = ['talkedRatna', 'ticketFound', 'suitcaseOpen', 'telegraphRead', 'drawerOpen', 'leverBoxOpen', 'signalGreen', 'trainArrived'];
const START_MIN = 23 * 60 + 45; // 23:45
function stepsDone() { return MILESTONES.filter(m => state.flags[m]).length; }
function clockMinutes() {
  const n = stepsDone();
  return START_MIN + Math.min(n, 7) * 2 + (state.flags.trainArrived ? 1 : 0);
}
function fmtClock() {
  const m = clockMinutes();
  const h = Math.floor(m / 60) % 24, mm = m % 60;
  return String(h).padStart(2, '0') + ':' + String(mm).padStart(2, '0');
}
function minutesLeft() { return Math.max(0, 15 - (clockMinutes() - START_MIN)); }
function currentObjective() {
  if (state.flags.won) return t('obj8');
  const i = MILESTONES.findIndex(m => !state.flags[m]);
  return t('obj' + (i < 0 ? 7 : i));
}
function renderHUD() {
  $('hud-clock').innerHTML = '<span class="hc-ico">🕐</span><span class="hc-main"><b class="hud-num hc-title">' + fmtClock() + '</b><span class="hc-sub">' + minutesLeft() + ' ' + t('minLeft') + '</span></span>';
  $('hud-steps').innerHTML = '<span class="hc-ico">✓</span><span class="hc-main"><b class="hud-num hc-title">' + stepsDone() + '/8</b><span class="hc-sub">' + t('stepsWord') + '</span></span>';
  $('hud-inv').innerHTML = '<span class="hc-ico">🎒</span><span class="hc-main"><b class="hud-num hc-title">' + state.inv.length + '/6</b><span class="hc-sub">' + t('bag') + '</span></span>';
  $('hud-obj').innerHTML = '<span class="hc-ico">🎯</span><span class="hc-main"><span class="hc-title">' + currentObjective() + '</span><span class="hc-sub">✓ <b class="hud-num">' + stepsDone() + '/8</b></span></span>';
  $('title').innerHTML = t('title') + ' <span>· ' + t('subtitle') + ' · ' + fmtClock() + '</span>';
}
function ratnaMemory() {
  // fakta yang Ratna ketahui soal progres pemain — tampil sebagai chip di dialog
  const mem = [];
  if (state.flags.ticketFound) mem.push(t('memTicket'));
  if (state.flags.suitcaseOpen) mem.push(t('memSuitcase'));
  if (hasItem('key')) mem.push(t('memKey'));
  if (state.flags.telegraphRead) mem.push(t('memTelegraph'));
  if (state.flags.signalGreen) mem.push(t('memSignal'));
  return mem;
}
/* Entri jurnal per langkah (satu sumber — dipakai aksi gameplay DAN preset
   screenshot, jadi jurnal preset selalu sama dengan jurnal permainan). */
const JOURNAL_STEPS = {
  ratna: { title: () => t('jRatnaT'), text: () => t('jRatnaX') },
  ticket: {
    title: () => (state.lang === 'id' ? 'Tiket Sobek' : 'Torn Ticket'),
    text: () => (state.lang === 'id'
      ? '“Peron 4, Kursi 7, Gerbong 2.” Tiga angka: 4 — 7 — 2. Mungkin kode sesuatu?'
      : '“Platform 4, Seat 7, Carriage 2.” Three numbers: 4 — 7 — 2. Perhaps a code for something?'),
  },
  suitcase: {
    title: () => (state.lang === 'id' ? 'Koper Terbuka' : 'Suitcase Opened'),
    text: () => (state.lang === 'id'
      ? 'Kombinasi 4-7-2 benar! Di dalam koper: Kunci Sinyal kuningan dan sebuah surat dari Kepala Stasiun.'
      : 'Combination 4-7-2 was right! Inside the suitcase: a brass Signal Key and a letter from the Station Master.'),
  },
  telegraph: {
    title: () => (state.lang === 'id' ? 'Pesan Telegraf' : 'Telegraph Message'),
    text: () => (state.lang === 'id'
      ? 'Mesin mencetak berulang: “TIGA … SATU … DUA.” Tiga — satu — dua. Itu urutan tuas sinyal.'
      : 'The machine keeps printing: “THREE … ONE … TWO.” Three — one — two. That is the signal lever order.'),
  },
  drawer: {
    title: () => (state.lang === 'id' ? 'Catatan Kepala Stasiun' : 'Station Master’s Note'),
    text: () => (state.lang === 'id'
      ? '“Bila kabut menelan rel: tuas pertama ke ATAS, tuas kedua ke BAWAH, tuas ketiga ke TENGAH. Jangan sampai tertukar.”'
      : '“When fog swallows the rails: first lever UP, second lever DOWN, third lever MIDDLE. Do not mix them up.”'),
  },
  box: { title: () => t('jBoxT'), text: () => t('jBoxX') },
  signal: { title: () => t('jSignalT'), text: () => t('jSignalX') },
  train: { title: () => t('jTrainT'), text: () => t('jTrainX') },
};
function logStep(id) { const j = JOURNAL_STEPS[id]; if (j) addJournal(j.title(), j.text()); }
function syncJournalToProgress() {
  if (state.flags.talkedRatna) logStep('ratna');
  if (state.flags.ticketFound) logStep('ticket');
  if (state.flags.suitcaseOpen) logStep('suitcase');
  if (state.flags.telegraphRead) logStep('telegraph');
  if (state.flags.drawerOpen) logStep('drawer');
  if (state.flags.leverBoxOpen) logStep('box');
  if (state.flags.signalGreen) logStep('signal');
  if (state.flags.trainArrived) logStep('train');
}

/* ---------------- Audio prosedural (Web Audio, tanpa file) ---------------- */
let AC = null;
function audio() {
  if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { AC = null; } }
  if (AC && AC.state === 'suspended') AC.resume();
  return AC;
}
function tone(freq, dur, type, vol, slideTo) {
  if (!state.sound) return;
  const ac = audio(); if (!ac) return;
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type || 'sine'; o.frequency.setValueAtTime(freq, ac.currentTime);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
  g.gain.setValueAtTime(vol || 0.12, ac.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
  o.connect(g); g.connect(ac.destination);
  o.start(); o.stop(ac.currentTime + dur);
}
function noiseBurst(dur, vol, freq) {
  if (!state.sound) return;
  const ac = audio(); if (!ac) return;
  const len = Math.floor(ac.sampleRate * dur);
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource(); src.buffer = buf;
  const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq || 800;
  const g = ac.createGain(); g.gain.value = vol || 0.15;
  src.connect(f); f.connect(g); g.connect(ac.destination); src.start();
}
const sfx = {
  click() { tone(660, 0.07, 'triangle', 0.10); },
  step() { noiseBurst(0.09, 0.10, 300); tone(90, 0.09, 'sine', 0.08); },
  lever() { noiseBurst(0.12, 0.22, 500); tone(180, 0.12, 'square', 0.08, 90); },
  unlock() { tone(520, 0.1, 'triangle', 0.12); setTimeout(() => tone(780, 0.14, 'triangle', 0.12), 110); },
  success() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.35, 'sine', 0.12), i * 120)); },
  whistle() {
    if (!state.sound) return;
    tone(1180, 0.9, 'sine', 0.10, 1180); tone(1560, 0.9, 'sine', 0.06, 1560);
    setTimeout(() => { tone(1180, 1.2, 'sine', 0.10); tone(1560, 1.2, 'sine', 0.06); }, 1000);
  },
  paper() { noiseBurst(0.25, 0.08, 2500); },
  dial() { tone(880, 0.05, 'square', 0.06); },
};

/* ---------------- Ambience kontinu (angin, hujan, jangkrik, lolongan) -------- */
/* Prosedural Web Audio, tanpa file — tetap offline, zero network. Graf dibuat
   sekali (setelah gestur pertama, sesuai autoplay policy) dan hidup terus;
   tombol Audio hanya menaikkan/menurunkan master gain + timer satwa. */
const amb = { built: false, on: false, master: null, timers: [] };
function whiteNoiseBuffer(sec) {
  const ac = audio(); const len = Math.floor(ac.sampleRate * sec);
  const buf = ac.createBuffer(1, len, ac.sampleRate); const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  return buf;
}
function brownNoiseBuffer(sec) {
  const ac = audio(); const len = Math.floor(ac.sampleRate * sec);
  const buf = ac.createBuffer(1, len, ac.sampleRate); const d = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = last * 3.2; }
  return buf;
}
function buildAmbience() {
  const ac = audio(); if (!ac || amb.built) return;
  const master = ac.createGain(); master.gain.value = 0; master.connect(ac.destination);
  // deru angin malam: brown noise loop -> lowpass (LFO pelan) + hembusan
  const windSrc = ac.createBufferSource(); windSrc.buffer = brownNoiseBuffer(4); windSrc.loop = true;
  const windF = ac.createBiquadFilter(); windF.type = 'lowpass'; windF.frequency.value = 380; windF.Q.value = 0.6;
  const windG = ac.createGain(); windG.gain.value = 0.14;
  const windLfo = ac.createOscillator(); windLfo.frequency.value = 0.07;
  const windLfoG = ac.createGain(); windLfoG.gain.value = 160;
  windLfo.connect(windLfoG); windLfoG.connect(windF.frequency);
  const gustLfo = ac.createOscillator(); gustLfo.frequency.value = 0.11;
  const gustG = ac.createGain(); gustG.gain.value = 0.05;
  gustLfo.connect(gustG); gustG.connect(windG.gain);
  windSrc.connect(windF); windF.connect(windG); windG.connect(master);
  windSrc.start(); windLfo.start(); gustLfo.start();
  // gemercik rintik hujan di atap: white noise loop -> bandpass 2600Hz, pelan
  const rainSrc = ac.createBufferSource(); rainSrc.buffer = whiteNoiseBuffer(2); rainSrc.loop = true;
  const rainF = ac.createBiquadFilter(); rainF.type = 'bandpass'; rainF.frequency.value = 2600; rainF.Q.value = 0.4;
  const rainG = ac.createGain(); rainG.gain.value = 0.045;
  rainSrc.connect(rainF); rainF.connect(rainG); rainG.connect(master);
  rainSrc.start();
  amb.master = master; amb.built = true;
}
function cricketBurst() {
  if (!amb.on || !state.sound) return;
  const n = 3 + Math.floor(Math.random() * 3);
  for (let i = 0; i < n; i++) setTimeout(() => { if (state.sound && amb.on) tone(4200, 0.07, 'sine', 0.018); }, i * 95);
  amb.timers.push(setTimeout(cricketBurst, 2500 + Math.random() * 4500));
}
function dogHowl() {
  if (!amb.on || !state.sound) return;
  const ac = audio(); if (!ac || !amb.master) return;
  const t0 = ac.currentTime + 0.05;
  const o = ac.createOscillator(); o.type = 'sine';
  o.frequency.setValueAtTime(240, t0);
  o.frequency.exponentialRampToValueAtTime(420, t0 + 0.9);
  o.frequency.exponentialRampToValueAtTime(260, t0 + 2.1);
  const vib = ac.createOscillator(); vib.frequency.value = 5.5;
  const vibG = ac.createGain(); vibG.gain.value = 8;
  vib.connect(vibG); vibG.connect(o.frequency);
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(0.05, t0 + 0.4);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + 2.3);
  o.connect(g); g.connect(amb.master);
  o.start(t0); vib.start(t0); o.stop(t0 + 2.4); vib.stop(t0 + 2.4);
  amb.timers.push(setTimeout(dogHowl, 45000 + Math.random() * 45000));
}
function setAmbience(on) {
  if (on) {
    if (!state.sound) return;
    buildAmbience();
    const ac = audio(); if (!ac || !amb.master) return;
    if (!amb.on) {
      amb.on = true;
      amb.master.gain.cancelScheduledValues(ac.currentTime);
      amb.master.gain.linearRampToValueAtTime(0.5, ac.currentTime + 1.5);
      amb.timers.push(setTimeout(cricketBurst, 1200 + Math.random() * 2000));
      amb.timers.push(setTimeout(dogHowl, 20000 + Math.random() * 25000));
    }
  } else {
    amb.timers.forEach(clearTimeout); amb.timers = [];
    amb.on = false;
    if (amb.master) { const ac = audio(); if (ac) amb.master.gain.linearRampToValueAtTime(0, ac.currentTime + 0.4); }
  }
}

/* ---------------- Dialog & Jurnal ---------------- */
function say(speaker, text) {
  state.dialogQueue.push({ speaker, text });
  // narasi baru selalu membuka dialog yang sedang diciutkan — pemain harus membacanya
  $('dialog').classList.remove('collapsed'); $('dialog-min').textContent = '▾';
  if (!state.dialogOpen) nextDialog();
}
function portraitKeyFor(speaker) {
  if (speaker === t('ratna')) return 'ratna';
  if (speaker === t('telegraph')) return 'telegraph';
  if (speaker === t('stationmaster')) return 'stationmaster';
  if (speaker === t('hintTitle')) return 'hint';
  return 'narrator';
}
function nextDialog() {
  const d = state.dialogQueue.shift();
  const box = $('dialog');
  if (!d) { state.dialogOpen = false; box.classList.add('hidden'); $('stage').classList.remove('dialog-open'); return; }
  state.dialogOpen = true;
  $('dialog-speaker').textContent = d.speaker;
  $('dialog-text').textContent = d.text;
  $('dialog-next').textContent = t('next');
  $('dialog-tag').textContent = t('scene_' + state.scene);
  drawPortrait(portraitKeyFor(d.speaker));
  // strip ingatan Ratna (v3): fakta yang ia ketahui soal progres — hanya
  // saat Ratna yang bicara, dan hanya bila sudah ada yang ia ketahui
  const mem = $('dialog-memory');
  if (d.speaker === t('ratna')) {
    const facts = ratnaMemory();
    if (facts.length) {
      mem.innerHTML = '<span class="mem-label">' + t('memTitle') + '</span>' +
        facts.map(f => '<span class="mem-chip">' + f + '</span>').join('');
      mem.classList.remove('hidden');
    } else mem.classList.add('hidden');
  } else mem.classList.add('hidden');
  box.classList.remove('hidden');
  box.classList.remove('collapsed'); $('dialog-min').textContent = '▾';
  // label scene disembunyikan selama dialog terbuka (tag di dialog yang memikul nama scene)
  $('stage').classList.add('dialog-open');
  sfx.paper();
}
/* Potret bundar di kotak dialog (gaya referensi: lingkaran + cincin emas).
   Digambar dengan kode di canvas 72x72 — Ratna, telegraf, kepala stasiun,
   petunjuk (bola lampu), narasi/item (lentera). */
function drawPortrait(pk) {
  const c = $('dialog-portrait').getContext('2d');
  c.clearRect(0, 0, 72, 72);
  c.fillStyle = '#1a2540'; c.beginPath(); c.arc(36, 36, 34, 0, 7); c.fill();
  c.save(); c.beginPath(); c.arc(36, 36, 33, 0, 7); c.clip();
  if (pk === 'ratna') {
    if (IMG.ratna) {
      // potret dari kepala sprite ilustrasi (fraksi diukur dari aset)
      const iw = IMG.ratna.naturalWidth, ih = IMG.ratna.naturalHeight;
      c.drawImage(IMG.ratna, 0.30 * iw, 0.02 * ih, 0.32 * iw, 0.16 * ih, 4, 2, 64, 64);
    } else {
      // fallback: wajah kode (bila sprite belum termuat)
      c.fillStyle = '#8a2f3c';
      c.beginPath(); c.moveTo(8, 72); c.quadraticCurveTo(36, 44, 64, 72); c.closePath(); c.fill();
      c.fillStyle = '#e8c39a'; c.beginPath(); c.arc(36, 34, 15, 0, 7); c.fill();
      c.fillStyle = '#1c1410';
      c.beginPath(); c.arc(36, 24, 15, Math.PI, 0); c.fill();
      c.beginPath(); c.arc(36, 12, 7, 0, 7); c.fill();
      c.beginPath(); c.arc(30, 34, 1.8, 0, 7); c.fill();
      c.beginPath(); c.arc(42, 34, 1.8, 0, 7); c.fill();
      c.fillStyle = 'rgba(200,90,90,0.4)';
      c.beginPath(); c.arc(27, 40, 3, 0, 7); c.fill();
      c.beginPath(); c.arc(45, 40, 3, 0, 7); c.fill();
      c.fillStyle = PAL.gold;
      c.beginPath(); c.arc(42, 12, 2, 0, 7); c.fill();
    }
  } else if (pk === 'telegraph') {
    c.fillStyle = '#131c2e'; rr2(c, 16, 32, 40, 26, 4); c.fill();
    c.fillStyle = '#f2e8d5'; rr2(c, 22, 18, 28, 16, 2); c.fill();
    c.fillStyle = '#7a1f1f'; c.font = 'bold 8px Georgia'; c.textAlign = 'center';
    c.fillText('3·1·2', 36, 29);
    c.fillStyle = PAL.gold; rr2(c, 28, 46, 16, 5, 2); c.fill();
  } else if (pk === 'stationmaster') {
    c.fillStyle = '#e8c39a'; c.beginPath(); c.arc(36, 38, 14, 0, 7); c.fill();
    c.fillStyle = '#1c1410';
    c.beginPath(); c.arc(36, 26, 15, Math.PI, 0); c.fill();
    c.fillRect(19, 26, 34, 5);
    c.fillStyle = '#3a2c1a';
    c.beginPath(); c.moveTo(14, 72); c.quadraticCurveTo(36, 50, 58, 72); c.closePath(); c.fill();
  } else if (pk === 'hint') {
    const g = c.createRadialGradient(36, 30, 2, 36, 30, 22);
    g.addColorStop(0, '#fdf0b8'); g.addColorStop(0.6, PAL.gold); g.addColorStop(1, 'rgba(245,197,66,0)');
    c.fillStyle = g; c.beginPath(); c.arc(36, 30, 22, 0, 7); c.fill();
    c.fillStyle = PAL.gold; c.beginPath(); c.arc(36, 30, 11, 0, 7); c.fill();
    c.fillStyle = '#7a5c1a'; c.fillRect(31, 40, 10, 8);
  } else {
    // narasi / item: lentera amber
    const g = c.createRadialGradient(36, 38, 2, 36, 38, 22);
    g.addColorStop(0, '#fdf0b8'); g.addColorStop(0.6, PAL.gold); g.addColorStop(1, 'rgba(245,197,66,0)');
    c.fillStyle = g; c.beginPath(); c.arc(36, 38, 22, 0, 7); c.fill();
    c.fillStyle = '#141c30'; rr2(c, 27, 24, 18, 30, 3); c.fill();
    c.fillStyle = PAL.gold; rr2(c, 31, 29, 10, 20, 2); c.fill();
  }
  c.restore();
  c.strokeStyle = '#c9a227'; c.lineWidth = 2; c.beginPath(); c.arc(36, 36, 34, 0, 7); c.stroke();
}
$('dialog').addEventListener('click', () => { sfx.click(); nextDialog(); });
// tombol ciutkan narasi (portrait): ciutkan jadi strip tipis; baris narasi baru membukanya lagi
$('dialog-min').addEventListener('click', (e) => {
  e.stopPropagation(); sfx.click();
  const box = $('dialog');
  box.classList.toggle('collapsed');
  $('dialog-min').textContent = box.classList.contains('collapsed') ? '▸' : '▾';
});
// tombol layar penuh di dalam stage — selalu terlihat, juga di portrait HP
$('btn-full').addEventListener('click', () => {
  sfx.click();
  const el = $('stage');
  if (document.fullscreenElement) document.exitFullscreen();
  else if (el.requestFullscreen) el.requestFullscreen();
});

function addJournal(title, text) {
  if (state.journal.some(j => j.title === title)) return;
  state.journal.push({ title, text, time: fmtClock() }); // stempel waktu jam game
  renderJournal();
}
function renderJournal() {
  const body = $('journal-body');
  $('journal-title').innerHTML = t('journalTitle') + ' · <b class="hud-num">' + stepsDone() + '/8</b>';
  if (!state.journal.length) { body.innerHTML = '<p>' + t('journalEmpty') + '</p>'; return; }
  body.innerHTML = state.journal.map(j =>
    '<div class="j-entry"><b>' + j.title + '</b> <span class="j-time">' + (j.time || '') + '</span><br>' + j.text + '</div>').join('');
}
function toggleJournal() {
  const p = $('journal-panel');
  if (p.classList.contains('hidden')) {
    sfx.click(); renderJournal();
    p.classList.remove('hidden');
  } else { sfx.click(); p.classList.add('hidden'); }
}
$('btn-journal').addEventListener('click', toggleJournal);
$('journal-close').addEventListener('click', () => { sfx.click(); $('journal-panel').classList.add('hidden'); });

/* ---------------- Inventaris ---------------- */
const ITEMS = {
  lantern: { name: () => t('item_lantern'), desc: () => t('desc_lantern'), draw: drawIconLantern },
  ticket:  { name: () => t('item_ticket'),  desc: () => t('desc_ticket'),  draw: drawIconTicket },
  key:     { name: () => t('item_key'),     desc: () => t('desc_key'),     draw: drawIconKey },
  letter:  { name: () => t('item_letter'),  desc: () => t('desc_letter'),  draw: drawIconLetter },
  padlock: { name: () => t('item_padlock'), desc: () => t('desc_padlock'), draw: drawIconPadlock },
};
function hasItem(id) { return state.inv.includes(id); }
function giveItem(id) {
  if (!hasItem(id)) { state.inv.push(id); renderInventory(); renderHUD(); }
}
function renderInventory() {
  // gaya referensi: SELALU 6 slot bernomor 1-6; slot kosong tampil redup
  const wrap = $('inv-items');
  wrap.innerHTML = '';
  $('inv-label').textContent = t('bag');
  $('inv-hint').textContent = t('invHint');
  for (let i = 0; i < 6; i++) {
    const id = state.inv[i];
    const slot = document.createElement('div');
    slot.className = 'inv-slot' + (id ? '' : ' empty') + (id && state.selected === id ? ' selected' : '');
    const num = document.createElement('span');
    num.className = 'slot-num'; num.textContent = (i + 1);
    slot.appendChild(num);
    if (id) {
      const cv = document.createElement('canvas');
      cv.width = 48; cv.height = 48;
      ITEMS[id].draw(cv.getContext('2d'));
      const nm = document.createElement('div');
      nm.className = 'inv-name'; nm.textContent = ITEMS[id].name();
      slot.appendChild(cv); slot.appendChild(nm);
      slot.addEventListener('click', () => {
        sfx.click();
        state.selected = (state.selected === id) ? null : id;
        renderInventory();
      });
      slot.addEventListener('contextmenu', e => {
        e.preventDefault();
        say(ITEMS[id].name(), ITEMS[id].desc());
      });
    } else {
      const nm = document.createElement('div');
      nm.className = 'inv-name dim'; nm.textContent = t('emptySlot');
      slot.appendChild(nm);
    }
    wrap.appendChild(slot);
  }
}
function selectSlot(i) {
  const id = state.inv[i];
  if (!id) { state.selected = null; renderInventory(); return; }
  sfx.click();
  state.selected = (state.selected === id) ? null : id;
  renderInventory();
}
/* Ikon inventaris digambar dengan kode (48x48) */
function drawIconLantern(c) {
  // flat vector: lentera emas #F5C542
  c.clearRect(0, 0, 48, 48);
  c.fillStyle = '#2b2b4a'; c.fillRect(20, 4, 8, 5);
  c.strokeStyle = PAL.gold; c.lineWidth = 2.5;
  c.beginPath(); c.arc(24, 9, 7, Math.PI, 0); c.stroke();
  c.fillStyle = '#141c30'; rr2(c, 14, 12, 20, 26, 4); c.fill();
  const g = c.createRadialGradient(24, 25, 2, 24, 25, 14);
  g.addColorStop(0, '#fdf0b8'); g.addColorStop(0.6, PAL.gold); g.addColorStop(1, 'rgba(245,197,66,0)');
  c.fillStyle = g; c.beginPath(); c.arc(24, 25, 13, 0, 7); c.fill();
  c.fillStyle = '#1c1c34'; c.fillRect(14, 38, 20, 4);
}
function rr2(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}
function drawIconTicket(c) {
  c.clearRect(0, 0, 48, 48);
  c.save(); c.translate(24, 24); c.rotate(-0.25);
  c.fillStyle = '#f2e8d5'; rr2(c, -19, -11, 38, 22, 3); c.fill();
  c.strokeStyle = '#8a6d3b'; c.setLineDash([3, 3]); c.beginPath(); c.moveTo(8, -11); c.lineTo(8, 11); c.stroke();
  c.setLineDash([]);
  c.fillStyle = '#7a1f1f'; c.font = 'bold 11px Georgia'; c.textAlign = 'center'; c.fillText('4 · 7 · 2', 0, 4);
  c.restore();
}
function drawIconKey(c) {
  c.clearRect(0, 0, 48, 48);
  c.strokeStyle = PAL.gold; c.lineWidth = 4; c.lineCap = 'round';
  c.beginPath(); c.arc(16, 18, 8, 0, 7); c.stroke();
  c.beginPath(); c.moveTo(23, 24); c.lineTo(38, 38); c.stroke();
  c.beginPath(); c.moveTo(33, 33); c.lineTo(38, 28); c.stroke();
  c.beginPath(); c.moveTo(37, 37); c.lineTo(42, 32); c.stroke();
}
function drawIconLetter(c) {
  c.clearRect(0, 0, 48, 48);
  c.fillStyle = '#f2e8d5'; rr2(c, 8, 10, 32, 26, 2); c.fill();
  c.strokeStyle = '#5a4a28'; c.lineWidth = 1.5;
  c.beginPath(); c.moveTo(8, 12); c.lineTo(24, 24); c.lineTo(40, 12); c.stroke();
  c.fillStyle = '#7a1f1f'; c.font = 'bold 9px Georgia'; c.textAlign = 'center'; c.fillText('SINYAL', 24, 33);
}
function drawIconPadlock(c) {
  c.clearRect(0, 0, 48, 48);
  c.strokeStyle = PAL.gold; c.lineWidth = 4;
  c.beginPath(); c.arc(24, 18, 9, Math.PI, 0); c.stroke();
  c.fillStyle = '#7a5c1a'; rr2(c, 12, 18, 24, 22, 4); c.fill();
  c.fillStyle = '#241a05'; c.beginPath(); c.arc(24, 27, 3.5, 0, 7); c.fill();
  c.fillRect(22.5, 27, 3, 7);
}

/* ---------------- Hotspot ---------------- */
/* Setiap hotspot: {id, x,y,w,h, label(id/en), scene, action, kind}
   kind: 'inspect' = periksa (kaca pembesar), 'use' = pakai/ambil/bicara (tangan),
   'grab' = tarik tuas (genggam), 'nav' = pindah scene (alias) */
function L(id, en) { return state.lang === 'en' ? en : id; }
const CURSOR_BY_KIND = { inspect: 'zoom-in', use: 'pointer', grab: 'grab', nav: 'alias' };
const HOTSPOTS = {
  waiting: [
    { id: 'ratna', kind: 'use', x: 880, y: 260, w: 180, h: 240, label: () => L('Ratna — Penumpang', 'Ratna — Passenger'), action: talkRatna },
    { id: 'suitcase', kind: 'use', x: 480, y: 430, w: 150, h: 90, label: () => L('Koper Kulit Tua', 'Old Leather Suitcase'), action: openSuitcase },
    { id: 'bench', kind: 'inspect', x: 300, y: 420, w: 260, h: 110, label: () => L('Bangku Kayu', 'Wooden Bench'), action: examineBench },
    { id: 'clock', kind: 'inspect', x: 560, y: 88, w: 130, h: 130, label: () => L('Jam Dinding — ' + fmtClock(), 'Wall Clock — ' + fmtClock()), action: examineClock },
    { id: 'loket', kind: 'inspect', x: 90, y: 190, w: 170, h: 220, label: () => L('Loket Tiket (Terkunci)', 'Ticket Office (Locked)'), action: examineLoket },
    { id: 'board', kind: 'inspect', x: 1080, y: 120, w: 130, h: 170, label: () => L('Papan Pengumuman', 'Notice Board'), action: examineBoard },
    { id: 'window', kind: 'inspect', x: 700, y: 110, w: 160, h: 200, label: () => L('Jendela Berkabut', 'Foggy Window'), action: examineWindow },
    { id: 'floorboard', kind: 'inspect', x: 640, y: 560, w: 120, h: 34, hidden: true, label: () => L('Papan Lantai Longgar', 'Loose Floorboard'), action: examineFloorboard },
    { id: 'nav-platform', kind: 'nav', x: 1150, y: 300, w: 110, h: 300, label: () => t('toPlatform'), action: () => goScene('platform') },
    { id: 'nav-office', kind: 'nav', x: 10, y: 300, w: 80, h: 300, label: () => t('toOffice'), action: () => goScene('office') },
  ],
  platform: [
    { id: 'lever1', kind: 'grab', x: 320, y: 300, w: 70, h: 90, label: () => L('Tuas 1', 'Lever 1'), action: () => pullLever(0) },
    { id: 'lever2', kind: 'grab', x: 405, y: 300, w: 70, h: 90, label: () => L('Tuas 2', 'Lever 2'), action: () => pullLever(1) },
    { id: 'lever3', kind: 'grab', x: 490, y: 300, w: 70, h: 90, label: () => L('Tuas 3', 'Lever 3'), action: () => pullLever(2) },
    { id: 'leverbox', kind: 'use', x: 320, y: 385, w: 230, h: 105, label: () => L('Kotak Tuas', 'Lever Box'), action: openLeverBox },
    { id: 'signal', kind: 'inspect', x: 700, y: 110, w: 160, h: 320, label: () => L('Tiang Sinyal', 'Signal Post'), action: examineSignal },
    { id: 'schedule', kind: 'inspect', x: 180, y: 150, w: 140, h: 180, label: () => L('Papan Jadwal', 'Schedule Board'), action: examineSchedule },
    { id: 'cart', kind: 'inspect', x: 880, y: 430, w: 190, h: 110, label: () => L('Gerobak Bagasi', 'Luggage Cart'), action: examineCart },
    { id: 'pbench', kind: 'inspect', x: 900, y: 300, w: 170, h: 110, label: () => L('Bangku Peron', 'Platform Bench'), action: examinePBench },
    { id: 'tracks', kind: 'inspect', x: 380, y: 520, w: 520, h: 120, label: () => L('Rel ke Kabut', 'Rails into the Fog'), action: examineTracks },
    { id: 'nav-waiting', kind: 'nav', x: 10, y: 300, w: 90, h: 300, label: () => t('toWaiting'), action: () => goScene('waiting') },
  ],
  office: [
    { id: 'telegraph', kind: 'use', x: 480, y: 300, w: 220, h: 150, label: () => L('Mesin Telegraf', 'Telegraph Machine'), action: readTelegraph },
    { id: 'drawer', kind: 'use', x: 560, y: 420, w: 110, h: 76, hidden: true, label: () => L('Laci Meja', 'Desk Drawer'), action: openDrawer },
    { id: 'desk', kind: 'inspect', x: 380, y: 380, w: 420, h: 130, label: () => L('Meja Kerja', 'Work Desk'), action: examineDesk },
    { id: 'map', kind: 'inspect', x: 880, y: 110, w: 220, h: 180, label: () => L('Peta Dinding', 'Wall Map'), action: examineMap },
    { id: 'cabinet', kind: 'inspect', x: 150, y: 180, w: 140, h: 280, label: () => L('Lemari Arsip', 'Archive Cabinet'), action: examineCabinet },
    { id: 'coat', kind: 'inspect', x: 1120, y: 180, w: 110, h: 240, label: () => L('Gantungan Mantel & Topi', 'Coat Rack & Hat'), action: examineCoat },
    { id: 'nav-waiting2', kind: 'nav', x: 10, y: 300, w: 90, h: 300, label: () => t('toWaiting'), action: () => goScene('waiting') },
  ],
};
function hotspotsHere() { return HOTSPOTS[state.scene] || []; }
function hotspotAt(x, y) {
  return hotspotsHere().find(h => x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) || null;
}

/* ---------------- Aksi: Ruang Tunggu ---------------- */
function talkRatna() {
  sfx.click();
  if (!state.flags.talkedRatna) {
    state.flags.talkedRatna = true;
    logStep('ratna');
    renderHUD();
    if (state.lang === 'id') {
      say(t('ratna'), '“Selamat malam. Kau juga menunggu kereta terakhir, ya? Jam dinding sudah berdetak lagi, dan kereta itu pasti datang. Ia selalu datang.”');
      say(t('ratna'), '“Loket terkunci, Kepala Stasiun entah ke mana. Coba lihat bangku itu — kurasa ada yang tertinggal di sana.”');
    } else {
      say(t('ratna'), '“Good evening. You are waiting for the last train too? The wall clock is ticking again — and the train will come. It always comes.”');
      say(t('ratna'), '“The ticket office is locked, and the Station Master is nowhere. Check that bench — I think someone left something there.”');
    }
  } else if (!state.flags.ticketFound) {
    say(t('ratna'), state.lang === 'id'
      ? '“Periksa bangku kayu itu. Sesuatu yang lusuh, di sela-selanya.”'
      : '“Check the wooden bench. Something worn, tucked between its slats.”');
  } else if (!state.flags.suitcaseOpen) {
    say(t('ratna'), state.lang === 'id'
      ? '“Koper tua itu… kuncinya kombinasi. Angka-angka itu ada di sekeliling kita, kalau kau jeli.”'
      : '“That old suitcase… its lock is a combination. The numbers are all around us, if you look closely.”');
  } else if (!state.flags.telegraphRead) {
    say(t('ratna'), t('ratnaKey'));
  } else if (!state.flags.drawerOpen) {
    say(t('ratna'), t('ratnaTelegraph'));
  } else if (!state.flags.leverBoxOpen) {
    say(t('ratna'), t('ratnaDrawer'));
  } else if (!state.flags.signalGreen) {
    say(t('ratna'), t('ratnaBox'));
  } else if (!state.flags.trainArrived) {
    say(t('ratna'), t('ratnaGreen'));
  } else {
    say(t('ratna'), t('ratnaTrain'));
  }
}
function examineBench() {
  sfx.click();
  if (!state.flags.ticketFound) {
    state.flags.ticketFound = true;
    giveItem('ticket');
    logStep('ticket');
    renderHUD();
    say(t('narrator'), state.lang === 'id'
      ? 'Di sela bangku kayu kau menemukan sepotong tiket lusuh: “Peron 4, Kursi 7, Gerbong 2”. Angka-angka itu tercatat di jurnalmu.'
      : 'Between the wooden slats you find a worn ticket stub: “Platform 4, Seat 7, Carriage 2”. The numbers are noted in your journal.');
  } else {
    say(t('narrator'), state.lang === 'id'
      ? 'Bangku kayu panjang yang dingin. Di sinilah tiket itu tadi bersembunyi.'
      : 'A long, cold wooden bench. This is where the ticket was hiding.');
  }
}
function examineClock() {
  sfx.click();
  const left = minutesLeft();
  if (state.lang === 'id') {
    say(t('narrator'), left > 0
      ? 'Jam dinding besar itu menunjukkan ' + fmtClock() + ' — tinggal ' + left + ' menit lagi sebelum tengah malam. Dulu ia berhenti di 23:45, tapi sejak kau mulai bergerak, jarumnya ikut berdetak.'
      : 'Jam dinding besar itu menunjukkan 00:00 — tengah malam. Kereta terakhir seharusnya sudah di sini.');
  } else {
    say(t('narrator'), left > 0
      ? 'The great wall clock reads ' + fmtClock() + ' — ' + left + ' minutes left before midnight. It used to stop at 23:45, but since you started moving, its hands have been ticking along.'
      : 'The great wall clock reads 00:00 — midnight. The last train should be here by now.');
  }
}
function examineLoket() {
  sfx.click();
  say(t('narrator'), state.lang === 'id'
    ? 'Loket tiket terkunci rapat. Di balik kaca buramnya hanya ada tumpukan karcis lama dan sebuah lentera yang padam.'
    : 'The ticket office is firmly locked. Behind its cloudy glass there are only old ticket stubs and an unlit lantern.');
}
function examineBoard() {
  sfx.click();
  say(t('narrator'), state.lang === 'id'
    ? 'Papan pengumuman: “KERETA TERAKHIR HALIMUN — 00:00. Penumpang dimohon menunggu di peron. Kabut tebal, harap berhati-hati.”'
    : 'Notice board: “LAST TRAIN HALIMUN — 00:00. Passengers please wait on the platform. Thick fog, mind your step.”');
}
function examineWindow() {
  sfx.click();
  say(t('narrator'), state.lang === 'id'
    ? 'Di balik kaca, kabut bergulung seperti air. Lampu-lampu desa di lembah sesekali berkedip, lalu hilang ditelan putih.'
    : 'Beyond the glass, fog rolls like water. Village lights in the valley flicker, then vanish into white.');
}
function examineFloorboard() {
  sfx.click();
  if (!state.flags.floorboardOpen) {
    state.flags.floorboardOpen = true;
    addJournal(state.lang === 'id' ? 'Papan Lantai Longgar' : 'Loose Floorboard',
      state.lang === 'id'
        ? 'Di bawah papan lantai ada ukiran tua: “Halimun, 1928 — kereta tak pernah meninggalkan penumpangnya.”'
        : 'Under the floorboard an old carving: “Halimun, 1928 — the train never leaves its passengers behind.”');
    say(t('narrator'), state.lang === 'id'
      ? 'Kau mengangkat papan lantai yang longgar. Di bawahnya terukir: “Halimun, 1928 — kereta tak pernah meninggalkan penumpangnya.”'
      : 'You lift the loose floorboard. Beneath it is carved: “Halimun, 1928 — the train never leaves its passengers behind.”');
  } else {
    say(t('narrator'), state.lang === 'id' ? 'Ukiran tua itu masih di sana: Halimun, 1928.' : 'The old carving is still there: Halimun, 1928.');
  }
}

/* ---------------- Teka-teki 1: Koper (4-7-2) ---------------- */
let dials = [0, 0, 0];
function openSuitcase() {
  sfx.click();
  if (state.flags.suitcaseOpen) {
    say(t('narrator'), state.lang === 'id'
      ? 'Koper itu sudah terbuka. Di dalamnya hanya tersisa bau kulit tua dan debu.'
      : 'The suitcase is already open. Inside there is only the smell of old leather and dust.');
    return;
  }
  if (state.selected && state.selected !== 'padlock') { /* memakai item lain di koper tidak perlu */ }
  const m = $('modal');
  $('modal-title').textContent = t('suitcaseTitle');
  const body = $('modal-body');
  body.innerHTML = '<div class="dials">' + [0, 1, 2].map(i =>
    '<div class="dial"><button type="button" data-d="' + i + '" data-dir="1">▲</button>' +
    '<div class="dial-num" id="dial-' + i + '">' + dials[i] + '</div>' +
    '<button type="button" data-d="' + i + '" data-dir="-1">▼</button></div>').join('') + '</div>' +
    '<div class="modal-note">' + t('suitcaseNote') + '</div>';
  const acts = $('modal-actions');
  acts.innerHTML = '';
  const openBtn = document.createElement('button');
  openBtn.type = 'button'; openBtn.textContent = t('openBtn');
  openBtn.addEventListener('click', () => {
    if (dials[0] === 4 && dials[1] === 7 && dials[2] === 2) {
      sfx.unlock(); sfx.success();
      state.flags.suitcaseOpen = true;
      state.suitcaseAnim = 1; // tutup terangkat + kilau emas
      giveItem('key'); giveItem('letter'); giveItem('padlock');
      logStep('suitcase');
      renderHUD();
      m.classList.add('hidden');
      say(t('narrator'), state.lang === 'id'
        ? 'KLIK! Gembok terbuka. Di dalam koper: sebuah Kunci Sinyal kuningan dan sepucuk surat. Bawa keduanya — peron menunggumu.'
        : 'CLICK! The padlock opens. Inside the suitcase: a brass Signal Key and a letter. Take them both — the platform awaits.');
    } else {
      sfx.dial();
      say(t('narrator'), t('wrongCode'));
    }
  });
  const cancel = document.createElement('button');
  cancel.type = 'button'; cancel.textContent = t('close');
  cancel.addEventListener('click', () => { sfx.click(); m.classList.add('hidden'); });
  acts.appendChild(openBtn); acts.appendChild(cancel);
  body.querySelectorAll('button[data-d]').forEach(b => {
    b.addEventListener('click', () => {
      const i = +b.dataset.d;
      dials[i] = (dials[i] + (+b.dataset.dir) + 10) % 10;
      $('dial-' + i).textContent = dials[i];
      sfx.dial();
    });
  });
  m.classList.remove('hidden');
}

/* ---------------- Aksi: Ruang Kepala Stasiun ---------------- */
function readTelegraph() {
  sfx.click();
  state.flags.telegraphRead = true;
  logStep('telegraph');
  renderHUD();
  if (state.lang === 'id') {
    say(t('telegraph'), 'Mesin telegraf berdetak pelan, lalu mencetak selembar kertas: “TIGA … SATU … DUA. — TIGA … SATU … DUA.”');
    say(t('narrator'), 'Tiga — satu — dua. Pesan itu tercatat di jurnalmu. Pasti ini urutan tuas di peron.');
  } else {
    say(t('telegraph'), 'The telegraph machine ticks softly, then prints a strip of paper: “THREE … ONE … TWO. — THREE … ONE … TWO.”');
    say(t('narrator'), 'Three — one — two. The message is noted in your journal. That must be the lever order on the platform.');
  }
}
function examineDesk() {
  sfx.click();
  say(t('narrator'), state.lang === 'id'
    ? 'Meja kerja Kepala Stasiun: tinta, cap stempel, dan secangkir teh yang sudah dingin. Pemiliknya pergi terburu-buru.'
    : 'The Station Master’s desk: ink, a rubber stamp, and a cup of tea gone cold. Its owner left in a hurry.');
}
function openDrawer() {
  sfx.click();
  if (!state.flags.drawerOpen) {
    state.flags.drawerOpen = true;
    state.drawerAnim = 1; // kertas laci meluncur masuk
    logStep('drawer');
    renderHUD();
    say(t('stationmaster'), state.lang === 'id'
      ? 'Di laci kau menemukan catatan tangan: “Bila kabut menelan rel: tuas pertama ke ATAS, tuas kedua ke BAWAH, tuas ketiga ke TENGAH. Jangan sampai tertukar.”'
      : 'In the drawer you find a handwritten note: “When fog swallows the rails: first lever UP, second lever DOWN, third lever MIDDLE. Do not mix them up.”');
  } else {
    say(t('narrator'), state.lang === 'id' ? 'Laci itu kosong sekarang — hanya debu dan bau tinta.' : 'The drawer is empty now — only dust and the smell of ink.');
  }
}
function examineMap() {
  sfx.click();
  say(t('narrator'), state.lang === 'id'
    ? 'Peta dinding jalur Priangan: Halimun ditandai bintang kecil di ujung rel yang menembus pegunungan berkabut.'
    : 'A wall map of the Priangan line: Halimun is marked with a small star at the end of a rail crossing foggy mountains.');
}
function examineCabinet() {
  sfx.click();
  say(t('narrator'), state.lang === 'id'
    ? 'Lemari arsip terkunci. Labelnya: “JADWAL 1928–2026”. Seratus tahun kereta, tersimpan rapi.'
    : 'The archive cabinet is locked. Its label reads: “TIMETABLES 1928–2026”. A hundred years of trains, neatly filed.');
}
function examineCoat() {
  sfx.click();
  say(t('narrator'), state.lang === 'id'
    ? 'Mantel hujan Kepala Stasiun masih basah oleh kabut, dan topinya tergantung miring. Ia baru saja keluar — ke dalam kabut.'
    : 'The Station Master’s raincoat is still damp with fog, his cap hanging askew. He has only just stepped out — into the fog.');
}

/* ---------------- Aksi: Peron & Teka-teki 2: Tuas (3-1-2) ---------------- */
function examineSignal() {
  sfx.click();
  if (state.flags.signalGreen) {
    say(t('narrator'), state.lang === 'id'
      ? 'Lampu sinyal hijau bersinar menembus kabut. Kereta sedang dalam perjalanan.'
      : 'The green signal lamp shines through the fog. The train is on its way.');
    return;
  }
  say(t('narrator'), state.lang === 'id'
    ? 'Tiang sinyal berdiri di samping rel, menghadap mulut terowongan. Lampu di puncaknya MERAH — kereta tak akan datang sebelum lampu ini hijau. Kotak tuasnya ada di sebelah kiri, dekat papan jadwal.'
    : 'The signal post stands beside the rails, facing the tunnel mouth. The lamp at its top is RED — no train will come until this lamp is green. The lever box is to the left, near the schedule board.');
}
function openLeverBox() {
  sfx.click();
  if (state.flags.leverBoxOpen) {
    say(t('narrator'), state.lang === 'id' ? 'Kotak tuas sudah terbuka. Atur tuas-tuasnya.' : 'The lever box is already open. Set the levers.');
    return;
  }
  if (hasItem('key')) {
    state.flags.leverBoxOpen = true;
    sfx.unlock();
    logStep('box');
    renderHUD();
    say(t('narrator'), t('boxOpen'));
  } else {
    say(t('narrator'), t('needKey'));
  }
}
function pullLever(i) {
  if (!state.flags.leverBoxOpen) {
    say(t('narrator'), t('needKey'));
    return;
  }
  if (state.flags.signalGreen) return;
  state.levers[i] = state.levers[i] % 3 + 1;
  sfx.lever();
  checkLevers();
}
function checkLevers() {
  if (state.levers[0] === 3 && state.levers[1] === 1 && state.levers[2] === 2) {
    state.flags.signalGreen = true;
    state.signalFlash = 1; // kilat dramatis lampu hijau
    logStep('signal');
    renderHUD();
    sfx.success();
    setTimeout(() => sfx.whistle(), 600);
    say(t('narrator'), t('leverRight'));
    // kereta mendekat perlahan dari kabut; pop-up baru muncul saat tiba
    state.trainApproaching = true;
    state.trainT = 0;
  } else if (state.levers.every(v => v !== 1) || state.levers[0] === 3 || state.levers[1] === 1 || state.levers[2] === 2) {
    // hanya beri umpan balik bila pemain sudah menggerakkan tuas
    if (state.levers.join('') !== '111') {
      // diam dulu — pemain masih bereksperimen; petunjuk lewat tombol Petunjuk
    }
  }
}
function arriveTrain() {
  state.trainApproaching = false;
  state.flags.trainArrived = true;
  state.trainT = 1;
  logStep('train');
  renderHUD();
  $('finale-text').innerHTML = t('finaleText').replace('sinyal hijau', '<b class="key-red">sinyal hijau</b>').replace('green signal light', '<b class="key-red">green signal light</b>');
  $('finale-title').textContent = t('finaleTitle');
  $('finale-btn').textContent = t('finaleBtn');
  // kereta + uap jadi tontonan dulu ~0,9 detik sebelum banner muncul —
  // kedatangan dramatis, bukan sekadar pop-up
  setTimeout(() => $('finale').classList.remove('hidden'), 900);
}
function examineSchedule() {
  sfx.click();
  say(t('narrator'), state.lang === 'id'
    ? 'Papan jadwal: “HALIMUN — KERETA TERAKHIR 00:00 — tujuan: Bandung. Kereta sebelumnya: 21:30 (telah berangkat).”'
    : 'Schedule board: “HALIMUN — LAST TRAIN 00:00 — destination: Bandung. Previous train: 21:30 (departed).”');
}
function examineCart() {
  sfx.click();
  say(t('narrator'), state.lang === 'id'
    ? 'Gerobak bagasi beroda besi. Ada koper-koper yang tak pernah diambil pemiliknya — menunggu kereta yang sama sepertimu.'
    : 'An iron-wheeled luggage cart. There are suitcases their owners never claimed — waiting for the same train as you.');
}
function examinePBench() {
  sfx.click();
  say(t('narrator'), state.lang === 'id'
    ? 'Bangku peron yang dingin dan basah oleh kabut. Dari sini rel terlihat menghilang ke dalam putih.'
    : 'A cold platform bench, damp with fog. From here the rails can be seen vanishing into white.');
}
function examineTracks() {
  sfx.click();
  say(t('narrator'), state.lang === 'id'
    ? 'Rel baja berlari lurus ke mulut terowongan — lengkung batu gelap di ujung peron. Dari sanalah kereta terakhir akan muncul.'
    : 'Steel rails run straight into the dark mouth of the tunnel — the stone arch at the end of the platform. That is where the last train will appear from.');
}

/* ---------------- Petunjuk bertingkat ---------------- */
let hintTimer = null;
function giveHint() {
  sfx.click();
  const f = state.flags, id = state.lang === 'id';
  let msg;
  if (!f.talkedRatna) msg = id ? 'Bicaralah dengan perempuan berselendang di dekat jendela. Ia menunggumu.' : 'Talk to the woman with the shawl by the window. She is waiting for you.';
  else if (!f.ticketFound) msg = id ? 'Periksa bangku kayu panjang di ruang tunggu — ada sesuatu di sela-selanya.' : 'Check the long wooden bench in the waiting room — something is tucked between its slats.';
  else if (!f.suitcaseOpen) msg = id ? 'Tiket itu menulis “Peron 4, Kursi 7, Gerbong 2” — coba kombinasi 4-7-2 pada koper di atas bangku.' : 'The ticket reads “Platform 4, Seat 7, Carriage 2” — try 4-7-2 on the suitcase on the bench.';
  else if (!f.telegraphRead && !f.drawerOpen) msg = id ? 'Ke Ruang Kepala Stasiun (pintu kiri). Baca mesin telegraf — dan periksa laci mejanya.' : 'Go to the Station Master’s Office (left door). Read the telegraph — and check the desk drawer.';
  else if (!f.leverBoxOpen) msg = id ? 'Ke peron dan buka kotak tuas dengan Kunci Sinyal dari koper.' : 'Go to the platform and open the lever box with the Signal Key from the suitcase.';
  else if (!f.signalGreen) msg = id ? 'Atur tuas sesuai sandi telegraf: tuas 1 ATAS, tuas 2 BAWAH, tuas 3 TENGAH. Klik tuas untuk mengubah posisinya.' : 'Set the levers to the telegraph code: lever 1 UP, lever 2 DOWN, lever 3 MIDDLE. Click a lever to change its position.';
  else msg = id ? 'Kereta datang! Naiklah sebelum tengah malam.' : 'The train is coming! Board before midnight.';
  say(t('hintTitle'), msg);
  // sorot halus semua hotspot 6 detik (tanpa kotak garis, tanpa label permanen)
  state.hintGlow = true;
  clearTimeout(hintTimer);
  hintTimer = setTimeout(() => { state.hintGlow = false; }, 6000);
}
$('btn-hint').addEventListener('click', giveHint);

/* ---------------- Bahasa & Suara ---------------- */
$('btn-lang').addEventListener('click', () => {
  sfx.click();
  state.lang = state.lang === 'id' ? 'en' : 'id';
  applyLang();
  renderInventory(); renderJournal();
  $('scene-label').textContent = t('scene_' + state.scene);
});
function toggleSound() {
  state.sound = !state.sound;
  applyLang();
  if (state.sound) { sfx.click(); setAmbience(true); }
  else setAmbience(false);
}
$('btn-sound').addEventListener('click', toggleSound);
// ambience mulai pada interaksi pertama pemain (autoplay policy: AudioContext
// butuh gestur) — hanya bila suara menyala; setAmbience idempotent.
['pointerdown', 'keydown'].forEach(ev => window.addEventListener(ev, () => { if (state.sound) setAmbience(true); }, { once: true }));
/* Pintasan keyboard gaya referensi (tombol menampilkan [J] [H] [M]):
   Spasi = lanjut dialog, J = jurnal, M = suara, H = petunjuk, 1-6 = pilih slot tas */
document.addEventListener('keydown', e => {
  if (e.key === ' ' && state.dialogOpen) { e.preventDefault(); sfx.click(); nextDialog(); return; }
  const k = e.key.toLowerCase();
  if (k === 'j') toggleJournal();
  else if (k === 'm') toggleSound();
  else if (k === 'h') giveHint();
  else if (k >= '1' && k <= '6') selectSlot(+k - 1);
});
function applyLang() {
  $('btn-lang').textContent = state.lang === 'id' ? 'EN' : 'ID';
  $('btn-journal').innerHTML = t('journal') + ' <span class="kbd">J</span>';
  $('btn-hint').innerHTML = t('hint') + ' <span class="kbd">H</span>';
  $('btn-sound').innerHTML = (state.sound ? t('soundOn') : t('soundOff')) + ' <span class="kbd">M</span>';
  renderJournal(); // judul jurnal ikut progres (· n/8)
  $('journal-close').textContent = t('close');
  $('dialog-next').textContent = t('next');
  $('goal').textContent = t('goal');
  renderHUD(); // judul ikut jam game (· HH:MM)
}

/* ---------------- Navigasi scene ---------------- */
function goScene(name) {
  sfx.step();
  state.fadeDir = 1; state.fadeTarget = name;
}
$('finale-btn').addEventListener('click', () => {
  sfx.whistle(); sfx.success();
  state.flags.won = true;
  $('finale').classList.add('hidden');
  $('victory-text').textContent = t('victoryText');
  $('victory-title').textContent = t('victoryTitle');
  $('victory-sub').textContent = t('victorySub');
  $('victory-restart').textContent = t('again');
  $('victory').classList.remove('hidden');
});
$('victory-restart').addEventListener('click', () => location.reload());

/* ---------------- Partikel: kabut & hujan ---------------- */
const fogBlobs = [];
for (let i = 0; i < 40; i++) fogBlobs.push({ x: rand(0, W), y: rand(0, H), rx: rand(120, 320), ry: rand(28, 70), v: rand(6, 22), a: rand(0.08, 0.20) });
const rain = [];
for (let i = 0; i < 140; i++) rain.push({ x: rand(0, W), y: rand(0, H), l: rand(10, 22), v: rand(420, 700), g: rand(430, 700) });
const ripples = []; // riak air di lantai peron: cincin yang mengembang + memudar
function drawFog(dt) {
  // flat vector: kabut sebagai elips datar navy muda, tetap bergerak pelan
  fogBlobs.forEach(b => {
    b.x += b.v * dt; if (b.x - b.rx > W) b.x = -b.rx;
    const g = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.rx);
    g.addColorStop(0, 'rgba(160,180,220,' + b.a + ')');
    g.addColorStop(1, 'rgba(160,180,220,0)');
    ctx.fillStyle = g; ell(b.x, b.y, b.rx, b.ry); ctx.fill();
  });
}
function drawRain(dt) {
  // hujan miring tertiup angin malam: sudut berubah pelan mengikuti hembusan
  // (bukan garis vertikal statis) — faktor angin 0,24..0,49, ~14-26 derajat
  const wind = 0.45 + 0.10 * Math.sin(state.time * 0.5) + 0.05 * Math.sin(state.time * 1.3 + 2);
  ctx.strokeStyle = 'rgba(180,195,235,0.35)'; ctx.lineWidth = 1.2;
  rain.forEach(r => {
    r.y += r.v * dt; r.x -= r.v * dt * wind;
    if (r.y >= r.g) {
      // tetes menyentuh lantai/genangan -> riak melingkar kecil (~1,2 detik)
      if (ripples.length < 36) ripples.push({ x: r.x, y: r.g + rand(0, 10), r: 2, maxR: rand(9, 17), a: 0.28, life: 0 });
      r.y = -20; r.x = rand(0, W + 100);
      r.g = Math.random() < 0.3 ? rand(610, 675) : rand(430, 700);
    }
    line(r.x, r.y, r.x - r.l * wind, r.y + r.l); ctx.stroke();
  });
  // riak air: cincin elips pipih (perspektif lantai) yang mengembang + memudar
  for (let i = ripples.length - 1; i >= 0; i--) {
    const rp = ripples[i];
    rp.life += dt; rp.r += dt * 13;
    const k = rp.life / 1.2;
    if (k >= 1) { ripples.splice(i, 1); continue; }
    ctx.save();
    ctx.translate(rp.x, rp.y); ctx.scale(1, 0.35);
    ctx.strokeStyle = 'rgba(190,205,240,' + (0.42 * (1 - k)).toFixed(3) + ')';
    ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.arc(0, 0, rp.r, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
}
const mistBands = [];
for (let i = 0; i < 6; i++) mistBands.push({ x: rand(-200, W), y: rand(540, 690), w: rand(320, 580), h: rand(26, 60), v: rand(10, 26), a: rand(0.08, 0.16) });
function drawMist(dt) {
  // lapisan kabut tipis di bawah layar peron: pita horizontal panjang yang
  // bergerak perlahan kiri → kanan, memperkuat dinginnya pegunungan malam
  mistBands.forEach(m => {
    m.x += m.v * dt; if (m.x - m.w / 2 > W) m.x = -m.w / 2;
    ctx.save();
    ctx.translate(m.x, m.y); ctx.scale(1, m.h / m.w);
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, m.w / 2);
    g.addColorStop(0, 'rgba(170,190,225,' + m.a + ')');
    g.addColorStop(1, 'rgba(170,190,225,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, m.w / 2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  });
}
function lanternGlow(x, y, r, strength) {
  // cahaya amber hangat #F7C36F (warna kunci referensi — titik paling terang)
  const g = ctx.createRadialGradient(x, y, 4, x, y, r);
  g.addColorStop(0, 'rgba(247,195,111,' + (0.55 * strength) + ')');
  g.addColorStop(0.5, 'rgba(247,195,111,' + (0.22 * strength) + ')');
  g.addColorStop(1, 'rgba(247,195,111,0)');
  ctx.fillStyle = g; ell(x, y, r, r); ctx.fill();
}
function flame(seed) {
  // kerlap-kerlip api yang tidak beraturan (value noise 1D): target acak baru
  // tiap ~0,12 detik, interpolasi halus — seperti nyala ditiup angin malam,
  // BUKAN denyut sinus beraturan. Amplitudo kecil (±11%), pengali kekuatan glow.
  const t = state.time * 8;
  const i = Math.floor(t), f = t - i;
  const hash = n => { const x = Math.sin(n * 127.1 + seed * 311.7) * 43758.5453; return x - Math.floor(x); };
  const u = f * f * (3 - 2 * f);
  return 0.86 + (hash(i) + (hash(i + 1) - hash(i)) * u) * 0.22;
}
function contactShadow(x, y, w, alpha) {
  // bayangan kontak lembut di bawah karakter/objek (referensi): elips
  // horizontal hitam transparan, blur besar, tepi melebur ke lantai.
  // Digambar SEBELUM objek, tepat di bawah tapak/kakinya.
  const h = Math.max(12, w * 0.14);
  ctx.save();
  ctx.translate(x, y); ctx.scale(1, h / w);
  const g = ctx.createRadialGradient(0, 0, 2, 0, 0, w / 2);
  g.addColorStop(0, 'rgba(0,0,0,' + alpha + ')');
  g.addColorStop(0.65, 'rgba(0,0,0,' + (alpha * 0.5) + ')');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(0, 0, w / 2, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
function lightPool(x, y, w, alpha) {
  // kolam cahaya hangat di lantai (referensi): elips radial amber yang
  // men-tint lantai di depan sumber cahaya, tepi melebur (bukan bentuk kuning solid).
  const h = Math.max(14, w * 0.28);
  ctx.save();
  ctx.translate(x, y); ctx.scale(1, h / w);
  const g = ctx.createRadialGradient(0, 0, 2, 0, 0, w / 2);
  g.addColorStop(0, 'rgba(247,195,111,' + alpha + ')');
  g.addColorStop(0.6, 'rgba(247,195,111,' + (alpha * 0.45) + ')');
  g.addColorStop(1, 'rgba(247,195,111,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(0, 0, w / 2, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
function wallBaseShadow(y, a) {
  // oklusi ambient lembut di pertemuan dinding-lantai (referensi): strip
  // gradien gelap yang memisahkan dinding dari lantai.
  const al = (a === undefined) ? 0.28 : a;
  const g = ctx.createLinearGradient(0, y - 26, 0, y + 26);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(0.5, 'rgba(0,0,0,' + al + ')');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.fillRect(0, y - 26, W, 52);
}

/* ---------------- Pelukis umum ---------------- */
function paintWall(base1, base2) {
  // flat vector: dinding campuran bata cokelat hangat + batu biru-abu (referensi),
  // pola bata deterministik. (argumen warna lama diabaikan)
  ctx.fillStyle = PAL.mortar; ctx.fillRect(0, 0, W, H);
  const bh = 34, bw = 86;
  for (let row = 0; row * bh < H; row++) {
    const off = (row % 2) * bw / 2;
    for (let x = -bw + off; x < W; x += bw) {
      const v = (((row * 7 + Math.floor(x / bw)) % 3) + 3) % 3;
      ctx.fillStyle = v === 0 ? PAL.brick0 : v === 1 ? PAL.brick1 : PAL.brick2;
      ctx.fillRect(x + 2, row * bh + 2, bw - 4, bh - 4);
    }
  }
}
function paintFloor(y, c1, c2) {
  // flat vector: lantai datar (c1) + garis papan tipis
  ctx.fillStyle = c1; ctx.fillRect(0, y, W, H - y);
  ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 2;
  for (let i = 0; i < 9; i++) { const yy = y + 8 + i * 22; line(0, yy, W, yy); ctx.stroke(); }
}
function paintStoneFloor(y) {
  // lantai batu abu-biru interior (referensi): ubin batu deterministik,
  // terang #53524D, gelap #2C3437, hangat di sela (#45443F) — menggantikan
  // strip lantai datar di ruang tunggu & kantor.
  ctx.fillStyle = '#2C3437'; ctx.fillRect(0, y, W, H - y);
  const sh = 28, sw = 76;
  const cols = ['#53524D', '#3A3F45', '#45443F', '#333A42'];
  for (let row = 0; (y + row * sh) < H; row++) {
    const off = (row % 2) * sw / 2;
    for (let x = -sw + off, c = 0; x < W; x += sw, c++) {
      ctx.fillStyle = cols[(row * 3 + c) % 4];
      rr(x + 3, y + row * sh + 3, sw - 6, sh - 6, 7); ctx.fill();
    }
  }
}
function hash2(a, b) {
  // hash deterministik 0..1 (pola acak yang stabil antar frame — screenshot
  // harus identik setiap render)
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
function paintCobble(y0) {
  // lantai peron batu bulat abu-biru DENGAN perspektif (referensi,
  // #53524D terang / #2C3437 gelap): ubin mengecil + makin rapat ke
  // horizon (terowongan), melebar ke bawah (penonton); warna per ubin
  // bervariasi (hash deterministik) + kilau basah di tepi atas ubin.
  ctx.fillStyle = '#2C3437'; ctx.fillRect(0, y0, W, H - y0);
  const cols = ['#53524D', '#3A3F45', '#45443F', '#333A42', '#4a4a45', '#2e3138'];
  let y = y0, row = 0;
  while (y < H) {
    const k = (y - y0) / (H - y0); // 0 jauh (horizon) .. 1 dekat (penonton)
    const sh = 12 + 22 * Math.pow(k, 1.4);
    const sw = 30 + 46 * Math.pow(k, 1.2);
    const off = (row % 2) * sw / 2;
    for (let x = -sw + off, c = 0; x < W; x += sw, c++) {
      ctx.fillStyle = cols[Math.floor(hash2(c * 3 + 1, row * 7 + 2) * 6) % 6];
      rr(x + 2, y + 2, sw - 4, sh - 3, Math.min(9, sh * 0.35)); ctx.fill();
      if (k > 0.35) {
        ctx.fillStyle = 'rgba(220,210,190,' + (0.05 + 0.10 * k).toFixed(3) + ')';
        ctx.fillRect(x + 4, y + 2, sw - 8, 1.5);
      }
    }
    y += sh; row++;
  }
  // kilau basah: pantulan langit di lantai — makin terang ke bawah
  const wet = ctx.createLinearGradient(0, y0, 0, H);
  wet.addColorStop(0, 'rgba(180,190,210,0)');
  wet.addColorStop(1, 'rgba(190,200,215,0.07)');
  ctx.fillStyle = wet; ctx.fillRect(0, y0, W, H - y0);
}
function paintPlanks(x, y, w, h, col) {
  ctx.fillStyle = col; ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 1.5;
  for (let i = 1; i < 6; i++) { line(x, y + i * h / 6, x + w, y + i * h / 6); ctx.stroke(); }
  ctx.strokeStyle = 'rgba(255,220,150,0.12)';
  line(x, y + 2, x + w, y + 2); ctx.stroke();
}
function drawClockFace(x, y, r, mins) {
  // v3 — muka jam painterly: gradasi krem hangat + cincin emas tipis; jarum
  // mengikuti JAM GAME (bukan lagi 23:45 statis)
  const face = ctx.createRadialGradient(x, y, 4, x, y, r);
  face.addColorStop(0, '#fdf6e0'); face.addColorStop(0.75, PAL.cream); face.addColorStop(1, '#d9c9a3');
  ctx.fillStyle = face; ell(x, y, r, r); ctx.fill();
  ctx.strokeStyle = PAL.gold; ctx.lineWidth = 2; ell(x, y, r - 3, r - 3); ctx.stroke();
  ctx.strokeStyle = PAL.ink; ctx.lineWidth = 4; ell(x, y, r, r); ctx.stroke();
  ctx.strokeStyle = PAL.ink; ctx.lineWidth = 2;
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6;
    line(x + Math.sin(a) * (r - 8), y - Math.cos(a) * (r - 8), x + Math.sin(a) * (r - 16), y - Math.cos(a) * (r - 16));
    ctx.stroke();
  }
  const m = (mins === undefined) ? clockMinutes() : mins;
  const ha = ((m / 60 % 12) / 12) * Math.PI * 2, ma = ((m % 60) / 60) * Math.PI * 2;
  ctx.lineWidth = 5; line(x, y, x + Math.sin(ha) * r * 0.5, y - Math.cos(ha) * r * 0.5); ctx.stroke();
  ctx.lineWidth = 3.5; line(x, y, x + Math.sin(ma) * r * 0.78, y - Math.cos(ma) * r * 0.78); ctx.stroke();
  ctx.fillStyle = PAL.ink; ell(x, y, 5, 5); ctx.fill();
}
function drawBench(x, y, w) {
  // flat vector: bangku kayu datar, kontur tipis tegas
  ctx.fillStyle = '#4a3421'; rr(x, y, w, 16, 4); ctx.fill();
  ctx.strokeStyle = PAL.woodLine; ctx.lineWidth = 2; rr(x, y, w, 16, 4); ctx.stroke();
  ctx.fillStyle = '#3a2812'; rr(x, y + 26, w, 14, 4); ctx.fill();
  ctx.strokeStyle = PAL.woodLine; ctx.lineWidth = 2; rr(x, y + 26, w, 14, 4); ctx.stroke();
  ctx.fillStyle = '#241a12';
  ctx.fillRect(x + 8, y + 40, 12, 46); ctx.fillRect(x + w - 20, y + 40, 12, 46);
}
function drawSuitcaseProp(x, y, s) {
  // flat vector: koper kulit datar, kontur tipis tegas, gembok emas #F5C542
  ctx.fillStyle = '#54371f'; rr(x, y, 130 * s, 78 * s, 8); ctx.fill();
  ctx.strokeStyle = PAL.woodLine; ctx.lineWidth = 2; rr(x, y, 130 * s, 78 * s, 8); ctx.stroke();
  ctx.strokeStyle = '#2c1a0c'; ctx.lineWidth = 2;
  line(x + 22 * s, y, x + 22 * s, y + 78 * s); ctx.stroke();
  line(x + 108 * s, y, x + 108 * s, y + 78 * s); ctx.stroke();
  line(x, y + 39 * s, x + 130 * s, y + 39 * s); ctx.stroke();
  // gembok kuningan di tengah
  ctx.fillStyle = PAL.gold; rr(x + 55 * s, y + 28 * s, 20 * s, 22 * s, 3); ctx.fill();
  ctx.strokeStyle = PAL.gold; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(x + 65 * s, y + 28 * s, 8 * s, Math.PI, 0); ctx.stroke();
  ctx.fillStyle = '#241a05'; ell(x + 65 * s, y + 38 * s, 3 * s, 3 * s); ctx.fill();
}
function drawRatna(x, y, s, t) {
  // v3 — Ratna HIDUP (ref: Seventh Tide): figur penuh ~250px, bernapas,
  // berkedip, lentera bergoyang, syal + anak rambut berkibar tertiup angin,
  // pindah berat badan, ketuk kaki. Gradasi painterly di gaun + syal (bukan
  // flat fill), rim light dingin dari kabut + hangat dari lentera.
  const breathe = Math.sin(t * 1.1) * 1.6;           // napas idle: bahu naik-turun
  const lean = Math.sin(t * 0.45) * 2;               // pindah berat badan
  const blink = ((t + 0.6) % 3.7) < 0.13;            // kedip tiap ~3,7 detik
  const sway = Math.sin(t * 0.9) * 2;                // lentera bergoyang
  const wave = Math.sin(t * 2.2) * 4 + Math.sin(t * 3.7) * 1.5; // ujung syal berkibar
  const strand = Math.sin(t * 1.7 + 1) * 2;          // anak rambut tertiup angin
  const tapPh = t % 2.4;                             // ketuk kaki tiap ~2,4 detik
  const tap = tapPh < 0.35 ? Math.sin(tapPh / 0.35 * Math.PI) * 3 : 0;
  const bx = x + lean; // pusat tubuh (bergeser pelan)
  // sepatu mengintip dari bawah hem: belakang diam, depan mengetuk
  ctx.fillStyle = '#14100c';
  ell(bx - 38 * s, y + 188 * s, 10 * s, 5 * s); ctx.fill();
  ell(bx + 38 * s, y + (188 - tap) * s, 10 * s, 5 * s); ctx.fill();
  // gaun panjang: gradasi painterly navy → plum gelap + lipatan + trim emas di hem
  const gown = ctx.createLinearGradient(0, y + 30 * s, 0, y + 192 * s);
  gown.addColorStop(0, '#322c52'); gown.addColorStop(0.6, '#241f3d'); gown.addColorStop(1, '#171226');
  ctx.fillStyle = gown;
  ctx.beginPath();
  ctx.moveTo(bx - 36 * s, y + 190 * s);
  ctx.quadraticCurveTo(bx - 32 * s, y + 90 * s, bx - 13 * s, y + (36 - breathe) * s);
  ctx.lineTo(bx + 13 * s, y + (36 - breathe) * s);
  ctx.quadraticCurveTo(bx + 32 * s, y + 90 * s, bx + 36 * s, y + 190 * s);
  ctx.quadraticCurveTo(bx, y + (194 + Math.sin(t * 0.9) * 2) * s, bx - 36 * s, y + 190 * s);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = PAL.ink; ctx.lineWidth = 2; ctx.stroke();
  // lipatan gaun: garis lengkung redup
  ctx.strokeStyle = 'rgba(200,180,240,0.14)'; ctx.lineWidth = 2;
  [[-20, 70, -14, 150], [0, 80, 2, 160], [20, 70, 14, 150]].forEach(f => {
    ctx.beginPath();
    ctx.moveTo(bx + f[0] * s, y + f[1] * s);
    ctx.quadraticCurveTo(bx + (f[0] + 4) * s, y + ((f[1] + f[3]) / 2) * s, bx + f[2] * s, y + f[3] * s);
    ctx.stroke();
  });
  // trim emas di hem
  ctx.strokeStyle = 'rgba(247,195,111,0.5)'; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(bx - 34 * s, y + 184 * s);
  ctx.quadraticCurveTo(bx, y + (189 + Math.sin(t * 0.9) * 2) * s, bx + 34 * s, y + 184 * s);
  ctx.stroke();
  // selendang marun: gradasi + tepi tenun emas + ekor yang berkibar
  const shawl = ctx.createLinearGradient(bx - 26 * s, y + 22 * s, bx + 26 * s, y + 90 * s);
  shawl.addColorStop(0, '#a03a48'); shawl.addColorStop(1, '#6e2029');
  ctx.fillStyle = shawl;
  ctx.beginPath();
  ctx.moveTo(bx - 26 * s, y + (42 - breathe) * s);
  ctx.quadraticCurveTo(bx, y + (22 - breathe) * s, bx + 26 * s, y + (42 - breathe) * s);
  ctx.quadraticCurveTo(bx + 24 * s, y + 78 * s, bx + 8 * s, y + (86 - breathe) * s);
  ctx.lineTo(bx - 8 * s, y + (86 - breathe) * s);
  ctx.quadraticCurveTo(bx - 24 * s, y + 78 * s, bx - 26 * s, y + (42 - breathe) * s);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = PAL.ink; ctx.lineWidth = 2; ctx.stroke();
  // tepi tenun: garis putus-putus emas di bawah syal
  ctx.strokeStyle = 'rgba(247,195,111,0.65)'; ctx.lineWidth = 1.5; ctx.setLineDash([4, 3]);
  ctx.beginPath();
  ctx.moveTo(bx - 22 * s, y + (76 - breathe) * s);
  ctx.quadraticCurveTo(bx, y + (84 - breathe) * s, bx + 22 * s, y + (76 - breathe) * s);
  ctx.stroke(); ctx.setLineDash([]);
  // ekor syal berkibar ke kanan (tertiup angin malam)
  ctx.fillStyle = '#7a2430';
  ctx.beginPath();
  ctx.moveTo(bx + 22 * s, y + (48 - breathe) * s);
  ctx.quadraticCurveTo(bx + 40 * s + wave, y + (58 - breathe) * s, bx + 44 * s + wave, y + (86 - breathe) * s);
  ctx.quadraticCurveTo(bx + 34 * s, y + (88 - breathe) * s, bx + 28 * s, y + (72 - breathe) * s);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(247,195,111,0.4)'; ctx.lineWidth = 1.5; ctx.stroke();
  // lengan ke lentera (ikut napas + goyangan)
  ctx.strokeStyle = '#262138'; ctx.lineWidth = 11 * s; ctx.lineCap = 'round';
  line(bx + 12 * s, y + (62 - breathe) * s, bx + 46 * s + sway, y + 88 * s); ctx.stroke();
  ctx.fillStyle = '#e8c39a'; ell(bx + 46 * s + sway, y + 88 * s, 5 * s, 5 * s); ctx.fill();
  // kepala: kulit bergradasi + sanggul + jepit emas + highlight rambut
  const skin = ctx.createRadialGradient(bx - 4 * s, y + 6 * s, 2, bx, y + 12 * s, 18 * s);
  skin.addColorStop(0, '#f0cfa8'); skin.addColorStop(1, '#dfae7e');
  ctx.fillStyle = skin; ell(bx, y + 12 * s, 15 * s, 17 * s); ctx.fill();
  ctx.strokeStyle = PAL.ink; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#1c1410';
  ell(bx, y - 2 * s, 16 * s, 10 * s); ctx.fill();
  ell(bx + 2 * s, y - 12 * s, 8 * s, 7 * s); ctx.fill();
  ctx.strokeStyle = 'rgba(180,120,70,0.7)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(bx - 3 * s, y - 4 * s, 12 * s, Math.PI * 1.1, Math.PI * 1.7); ctx.stroke();
  ctx.beginPath(); ctx.arc(bx + 4 * s, y - 6 * s, 10 * s, Math.PI * 1.2, Math.PI * 1.6); ctx.stroke();
  ctx.fillStyle = PAL.gold; ell(bx + 6 * s, y - 12 * s, 2.5 * s, 2.5 * s); ctx.fill();
  // anak rambut di pipi, berkibar
  ctx.strokeStyle = '#1c1410'; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(bx - 13 * s, y - 2 * s);
  ctx.quadraticCurveTo(bx - 18 * s + strand, y + 12 * s, bx - 14 * s + strand, y + 26 * s);
  ctx.stroke();
  // wajah: alis, mata (berkedip), pipi merona, bibir
  ctx.strokeStyle = '#1c1410'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(bx - 9 * s, y + 5 * s); ctx.lineTo(bx - 2 * s, y + 4 * s); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(bx + 3 * s, y + 4 * s); ctx.lineTo(bx + 10 * s, y + 5 * s); ctx.stroke();
  ctx.fillStyle = '#1c1410';
  if (blink) {
    line(bx - 7 * s, y + 10 * s, bx - 3 * s, y + 10 * s); ctx.stroke();
    line(bx + 4 * s, y + 10 * s, bx + 8 * s, y + 10 * s); ctx.stroke();
  } else {
    ell(bx - 5 * s, y + 10 * s, 1.8 * s, 2.4 * s); ctx.fill();
    ell(bx + 6 * s, y + 10 * s, 1.8 * s, 2.4 * s); ctx.fill();
  }
  ctx.fillStyle = 'rgba(200,90,90,0.35)';
  ell(bx - 9 * s, y + 17 * s, 3.5 * s, 2.5 * s); ctx.fill();
  ell(bx + 10 * s, y + 17 * s, 3.5 * s, 2.5 * s); ctx.fill();
  ctx.strokeStyle = '#8a2f3c'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(bx - 2 * s, y + 22 * s); ctx.lineTo(bx + 3 * s, y + 22 * s); ctx.stroke();
  // rim light: dingin dari kabut (kiri), hangat dari lentera (kanan)
  ctx.strokeStyle = 'rgba(160,190,235,0.30)'; ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(bx - 30 * s, y + 180 * s);
  ctx.quadraticCurveTo(bx - 32 * s, y + 90 * s, bx - 13 * s, y + (40 - breathe) * s);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(247,195,111,0.35)'; ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(bx + 30 * s, y + 180 * s);
  ctx.quadraticCurveTo(bx + 32 * s, y + 90 * s, bx + 13 * s, y + (40 - breathe) * s);
  ctx.stroke();
  // lentera di tangan — apinya berkerlip ditiup angin malam
  lanternGlow(bx + 52 * s + sway, y + 104 * s, 70, flame(0));
  ctx.fillStyle = '#141c30'; rr(bx + 44 * s + sway, y + 90 * s, 16 * s, 26 * s, 3); ctx.fill();
  ctx.fillStyle = PAL.gold; rr(bx + 47 * s + sway, y + 95 * s, 10 * s, 16 * s, 2); ctx.fill();
  ctx.fillStyle = '#fdf0b8'; rr(bx + 49 * s + sway, y + 99 * s, 6 * s, 8 * s, 1); ctx.fill();
  ctx.strokeStyle = PAL.gold; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(bx + 52 * s + sway, y + 90 * s, 6 * s, Math.PI, 0); ctx.stroke();
}
function drawRatnaSprite(t) {
  // v3.2 — Ratna dari sprite ilustrasi (fallback ke figur vektor bila
  // sprite belum/gagal dimuat). Napas + pindah berat badan + kedip +
  // lentera bergoyang + syal berkibar — sama seperti v3, lewat transform.
  if (!IMG.ratna) { drawRatna(945, 281, 1.15, t); return; }
  // rim light dingin dari kabut/jendela di belakangnya — siluet terangkat dari dinding gelap
  const rim = ctx.createRadialGradient(905, 320, 4, 905, 320, 110);
  rim.addColorStop(0, 'rgba(170,200,240,0.38)');
  rim.addColorStop(1, 'rgba(170,200,240,0)');
  ctx.fillStyle = rim; ell(905, 320, 110, 110); ctx.fill();
  const lean = Math.sin(t * 0.45) * 2;        // pindah berat badan
  const blink = ((t + 0.6) % 3.7) < 0.2;      // kedip tiap ~3,7 dtk, 0,2 dtk
  const sway = Math.sin(t * 0.9) * 2;         // lentera bergoyang
  const flutter = Math.sin(t * 2.2) * 0.03 + Math.sin(t * 3.7) * 0.012; // syal
  ctx.save(); // napas: skala vertikal di sekitar kaki (945,500)
  ctx.translate(945 + lean, 500);
  ctx.scale(1, 1 + Math.sin(t * 1.1) * 0.008);
  ctx.translate(-945, -500);
  ctx.drawImage(IMG.ratna, RATNA_IMG.x, RATNA_IMG.y, RATNA_IMG.w, RATNA_IMG.h);
  if (IMG.scarf) { // syal terpisah di atas bahu — berkibar di sekitar bahu
    ctx.save();
    ctx.translate(942, 322); ctx.rotate(flutter); ctx.translate(-942, -322);
    ctx.drawImage(IMG.scarf, SCARF_IMG.x, SCARF_IMG.y, SCARF_IMG.w, SCARF_IMG.h);
    ctx.restore();
  }
  if (blink) { // kedip: garis bulu mata di atas mata lukisan
    ctx.strokeStyle = '#1c1410'; ctx.lineWidth = 1.5; ctx.lineCap = 'round';
    line(RATNA_EYE_L.x - 2, RATNA_EYE_L.y, RATNA_EYE_L.x + 2, RATNA_EYE_L.y); ctx.stroke();
    line(RATNA_EYE_R.x - 2, RATNA_EYE_R.y, RATNA_EYE_R.x + 2, RATNA_EYE_R.y); ctx.stroke();
  }
  ctx.restore();
  lanternGlow(RATNA_LANTERN.x + lean + sway, RATNA_LANTERN.y, 70, flame(0));
}
function drawCloud(cx, cy, s) {
  // awan lembut: gumpalan lingkaran bergradasi radial (tepi berbulu, memudar
  // ke transparan), LEBIH TERANG dari langit — diterangi senja, bukan noda
  // gelap. Satu gumpalan = 5 lingkaran tumpang tindih, bukan satu elips solid.
  const puffs = [
    [0, 0, 1.0], [-0.95, 0.18, 0.7], [0.95, 0.18, 0.75],
    [-0.5, -0.28, 0.6], [0.5, -0.22, 0.65],
  ];
  for (const [dx, dy, r] of puffs) {
    const px = cx + dx * 24 * s, py = cy + dy * 11 * s, pr = 15 * s * r;
    const g = ctx.createRadialGradient(px, py, 0, px, py, pr);
    g.addColorStop(0, 'rgba(240,205,170,0.55)');
    g.addColorStop(1, 'rgba(240,205,170,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(px, py, pr, 0, Math.PI * 2); ctx.fill();
  }
}
function drawWindowFog(x, y, w, h) {
  // flat vector: jendela malam — kaca bergradasi senja (navy ke oranye di bawah,
  // seperti referensi), kabut datar, lampu pelabuhan emas
  ctx.fillStyle = PAL.panel; rr(x, y, w, h, 6); ctx.fill();
  const sg = ctx.createLinearGradient(0, y + 6, 0, y + h - 6);
  sg.addColorStop(0, '#101E27'); sg.addColorStop(0.6, '#19344F'); sg.addColorStop(1, '#B88A68');
  ctx.fillStyle = sg; rr(x + 6, y + 6, w - 12, h - 12, 4); ctx.fill();
  // bulan kecil + siluet kapal di kejauhan
  ctx.fillStyle = '#f2e8d5'; ell(x + w - 30, y + 26, 7, 7); ctx.fill();
  ctx.fillStyle = '#0b1220';
  ctx.fillRect(x + 18, y + h - 34, 46, 6);
  ctx.strokeStyle = '#0b1220'; ctx.lineWidth = 2;
  line(x + 30, y + h - 34, x + 30, y + h - 62); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 32, y + h - 60); ctx.lineTo(x + 48, y + h - 36); ctx.lineTo(x + 32, y + h - 36); ctx.closePath(); ctx.fill();
  // awan senja yang lembut (lebih terang dari langit, tepi berbulu) —
  // BUKAN elips solid gelap: elips #223E56 sebelumnya dibaca sebagai noda
  drawCloud(x + w * 0.3, y + h * 0.6, 0.9);
  drawCloud(x + w * 0.7, y + h * 0.35, 1.0);
  // lampu-lampu pelabuhan di kejauhan: titik emas datar
  ctx.fillStyle = PAL.gold;
  ctx.fillRect(x + 22, y + h - 42, 6, 6);
  ctx.fillRect(x + 52, y + h - 30, 5, 5);
  ctx.fillRect(x + w - 52, y + h - 46, 6, 6);
  ctx.fillRect(x + w - 26, y + h - 28, 5, 5);
  // cahaya emas hangat di ambang jendela
  const wg = ctx.createRadialGradient(x + w / 2, y + h - 10, 2, x + w / 2, y + h - 10, 90);
  wg.addColorStop(0, 'rgba(247,195,111,0.28)'); wg.addColorStop(1, 'rgba(247,195,111,0)');
  ctx.fillStyle = wg; ell(x + w / 2, y + h - 10, 90, 40); ctx.fill();
  // kusen: kontur tipis tegas warna gelap (emas hanya untuk cahaya, bukan garis)
  ctx.strokeStyle = PAL.ink; ctx.lineWidth = 2; rr(x, y, w, h, 6); ctx.stroke();
  ctx.lineWidth = 4;
  line(x + w / 2, y, x + w / 2, y + h); ctx.stroke();
  line(x, y + h / 2, x + w, y + h / 2); ctx.stroke();
}

/* ---------------- Scene: Ruang Tunggu ---------------- */
function drawWaiting(dt) {
  // v3.2 — backdrop lukisan (loket, jendela, papan, bangku, koper, lantai
  // sudah dilukis di gambar; jam + teks + Ratna + pintu tetap digambar kode)
  if (IMG.bg.waiting) ctx.drawImage(IMG.bg.waiting, 0, 0, W, H);
  else { ctx.fillStyle = '#101728'; ctx.fillRect(0, 0, W, H); }
  // bayangan kontak + light pool (referensi) — di atas lantai, di bawah objek:
  // bangku, koper, Ratna, loket, pintu navigasi, lentera meja.
  contactShadow(430, 518, 280, 0.55);  // bangku
  contactShadow(545, 510, 150, 0.55);  // koper
  contactShadow(945, 502, 112, 0.6);   // Ratna v3 (lebih besar) — di bawah kakinya
  contactShadow(175, 412, 190, 0.35);  // loket
  contactShadow(1205, 422, 130, 0.35); // pintu PERON
  contactShadow(65, 422, 130, 0.35);   // pintu KANTOR
  contactShadow(190, 512, 60, 0.4);    // meja kecil lentera
  lightPool(997, 505, 150, 0.28);       // kolam cahaya lentera Ratna
  lightPool(190, 512, 110, 0.25);       // kolam cahaya lentera meja
  lightPool(780, 575, 200, 0.18);       // tumpahan cahaya jendela di lantai
  // jendela berkabut sudah dilukis (bulan + kapal + lampu di kaca)
  // jam dinding BERJALAN (v3): panel digeser ke bawah — topbar kini dua baris
  // (judul + HUD) setinggi ~77px; jam menunjukkan waktu game + hitung mundur
  ctx.fillStyle = PAL.panel; rr(566, 85, 154, 154, 10); ctx.fill();
  ctx.strokeStyle = PAL.panelLine; ctx.lineWidth = 2; rr(566, 85, 154, 154, 10); ctx.stroke();
  drawClockFace(643, 162, 58);
  ctx.fillStyle = PAL.gold; ctx.font = 'bold 15px "Stasiun Display", Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText(fmtClock(), 643, 262);
  // loket tiket (kiri) — strukturnya sudah dilukis; tinggal teksnya
  ctx.fillStyle = PAL.gold; ctx.font = 'bold 16px "Stasiun Display", Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText('LOKET', 175, 330);
  ctx.font = '13px Georgia'; ctx.fillText('TERKUNCI', 175, 352);
  // papan pengumuman — papannya sudah dilukis (kertas krem kosong, x 1087-1207); teks di tengah kertas
  ctx.fillStyle = '#1c1c34'; ctx.font = 'bold 11px Georgia'; ctx.textAlign = 'center';
  ctx.fillText('KERETA', 1147, 152); ctx.fillText('TERAKHIR', 1147, 166);
  ctx.fillText('00:00', 1147, 182);
  ctx.fillStyle = '#7a1f1f'; ctx.font = '11px Georgia';
  ctx.fillText('Peron 4', 1147, 202); ctx.fillText('Kabut tebal', 1147, 216);
  ctx.fillText('Hati-hati', 1147, 230);
  // bangku + koper sudah dilukis; tiket di atas bangku tetap digambar kode
  // cahaya hangat pada gembok koper — hotspot terbaca dari objeknya, tanpa kotak
  lanternGlow(545, 469, 70, 0.45);
  if (state.flags.suitcaseOpen) {
    // koper terbuka: gambar ulang menutupi koper lukisan (500,395,160,117)
    // tutup terangkat + dasar berisi kunci & surat + kilau emas saat baru dibuka
    ctx.fillStyle = '#54371f'; rr(500, 395, 160, 40, 6); ctx.fill();
    ctx.strokeStyle = PAL.woodLine; ctx.lineWidth = 2; rr(500, 395, 160, 40, 6); ctx.stroke();
    ctx.fillStyle = '#54371f'; rr(500, 435, 160, 77, 6); ctx.fill();
    ctx.strokeStyle = PAL.woodLine; ctx.lineWidth = 2; rr(500, 435, 160, 77, 6); ctx.stroke();
    ctx.fillStyle = PAL.cream; rr(510, 445, 140, 57, 3); ctx.fill();
    ctx.fillStyle = PAL.gold; // kunci sinyal kecil
    ctx.fillRect(528, 468, 22, 6); ctx.beginPath(); ctx.arc(554, 471, 5, 0, 7); ctx.fill();
    ctx.fillStyle = '#fbf4de'; rr(596, 458, 34, 22, 2); ctx.fill(); // surat
    ctx.fillStyle = '#7a1f1f'; ell(613, 469, 4, 4); ctx.fill(); // segel merah
    if (state.suitcaseAnim > 0) {
      const a = state.suitcaseAnim;
      const sg = ctx.createRadialGradient(580, 470, 4, 580, 470, 90);
      sg.addColorStop(0, 'rgba(247,195,111,' + (0.55 * a) + ')');
      sg.addColorStop(1, 'rgba(247,195,111,0)');
      ctx.fillStyle = sg; ell(580, 470, 90, 90); ctx.fill();
    }
    ctx.fillStyle = PAL.gold; ctx.font = '13px Georgia'; ctx.textAlign = 'center';
    ctx.fillText('Koper terbuka', 580, 530);
  }
  if (!state.flags.ticketFound) {
    ctx.save(); ctx.translate(500, 452); ctx.rotate(-0.2);
    ctx.fillStyle = PAL.cream; ctx.fillRect(-16, -8, 32, 16);
    ctx.fillStyle = '#7a1f1f'; ctx.font = 'bold 9px Georgia'; ctx.textAlign = 'center';
    ctx.fillText('4·7·2', 0, 3); ctx.restore();
  }
  // papan lantai longgar (tersembunyi, kilau halus bila sudah dibuka)
  if (state.flags.floorboardOpen) {
    ctx.fillStyle = '#1c1410'; ctx.fillRect(640, 560, 120, 10);
    ctx.fillStyle = PAL.gold; ctx.font = '11px Georgia'; ctx.textAlign = 'center';
    ctx.fillText('“Halimun, 1928”', 700, 588);
  }
  // Ratna di dekat jendela — v3.2 sprite ilustrasi, kaki di garis lantai (y 500)
  drawRatnaSprite(state.time);
  // lentera amber di atas meja kecil — lenteranya sudah dilukis; tinggal cahayanya
  lanternGlow(190, 470, 90, 0.8 * flame(2.7));
  // pintu navigasi
  drawNavDoor(1150, 300, '→', 'PERON');
  drawNavDoor(10, 300, '←', 'KANTOR');
}
function drawNavDoor(x, y, arrow, label) {
  // v3.10 kertas KRAKEN: backing gelap kasar + panel kertas hangat #e9d7a6,
  // teks gelap serif. Geometri SAMA (110x120 di posisi yang sama) — area
  // klik dan fungsi navigasi tidak berubah.
  ctx.fillStyle = '#1d2637'; rr(x - 6, y - 6, 122, 132, 10); ctx.fill(); // backing gelap
  ctx.fillStyle = '#e9d7a6'; rr(x, y, 110, 120, 6); ctx.fill(); // kertas hangat
  ctx.fillStyle = 'rgba(150,105,45,.14)'; // noda usia di sudut kertas
  ctx.beginPath(); ctx.ellipse(x + 22, y + 18, 20, 10, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(x + 90, y + 102, 18, 9, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#2b2b2b'; ctx.lineWidth = 2; rr(x, y, 110, 120, 6); ctx.stroke();
  ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x + 18, y + 70); ctx.lineTo(x + 92, y + 70); ctx.stroke(); // garis tipis gelap
  ctx.fillStyle = '#2b2b2b'; ctx.font = 'bold 34px "Stasiun Display", Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText(arrow, x + 55, y + 58);
  ctx.font = 'bold 13px "Stasiun Display", Georgia, serif'; ctx.fillText(label, x + 55, y + 92);
}

/* ---------------- Kereta mendekat ---------------- */
/* Kepulan uap lokomotif: gumpalan putih tipis yang naik, mengembang, memudar
   (~1,5 detik), tertiup angin ke kiri — muncul selama kereta mendekat dan
   sesaat setelah tiba. */
const steam = [];
let steamAcc = 0;
function drawTrain(t, dt) {
  // flat vector: lokomotif uap siluet navy datar + kontur tipis emas, jendela emas
  // t: 0 = jauh di kabut (kecil, redup) ... 1 = tiba di peron (besar, terang)
  const s = 0.22 + 0.9 * t;                   // skala lokomotif
  const cx = 640, cy = 400 + 140 * t;          // dari mulut terowongan menuju rel depan penonton
  const w = 300 * s, h = 75 * s;
  const pulse = 0.75 + Math.sin(state.time * 2.4) * 0.25;
  const alpha = 0.25 + 0.75 * t;
  // sorot lampu depan menembus kabut (emas #F5C542)
  const hg = ctx.createRadialGradient(cx, cy, 4, cx, cy, 150 * s + 40);
  hg.addColorStop(0, 'rgba(247,195,111,' + (0.95 * pulse * alpha) + ')');
  hg.addColorStop(0.4, 'rgba(247,195,111,' + (0.4 * pulse * alpha) + ')');
  hg.addColorStop(1, 'rgba(247,195,111,0)');
  ctx.fillStyle = hg; ell(cx, cy, 150 * s + 40, 150 * s + 40); ctx.fill();
  // dua berkas cahaya kuning menembus kabut ke arah rel (lebih terang + panjang)
  ctx.save(); ctx.globalAlpha = 0.45 * alpha;
  ctx.fillStyle = 'rgba(247,195,111,0.55)';
  ctx.beginPath();
  ctx.moveTo(cx - 42 * s, cy + 8 * s); ctx.lineTo(cx - 130 * s, cy + 120 * s); ctx.lineTo(cx + 20 * s, cy + 120 * s); ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(cx + 42 * s, cy + 8 * s); ctx.lineTo(cx - 20 * s, cy + 120 * s); ctx.lineTo(cx + 130 * s, cy + 120 * s); ctx.closePath(); ctx.fill();
  ctx.restore();
  // bayangan kontak lembut di bawah lokomotif (referensi)
  contactShadow(cx, cy + h / 2 + 8 * s, w * 1.15, 0.4 * alpha);
  // badan lokomotif (siluet datar) + kontur emas + jendela emas + dua lampu depan
  ctx.save(); ctx.globalAlpha = alpha;
  ctx.fillStyle = '#141a2e'; rr(cx - w / 2, cy - h / 2, w, h, 12 * s); ctx.fill();
  ctx.strokeStyle = PAL.gold; ctx.lineWidth = 2; rr(cx - w / 2, cy - h / 2, w, h, 12 * s); ctx.stroke();
  ctx.fillStyle = PAL.gold;
  for (let i = 0; i < 4; i++) ctx.fillRect(cx - w / 2 + 22 * s + i * 70 * s, cy - h / 2 + 19.5 * s, 40 * s, 26 * s);
  // kondektur di jendela kabin (v3): siluet yang melongok keluar + lentera
  // kecil — figur kedua yang hidup, baru terbaca saat kereta cukup dekat
  if (t > 0.45) {
    const ca = Math.min(1, (t - 0.45) / 0.3);
    ctx.save(); ctx.globalAlpha = alpha * ca;
    const wx = cx + 82 * s, wy = cy - h / 2 + 19.5 * s; // jendela kabin (paling kanan)
    ctx.fillStyle = '#0d1120';
    ctx.beginPath();
    ctx.moveTo(wx + 2 * s, wy + 26 * s);
    ctx.lineTo(wx + 6 * s, wy + 12 * s);
    ctx.lineTo(wx + 34 * s, wy + 12 * s);
    ctx.lineTo(wx + 38 * s, wy + 26 * s);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e8c39a'; ell(cx + 102 * s, wy - 4 * s, 8 * s, 9 * s); ctx.fill();
    ctx.strokeStyle = '#0d1120'; ctx.lineWidth = 2 * s; ell(cx + 102 * s, wy - 4 * s, 8 * s, 9 * s); ctx.stroke();
    ctx.fillStyle = '#0d1120';
    ctx.beginPath(); ctx.arc(cx + 102 * s, wy - 6 * s, 9 * s, Math.PI, 0); ctx.fill();
    ctx.fillRect(cx + 92 * s, wy - 8 * s, 20 * s, 3 * s);
    ctx.fillStyle = PAL.gold; ell(cx + 118 * s, wy + 16 * s, 4 * s, 5 * s); ctx.fill();
    ctx.restore();
  }
  // halo di tiap lampu depan (sorot kuning yang menembus kabut)
  [-42, 42].forEach(dx => {
    const hl = ctx.createRadialGradient(cx + dx * s, cy, 2, cx + dx * s, cy, 34 * s);
    hl.addColorStop(0, 'rgba(255,248,208,0.8)');
    hl.addColorStop(1, 'rgba(255,248,208,0)');
    ctx.fillStyle = hl; ell(cx + dx * s, cy, 34 * s, 34 * s); ctx.fill();
  });
  ctx.fillStyle = '#fff8d0';
  ell(cx - 42 * s, cy, 14 * s, 14 * s); ctx.fill();
  ell(cx + 42 * s, cy, 14 * s, 14 * s); ctx.fill();
  // cerobong uap di atap (lokomotif uap): batang gelap + tutup, kontur emas
  const chX = cx - 70 * s, chTop = cy - h / 2 - 24 * s;
  ctx.fillStyle = '#1c2233'; ctx.fillRect(chX - 9 * s, chTop, 18 * s, 24 * s);
  ctx.fillStyle = '#1c2233'; rr(chX - 13 * s, chTop - 6 * s, 26 * s, 8 * s, 3); ctx.fill();
  ctx.strokeStyle = PAL.gold; ctx.lineWidth = 1.5; rr(chX - 13 * s, chTop - 6 * s, 26 * s, 8 * s, 3); ctx.stroke();
  ctx.restore();
  // kepulan uap dari cerobong: muncul berkala selama mendekat, lebih jarang setelah tiba
  if (dt) {
    steamAcc += dt;
    const rate = state.trainApproaching ? 0.10 : 0.3;
    while (steamAcc >= rate) {
      steamAcc -= rate;
      if (steam.length < 24) steam.push({
        x: chX + rand(-6, 6) * s, y: chTop - 4 * s,
        r: (4 + rand(0, 3)) * s, maxR: (18 + rand(0, 12)) * s,
        vx: -14 - rand(0, 10), vy: -34 - rand(0, 20), life: 0,
      });
    }
    steam.forEach(p => { p.life += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += (p.maxR - p.r) * dt * 1.8; });
    for (let i = steam.length - 1; i >= 0; i--) if (steam[i].life > 1.8) steam.splice(i, 1);
  }
  steam.forEach(p => {
    const k = Math.max(0, 1 - p.life / 1.8);
    const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
    g.addColorStop(0, 'rgba(235,240,250,' + (0.42 * k * alpha).toFixed(3) + ')');
    g.addColorStop(1, 'rgba(235,240,250,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  });
}
function drawTrainSprite(t, dt) {
  // v3.2 — kereta dari sprite ilustrasi (fallback ke lokomotif vektor bila
  // sprite belum/gagal dimuat). Posisi lampu + cerobong diukur dari sprite.
  if (!IMG.train) { drawTrain(t, dt); return; }
  const s = 0.22 + 0.9 * t;
  const cx = 640, cy = 400 + 140 * t;
  const w = 300 * s, h = 200 * s; // sprite 3:2 — lebih tinggi dari siluet vektor (cerobong + uap)
  const x0 = cx - w / 2, y0 = cy - h / 2;
  const pulse = 0.75 + Math.sin(state.time * 2.4) * 0.25;
  const alpha = 0.25 + 0.75 * t;
  // posisi lampu depan + cerobong (fraksi sprite, diukur dari aset)
  const hlL = { x: x0 + 0.19 * w, y: y0 + 0.74 * h };
  const hlR = { x: x0 + 0.44 * w, y: y0 + 0.63 * h };
  const chim = { x: x0 + 0.365 * w, y: y0 + 0.03 * h };
  const cond = { x: x0 + 0.85 * w, y: y0 + 0.508 * h };
  // sorot lampu depan menembus kabut (dari kedua lampu) — titik paling dramatis
  [hlL, hlR].forEach(p => {
    const hg = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, 150 * s + 50);
    hg.addColorStop(0, 'rgba(247,195,111,' + (0.95 * pulse * alpha) + ')');
    hg.addColorStop(0.4, 'rgba(247,195,111,' + (0.45 * pulse * alpha) + ')');
    hg.addColorStop(1, 'rgba(247,195,111,0)');
    ctx.fillStyle = hg; ell(p.x, p.y, 150 * s + 50, 150 * s + 50); ctx.fill();
  });
  // dua berkas cahaya kuning ke arah rel (dari lampu, menyebar ke bawah) — lebih panjang + terang
  ctx.save(); ctx.globalAlpha = 0.65 * alpha;
  ctx.fillStyle = 'rgba(247,195,111,0.6)';
  ctx.beginPath();
  ctx.moveTo(hlL.x - 6 * s, hlL.y); ctx.lineTo(hlL.x - 130 * s, hlL.y + 140 * s); ctx.lineTo(hlL.x + 40 * s, hlL.y + 140 * s); ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(hlR.x + 6 * s, hlR.y); ctx.lineTo(hlR.x - 40 * s, hlR.y + 140 * s); ctx.lineTo(hlR.x + 130 * s, hlR.y + 140 * s); ctx.closePath(); ctx.fill();
  ctx.restore();
  // bayangan kontak di bawah lokomotif
  contactShadow(cx, y0 + h * 0.97 + 8 * s, w * 1.15, 0.4 * alpha);
  // sprite lokomotif + cahaya lentera kondektur
  ctx.save(); ctx.globalAlpha = alpha;
  ctx.drawImage(IMG.train, x0, y0, w, h);
  ctx.restore();
  if (t > 0.45) {
    const ca = Math.min(1, (t - 0.45) / 0.3);
    const cg = ctx.createRadialGradient(cond.x, cond.y, 2, cond.x, cond.y, 40 * s);
    cg.addColorStop(0, 'rgba(247,195,111,' + (0.6 * alpha * ca) + ')');
    cg.addColorStop(1, 'rgba(247,195,111,0)');
    ctx.fillStyle = cg; ell(cond.x, cond.y, 40 * s, 40 * s); ctx.fill();
  }
  // kepulan uap dari cerobong (sama seperti vektor — posisi cerobong sprite)
  if (dt) {
    steamAcc += dt;
    const rate = state.trainApproaching ? 0.10 : 0.3;
    while (steamAcc >= rate) {
      steamAcc -= rate;
      if (steam.length < 24) steam.push({
        x: chim.x + rand(-6, 6) * s, y: chim.y - 4 * s,
        r: (4 + rand(0, 3)) * s, maxR: (18 + rand(0, 12)) * s,
        vx: -14 - rand(0, 10), vy: -34 - rand(0, 20), life: 0,
      });
    }
    steam.forEach(p => { p.life += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += (p.maxR - p.r) * dt * 1.8; });
    for (let i = steam.length - 1; i >= 0; i--) if (steam[i].life > 1.8) steam.splice(i, 1);
  }
  steam.forEach(p => {
    const k = Math.max(0, 1 - p.life / 1.8);
    const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
    g.addColorStop(0, 'rgba(235,240,250,' + (0.42 * k * alpha).toFixed(3) + ')');
    g.addColorStop(1, 'rgba(235,240,250,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  });
}

/* ---------------- Mulut terowongan di ujung rel ---------------- */
function drawTrackEdge() {
  // tepi peron: dasar rel LEBIH RENDAH dari lantai peron — bibir peron
  // (curb gelap) di sepanjang kedua sisi balas + garis kuning pengaman
  // (aus, putus-putus) di lantai tepat di luar curb. Sisi kiri/kanan
  // mengikuti tepi trapesium balas: (560,432)->(380,720) dan (720,432)->(900,720).
  const edges = [
    { x0: 560, x1: 380, dir: -1 }, // kiri: melebar ke luar (x mengecil)
    { x0: 720, x1: 900, dir: 1 },  // kanan: melebar ke luar (x membesar)
  ];
  edges.forEach(e => {
    for (let s = 0; s < 12; s++) {
      const t0 = s / 12, t1 = (s + 1) / 12;
      const ex = t => e.x0 + (e.x1 - e.x0) * t;
      const ey = t => 432 + 288 * t;
      const cw = t => 4 + 8 * t; // lebar curb: sempit jauh, lebar dekat
      // curb gelap (wajah vertikal penurunan ke dasar rel)
      ctx.fillStyle = '#10141a';
      ctx.beginPath();
      ctx.moveTo(ex(t0), ey(t0));
      ctx.lineTo(ex(t1), ey(t1));
      ctx.lineTo(ex(t1) + e.dir * cw(t1), ey(t1));
      ctx.lineTo(ex(t0) + e.dir * cw(t0), ey(t0));
      ctx.closePath(); ctx.fill();
      // garis kuning pengaman — aus: segmen hilang kalau hash < 0,22
      if (hash2(s * 5 + (e.dir > 0 ? 11 : 3), 9) < 0.22) continue;
      const yw = t => 4 + 5 * t;
      const yo = t => cw(t) + 5;
      ctx.fillStyle = '#c9a24a';
      ctx.beginPath();
      ctx.moveTo(ex(t0) + e.dir * yo(t0), ey(t0));
      ctx.lineTo(ex(t1) + e.dir * yo(t1), ey(t1));
      ctx.lineTo(ex(t1) + e.dir * (yo(t1) + yw(t1)), ey(t1));
      ctx.lineTo(ex(t0) + e.dir * (yo(t0) + yw(t0)), ey(t0));
      ctx.closePath(); ctx.fill();
    }
    // highlight tipis di tepi atas curb (cahaya senja menyapu bibir peron)
    ctx.strokeStyle = 'rgba(220,210,190,0.18)'; ctx.lineWidth = 1.5;
    line(e.x0, 432, e.x1, 720); ctx.stroke();
  });
}
function drawTunnelPortal() {
  // tembok batu di ujung peron dengan bukaan lengkung gelap — rel masuk ke
  // dalam kegelapan terowongan, bukan berhenti di tembok datar / langit.
  // Tembok: x 430-850, y 175-432 (alas di garis lantai).
  ctx.save();
  ctx.beginPath(); ctx.rect(430, 175, 420, 257); ctx.clip();
  ctx.fillStyle = '#1c2126'; ctx.fillRect(430, 175, 420, 257);
  const bh = 26, bw = 70;
  const cols = ['#3A3F45', '#45443F', '#333A42', '#4a4a45'];
  for (let row = 0; row * bh < 257; row++) {
    const off = (row % 2) * bw / 2;
    for (let x = 430 - bw + off; x < 850; x += bw) {
      ctx.fillStyle = cols[(((row * 5 + Math.floor(x / bw)) % 4) + 4) % 4];
      ctx.fillRect(x + 2, 175 + row * bh + 2, bw - 4, bh - 4);
    }
  }
  ctx.restore();
  // cornice (tutup atas tembok) — strip gelap sedikit menjorok
  ctx.fillStyle = '#14181d'; ctx.fillRect(424, 175, 432, 14);
  ctx.fillStyle = 'rgba(247,195,111,0.14)'; ctx.fillRect(424, 175, 432, 2);
  // bukaan lengkung: sisi tegak x 565/715 (y 300-432) + setengah lingkaran atas
  // (pusat 640,300, r 75) sampai y 225 — dalamnya gelap pekat.
  const arch = () => {
    ctx.beginPath();
    ctx.moveTo(565, 432); ctx.lineTo(565, 300);
    ctx.arc(640, 300, 75, Math.PI, 0);
    ctx.lineTo(715, 432); ctx.closePath();
  };
  const ag = ctx.createLinearGradient(0, 225, 0, 432);
  ag.addColorStop(0, '#04060a'); ag.addColorStop(0.7, '#0a0e15'); ag.addColorStop(1, '#141a26');
  arch(); ctx.fillStyle = ag; ctx.fill();
  // rim batu di sekeliling bukaan + batu kunci di puncak lengkung
  arch(); ctx.strokeStyle = '#4a4a45'; ctx.lineWidth = 6; ctx.stroke();
  ctx.fillStyle = '#555553';
  ctx.beginPath();
  ctx.moveTo(628, 216); ctx.lineTo(652, 216); ctx.lineTo(648, 240); ctx.lineTo(632, 240); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#241a14'; ctx.lineWidth = 2; ctx.stroke();
}

/* ---------------- Scene: Peron ---------------- */
function drawPlatform(dt) {
  // v3.2 — backdrop lukisan (langit, bulan, terowongan, rel, lantai sudah
  // dilukis; tiang sinyal + tuas + teks + kereta tetap digambar kode)
  if (IMG.bg.platform) ctx.drawImage(IMG.bg.platform, 0, 0, W, H);
  else { ctx.fillStyle = '#101728'; ctx.fillRect(0, 0, W, H); }
  // bayangan kontak + light pool (referensi) — di atas lantai, di bawah objek:
  // papan jadwal, tiang sinyal, kotak tuas, gerobak, bangku peron.
  contactShadow(250, 332, 160, 0.3);   // papan jadwal
  contactShadow(780, 432, 60, 0.4);    // tiang sinyal (di samping rel)
  contactShadow(435, 492, 230, 0.5);   // kotak tuas (di samping rel)
  contactShadow(975, 516, 210, 0.5);   // gerobak bagasi
  contactShadow(985, 388, 190, 0.35);  // bangku peron
  lightPool(435, 495, 190, 0.22);       // kolam cahaya hangat di sekitar tuas
  // dasar rel + bantalan sudah dilukis di backdrop
  // rel baja sudah dilukis di backdrop
  // genangan + pantulan sinyal sudah dilukis / diwakili wash hijau di akhir
  // pantulan sinyal di genangan rel — cahaya lampu memantul di permukaan basah
  // (merah saat MERAH, hijau saat HIJAU); genangan di tengah rel (640,652)
  const sigRGB = state.flags.signalGreen ? '90,255,130' : '255,70,60';
  const refl = ctx.createRadialGradient(640, 655, 4, 640, 655, 90);
  refl.addColorStop(0, 'rgba(' + sigRGB + ',0.4)');
  refl.addColorStop(1, 'rgba(' + sigRGB + ',0)');
  ctx.fillStyle = refl; ell(640, 655, 90, 26); ctx.fill();
  // streak vertikal — pantulan memanjang di air yang bergenang
  const streak = ctx.createLinearGradient(640, 600, 640, 700);
  streak.addColorStop(0, 'rgba(' + sigRGB + ',0)');
  streak.addColorStop(0.55, 'rgba(' + sigRGB + ',0.22)');
  streak.addColorStop(1, 'rgba(' + sigRGB + ',0)');
  ctx.fillStyle = streak; ctx.fillRect(622, 600, 36, 100);
  // kereta mendekat dari kabut / tiba di peron (digambar lebih dulu agar tiang & tuas tetap di depan)
  if (state.trainApproaching || state.flags.trainArrived) {
    drawTrainSprite(state.flags.trainArrived ? 1 : state.trainT, dt);
  }
  // papan jadwal — papannya sudah dilukis (kertas krem kosong); tinggal teksnya
  ctx.fillStyle = '#1c1c34'; ctx.font = 'bold 12px "Stasiun Display", Georgia, serif'; ctx.textAlign = 'left';
  ctx.fillText('JADWAL', 205, 182); ctx.fillText('21:30 ✕', 205, 206);
  ctx.fillStyle = '#7a1f1f'; ctx.fillText('00:00 ★', 205, 228);
  ctx.fillStyle = '#1c1c34'; ctx.font = '11px Georgia';
  ctx.fillText('HALIMUN →', 205, 250); ctx.fillText('BANDUNG', 205, 266);
  ctx.fillText('Peron 4', 205, 288);
  // tiang sinyal + lampu — di samping rel (bukan di tengah rel), alas di lantai;
  // rakitan digeser ke bawah (v3): topbar dua baris menutupi langit sampai ~77px
  ctx.fillStyle = '#2a3448'; ctx.fillRect(772, 112, 16, 318); // tiang lebih terang — langit kini gelap
  ctx.fillStyle = '#1a2436'; rr(736, 88, 88, 60, 8); ctx.fill();
  ctx.strokeStyle = PAL.panelLine; ctx.lineWidth = 2; rr(736, 88, 88, 60, 8); ctx.stroke();
  const lampOn = state.flags.signalGreen;
  const lampCol = lampOn ? '#39ff6a' : '#ff3b30';
  const glow = ctx.createRadialGradient(780, 118, 2, 780, 118, lampOn ? 120 : 60);
  glow.addColorStop(0, lampOn ? 'rgba(80,255,120,0.95)' : 'rgba(255,60,50,0.85)');
  glow.addColorStop(1, 'rgba(255,60,50,0)');
  ctx.fillStyle = glow; ell(780, 118, lampOn ? 120 : 60, lampOn ? 120 : 60); ctx.fill();
  ctx.fillStyle = lampCol; ell(780, 118, 20, 20); ctx.fill();
  ctx.strokeStyle = '#0c0c14'; ctx.lineWidth = 3; ell(780, 118, 20, 20); ctx.stroke();
  // pelat nama sinyal — teks emas terbaca di langit gelap
  ctx.fillStyle = '#141E2A'; rr(738, 156, 84, 24, 4); ctx.fill();
  ctx.strokeStyle = PAL.panelLine; ctx.lineWidth = 1.5; rr(738, 156, 84, 24, 4); ctx.stroke();
  ctx.fillStyle = PAL.gold; ctx.font = 'bold 13px "Stasiun Display", Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText(lampOn ? 'HIJAU' : 'MERAH', 780, 172);
  // kilat dramatis saat lampu berubah hijau: cincin glow mengembang + kilat terang
  if (state.signalFlash > 0) {
    const f = state.signalFlash; // 1 -> 0 selama ~1,2 detik
    const ringR = 26 + (1 - f) * 130;
    ctx.save(); ctx.globalAlpha = f;
    ctx.strokeStyle = 'rgba(190,255,200,0.95)'; ctx.lineWidth = 5;
    ell(780, 118, ringR, ringR); ctx.stroke();
    const fg = ctx.createRadialGradient(780, 118, 2, 780, 118, 120);
    fg.addColorStop(0, 'rgba(220,255,220,' + (0.65 * f) + ')');
    fg.addColorStop(1, 'rgba(120,255,140,0)');
    ctx.fillStyle = fg; ell(780, 118, 120, 120); ctx.fill();
    ctx.restore();
  }
  // cahaya hangat pada tuas — hotspot terbaca dari objeknya, tanpa kotak
  lanternGlow(440, 335, 120, 0.35);
  // kotak tuas (tanpa teks status — statusnya lewat kotak dialog): lemari
  // pedestal di samping rel, tuas-tuasnya bertengger di atasnya
  ctx.fillStyle = state.flags.leverBoxOpen ? '#22304f' : '#1d2733';
  rr(320, 390, 230, 100, 8); ctx.fill();
  // kotak tuas: kontur panel gelap — tanpa garis emas (kotak highlight dilarang)
  ctx.strokeStyle = PAL.panelLine; ctx.lineWidth = 2; rr(320, 390, 230, 100, 8); ctx.stroke();
  // tiga tuas — di samping rel (kiri), bertengger di atas kotak tuasnya
  const leverX = [355, 440, 525];
  const posY = { 1: 350, 2: 320, 3: 290 };
  leverX.forEach((lx, i) => {
    const py = posY[state.levers[i]];
    ctx.strokeStyle = '#141c30'; ctx.lineWidth = 8; ctx.lineCap = 'round';
    line(lx, 390, lx + (state.levers[i] === 3 ? -14 : state.levers[i] === 1 ? 14 : 0), py); ctx.stroke();
    ctx.fillStyle = state.flags.leverBoxOpen ? PAL.gold : '#3a2c1a';
    ell(lx + (state.levers[i] === 3 ? -14 : state.levers[i] === 1 ? 14 : 0), py, 11, 11); ctx.fill();
    ctx.fillStyle = PAL.gold; ctx.font = 'bold 13px "Stasiun Display", Georgia, serif';
    ctx.fillText('' + (i + 1), lx, 400);
    ctx.font = '11px Georgia';
    ctx.fillText(state.levers[i] === 3 ? 'ATAS' : state.levers[i] === 2 ? 'TENG' : 'BAWAH', lx, 416);
  });
  // bangku peron + gerobak sudah dilukis
  drawNavDoor(10, 300, '←', 'TUNGGU');
  // bias cahaya hijau lembut ke seluruh scene saat sinyal hijau (transisi
  // ~1,5 detik): dinding + lantai ikut disinari, bukan hanya lampunya
  const w = state.signalWash;
  if (w > 0) {
    const wash = ctx.createRadialGradient(780, 118, 60, 780, 118, 820);
    wash.addColorStop(0, 'rgba(90,255,130,' + (0.22 * w).toFixed(3) + ')');
    wash.addColorStop(0.45, 'rgba(90,255,130,' + (0.11 * w).toFixed(3) + ')');
    wash.addColorStop(1, 'rgba(90,255,130,0)');
    ctx.fillStyle = wash; ctx.fillRect(0, 0, W, H);
    // kolam hijau di lantai peron (pantulan lampu di batu basah)
    const gp = ctx.createRadialGradient(640, 620, 10, 640, 620, 320);
    gp.addColorStop(0, 'rgba(90,255,130,' + (0.12 * w).toFixed(3) + ')');
    gp.addColorStop(1, 'rgba(90,255,130,0)');
    ctx.fillStyle = gp; ell(640, 620, 320, 90); ctx.fill();
  }
  drawRain(dt);
  drawMist(dt); // kabut tipis bergerak di bawah layar peron
}

/* ---------------- Scene: Ruang Kepala Stasiun ---------------- */
function drawOffice(dt) {
  // v3.2 — backdrop lukisan (lemari, peta, meja, telegraf, lampu sudah
  // dilukis; label + laci + teks kartu tetap digambar kode)
  if (IMG.bg.office) ctx.drawImage(IMG.bg.office, 0, 0, W, H);
  else { ctx.fillStyle = '#101728'; ctx.fillRect(0, 0, W, H); }
  // bayangan kontak + light pool (referensi) — di atas lantai, di bawah objek:
  // peta, lemari arsip, gantungan mantel, meja kerja, telegraf.
  contactShadow(990, 292, 240, 0.3);   // peta dinding
  contactShadow(220, 462, 160, 0.5);   // lemari arsip
  contactShadow(1175, 422, 90, 0.4);   // gantungan mantel
  contactShadow(590, 528, 440, 0.45);  // meja kerja
  contactShadow(590, 422, 230, 0.35);  // mesin telegraf di atas meja
  lightPool(760, 400, 110, 0.25);       // kolam cahaya lentera meja
  lightPool(640, 545, 220, 0.22);       // kolam cahaya lampu gantung di lantai
  // peta dinding — petanya sudah dilukis (garis merah tanpa label); tinggal labelnya
  ctx.fillStyle = '#1c1c34'; ctx.font = 'bold 12px Georgia'; ctx.textAlign = 'left';
  ctx.fillText('HALIMUN ★', 940, 230); ctx.fillText('BANDUNG', 940, 158);
  ctx.font = '11px Georgia'; ctx.fillText('Jalur Priangan', 940, 140);
  // lemari arsip — lemarinya sudah dilukis (panel polos); tinggal labelnya
  ctx.fillStyle = PAL.gold; ctx.font = '11px Georgia'; ctx.textAlign = 'center';
  ctx.fillText('ARSIP 1928–2026', 220, 200);
  // gantungan mantel + topi sudah dilukis
  // meja kerja sudah dilukis
  // laci (tersembunyi)
  ctx.fillStyle = state.flags.drawerOpen ? '#1d2733' : '#33241a';
  rr(560, 446, 110, 50, 4); ctx.fill();
  // laci: kontur gelap tipis — tanpa garis emas (kotak highlight dilarang)
  ctx.strokeStyle = PAL.woodLine; ctx.lineWidth = 2; rr(560, 446, 110, 50, 4); ctx.stroke();
  ctx.fillStyle = PAL.gold; ell(615, 471, 5, 5); ctx.fill();
  if (state.flags.drawerOpen) {
    // kertas meluncur ke atas dari dalam laci + memudar masuk
    const da = state.drawerAnim;
    const py = 452 + da * 16;
    ctx.save(); ctx.globalAlpha = 1 - da * 0.85;
    ctx.fillStyle = PAL.cream; rr(570, py, 90, 38, 2); ctx.fill();
    ctx.fillStyle = '#7a1f1f'; ctx.font = '9px Georgia'; ctx.textAlign = 'center';
    ctx.fillText('ATAS · BAWAH', 615, py + 14); ctx.fillText('TENGAH', 615, py + 28);
    ctx.restore();
  }
  // cahaya hangat pada mesin telegraf — hotspot terbaca dari objeknya, tanpa kotak
  lanternGlow(590, 360, 120, 0.35);
  // mesin telegraf — mesinnya sudah dilukis (kertas putih vertikal di slot,
  // x 570-640, y 380-440 — sempit, jadi sandi ditulis satu kata per baris)
  ctx.fillStyle = '#1c1c34'; ctx.font = 'bold 11px "Stasiun Display", Georgia, serif'; ctx.textAlign = 'center';
  if (state.flags.telegraphRead) {
    ctx.fillText('TIGA', 605, 392); ctx.fillText('SATU', 605, 408); ctx.fillText('DUA', 605, 424);
  } else {
    ctx.fillText('—', 605, 392); ctx.fillText('—', 605, 408); ctx.fillText('—', 605, 424);
  }
  // lentera meja + lampu gantung — keduanya sudah dilukis; tinggal cahayanya
  lanternGlow(760, 380, 80, 0.7 * flame(5.1));
  lanternGlow(640, 100, 120, 0.5 * flame(8.4));
  drawNavDoor(10, 300, '←', 'TUNGGU');
}

/* ---------------- Render loop ---------------- */
let lastT = 0;
function frame(ts) {
  const dt = Math.min(0.05, (ts - lastT) / 1000 || 0.016);
  lastT = ts; state.time += dt;
  // fade transisi antar scene
  if (state.fadeDir === 1) {
    state.fade += dt * 2.2;
    if (state.fade >= 1) { state.fade = 1; state.scene = state.fadeTarget; state.fadeDir = -1; $('scene-label').textContent = t('scene_' + state.scene); }
  } else if (state.fadeDir === -1) {
    state.fade -= dt * 2.2;
    if (state.fade <= 0) { state.fade = 0; state.fadeDir = 0; }
  }
  // kereta mendekat: dari kabut (kecil, redup) sampai tiba di peron
  if (state.trainApproaching) {
    state.trainT = Math.min(1, state.trainT + dt / 4.5);
    if (state.trainT >= 1) arriveTrain();
  }
  // peluruhan animasi interaksi (kilat sinyal, tutup koper, kertas laci, glow ketuk)
  if (state.signalFlash > 0) state.signalFlash = Math.max(0, state.signalFlash - dt / 1.2);
  // transisi wash hijau: menyala perlahan ~1,5 detik saat sinyal hijau
  const washTarget = state.flags.signalGreen ? 1 : 0;
  state.signalWash = clamp(state.signalWash + (washTarget ? dt / 1.5 : -dt / 1.5), 0, 1);
  if (state.suitcaseAnim > 0) state.suitcaseAnim = Math.max(0, state.suitcaseAnim - dt / 0.8);
  if (state.drawerAnim > 0) state.drawerAnim = Math.max(0, state.drawerAnim - dt / 0.8);
  if (state.tapGlow > 0) state.tapGlow = Math.max(0, state.tapGlow - dt / 0.7);
  ctx.clearRect(0, 0, W, H);
  if (state.scene === 'waiting') drawWaiting(dt);
  else if (state.scene === 'platform') drawPlatform(dt);
  else drawOffice(dt);
  if (state.scene !== 'platform') drawFog(dt);
  else drawFog(dt);
  drawHotspotMarks();
  if (state.fade > 0) {
    ctx.fillStyle = 'rgba(205,215,240,' + (state.fade * 0.95) + ')';
    ctx.fillRect(0, 0, W, H);
  }
  requestAnimationFrame(frame);
}
function drawHotspotMarks() {
  const tip = $('hotspot-tip');
  const glowAll = state.hintGlow;
  hotspotsHere().forEach(h => {
    if (h.hidden && !glowAll) return;
    const cx = h.x + h.w / 2, cy = h.y + h.h / 2;
    const isHover = state.hover === h.id;
    // glow ketuk sesaat (HP): halo yang sama, memudar 0,7 detik
    const tapA = (state.tapGlowId === h.id && state.tapGlow > 0) ? 0.5 * state.tapGlow : 0;
    if (isHover || glowAll || tapA > 0) {
      // halo radial lembut SAJA — tanpa stroke kotak apa pun di batas hotspot.
      // Alpha diperkuat (hover 0,50 / petunjuk 0,30) supaya jelas terlihat di scene gelap.
      const R = Math.max(h.w, h.h) * 0.75 + 18;
      const a = Math.max(isHover ? 0.5 : 0, glowAll ? 0.3 : 0, tapA);
      const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, R);
      g.addColorStop(0, 'rgba(247,195,111,' + a + ')');
      g.addColorStop(1, 'rgba(247,195,111,0)');
      ctx.fillStyle = g; ell(cx, cy, R, R); ctx.fill();
    } else {
      // titik denyut halus — hotspot terlihat bisa dipakai
      const pulse = 0.55 + Math.sin(state.time * 2 + cx) * 0.3;
      ctx.save(); ctx.globalAlpha = pulse;
      const g = ctx.createRadialGradient(cx, cy, 1, cx, cy, 12);
      g.addColorStop(0, 'rgba(247,195,111,0.95)'); g.addColorStop(1, 'rgba(247,195,111,0)');
      ctx.fillStyle = g; ell(cx, cy, 12, 12); ctx.fill();
      ctx.restore();
    }
  });
  // tooltip nama objek mengikuti kursor (hanya saat hover)
  if (state.hover) {
    const h = hotspotsHere().find(x => x.id === state.hover);
    if (h) {
      const r = canvas.getBoundingClientRect();
      const sx = r.width / W, sy = r.height / H;
      const mx = clamp(state.mouse.x * sx, 80, r.width - 80);
      const my = Math.max(state.mouse.y * sy, 34);
      tip.style.display = 'block';
      tip.style.left = mx + 'px';
      tip.style.top = my + 'px';
      tip.textContent = h.label();
    }
  } else tip.style.display = 'none';
}

/* ---------------- Input mouse ---------------- */
function toGameCoords(e) {
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height };
}
canvas.addEventListener('mousemove', e => {
  const p = toGameCoords(e);
  state.mouse = { x: p.x, y: p.y };
  const h = hotspotAt(p.x, p.y);
  state.hover = h ? h.id : null;
  canvas.style.cursor = h ? (CURSOR_BY_KIND[h.kind] || 'pointer') : 'default';
});
canvas.addEventListener('mouseleave', () => { state.hover = null; canvas.style.cursor = 'default'; });
// Umpan balik ketuk (mouse & sentuhan): glow sesaat pada objek yang diketuk,
// langsung saat jari/mouse menyentuh — tanpa menunggu aksi klik selesai.
canvas.addEventListener('pointerdown', e => {
  const p = toGameCoords(e);
  const h = hotspotAt(p.x, p.y);
  if (h) { state.tapGlowId = h.id; state.tapGlow = 1; }
});
canvas.addEventListener('click', e => {
  if (state.dialogOpen) return; // dialog ditutup lewat kotaknya sendiri
  const p = toGameCoords(e);
  const h = hotspotAt(p.x, p.y);
  if (!h) { state.selected = null; renderInventory(); return; }
  // memakai item terpilih pada hotspot
  if (state.selected) {
    const used = useItemOn(state.selected, h.id);
    state.selected = null; renderInventory();
    if (used) return;
  }
  h.action();
});
function useItemOn(item, hotspotId) {
  if (item === 'key' && hotspotId === 'leverbox') { openLeverBox(); return true; }
  if (item === 'lantern' && hotspotId === 'window') {
    say(t('narrator'), state.lang === 'id'
      ? 'Cahaya lenteramu menembus kabut sesaat — tapi di luar hanya ada putih yang bergulung.'
      : 'Your lantern light pierces the fog for a moment — but outside there is only rolling white.');
    return true;
  }
  if (item === 'ticket' && hotspotId === 'loket') {
    say(t('narrator'), state.lang === 'id'
      ? 'Loket tetap terkunci. Tiket ini bukan untuk loket — ini petunjuk.'
      : 'The office stays locked. This ticket is not for the office — it is a clue.');
    return true;
  }
  if (item === 'letter' && (hotspotId === 'ratna')) {
    say(t('ratna'), state.lang === 'id'
      ? '“Surat dari Kepala Stasiun… jadi ia memang pergi ke kabut untuk memeriksa rel. Semoga ia kembali sebelum kereta datang.”'
      : '“A letter from the Station Master… so he really did go into the fog to check the rails. I hope he returns before the train comes.”');
    return true;
  }
  return false;
}

/* ---------------- Preset screenshot (?shot=...) ---------------- */
function applyShot(shot) {
  state.hintGlow = false; // screenshot dalam keadaan DEFAULT: tanpa sorot, tanpa kotak
  if (shot === 'cover') {
    state.scene = 'waiting';
    state.flags.talkedRatna = true; state.flags.ticketFound = true;
    giveItem('ticket');
    say(t('ratna'), '“Selamat malam. Kau juga menunggu kereta terakhir, ya? Jam dinding sudah berdetak lagi, dan kereta itu pasti datang. Ia selalu datang.”');
  } else if (shot === 'office') {
    state.scene = 'office';
    state.flags.talkedRatna = true; state.flags.ticketFound = true;
    state.flags.suitcaseOpen = true; state.flags.telegraphRead = true;
    giveItem('ticket'); giveItem('key'); giveItem('letter'); giveItem('padlock');
    // dialog telegraf terlihat, scene kantor tetap kelihatan (bukan panel jurnal)
    say(t('telegraph'), 'Mesin telegraf berdetak pelan, lalu mencetak selembar kertas: “TIGA … SATU … DUA. — TIGA … SATU … DUA.”');
    say(t('narrator'), 'Tiga — satu — dua. Pesan itu tercatat di jurnalmu. Pasti ini urutan tuas di peron.');
  } else if (shot === 'platform') {
    state.scene = 'platform';
    state.flags.talkedRatna = true; state.flags.ticketFound = true;
    state.flags.suitcaseOpen = true; state.flags.telegraphRead = true;
    state.flags.drawerOpen = true; state.flags.leverBoxOpen = true;
    giveItem('ticket'); giveItem('key'); giveItem('letter'); giveItem('padlock');
    state.selected = 'key';
    state.levers = [1, 1, 1];
    renderInventory();
  } else if (shot === 'finale') {
    state.scene = 'platform';
    state.flags.talkedRatna = true; state.flags.ticketFound = true;
    state.flags.suitcaseOpen = true; state.flags.telegraphRead = true;
    state.flags.drawerOpen = true; state.flags.leverBoxOpen = true;
    state.flags.signalGreen = true; state.flags.trainArrived = true;
    giveItem('ticket'); giveItem('key'); giveItem('letter'); giveItem('padlock');
    state.trainT = 1;
    state.levers = [3, 1, 2];
    renderInventory();
    $('finale-text').innerHTML = t('finaleText').replace('sinyal hijau', '<b class="key-red">sinyal hijau</b>').replace('green signal light', '<b class="key-red">green signal light</b>');
    $('finale-title').textContent = t('finaleTitle');
    $('finale-btn').textContent = t('finaleBtn');
    $('finale').classList.remove('hidden');
  }
  // v3: jurnal + HUD mengikuti flags preset (jam/progres/objektif konsisten)
  syncJournalToProgress();
  renderHUD();
  $('scene-label').textContent = t('scene_' + state.scene);
}

/* ---------------- Init ---------------- */
function init() {
  applyLang();
  renderInventory();
  renderJournal();
  $('scene-label').textContent = t('scene_waiting');
  const params = new URLSearchParams(location.search);
  const shot = params.get('shot');
  if (shot) applyShot(shot);
  else {
    say(t('narrator'), 'Stasiun Halimun, 23:45. Kabut menelan rel, jam dinding berdetak menuju tengah malam, dan kereta terakhir berangkat pukul 00:00. Nyalakan lampu sinyal hijau — lalu naiklah.');
  }
  // v3.2 — tunggu aset ilustrasi + font bundel termuat sebelum frame pertama,
  // supaya screenshot pertama sudah menampilkan lukisan (bukan fallback gelap)
  Promise.all([assetsReady, fontsReady]).then(() => {
    if (state.dialogOpen) drawPortrait(portraitKeyFor($('dialog-speaker').textContent));
    requestAnimationFrame(frame);
  });
}
init();
