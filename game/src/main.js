// Ashen Sigils — a roguelike deckbuilder.
// Climb a branching spire map, draft sigil cards after every fight,
// read enemy intents, and bring down the Ashen Sovereign.
import { CARDS, STARTER_DECK, REWARD_POOL, ENEMIES, RELICS, EVENTS } from './data.js';
import { sfx } from './audio.js';

const stage = document.getElementById('stage');
const hud = document.getElementById('hud');
const modal = document.getElementById('modal');
const modalCard = document.getElementById('modal-card');
const toastEl = document.getElementById('toast');
const statusEl = document.getElementById('status');

const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
let seed = Number(params.get('seed')) || (Math.random() * 1e9) | 0;
function rng() { // mulberry32
  seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const ri = (a, b) => a + Math.floor(rng() * (b - a + 1));
const pick = (arr) => arr[Math.floor(rng() * arr.length)];
function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
const sleep = (ms) => new Promise((r) => setTimeout(r, SHOT ? Math.min(ms, 30) : ms));
let uid = 1;
const mkCard = (id, up = false) => ({ uid: uid++, id, up });
const cardDef = (c) => CARDS[c.id];
function cardFx(c) {
  const d = cardDef(c);
  return c.up ? { ...d.fx, ...d.up } : { ...d.fx };
}
function cardText(c) {
  const fx = cardFx(c);
  return cardDef(c).text.replace(/\{(\w+)\}/g, (_, k) => `<b>${fx[k] ?? ''}</b>`);
}
const needsTarget = (c) => {
  const fx = cardFx(c);
  return Boolean((fx.dmg || fx.weak || fx.vuln || fx.poison) && !fx.all && !fx.randomHits);
};

// ---------------------------------------------------------------- run state
let run = null;
function newRun() {
  run = {
    hp: 72, maxHp: 72, gold: 60,
    deck: STARTER_DECK.map((id) => mkCard(id)),
    relics: [], map: genMap(), current: null, visited: new Set(),
    kills: 0, elites: 0, fights: 0, cardsDrafted: 0, bossDown: false,
  };
  return run;
}
const ROWS = 8;
function genMap() {
  const nodes = [];
  const typeFor = (row) => {
    if (row === 0) return 'battle';
    if (row === ROWS - 1) return 'rest';
    const table = [
      ['battle', 46], ['event', 16], ['elite', row >= 3 ? 14 : 0],
      ['rest', row >= 3 ? 12 : 4], ['shop', 12],
    ];
    let total = table.reduce((s, [, w]) => s + w, 0);
    let roll = rng() * total;
    for (const [t, w] of table) { roll -= w; if (roll <= 0) return t; }
    return 'battle';
  };
  for (let row = 0; row < ROWS; row += 1) {
    const cols = shuffle([0, 1, 2, 3]).slice(0, row === 0 ? 3 : ri(3, 4)).sort();
    for (const col of cols) {
      nodes.push({
        id: `n${row}-${col}`, row, col, type: typeFor(row),
        x: 12 + col * 25.3 + (rng() * 4 - 2), next: [],
      });
    }
  }
  // Guarantee a shop and an elite exist somewhere in the middle rows.
  const mid = nodes.filter((n) => n.row >= 2 && n.row <= 5);
  if (!nodes.some((n) => n.type === 'shop')) pick(mid).type = 'shop';
  if (!nodes.some((n) => n.type === 'elite')) pick(nodes.filter((n) => n.row >= 3 && n.row <= 6)).type = 'elite';
  const boss = { id: 'boss', row: ROWS, col: 1.5, type: 'boss', x: 50, next: [] };
  nodes.push(boss);
  const byRow = (r) => nodes.filter((n) => n.row === r);
  for (let row = 0; row < ROWS; row += 1) {
    const here = byRow(row);
    const nextRow = row === ROWS - 1 ? [boss] : byRow(row + 1);
    for (const n of here) {
      const near = nextRow.filter((m) => Math.abs(m.col - n.col) <= 1.6);
      const targets = near.length ? near : nextRow;
      n.next.push(pick(targets).id);
      if (targets.length > 1 && rng() < 0.45) {
        const extra = pick(targets).id;
        if (!n.next.includes(extra)) n.next.push(extra);
      }
    }
    // Every node in the next row needs at least one incoming path.
    for (const m of nextRow) {
      if (!here.some((n) => n.next.includes(m.id))) {
        const from = here.reduce((a, b) => (Math.abs(b.col - m.col) < Math.abs(a.col - m.col) ? b : a));
        from.next.push(m.id);
      }
    }
  }
  return nodes;
}
const nodeById = (id) => run.map.find((n) => n.id === id);
function reachableIds() {
  if (!run.current) return run.map.filter((n) => n.row === 0).map((n) => n.id);
  return nodeById(run.current).next;
}

// ---------------------------------------------------------------- sprites
function sprite(shape, hue, size = 150) {
  const c1 = `hsl(${hue} 70% 62%)`, c2 = `hsl(${hue} 65% 38%)`, c3 = `hsl(${hue} 70% 22%)`;
  const eye = `<circle cx="42" cy="46" r="4.5" fill="#fff3d6"/><circle cx="58" cy="46" r="4.5" fill="#fff3d6"/>
               <circle cx="42" cy="47" r="2" fill="#1a0f14"/><circle cx="58" cy="47" r="2" fill="#1a0f14"/>`;
  const bodies = {
    blob: `<path d="M22 88 Q14 44 50 30 Q86 44 78 88 Q50 98 22 88Z" fill="${c2}"/>
           <path d="M34 40 Q50 26 66 40 Q56 34 50 44 Q44 34 34 40Z" fill="${c1}"/>
           ${eye}<path d="M40 64 Q50 58 60 64" stroke="#1a0f14" stroke-width="3" fill="none" stroke-linecap="round"/>
           <circle cx="32" cy="58" r="5" fill="${c1}" opacity=".55"/><circle cx="68" cy="58" r="5" fill="${c1}" opacity=".55"/>`,
    rat: `<ellipse cx="50" cy="66" rx="32" ry="24" fill="${c2}"/><circle cx="50" cy="42" r="19" fill="${c2}"/>
          <circle cx="35" cy="28" r="8" fill="${c2}"/><circle cx="65" cy="28" r="8" fill="${c2}"/>
          <circle cx="35" cy="28" r="4" fill="${c1}"/><circle cx="65" cy="28" r="4" fill="${c1}"/>
          <path d="M80 78 Q98 70 94 52" stroke="${c1}" stroke-width="4" fill="none" stroke-linecap="round"/>
          ${eye}<path d="M44 56 L50 62 L56 56" stroke="#1a0f14" stroke-width="2.5" fill="none"/>
          <path d="M30 50 L14 46 M30 56 L15 58 M70 50 L86 46 M70 56 L85 58" stroke="${c1}" stroke-width="2"/>`,
    hood: `<path d="M50 8 Q80 26 76 58 L82 92 L18 92 L24 58 Q20 26 50 8Z" fill="${c3}"/>
           <ellipse cx="50" cy="44" rx="17" ry="20" fill="#120c1c"/>
           <circle cx="43" cy="44" r="3.4" fill="${c1}"/><circle cx="57" cy="44" r="3.4" fill="${c1}"/>
           <path d="M50 64 l6 10 -6 10 -6 -10Z" fill="${c1}"/>
           <path d="M28 92 Q50 80 72 92" stroke="${c2}" stroke-width="5" fill="none"/>`,
    golem: `<rect x="26" y="34" width="48" height="54" rx="12" fill="${c3}"/>
            <rect x="34" y="12" width="32" height="28" rx="9" fill="${c2}"/>
            <rect x="8" y="40" width="17" height="42" rx="8" fill="${c2}"/><rect x="75" y="40" width="17" height="42" rx="8" fill="${c2}"/>
            <path d="M38 58 l10 8 -6 12 M62 52 l-8 10 8 8" stroke="${c1}" stroke-width="3" fill="none"/>
            <circle cx="43" cy="25" r="3.6" fill="#ffd98a"/><circle cx="57" cy="25" r="3.6" fill="#ffd98a"/>
            <path d="M42 34 h16" stroke="#ffd98a" stroke-width="3" stroke-linecap="round"/>`,
    wraith: `<path d="M28 92 Q20 40 50 16 Q80 40 72 92 L62 80 L52 92 L42 80 L34 92Z" fill="${c2}" opacity=".92"/>
             <ellipse cx="50" cy="42" rx="15" ry="18" fill="#0d1622"/>
             <circle cx="44" cy="42" r="3.2" fill="${c1}"/><circle cx="56" cy="42" r="3.2" fill="${c1}"/>
             <ellipse cx="50" cy="56" rx="4" ry="7" fill="${c1}" opacity=".8"/>
             <path d="M24 58 Q10 52 8 40 M76 58 Q90 52 92 40" stroke="${c2}" stroke-width="6" fill="none" stroke-linecap="round"/>`,
    spider: `<ellipse cx="50" cy="58" rx="24" ry="27" fill="${c3}"/><circle cx="50" cy="34" r="14" fill="${c2}"/>
             <path d="M30 48 L8 34 M28 60 L4 58 M30 72 L10 86 M70 48 L92 34 M72 60 L96 58 M70 72 L90 86" stroke="${c2}" stroke-width="5" stroke-linecap="round"/>
             <circle cx="44" cy="32" r="3" fill="#ffe9c4"/><circle cx="56" cy="32" r="3" fill="#ffe9c4"/>
             <circle cx="38" cy="26" r="2" fill="#ffe9c4"/><circle cx="62" cy="26" r="2" fill="#ffe9c4"/>
             <path d="M42 44 l4 7 4-7 4 7 4-7" stroke="#ffe9c4" stroke-width="2.4" fill="none"/>
             <path d="M50 58 l7 10 -7 10 -7 -10Z" fill="${c1}"/>`,
    knight: `<path d="M30 92 L34 48 Q50 40 66 48 L70 92Z" fill="${c3}"/>
             <path d="M34 44 Q34 14 50 12 Q66 14 66 44 L58 50 L42 50Z" fill="${c2}"/>
             <path d="M50 12 Q66 2 74 12 Q62 14 54 22Z" fill="${c1}"/>
             <rect x="40" y="30" width="20" height="5" rx="2.5" fill="#140d10"/>
             <circle cx="45" cy="32.5" r="1.8" fill="#ffd98a"/><circle cx="55" cy="32.5" r="1.8" fill="#ffd98a"/>
             <path d="M78 30 L84 78" stroke="#d9d9e2" stroke-width="5" stroke-linecap="round"/>
             <path d="M70 40 h16" stroke="${c1}" stroke-width="5" stroke-linecap="round"/>
             <path d="M14 52 Q26 46 28 60 L24 88 Q14 82 14 52Z" fill="${c2}"/>`,
    sovereign: `<path d="M24 96 L30 44 Q50 32 70 44 L76 96Z" fill="${c3}"/>
             <path d="M34 40 Q34 14 50 12 Q66 14 66 40 L58 48 L42 48Z" fill="${c2}"/>
             <path d="M32 16 L38 2 L46 13 L50 0 L54 13 L62 2 L68 16 L60 20 L40 20Z" fill="#e8b34b"/>
             <circle cx="43" cy="33" r="3" fill="#ff7a3c"/><circle cx="57" cy="33" r="3" fill="#ff7a3c"/>
             <path d="M42 44 Q50 40 58 44" stroke="#ff7a3c" stroke-width="2.6" fill="none"/>
             <path d="M50 56 l8 12 -8 16 -8 -16Z" fill="#ff7a3c"/>
             <path d="M18 60 Q6 44 12 30 M82 60 Q94 44 88 30" stroke="${c2}" stroke-width="8" fill="none" stroke-linecap="round"/>
             <circle cx="12" cy="27" r="6" fill="#ff7a3c"/><circle cx="88" cy="27" r="6" fill="#ff7a3c"/>`,
    hero: `<path d="M28 96 L34 52 Q50 42 66 52 L72 96Z" fill="#23404d"/>
           <path d="M33 50 Q32 18 50 14 Q68 18 67 50 L58 57 L42 57Z" fill="#2e5a68"/>
           <ellipse cx="50" cy="40" rx="13" ry="15" fill="#f0c8a0"/>
           <circle cx="45" cy="40" r="2.2" fill="#20303a"/><circle cx="55" cy="40" r="2.2" fill="#20303a"/>
           <path d="M45 49 Q50 52 55 49" stroke="#8a5a3a" stroke-width="2.2" fill="none" stroke-linecap="round"/>
           <path d="M78 96 L84 26" stroke="#8a5a3a" stroke-width="5" stroke-linecap="round"/>
           <circle cx="85" cy="20" r="9" fill="#ffb35c"/><circle cx="85" cy="20" r="15" fill="#ffb35c" opacity=".28"/>
           <path d="M34 64 Q50 72 66 64" stroke="#e8b34b" stroke-width="4" fill="none"/>
           <path d="M50 70 l5 8 -5 8 -5 -8Z" fill="#e8b34b"/>`,
  };
  return `<svg class="sprite" width="${size}" height="${size}" viewBox="0 0 100 100" aria-hidden="true">${bodies[shape] || bodies.blob}</svg>`;
}

// ---------------------------------------------------------------- HUD / misc
function refreshHud() {
  if (!run) { hud.hidden = true; return; }
  hud.hidden = false;
  document.getElementById('hud-hp').innerHTML =
    `♥ ${run.hp}/${run.maxHp}<span class="hpbar"><i style="width:${Math.max(0, (run.hp / run.maxHp) * 100)}%"></i></span>`;
  document.getElementById('hud-gold').textContent = `◉ ${run.gold} gold`;
  const floor = run.current ? nodeById(run.current).row + 1 : 0;
  document.getElementById('hud-floor').textContent = floor ? `Floor ${floor} / ${ROWS + 1}` : 'The Ashen Spire';
  document.getElementById('hud-deck-n').textContent = run.deck.length;
  document.getElementById('hud-relics').innerHTML = run.relics.map((id) =>
    `<span class="relic-chip" title="${RELICS[id].name} — ${RELICS[id].text}">${RELICS[id].icon}</span>`).join('');
}
let toastTimer = null;
function toast(msg) {
  toastEl.textContent = msg;
  toastEl.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toastEl.hidden = true; }, 2600);
}
function announce(msg) { statusEl.textContent = msg; }
function openModal(html) { modalCard.innerHTML = html; modal.hidden = false; }
function closeModal() { modal.hidden = true; }
modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });

function cardHtml(c, { price = null, sold = false } = {}) {
  const d = cardDef(c);
  return `<div class="card rarity-${d.rarity}${sold ? ' sold' : ''}" data-uid="${c.uid}" style="--hue:${d.hue}"
      role="button" aria-label="${d.name}${c.up ? ' upgraded' : ''}, cost ${d.cost}. ${d.text.replace(/\{(\w+)\}/g, (_, k) => cardFx(c)[k] ?? '')}">
    <div class="cost">${d.cost}</div>
    ${c.up ? '<div class="up-badge">UPGRADED</div>' : ''}
    <div class="card-name">${d.name}${c.up ? ' +' : ''}</div>
    <div class="card-art">${d.icon}</div>
    <div class="card-type">${d.type}</div>
    <div class="card-text">${cardText(c)}</div>
    <div class="rarity">${d.rarity}</div>
    ${price !== null ? `<div class="price">${sold ? 'SOLD' : `◉ ${price}`}</div>` : ''}
  </div>`;
}
function showDeck() {
  if (!run) return;
  const sorted = [...run.deck].sort((a, b) => cardDef(a).name.localeCompare(cardDef(b).name));
  openModal(`<h3>Your Deck (${run.deck.length} cards)</h3>
    <p class="modal-sub">Drafted sigils join this deck for the rest of the run.</p>
    <div class="deck-grid">${sorted.map((c) => cardHtml(c)).join('')}</div>
    <div class="btn-row"><button class="btn ghost" id="modal-close">Close</button></div>`);
  document.getElementById('modal-close').onclick = closeModal;
}
function showHelp() {
  openModal(`<h3>How to play</h3>
    <p class="modal-sub">Climb the spire one room at a time. Every fight you win lets you draft a new sigil card into your deck — that is how you grow strong enough for the Sovereign on the top floor.</p>
    <p class="modal-sub"><b>Combat:</b> you have 3 energy each turn. Click a card to play it; attack cards then ask you to click a target. The badge above each enemy is its <b>intent</b> — what it will do when you end your turn. Block absorbs damage and fades at the start of your next turn. Weak foes hit softer; Vulnerable foes take +50% damage; Poison ticks every turn.</p>
    <p class="modal-sub"><b>Keys:</b> 1–9 select a card, E or Space ends the turn, Esc cancels, M mutes, D views your deck.</p>
    <div class="btn-row"><button class="btn ghost" id="modal-close">Close</button></div>`);
  document.getElementById('modal-close').onclick = closeModal;
}
document.getElementById('btn-deck').onclick = () => { sfx.click(); showDeck(); };
document.getElementById('btn-help').onclick = () => { sfx.click(); showHelp(); };
document.getElementById('btn-mute').onclick = (e) => {
  e.currentTarget.textContent = sfx.toggleMute() ? '♪̸' : '♪';
};

// ---------------------------------------------------------------- title
function showTitle() {
  run = null;
  refreshHud();
  stage.innerHTML = `<section class="screen">
    <div class="title-sigil">♨</div>
    <h1 class="title">ASHEN SIGILS</h1>
    <p class="subtitle">A roguelike deckbuilder. Draft burning sigils, read your enemies'
      intents, and climb the branching spire to face the Ashen Sovereign.</p>
    <div class="btn-row">
      <button class="btn" id="btn-start">▶ &nbsp;Begin the Climb</button>
      <button class="btn ghost" id="btn-how">How to Play</button>
    </div>
    <div class="howto">
      <div class="tip"><span class="tip-icon">⚔</span><b>Draft your deck</b>Win a fight, choose 1 of 3 sigil cards. Every run builds a different deck.</div>
      <div class="tip"><span class="tip-icon">◉</span><b>Read the intent</b>Enemies telegraph their next move. Block the big hit, punish the buff.</div>
      <div class="tip"><span class="tip-icon">♜</span><b>Choose your path</b>Elites, shops, shrines and rest sites branch up the spire to the boss.</div>
    </div>
  </section>`;
  document.getElementById('btn-start').onclick = () => { sfx.reward(); newRun(); showMap(); };
  document.getElementById('btn-how').onclick = () => { sfx.click(); showHelp(); };
  announce('Ashen Sigils. Begin the climb.');
}

// ---------------------------------------------------------------- map
const NODE_META = {
  battle: { icon: '⚔', label: 'Battle' },
  elite: { icon: '♞', label: 'Elite' },
  rest: { icon: '☾', label: 'Rest' },
  shop: { icon: '◉', label: 'Shop' },
  event: { icon: '✦', label: 'Mystery' },
  boss: { icon: '♛', label: 'The Sovereign' },
};
function showMap() {
  refreshHud();
  const reach = new Set(reachableIds());
  const yOf = (n) => 94 - (n.row / ROWS) * 88;
  let lines = '';
  for (const n of run.map) {
    for (const toId of n.next) {
      const m = nodeById(toId);
      const hot = run.current === n.id && reach.has(toId);
      const walked = run.visited.has(n.id) && run.visited.has(toId);
      lines += `<line x1="${n.x}" y1="${yOf(n)}" x2="${m.x}" y2="${yOf(m)}"
        stroke="${hot ? '#e8b34b' : walked ? 'rgba(62,198,184,0.65)' : 'rgba(243,233,215,0.22)'}"
        stroke-width="${hot ? 0.55 : 0.38}" stroke-dasharray="${hot || walked ? '' : '1.4 1.1'}" stroke-linecap="round"/>`;
    }
  }
  const nodes = run.map.map((n) => {
    const meta = NODE_META[n.type];
    const cls = ['map-node', n.type === 'boss' ? 'boss' : '',
      run.current === n.id ? 'current' : '',
      reach.has(n.id) ? 'reachable' : '',
      run.visited.has(n.id) && run.current !== n.id ? 'done' : ''].join(' ');
    return `<div class="${cls}" data-node="${n.id}" style="left:${n.x}%;top:${yOf(n)}%"
      title="${meta.label}" ${reach.has(n.id) ? 'role="button"' : ''}>${meta.icon}
      <span class="node-label">${meta.label}</span></div>`;
  }).join('');
  stage.innerHTML = `<section class="screen" style="justify-content:flex-start">
    <h2>Choose your path</h2>
    <p class="lede">${run.current ? 'The spire narrows above you.' : 'Every climb begins with a fight.'}
      Glowing rooms are within reach.</p>
    <div class="map-wrap">
      <svg class="map-svg" viewBox="0 0 100 100" preserveAspectRatio="none">${lines}</svg>
      ${nodes}
    </div>
    <div class="map-legend">
      <span><b>⚔</b> Battle</span><span><b>♞</b> Elite (relic)</span><span><b>☾</b> Rest / upgrade</span>
      <span><b>◉</b> Shop</span><span><b>✦</b> Mystery</span><span><b>♛</b> Boss</span>
    </div>
  </section>`;
  stage.querySelectorAll('.map-node.reachable').forEach((el) => {
    el.onclick = () => enterNode(el.dataset.node);
  });
  announce('Map. Choose a glowing room.');
}
function enterNode(id) {
  const node = nodeById(id);
  run.current = id;
  run.visited.add(id);
  sfx.click();
  refreshHud();
  if (node.type === 'battle' || node.type === 'elite' || node.type === 'boss') startCombat(node);
  else if (node.type === 'rest') showRest();
  else if (node.type === 'shop') showShop();
  else showEvent();
}

// ---------------------------------------------------------------- combat
let combat = null;
function encounterFor(node) {
  if (node.type === 'boss') return ['sovereign'];
  if (node.type === 'elite') return [pick(['warlord', 'matriarch'])];
  const early = ['ashling', 'thornrat', 'cultist'];
  const mid = ['ashling', 'cultist', 'golem', 'wraith', 'spider'];
  const late = ['golem', 'wraith', 'spider', 'knight', 'oracle', 'cultist'];
  const pool = node.row <= 1 ? early : node.row <= 4 ? mid : late;
  const count = node.row === 0 ? 1 : node.row <= 2 ? ri(1, 2) : ri(2, 3);
  return Array.from({ length: count }, () => pick(pool));
}
function startCombat(node, forced = null) {
  const types = forced || encounterFor(node);
  combat = {
    node, turn: 0, busy: false, selected: null, log: '',
    player: {
      block: run.relics.includes('ironroot') ? 8 : 0,
      energy: 3, maxEnergy: 3,
      strength: run.relics.includes('warbanner') ? 1 : 0,
      weak: 0, vuln: 0, aegis: 0, phoenix: 0,
      drawPile: shuffle(run.deck.map((c) => ({ ...c }))),
      hand: [], discard: [], exhaust: [],
    },
    enemies: types.map((t) => {
      const d = ENEMIES[t];
      const hp = ri(d.hp[0], d.hp[1]) + (node.row >= 5 && !d.boss && !d.elite ? 4 : 0);
      return {
        uid: uid++, type: t, name: d.name, hp, maxHp: hp, block: 0,
        strength: 0, weak: 0, vuln: 0, poison: 0, intent: null, lastMove: null,
      };
    }),
  };
  run.fights += 1;
  if (node.type === 'boss') { sfx.boss(); combat.log = 'The <b>Ashen Sovereign</b> rises from the throne of cinders.'; }
  else if (node.type === 'elite') combat.log = `An elite blocks the way: <b>${combat.enemies[0].name}</b>.`;
  else combat.log = combat.enemies.length > 1 ? 'Enemies close in from the smoke.' : `A wild <b>${combat.enemies[0].name}</b> appears.`;
  for (const e of combat.enemies) rollIntent(e);
  beginPlayerTurn(true);
}
function rollIntent(e) {
  const moves = ENEMIES[e.type].moves;
  let total = moves.reduce((s, m) => s + m.w, 0);
  let roll = rng() * total;
  for (const m of moves) { roll -= m.w; if (roll <= 0) { e.intent = m; return; } }
  e.intent = moves[0];
}
function intentHtml(e) {
  const m = e.intent;
  if (!m) return '';
  if (m.kind === 'atk') {
    const per = Math.max(0, Math.floor((m.dmg + e.strength) * (e.weak > 0 ? 0.75 : 1)));
    return `<div class="intent atk" title="Intends to attack"><span class="intent-icon">⚔</span>${per}${m.hits ? ` × ${m.hits}` : ''}</div>`;
  }
  if (m.kind === 'block') return `<div class="intent block" title="Intends to defend"><span class="intent-icon">⛨</span>Block ${m.amt}</div>`;
  if (m.kind === 'buff') return `<div class="intent buff" title="Intends to grow stronger"><span class="intent-icon">▲</span>+${m.strength} Strength</div>`;
  return `<div class="intent debuff" title="Intends to curse you"><span class="intent-icon">☠</span>${m.weak ? `Weak ${m.weak} ` : ''}${m.vuln ? `Vulnerable ${m.vuln}` : ''}</div>`;
}
function chipsHtml(f, isPlayer) {
  const chips = [];
  if (f.block > 0) chips.push(`<span class="chip block">⛨ ${f.block} Block</span>`);
  if (f.strength > 0) chips.push(`<span class="chip strength">▲ ${f.strength} Strength</span>`);
  if (f.weak > 0) chips.push(`<span class="chip weak">Weak ${f.weak}</span>`);
  if (f.vuln > 0) chips.push(`<span class="chip vuln">Vulnerable ${f.vuln}</span>`);
  if (!isPlayer && f.poison > 0) chips.push(`<span class="chip poison">☠ Poison ${f.poison}</span>`);
  if (isPlayer && f.aegis > 0) chips.push(`<span class="chip block">✪ Aegis ${f.aegis}</span>`);
  if (isPlayer && f.phoenix > 0) chips.push(`<span class="chip strength">♛ Phoenix</span>`);
  return `<div class="status-row">${chips.join('')}</div>`;
}
function renderCombat() {
  refreshHud();
  const p = combat.player;
  const mid = (p.hand.length - 1) / 2;
  const hand = p.hand.map((c, i) => {
    const d = cardDef(c);
    const rot = (i - mid) * 4.2;
    const lift = Math.abs(i - mid) * 5;
    const playable = d.cost <= p.energy && !combat.busy;
    return `<div class="card rarity-${d.rarity}${playable ? '' : ' unplayable'}${combat.selected === c.uid ? ' selected' : ''}"
      data-uid="${c.uid}" style="--hue:${d.hue};transform:rotate(${rot}deg) translateY(${lift}px);z-index:${i + 1}"
      role="button" aria-label="${d.name}, cost ${d.cost}">
      <div class="cost">${d.cost}</div>
      ${c.up ? '<div class="up-badge">UPGRADED</div>' : ''}
      <div class="card-name">${d.name}${c.up ? ' +' : ''}</div>
      <div class="card-art">${d.icon}</div>
      <div class="card-type">${d.type} · ${i + 1}</div>
      <div class="card-text">${cardText(c)}</div>
      <div class="rarity">${d.rarity}</div>
    </div>`;
  }).join('');
  const enemies = combat.enemies.map((e) => {
    const d = ENEMIES[e.type];
    const targetable = combat.selected !== null && e.hp > 0 && !combat.busy;
    return `<div class="fighter enemy${e.hp <= 0 ? ' dead' : ''}${targetable ? ' targetable' : ''}" data-fighter="e${e.uid}">
      ${e.hp > 0 ? intentHtml(e) : '<div class="intent">✝ slain</div>'}
      ${sprite(d.shape, d.hue, d.boss ? 224 : d.elite ? 196 : 172)}
      <div class="shadow"></div>
      <div class="name">${e.name}</div>
      <div class="hp-wrap"><div class="hp-track"><div class="hp-fill" style="width:${Math.max(0, (e.hp / e.maxHp) * 100)}%"></div></div>
      <div class="hp-text">♥ ${Math.max(0, e.hp)} / ${e.maxHp}</div></div>
      ${chipsHtml(e, false)}
    </div>`;
  }).join('');
  stage.innerHTML = `<section class="combat">
    <div class="arena">
      <div class="fighter" data-fighter="player">
        <div class="intent" style="visibility:hidden">·</div>
        ${sprite('hero', 190, 196)}
        <div class="shadow"></div>
        <div class="name">The Sigil Keeper</div>
        <div class="hp-wrap"><div class="hp-track"><div class="hp-fill" style="width:${Math.max(0, (run.hp / run.maxHp) * 100)}%"></div></div>
        <div class="hp-text">♥ ${Math.max(0, run.hp)} / ${run.maxHp}</div></div>
        ${chipsHtml(p, true)}
      </div>
      <div class="enemies">${enemies}</div>
    </div>
    <div class="combat-log">${combat.log || '&nbsp;'}</div>
    <div class="hand-zone">
      <div class="pile" title="Draw pile"><span>🂠 DRAW</span><span class="pile-n">${p.drawPile.length}</span></div>
      <div class="energy-orb" title="Energy"><div><div class="e-num">${p.energy}/${p.maxEnergy}</div><div class="e-lab">ENERGY</div></div></div>
      <div class="hand">${hand || '<p style="color:var(--ink-dim);margin-bottom:90px">No cards in hand.</p>'}</div>
      <button class="btn end-turn" id="btn-end" ${combat.busy ? 'disabled' : ''}>End Turn ⏭</button>
      <div class="pile discard" title="Discard pile"><span>DISCARD</span><span class="pile-n">${p.discard.length}</span></div>
    </div>
  </section>`;
  stage.querySelectorAll('.hand .card').forEach((el) => {
    el.onclick = () => onCardClick(Number(el.dataset.uid));
  });
  stage.querySelectorAll('.enemy.targetable').forEach((el) => {
    el.onclick = () => {
      const e = combat.enemies.find((x) => `e${x.uid}` === el.dataset.fighter);
      const c = p.hand.find((x) => x.uid === combat.selected);
      if (e && c) playCard(c, e);
    };
  });
  const endBtn = document.getElementById('btn-end');
  if (endBtn) endBtn.onclick = () => endTurn();
}
function floatText(key, text, cls = '') {
  const el = stage.querySelector(`[data-fighter="${key}"]`);
  if (!el) return;
  const f = document.createElement('div');
  f.className = `float-num ${cls}`;
  f.textContent = text;
  el.appendChild(f);
  setTimeout(() => f.remove(), 1050);
}
function shakeFighter(key) {
  const el = stage.querySelector(`[data-fighter="${key}"]`);
  if (!el) return;
  el.classList.remove('shake');
  void el.offsetWidth;
  el.classList.add('shake');
  const spr = el.querySelector('.sprite');
  if (spr) { spr.classList.remove('flash'); void spr.offsetWidth; spr.classList.add('flash'); }
}
function drawCards(n) {
  const p = combat.player;
  for (let i = 0; i < n; i += 1) {
    if (!p.drawPile.length) {
      if (!p.discard.length) return;
      p.drawPile = shuffle(p.discard);
      p.discard = [];
      combat.log = 'Your discard pile is shuffled back into your deck.';
    }
    if (p.hand.length < 10) p.hand.push(p.drawPile.pop());
  }
  sfx.draw();
}
function beginPlayerTurn(first = false) {
  const p = combat.player;
  combat.turn += 1;
  combat.busy = false;
  combat.selected = null;
  if (!first) p.block = 0;
  p.energy = p.maxEnergy;
  if (p.aegis > 0) p.block += p.aegis;
  if (p.phoenix > 0) run.hp = Math.min(run.maxHp, run.hp + p.phoenix);
  let draw = 5 + (p.phoenix > 0 ? 1 : 0);
  if (first && run.relics.includes('swiftboots')) draw += 1;
  drawCards(draw);
  renderCombat();
  announce(`Turn ${combat.turn}. ${p.energy} energy, ${p.hand.length} cards in hand.`);
}
function onCardClick(uidClicked) {
  if (!combat || combat.busy) return;
  const p = combat.player;
  const c = p.hand.find((x) => x.uid === uidClicked);
  if (!c) return;
  if (cardDef(c).cost > p.energy) { toast('Not enough energy'); sfx.hurt(); return; }
  if (needsTarget(c)) {
    if (combat.selected === c.uid) {
      const alive = combat.enemies.filter((e) => e.hp > 0);
      if (alive.length === 1) { playCard(c, alive[0]); return; }
      combat.selected = null;
    } else {
      combat.selected = c.uid;
      combat.log = `Choose a target for <b>${cardDef(c).name}</b>.`;
      sfx.click();
    }
    renderCombat();
  } else {
    playCard(c, null);
  }
}
function damageEnemy(e, base, fx) {
  const p = combat.player;
  let dmg = base + p.strength;
  if (fx && fx.verdict && e.vuln > 0) dmg *= 2;
  if (p.weak > 0) dmg = Math.floor(dmg * 0.75);
  if (e.vuln > 0) dmg = Math.floor(dmg * 1.5);
  const blocked = Math.min(e.block, dmg);
  e.block -= blocked;
  const dealt = dmg - blocked;
  e.hp -= dealt;
  return { dealt, blocked };
}
async function playCard(c, target) {
  const p = combat.player;
  const d = cardDef(c);
  const fx = cardFx(c);
  combat.busy = true;
  combat.selected = null;
  p.energy -= d.cost;
  p.hand = p.hand.filter((x) => x.uid !== c.uid);
  sfx.play();
  combat.log = `You play <b>${d.name}${c.up ? ' +' : ''}</b>${target ? ` on <b>${target.name}</b>` : ''}.`;
  renderCombat();
  await sleep(240);

  if (fx.block) { p.block += fx.block; sfx.block(); renderCombat(); floatText('player', `⛨ +${fx.block}`, 'info'); }
  if (fx.strength) { p.strength += fx.strength; renderCombat(); floatText('player', `▲ +${fx.strength} Strength`, 'good'); }
  if (fx.aegis) { p.aegis += fx.aegis; renderCombat(); floatText('player', `✪ Aegis ${p.aegis}`, 'info'); }
  if (fx.phoenix) { p.phoenix += fx.phoenix; renderCombat(); floatText('player', '♛ Phoenix Heart', 'good'); }
  if (fx.heal) {
    const healed = Math.min(run.maxHp - run.hp, fx.heal);
    run.hp += healed; renderCombat(); floatText('player', `♥ +${healed}`, 'good');
  }
  if (fx.energy) { p.energy += fx.energy; renderCombat(); floatText('player', `+${fx.energy} Energy`, 'info'); }

  const applyStatuses = (e) => {
    if (fx.weak) e.weak += fx.weak;
    if (fx.vuln) e.vuln += fx.vuln;
    if (fx.poison) e.poison += fx.poison;
  };
  if (fx.dmg || fx.weak || fx.vuln || fx.poison) {
    const hits = fx.hits || 1;
    if (fx.all) {
      for (const e of combat.enemies.filter((x) => x.hp > 0)) {
        applyStatuses(e);
        if (fx.dmg) {
          const { dealt, blocked } = damageEnemy(e, fx.dmg, fx);
          renderCombat(); shakeFighter(`e${e.uid}`);
          floatText(`e${e.uid}`, dealt > 0 ? `-${dealt}` : 'Blocked', dealt > 0 ? '' : 'info');
          if (blocked && dealt) floatText(`e${e.uid}`, `⛨ ${blocked}`, 'info');
        }
      }
      if (fx.dmg) sfx.hit();
      renderCombat();
      await sleep(420);
    } else if (fx.randomHits) {
      for (let i = 0; i < hits; i += 1) {
        const alive = combat.enemies.filter((x) => x.hp > 0);
        if (!alive.length) break;
        const e = pick(alive);
        const { dealt } = damageEnemy(e, fx.dmg, fx);
        sfx.hit(); renderCombat(); shakeFighter(`e${e.uid}`);
        floatText(`e${e.uid}`, dealt > 0 ? `-${dealt}` : 'Blocked', dealt > 0 ? '' : 'info');
        await sleep(300);
      }
    } else if (target) {
      applyStatuses(target);
      for (let i = 0; i < hits; i += 1) {
        if (fx.dmg) {
          const { dealt, blocked } = damageEnemy(target, fx.dmg, fx);
          sfx.hit(); renderCombat(); shakeFighter(`e${target.uid}`);
          floatText(`e${target.uid}`, dealt > 0 ? `-${dealt}` : 'Blocked', dealt > 0 ? '' : 'info');
          if (blocked && dealt) setTimeout(() => floatText(`e${target.uid}`, `⛨ ${blocked}`, 'info'), 160);
        } else {
          renderCombat();
          floatText(`e${target.uid}`, 'Cursed!', 'info');
        }
        await sleep(340);
        if (target.hp <= 0) break;
      }
    }
  }
  if (fx.draw) { drawCards(fx.draw); renderCombat(); await sleep(200); }

  if (d.type === 'power' || fx.exhaustSelf) p.exhaust.push(c);
  else p.discard.push(c);
  combat.busy = false;
  if (checkCombatEnd()) return;
  renderCombat();
}
function checkCombatEnd() {
  if (run.hp <= 0) { showGameOver(false); return true; }
  if (combat.enemies.every((e) => e.hp <= 0)) {
    const node = combat.node;
    run.kills += combat.enemies.length;
    if (node.type === 'elite') run.elites += 1;
    if (run.relics.includes('emberheart')) run.hp = Math.min(run.maxHp, run.hp + 2);
    combat = null;
    if (node.type === 'boss') { run.bossDown = true; showGameOver(true); }
    else showReward(node);
    return true;
  }
  return false;
}
async function endTurn() {
  if (!combat || combat.busy) return;
  const p = combat.player;
  combat.busy = true;
  combat.selected = null;
  p.discard.push(...p.hand);
  p.hand = [];
  if (p.weak > 0) p.weak -= 1;
  if (p.vuln > 0) p.vuln -= 1;
  combat.log = 'The enemy acts…';
  renderCombat();
  await sleep(450);

  for (const e of combat.enemies) {
    if (e.hp <= 0) continue;
    e.block = 0;
    if (e.poison > 0) {
      e.hp -= e.poison;
      sfx.poison(); renderCombat(); shakeFighter(`e${e.uid}`);
      floatText(`e${e.uid}`, `☠ -${e.poison}`, 'good');
      e.poison -= 1;
      await sleep(480);
      if (e.hp <= 0) { combat.log = `<b>${e.name}</b> succumbs to poison.`; renderCombat(); await sleep(380); continue; }
    }
    const m = e.intent;
    if (m.kind === 'atk') {
      const hits = m.hits || 1;
      for (let i = 0; i < hits; i += 1) {
        let dmg = m.dmg + e.strength;
        if (e.weak > 0) dmg = Math.floor(dmg * 0.75);
        if (p.vuln > 0) dmg = Math.floor(dmg * 1.5);
        const blocked = Math.min(p.block, dmg);
        p.block -= blocked;
        const dealt = dmg - blocked;
        run.hp -= dealt;
        combat.log = `<b>${e.name}</b> attacks for <b>${dmg}</b>${blocked ? ` (${blocked} blocked)` : ''}.`;
        if (dealt > 0) sfx.hurt(); else sfx.block();
        renderCombat(); shakeFighter('player');
        floatText('player', dealt > 0 ? `-${dealt}` : 'Blocked!', dealt > 0 ? 'bad' : 'info');
        if (run.relics.includes('thornmail') && dealt > 0) {
          e.hp -= 3;
          setTimeout(() => floatText(`e${e.uid}`, '✜ -3', 'good'), 200);
        }
        await sleep(520);
        if (run.hp <= 0) { checkCombatEnd(); return; }
        if (e.hp <= 0) break;
      }
    } else if (m.kind === 'block') {
      e.block += m.amt;
      combat.log = `<b>${e.name}</b> raises a guard (<b>${m.amt} Block</b>).`;
      sfx.block(); renderCombat(); floatText(`e${e.uid}`, `⛨ +${m.amt}`, 'info');
      await sleep(480);
    } else if (m.kind === 'buff') {
      e.strength += m.strength;
      combat.log = `<b>${e.name}</b> grows stronger (<b>+${m.strength} Strength</b>).`;
      renderCombat(); floatText(`e${e.uid}`, `▲ +${m.strength}`, 'bad');
      await sleep(480);
    } else {
      if (m.weak) p.weak += m.weak;
      if (m.vuln) p.vuln += m.vuln;
      combat.log = `<b>${e.name}</b> curses you${m.weak ? ` (<b>Weak ${m.weak}</b>)` : ''}${m.vuln ? ` (<b>Vulnerable ${m.vuln}</b>)` : ''}.`;
      sfx.poison(); renderCombat(); floatText('player', 'Cursed!', 'bad');
      await sleep(480);
    }
    if (e.weak > 0) e.weak -= 1;
    if (e.vuln > 0) e.vuln -= 1;
    rollIntent(e);
    renderCombat();
    await sleep(220);
  }
  if (checkCombatEnd()) return;
  combat.log = `Turn ${combat.turn + 1} — your move.`;
  beginPlayerTurn();
}

// ---------------------------------------------------------------- rewards
function draftChoices(n = 3) {
  const weighted = [];
  for (const id of REWARD_POOL) {
    const r = CARDS[id].rarity;
    weighted.push([id, r === 'rare' ? 1 : r === 'uncommon' ? 3 : 6]);
  }
  const chosen = [];
  while (chosen.length < n) {
    let total = weighted.reduce((s, [, w]) => s + w, 0);
    let roll = rng() * total;
    for (let i = 0; i < weighted.length; i += 1) {
      roll -= weighted[i][1];
      if (roll <= 0) { chosen.push(weighted[i][0]); weighted.splice(i, 1); break; }
    }
  }
  return chosen.map((id) => mkCard(id, rng() < 0.12));
}
function gainGold(amount) {
  const total = Math.round(amount * (run.relics.includes('goldtooth') ? 1.4 : 1));
  run.gold += total;
  return total;
}
function showReward(node, preset = null) {
  refreshHud();
  const isElite = node.type === 'elite';
  const gold = preset ? preset.gold : gainGold(isElite ? ri(38, 55) : ri(14, 26));
  const choices = preset ? preset.choices : draftChoices(3);
  const relicChoices = isElite
    ? shuffle(Object.keys(RELICS).filter((id) => !run.relics.includes(id))).slice(0, 2)
    : [];
  sfx.reward();
  stage.innerHTML = `<section class="screen">
    <div class="big-icon">${isElite ? '♞' : '✦'}</div>
    <h2>${isElite ? 'Elite vanquished!' : 'Victory!'}</h2>
    <p class="lede">You plunder <b style="color:var(--gold)">◉ ${gold} gold</b>.
      ${isElite && relicChoices.length ? 'Choose a relic, then draft a sigil card into your deck.' : 'Draft a sigil card into your deck — or skip to keep it lean.'}</p>
    ${relicChoices.length ? `<div class="choice-list" id="relic-choices" style="width:min(520px,92vw)">
      ${relicChoices.map((id) => `<button class="choice" data-relic="${id}"><b>${RELICS[id].icon} ${RELICS[id].name}</b><span>${RELICS[id].text}</span></button>`).join('')}
    </div>` : ''}
    <div class="card-grid" id="draft" style="margin-top:22px">${choices.map((c) => cardHtml(c)).join('')}</div>
    <div class="btn-row"><button class="btn ghost" id="btn-skip">Skip card →</button></div>
  </section>`;
  let relicTaken = !relicChoices.length;
  const finish = () => { if (relicTaken) showMap(); };
  stage.querySelectorAll('[data-relic]').forEach((el) => {
    el.onclick = () => {
      run.relics.push(el.dataset.relic);
      relicTaken = true;
      sfx.gold(); refreshHud();
      toast(`${RELICS[el.dataset.relic].icon} ${RELICS[el.dataset.relic].name} claimed`);
      document.getElementById('relic-choices').remove();
      finish.pending && finish();
    };
  });
  stage.querySelectorAll('#draft .card').forEach((el) => {
    el.onclick = () => {
      const c = choices.find((x) => x.uid === Number(el.dataset.uid));
      run.deck.push(c);
      run.cardsDrafted += 1;
      sfx.gold(); refreshHud();
      toast(`🂠 ${cardDef(c).name}${c.up ? ' +' : ''} added to your deck`);
      if (relicTaken) showMap();
      else { finish.pending = true; toast('Choose a relic to continue'); }
    };
  });
  document.getElementById('btn-skip').onclick = () => {
    sfx.click();
    if (relicTaken) showMap();
    else { finish.pending = true; toast('Choose a relic to continue'); }
  };
  announce('Victory. Draft a card.');
}

// ---------------------------------------------------------------- rest / shop / event
function showRest() {
  refreshHud();
  const heal = Math.floor(run.maxHp * 0.3);
  stage.innerHTML = `<section class="screen">
    <div class="big-icon">☾</div>
    <h2>A quiet landing</h2>
    <p class="lede">Embers drift past a stone bench. Rest, or hone a sigil for the climb ahead.</p>
    <div class="panel"><div class="choice-list" style="margin-top:0">
      <button class="choice" id="rest-heal"><b>☾ Rest</b><span>Heal ${heal} HP (30% of max)</span></button>
      <button class="choice" id="rest-upgrade"><b>⚒ Hone a sigil</b><span>Upgrade a card in your deck</span></button>
    </div></div>
  </section>`;
  document.getElementById('rest-heal').onclick = () => {
    run.hp = Math.min(run.maxHp, run.hp + heal);
    sfx.reward(); toast(`♥ Healed ${heal} HP`); refreshHud(); showMap();
  };
  document.getElementById('rest-upgrade').onclick = () => chooseUpgrade(() => showMap());
}
function chooseUpgrade(done) {
  const upgradable = run.deck.filter((c) => !c.up);
  if (!upgradable.length) { toast('Every card is already upgraded'); done(); return; }
  openModal(`<h3>Choose a card to upgrade</h3>
    <p class="modal-sub">Upgraded sigils hit harder, block more, or cost the same for more.</p>
    <div class="deck-grid">${upgradable.map((c) => cardHtml({ ...c, up: true })).join('')}</div>`);
  modalCard.querySelectorAll('.card').forEach((el) => {
    el.style.cursor = 'pointer';
    el.onclick = () => {
      const real = run.deck.find((c) => c.uid === Number(el.dataset.uid));
      if (real) { real.up = true; toast(`⚒ ${cardDef(real).name} upgraded`); }
      sfx.reward(); closeModal(); done();
    };
  });
}
function showShop() {
  refreshHud();
  const stock = draftChoices(3).map((c) => ({
    card: c,
    price: { common: ri(45, 65), uncommon: ri(70, 95), rare: ri(130, 170), starter: 40 }[cardDef(c).rarity],
    sold: false,
  }));
  const render = () => {
    refreshHud();
    stage.innerHTML = `<section class="screen">
      <div class="big-icon">◉</div>
      <h2>The Ember Merchant</h2>
      <p class="lede">"Sigils for gold, keeper. No refunds, no questions." &nbsp;·&nbsp;
        You hold <b style="color:var(--gold)">◉ ${run.gold}</b></p>
      <div class="card-grid">${stock.map((s) => cardHtml(s.card, { price: s.price, sold: s.sold })).join('')}</div>
      <div class="btn-row">
        <button class="btn ghost" id="shop-heal" ${run.gold < 50 || run.hp >= run.maxHp ? 'disabled' : ''}>✚ Heal 20 HP — ◉ 50</button>
        <button class="btn ghost" id="shop-remove" ${run.gold < 75 ? 'disabled' : ''}>✂ Remove a card — ◉ 75</button>
        <button class="btn" id="shop-leave">Leave →</button>
      </div>
    </section>`;
    stage.querySelectorAll('.card-grid .card').forEach((el, i) => {
      el.onclick = () => {
        const s = stock[i];
        if (s.sold) return;
        if (run.gold < s.price) { toast('Not enough gold'); sfx.hurt(); return; }
        run.gold -= s.price; s.sold = true;
        run.deck.push(s.card); run.cardsDrafted += 1;
        sfx.gold(); toast(`🂠 ${cardDef(s.card).name} added to your deck`);
        render();
      };
    });
    document.getElementById('shop-heal').onclick = () => {
      run.gold -= 50; run.hp = Math.min(run.maxHp, run.hp + 20);
      sfx.reward(); render();
    };
    document.getElementById('shop-remove').onclick = () => {
      openModal(`<h3>Remove a card</h3><p class="modal-sub">A leaner deck draws its best sigils more often.</p>
        <div class="deck-grid">${run.deck.map((c) => cardHtml(c)).join('')}</div>
        <div class="btn-row"><button class="btn ghost" id="modal-close">Cancel</button></div>`);
      document.getElementById('modal-close').onclick = closeModal;
      modalCard.querySelectorAll('.card').forEach((el) => {
        el.style.cursor = 'pointer';
        el.onclick = () => {
          run.deck = run.deck.filter((c) => c.uid !== Number(el.dataset.uid));
          run.gold -= 75;
          sfx.gold(); closeModal(); render();
        };
      });
    };
    document.getElementById('shop-leave').onclick = () => { sfx.click(); showMap(); };
  };
  render();
}
function showEvent() {
  refreshHud();
  const ev = pick(EVENTS);
  stage.innerHTML = `<section class="screen">
    <div class="big-icon">${ev.icon}</div>
    <h2>${ev.title}</h2>
    <div class="panel"><p>${ev.body}</p>
      <div class="choice-list">
        ${ev.choices.map((ch, i) => {
          const afford = !ch.fx.gold || ch.fx.gold >= 0 || run.gold >= -ch.fx.gold;
          return `<button class="choice" data-choice="${i}" ${afford ? '' : 'disabled'}><b>${ch.label}</b><span>${ch.sub}${afford ? '' : ' — not enough gold'}</span></button>`;
        }).join('')}
      </div>
    </div>
  </section>`;
  stage.querySelectorAll('[data-choice]').forEach((el) => {
    el.onclick = () => {
      const fx = ev.choices[Number(el.dataset.choice)].fx;
      const notes = [];
      if (fx.gold) { run.gold += fx.gold; notes.push(`${fx.gold > 0 ? '+' : ''}${fx.gold} gold`); }
      if (fx.hp) { run.hp = Math.min(run.maxHp, run.hp + fx.hp); notes.push(`${fx.hp > 0 ? '♥ +' : '♥ '}${fx.hp} HP`); }
      if (fx.maxHp) { run.maxHp += fx.maxHp; run.hp = Math.min(run.hp, run.maxHp); notes.push(`${fx.maxHp} max HP`); }
      if (fx.upgradeRandom) {
        const pool = run.deck.filter((c) => !c.up);
        if (pool.length) { const c = pick(pool); c.up = true; notes.push(`${cardDef(c).name} upgraded`); }
      }
      if (fx.randomCard || fx.rareCard) {
        const pool = REWARD_POOL.filter((id) => !fx.rareCard || CARDS[id].rarity === 'rare');
        const c = mkCard(pick(pool));
        run.deck.push(c); run.cardsDrafted += 1;
        notes.push(`${cardDef(c).name} added`);
      }
      if (fx.gambleRelic) {
        const pool = Object.keys(RELICS).filter((id) => !run.relics.includes(id));
        if (rng() < 0.5 && pool.length) {
          const id = pick(pool); run.relics.push(id);
          notes.push(`${RELICS[id].name} claimed`);
        } else { run.hp -= 10; notes.push('♥ -10 HP'); }
      }
      sfx.reward(); refreshHud();
      if (run.hp <= 0) { showGameOver(false); return; }
      toast(notes.length ? notes.join(' · ') : 'You move on.');
      showMap();
    };
  });
}

// ---------------------------------------------------------------- game over
function score() {
  const floors = run.visited.size;
  return floors * 100 + run.kills * 50 + run.elites * 200
    + run.gold + Math.max(0, run.hp) * 5 + (run.bossDown ? 1000 : 0);
}
function showGameOver(won) {
  refreshHud();
  if (won) sfx.win(); else sfx.lose();
  const floors = run.visited.size;
  stage.innerHTML = `<section class="screen">
    <div class="big-icon">${won ? '♛' : '✝'}</div>
    <h1 class="title" style="font-size:clamp(38px,6vw,64px)">${won ? 'THE SPIRE IS YOURS' : 'THE EMBERS CLAIM YOU'}</h1>
    <p class="subtitle">${won
      ? 'The Ashen Sovereign crumbles to cinders. Your sigils burn bright enough to light the whole spire.'
      : 'Your deck scatters across the stones. Somewhere below, another keeper picks up the first card.'}</p>
    <table class="score-table">
      <tr><td>Rooms cleared</td><td>${floors} × 100</td></tr>
      <tr><td>Enemies slain</td><td>${run.kills} × 50</td></tr>
      <tr><td>Elites felled</td><td>${run.elites} × 200</td></tr>
      <tr><td>Cards drafted</td><td>${run.cardsDrafted}</td></tr>
      <tr><td>Gold &amp; health left</td><td>${run.gold} + ${Math.max(0, run.hp) * 5}</td></tr>
      ${run.bossDown ? '<tr><td>Sovereign bonus</td><td>1000</td></tr>' : ''}
      <tr class="total"><td>Final score</td><td>${score()}</td></tr>
    </table>
    <div class="btn-row">
      <button class="btn" id="btn-again">↻ &nbsp;Climb Again</button>
      <button class="btn ghost" id="btn-title">Title</button>
    </div>
  </section>`;
  document.getElementById('btn-again').onclick = () => { sfx.reward(); newRun(); showMap(); };
  document.getElementById('btn-title').onclick = () => { sfx.click(); showTitle(); };
  announce(won ? 'Victory.' : 'Defeat.');
}

// ---------------------------------------------------------------- input
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (!modal.hidden) closeModal();
    else if (combat && combat.selected !== null) { combat.selected = null; renderCombat(); }
    return;
  }
  if (e.key === 'm' || e.key === 'M') { document.getElementById('btn-mute').click(); return; }
  if ((e.key === 'd' || e.key === 'D') && run) { showDeck(); return; }
  if (!combat || combat.busy) return;
  if (e.key === 'e' || e.key === 'E' || e.key === ' ') { e.preventDefault(); endTurn(); return; }
  const n = Number(e.key);
  if (n >= 1 && n <= combat.player.hand.length) {
    onCardClick(combat.player.hand[n - 1].uid);
  }
});

// drifting embers behind everything
(function embers() {
  const field = document.querySelector('.ember-field');
  for (let i = 0; i < 26; i += 1) {
    const s = document.createElement('span');
    s.className = 'ember';
    const size = 3 + Math.random() * 6;
    s.style.width = s.style.height = `${size}px`;
    s.style.left = `${Math.random() * 100}%`;
    s.style.animationDuration = `${7 + Math.random() * 9}s`;
    s.style.animationDelay = `${-Math.random() * 12}s`;
    field.appendChild(s);
  }
})();

// ---------------------------------------------------------------- boot / shots
function stageShot() {
  newRun();
  if (SHOT === 'title') { showTitle(); return; }
  if (SHOT === 'map') {
    // A climb in progress: three rooms walked, standing before a branch.
    const path = [];
    let cur = run.map.find((n) => n.row === 0);
    for (let i = 0; i < 4 && cur; i += 1) {
      path.push(cur);
      cur = nodeById(cur.next[0]);
    }
    for (const n of path) run.visited.add(n.id);
    run.current = path[path.length - 1].id;
    run.hp = 54; run.gold = 132;
    run.relics = ['emberheart', 'swiftboots'];
    run.deck.push(mkCard('whirl'), mkCard('venom', true), mkCard('focus'));
    showMap();
    return;
  }
  if (SHOT === 'reward') {
    run.hp = 47; run.gold = 96; run.relics = ['warbanner'];
    run.current = run.map.find((n) => n.row === 2).id;
    run.visited.add(run.current);
    showReward({ type: 'battle' }, {
      gold: 23,
      choices: [mkCard('whirl'), mkCard('wrath'), mkCard('siphon', true)],
    });
    return;
  }
  // combat / boss: a developed deck mid-fight, statuses on the table.
  run.deck = ['strike', 'guard', 'slash', 'whirl', 'venom', 'brace', 'focus',
    'heavy', 'trip', 'siphon', 'bulwark', 'spark'].map((id, i) => mkCard(id, i === 3));
  run.relics = ['emberheart', 'ironroot'];
  run.gold = 118;
  if (SHOT === 'boss') {
    run.hp = 58;
    const bossNode = nodeById('boss');
    run.current = 'boss'; run.visited.add('boss');
    startCombat(bossNode, ['sovereign']);
    combat.enemies[0].hp = 104;
    combat.enemies[0].vuln = 2;
    combat.enemies[0].poison = 4;
    combat.enemies[0].intent = { kind: 'atk', dmg: 14, w: 3 };
    combat.player.block = 11;
    combat.player.strength = 2;
    combat.log = 'The Sovereign telegraphs a crushing blow — <b>block, or burn it down first</b>.';
  } else {
    run.hp = 63;
    const node = run.map.find((n) => n.row === 3);
    node.type = 'battle';
    run.current = node.id; run.visited.add(node.id);
    startCombat(node, ['golem', 'cultist']);
    combat.enemies[0].hp = 27;
    combat.enemies[0].vuln = 2;
    combat.enemies[0].poison = 3;
    combat.enemies[1].strength = 2;
    combat.enemies[0].intent = { kind: 'atk', dmg: 10, w: 3 };
    combat.player.block = 8;
    combat.log = 'The <b>Cinder Golem</b> winds up a heavy swing. Your move, keeper.';
  }
  // A photogenic hand, full energy.
  combat.player.hand = [mkCard('whirl', true), mkCard('strike'), mkCard('brace'),
    mkCard('venom'), mkCard('heavy')];
  combat.player.energy = 3;
  combat.player.discard = [mkCard('guard'), mkCard('spark')];
  renderCombat();
}
if (SHOT) stageShot();
else showTitle();
window.__shotReady = true;
