// Default game config. After the first publish from /admin, the database copy is used instead.
const day = (d, kills, fodder, stage, bonus) => [
  { id: d + "-kills", type: "kills", target: kills, reward: { type: "points", amount: kills * 2 }, title: "Kill " + kills + " predators" },
  { id: d + "-fodder", type: "fodder_delivered", target: fodder, reward: { type: "points", amount: fodder * 10 }, title: "Deliver " + fodder + " fodder to the flock" },
  { id: d + "-stage", type: "reach_stage", target: stage, reward: bonus, title: "Reach stage " + stage }
];

export const DEFAULT_CONFIG = {
  schemaVersion: 1,
  timezoneOffsetMinutes: 210,
  economy: { killPoints: 5, killPtsPerStage: 0.14, fodderPoints: 10, fodderPerStage: 0.2, costGrow: 1.32, cardBase: 130, cardGrow: 1.7, upgradeGrow: 1.45, interestRate: 0.05, interestCap: 60, healAfterAttack: 0.2, breakSeconds: 9, adPassMinutes: 30,
    stagesPerLevel: 100, diffMultiplier: 1.8, hpGrow: 1.26, atkGrow: 1.17, lateFromStage: 12, hpLate: 0.26, atkLate: 0.17,
    attackClear: 8, stageClear: 45, bonusWave: 12, clearGrow: 1.11, stageDiamondEvery: 10, stageDiamonds: 10, diaAdHours: 12, ptsAdHours: 6, musicHours: 6, diaAdAmount: 5, ptsAdAmount: 100 },
  cards: {
    pack:   { icon: "🐕", name: "دسته سگ‌ها",     behavior: "summon_dog",   baseCost: 110, damage: 6,  interval: 1.1 },
    shield: { icon: "🛡️", name: "سپر گوسفندان",   behavior: "flock_shield", baseCost: 110, reductionPerLevel: 0.15 },
    fire:   { icon: "🔥", name: "گلوله‌های آتش",  behavior: "orbit",        baseCost: 110, damage: 4,  interval: 0.6 },
    bolt:   { icon: "⚡", name: "رعد و برق",      behavior: "strike",       baseCost: 110, damage: 14, interval: 3 },
    wool:   { icon: "🧶", name: "گلوله پشمی",     behavior: "projectile",   baseCost: 110, damage: 4,  interval: 2 }
  },
  enemies: {
    fox:  { icon: "🦊", name: "روباه", kind: "wild", hp: 6.4, atk: 1.08, speed: 48, radius: 9,  points: 1 },
    wolf: { icon: "🐺", name: "گرگ",   kind: "wild", hp: 8,   atk: 1.38, speed: 42, radius: 10, points: 1.5 },
    bear: { icon: "🐻", name: "خرس",   kind: "wild", hp: 24,  atk: 2.4,  speed: 26, radius: 15, points: 3 },
    lion:    { icon: "🦁", name: "شیر",    kind: "boss", hp: 96,  atk: 2.64, speed: 24, radius: 22, points: 8 },
    tiger:   { icon: "🐯", name: "ببر",    kind: "boss", hp: 112, atk: 3.12, speed: 26, radius: 22, points: 9 },
    leopard: { icon: "🐆", name: "پلنگ",   kind: "boss", hp: 104, atk: 2.88, speed: 34, radius: 20, points: 9 },
    croc:    { icon: "🐊", name: "تمساح",  kind: "boss", hp: 144, atk: 3.36, speed: 20, radius: 24, points: 10 },
    dragon:  { icon: "🐉", name: "اژدها",  kind: "boss", hp: 176, atk: 3.84, speed: 22, radius: 26, points: 12 }
  },
  shop: {
    maxCards: 2,
    cards: { pack: 40, shield: 40, fire: 40, bolt: 60, wool: 40 },
    skins: { skin_pup: 25, skin_guide: 35, skin_poodle: 45 },
    packs: [ { id: "dia_100", dia: 100, price: 49000 }, { id: "dia_330", dia: 330, price: 149000 }, { id: "dia_1200", dia: 1200, price: 499000 } ]
  },
  assets: { base: "assets/" },
  // Tracks are parameters for the in-game synth. Add a new object to add a song; free:true = always unlocked.
  music: [
    { id: "t_calm1", n: "دشت آرام", style: "calm", free: true, bpm: 78, root: 57, scale: "pent", wave: "sine", seed: 11 },
    { id: "t_hype1", n: "یورش", style: "hype", free: true, bpm: 152, root: 52, scale: "min", wave: "sawtooth", seed: 21 },
    { id: "t_catch1", n: "چوپان شاد", style: "catchy", free: true, bpm: 116, root: 60, scale: "pent", wave: "square", seed: 31 },
    { id: "t_calm2", n: "غروب مه‌آلود", style: "calm", bpm: 70, root: 55, scale: "maj", wave: "triangle", seed: 12 },
    { id: "t_calm3", n: "رود و ستاره", style: "calm", bpm: 84, root: 62, scale: "pent", wave: "sine", seed: 13 },
    { id: "t_hype2", n: "طوفان", style: "hype", bpm: 164, root: 50, scale: "min", wave: "sawtooth", seed: 22 },
    { id: "t_hype3", n: "نبرد بزرگ", style: "hype", bpm: 158, root: 53, scale: "mixo", wave: "square", seed: 23 },
    { id: "t_stress1", n: "سایه‌ها", style: "stress", bpm: 148, root: 49, scale: "phr", wave: "sawtooth", seed: 41 },
    { id: "t_stress2", n: "شکار شبانه", style: "stress", bpm: 160, root: 47, scale: "dim", wave: "square", seed: 42 },
    { id: "t_catch2", n: "رقص گوسفندان", style: "catchy", bpm: 124, root: 57, scale: "maj", wave: "square", seed: 32 }
  ],
  quests: {
    sat: day("sat", 30, 5, 2, { type: "points", amount: 80 }),
    sun: day("sun", 40, 6, 2, { type: "points", amount: 100 }),
    mon: day("mon", 35, 5, 3, { type: "card_level", card: "fire" }),
    tue: day("tue", 45, 6, 3, { type: "points", amount: 120 }),
    wed: day("wed", 40, 7, 3, { type: "card_level", card: "wool" }),
    thu: day("thu", 50, 7, 4, { type: "points", amount: 150 }),
    fri: day("fri", 60, 8, 4, { type: "card_level", card: "bolt" })
  }
};
