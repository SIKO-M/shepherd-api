// Default game config. After the first publish from /admin, the database copy is used instead.
const day = (d, kills, fodder, stage, bonus) => [
  { id: d + "-kills", type: "kills", target: kills, reward: { type: "points", amount: kills * 2 }, title: "Kill " + kills + " predators" },
  { id: d + "-fodder", type: "fodder_delivered", target: fodder, reward: { type: "points", amount: fodder * 10 }, title: "Deliver " + fodder + " fodder to the flock" },
  { id: d + "-stage", type: "reach_stage", target: stage, reward: bonus, title: "Reach stage " + stage }
];

export const DEFAULT_CONFIG = {
  schemaVersion: 1,
  timezoneOffsetMinutes: 210,
  economy: { killPoints: 5, fodderPoints: 10, interestRate: 0.05, interestCap: 60, healAfterAttack: 0.2, breakSeconds: 9, adPassMinutes: 30,
    stagesPerLevel: 100, diffMultiplier: 1.8, hpGrow: 1.26, atkGrow: 1.17, lateFromStage: 12, hpLate: 0.26, atkLate: 0.17 },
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
    bear: { icon: "🐻", name: "خرس",   kind: "wild", hp: 24,  atk: 2.4,  speed: 26, radius: 15, points: 3 }
  },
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