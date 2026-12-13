// Ashen Sigils — card, enemy, relic and event data.
// Every card is a plain record; the engine in main.js interprets `fx`.
// fx keys: dmg, hits, block, draw, energy, weak, vuln, poison, strength,
//          heal, exhaustSelf, all (hit every enemy), randomHits.

export const CARDS = {
  // ---- starter deck ----
  strike:   { name: 'Ember Strike', type: 'attack', cost: 1, rarity: 'starter', icon: '⚔', hue: 18,
              text: 'Deal {dmg} damage.', fx: { dmg: 6 }, up: { dmg: 9 } },
  guard:    { name: 'Cinder Guard', type: 'skill', cost: 1, rarity: 'starter', icon: '⛨', hue: 210,
              text: 'Gain {block} Block.', fx: { block: 5 }, up: { block: 8 } },
  spark:    { name: 'Kindle Spark', type: 'attack', cost: 0, rarity: 'starter', icon: '✦', hue: 42,
              text: 'Deal {dmg} damage. Draw 1 card.', fx: { dmg: 3, draw: 1 }, up: { dmg: 5 } },
  // ---- common ----
  slash:    { name: 'Twin Slash', type: 'attack', cost: 1, rarity: 'common', icon: '⚔', hue: 8,
              text: 'Deal {dmg} damage twice.', fx: { dmg: 4, hits: 2 }, up: { dmg: 6 } },
  heavy:    { name: 'Anvil Fall', type: 'attack', cost: 2, rarity: 'common', icon: '⬇', hue: 28,
              text: 'Deal {dmg} damage.', fx: { dmg: 14 }, up: { dmg: 19 } },
  venom:    { name: 'Venom Dart', type: 'attack', cost: 1, rarity: 'common', icon: '☠', hue: 120,
              text: 'Deal {dmg} damage. Apply {poison} Poison.', fx: { dmg: 4, poison: 3 }, up: { poison: 5 } },
  shove:    { name: 'Shield Shove', type: 'attack', cost: 1, rarity: 'common', icon: '⛨', hue: 200,
              text: 'Deal {dmg} damage. Gain {block} Block.', fx: { dmg: 5, block: 5 }, up: { dmg: 8, block: 8 } },
  brace:    { name: 'Stone Brace', type: 'skill', cost: 1, rarity: 'common', icon: '⬣', hue: 220,
              text: 'Gain {block} Block. Draw 1 card.', fx: { block: 6, draw: 1 }, up: { block: 9 } },
  trip:     { name: 'Tripwire', type: 'skill', cost: 1, rarity: 'common', icon: '⌁', hue: 160,
              text: 'Apply {weak} Weak and {vuln} Vulnerable.', fx: { weak: 2, vuln: 2 }, up: { weak: 3, vuln: 3 } },
  surge:    { name: 'Adrenal Surge', type: 'skill', cost: 0, rarity: 'common', icon: '➤', hue: 48,
              text: 'Gain {energy} Energy. Exhaust.', fx: { energy: 1, exhaustSelf: true }, up: { energy: 2 } },
  bandage:  { name: 'Field Dressing', type: 'skill', cost: 1, rarity: 'common', icon: '✚', hue: 340,
              text: 'Heal {heal} HP. Exhaust.', fx: { heal: 6, exhaustSelf: true }, up: { heal: 10 } },
  // ---- uncommon ----
  whirl:    { name: 'Ember Whirl', type: 'attack', cost: 2, rarity: 'uncommon', icon: '◎', hue: 14,
              text: 'Deal {dmg} damage to ALL enemies.', fx: { dmg: 8, all: true }, up: { dmg: 12 } },
  flurry:   { name: 'Sigil Flurry', type: 'attack', cost: 2, rarity: 'uncommon', icon: '✧', hue: 280,
              text: 'Deal {dmg} damage to a random enemy {hits} times.', fx: { dmg: 3, hits: 4, randomHits: true }, up: { hits: 6 } },
  execute:  { name: 'Final Verdict', type: 'attack', cost: 2, rarity: 'uncommon', icon: '♜', hue: 260,
              text: 'Deal {dmg} damage. Double against Vulnerable foes.', fx: { dmg: 12, verdict: true }, up: { dmg: 16 } },
  siphon:   { name: 'Soul Siphon', type: 'attack', cost: 1, rarity: 'uncommon', icon: '☾', hue: 300,
              text: 'Deal {dmg} damage. Heal {heal} HP.', fx: { dmg: 7, heal: 3 }, up: { dmg: 10, heal: 5 } },
  focus:    { name: 'Battle Focus', type: 'skill', cost: 1, rarity: 'uncommon', icon: '◉', hue: 190,
              text: 'Draw {draw} cards.', fx: { draw: 3 }, up: { draw: 4 } },
  bulwark:  { name: 'Iron Bulwark', type: 'skill', cost: 2, rarity: 'uncommon', icon: '♖', hue: 215,
              text: 'Gain {block} Block.', fx: { block: 14 }, up: { block: 19 } },
  toxin:    { name: 'Toxin Cloud', type: 'skill', cost: 1, rarity: 'uncommon', icon: '☁', hue: 100,
              text: 'Apply {poison} Poison to ALL enemies.', fx: { poison: 4, all: true }, up: { poison: 6 } },
  // ---- rare / powers ----
  wrath:    { name: 'Sigil of Wrath', type: 'power', cost: 1, rarity: 'rare', icon: '♨', hue: 0,
              text: 'Gain {strength} Strength. (Attacks deal +{strength}.)', fx: { strength: 2 }, up: { strength: 3 } },
  aegis:    { name: 'Sigil of Aegis', type: 'power', cost: 1, rarity: 'rare', icon: '✪', hue: 230,
              text: 'At the start of your turn, gain {block} Block.', fx: { aegis: 4 }, up: { aegis: 6 } },
  phoenix:  { name: 'Phoenix Heart', type: 'power', cost: 2, rarity: 'rare', icon: '♛', hue: 36,
              text: 'At the start of your turn, draw 1 extra card and heal 1 HP.', fx: { phoenix: 1 }, up: { phoenix: 2 } },
  meteor:   { name: 'Falling Star', type: 'attack', cost: 3, rarity: 'rare', icon: '☄', hue: 32,
              text: 'Deal {dmg} damage to ALL enemies. Exhaust.', fx: { dmg: 18, all: true, exhaustSelf: true }, up: { dmg: 26 } },
  barrage:  { name: 'Thousand Cuts', type: 'attack', cost: 3, rarity: 'rare', icon: '✂', hue: 320,
              text: 'Deal {dmg} damage {hits} times.', fx: { dmg: 4, hits: 5 }, up: { dmg: 5 } },
};

export const STARTER_DECK = [
  'strike', 'strike', 'strike', 'strike', 'strike',
  'guard', 'guard', 'guard', 'guard',
  'spark', 'spark',
];

export const REWARD_POOL = Object.keys(CARDS).filter(
  (id) => CARDS[id].rarity !== 'starter',
);

// Enemy intents are weighted moves: atk (damage x hits), block, buff
// (strength), debuff (weak/vuln on the player), summon-free by design.
export const ENEMIES = {
  ashling:  { name: 'Ashling', hp: [18, 24], hue: 24, shape: 'blob',
              moves: [{ kind: 'atk', dmg: 6, w: 3 }, { kind: 'atk', dmg: 4, hits: 2, w: 2 }, { kind: 'block', amt: 6, w: 1 }] },
  thornrat: { name: 'Thorn Rat', hp: [14, 19], hue: 110, shape: 'rat',
              moves: [{ kind: 'atk', dmg: 5, w: 3 }, { kind: 'debuff', weak: 1, w: 1 }] },
  cultist:  { name: 'Sigil Cultist', hp: [22, 28], hue: 275, shape: 'hood',
              moves: [{ kind: 'buff', strength: 2, w: 2 }, { kind: 'atk', dmg: 7, w: 3 }] },
  golem:    { name: 'Cinder Golem', hp: [34, 42], hue: 30, shape: 'golem',
              moves: [{ kind: 'atk', dmg: 10, w: 3 }, { kind: 'block', amt: 10, w: 2 }, { kind: 'atk', dmg: 6, hits: 2, w: 1 }] },
  wraith:   { name: 'Hollow Wraith', hp: [24, 30], hue: 195, shape: 'wraith',
              moves: [{ kind: 'atk', dmg: 8, w: 3 }, { kind: 'debuff', vuln: 2, w: 2 }] },
  spider:   { name: 'Glass Spider', hp: [20, 26], hue: 175, shape: 'spider',
              moves: [{ kind: 'atk', dmg: 4, hits: 3, w: 2 }, { kind: 'atk', dmg: 9, w: 2 }] },
  knight:   { name: 'Rust Knight', hp: [40, 48], hue: 355, shape: 'knight',
              moves: [{ kind: 'atk', dmg: 11, w: 3 }, { kind: 'block', amt: 12, w: 2 }, { kind: 'buff', strength: 2, w: 1 }] },
  oracle:   { name: 'Blind Oracle', hp: [30, 36], hue: 250, shape: 'hood',
              moves: [{ kind: 'debuff', weak: 2, w: 2 }, { kind: 'atk', dmg: 9, w: 3 }, { kind: 'block', amt: 8, w: 1 }] },
  // elites
  warlord:  { name: 'Ember Warlord', hp: [78, 88], hue: 12, shape: 'knight', elite: true,
              moves: [{ kind: 'atk', dmg: 13, w: 3 }, { kind: 'atk', dmg: 7, hits: 2, w: 2 }, { kind: 'buff', strength: 3, w: 1 }] },
  matriarch:{ name: 'Thorn Matriarch', hp: [70, 80], hue: 140, shape: 'spider', elite: true,
              moves: [{ kind: 'atk', dmg: 6, hits: 3, w: 2 }, { kind: 'debuff', weak: 2, vuln: 1, w: 2 }, { kind: 'atk', dmg: 15, w: 2 }] },
  // boss
  sovereign:{ name: 'The Ashen Sovereign', hp: [150, 150], hue: 45, shape: 'sovereign', boss: true,
              moves: [{ kind: 'atk', dmg: 14, w: 3 }, { kind: 'atk', dmg: 8, hits: 3, w: 2 },
                      { kind: 'buff', strength: 3, w: 1 }, { kind: 'block', amt: 16, w: 1 },
                      { kind: 'debuff', weak: 2, vuln: 2, w: 1 }] },
};

export const RELICS = {
  emberheart: { name: 'Ember Heart', icon: '♥', text: 'Heal 2 HP after every fight.' },
  warbanner:  { name: 'War Banner', icon: '⚑', text: 'Start each fight with 1 Strength.' },
  ironroot:   { name: 'Ironroot Charm', icon: '❦', text: 'Start each fight with 8 Block.' },
  swiftboots: { name: 'Swift Boots', icon: '➤', text: 'Draw 1 extra card on turn 1 of each fight.' },
  goldtooth:  { name: 'Gold Tooth', icon: '◉', text: 'Earn 40% more gold.' },
  thornmail:  { name: 'Thornmail', icon: '✜', text: 'Attackers take 3 damage when they hit you.' },
};

export const EVENTS = [
  { title: 'The Drowned Shrine', icon: '⛲',
    body: 'A shrine sinks in black water. Coins glint below the surface, and something below glints back.',
    choices: [
      { label: 'Dive for the coins', sub: 'Gain 70 gold, lose 6 HP', fx: { gold: 70, hp: -6 } },
      { label: 'Pray at the shrine', sub: 'Heal 12 HP', fx: { hp: 12 } },
      { label: 'Walk away', sub: 'Nothing happens', fx: {} },
    ] },
  { title: 'The Travelling Smith', icon: '⚒',
    body: 'A smith with ember eyes offers to reforge one of your sigils — for a price, or a memory.',
    choices: [
      { label: 'Pay 50 gold to upgrade a card', sub: 'Upgrade a random card', fx: { gold: -50, upgradeRandom: true } },
      { label: 'Trade a memory', sub: 'Lose 5 max HP, gain a rare card', fx: { maxHp: -5, rareCard: true } },
      { label: 'Decline', sub: 'Nothing happens', fx: {} },
    ] },
  { title: 'The Singing Door', icon: '♬',
    body: 'A door hums a tune you almost remember. Behind it, shelves of bottled starlight.',
    choices: [
      { label: 'Hum along', sub: 'Gain a random card', fx: { randomCard: true } },
      { label: 'Force it open', sub: 'Gain 45 gold, take 8 damage', fx: { gold: 45, hp: -8 } },
      { label: 'Leave it singing', sub: 'Heal 5 HP', fx: { hp: 5 } },
    ] },
  { title: 'The Old Duelist', icon: '⚔',
    body: '"One clean hit," the duelist says, "and my charm is yours. Miss, and you owe me blood."',
    choices: [
      { label: 'Accept the duel', sub: '50% gain a relic, 50% lose 10 HP', fx: { gambleRelic: true } },
      { label: 'Bow and pass', sub: 'Gain 20 gold for your manners', fx: { gold: 20 } },
    ] },
];
