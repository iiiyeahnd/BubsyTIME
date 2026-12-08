const ROUNDS = 10;

// ===== Scales: [left end, right end]. Add your own lines here! =====
const SCALES = [
  ['🤢 Bad date food', '😍 Perfect date food'],
  ['😴 Boring date', '🎉 Dream date'],
  ['🙄 Overrated snack', '🤩 Underrated snack'],
  ['🥶 Freezing', '🥵 Boiling'],
  ['🗑️ Terrible gift', '🎁 Best gift ever'],
  ['😐 Not romantic', '🥰 So romantic'],
  ['🐢 Takes me forever', '⚡ Done in seconds'],
  ['😌 Not scary', '😱 Terrifying'],
  ['🤮 Worst smell', '🌸 Best smell'],
  ['🙅 Never wearing that', '😎 Lives in my closet'],
  ['💤 Puts me to sleep', '🔋 Wakes me up'],
  ['🐌 Useless superpower', '🦸 Amazing superpower'],
  ['😇 Totally fine', '😤 Instant argument'],
  ['🏠 Stay in', '✈️ Go out and explore'],
  ['💸 Waste of money', '💎 Worth every cent'],
  ['🐠 Bad pet', '🐶 Perfect pet'],
  ['🎵 Skip this song', '🔁 On repeat'],
  ['😬 Awkward', '😎 Smooth'],
  ['👶 Very childish', '👵 Very grandma'],
  ['🥗 Healthy', '🍔 Junk food'],
  ['📱 Text is fine', '📞 Must call'],
  ['🌧️ Ruins my day', '☀️ Makes my day'],
  ['🧊 Mildly cute', '🫠 Melting from cuteness'],
  ['🍳 I can cook it', '🔥 Kitchen disaster'],
  ['🎬 Bad movie night pick', '🍿 Perfect movie night pick'],
  ['🙈 Embarrassing', '🏆 Brag-worthy'],
  ['🛌 Lazy', '🏃 Productive'],
  ['🤷 Don\'t miss it', '🥺 Miss it so much'],
  ['🗺️ Boring trip', '🏝️ Dream trip'],
  ['🤫 Keep it private', '📣 Tell everyone']
];

let unused = [];
let shown = '';   // which round and step is on screen

function nextScale() {
  if (!unused.length) unused = SCALES.map((_, i) => i);
  return SCALES[unused.splice(Math.floor(Math.random() * unused.length), 1)[0]];
}

// ===== Game rules (run only on the room creator's device) =====
function newRound(round, giver) {
  Object.assign(state, { round, giver, scale: nextScale(), target: null, clue: '', guess: 50, points: 0, phase: 'clue' });
}
function newGame() {
  state = { names: state ? state.names : [myName, 'Partner'], score: 0 };
  newRound(1, 0);
}

function act(msg, player) {
  const giver = player === state.giver;
  if (msg.type === 'clue' && giver && state.phase === 'clue') {
    state.target = Number(msg.value);
    state.clue = String(msg.clue).slice(0, 60);
    state.phase = 'guess';
  } else if (msg.type === 'skip' && giver && state.phase === 'clue') {
    state.scale = nextScale();
  } else if (msg.type === 'guess' && !giver && state.phase === 'guess') {
    state.guess = Number(msg.value);
    const off = Math.abs(state.guess - state.target);
    state.points = off <= 5 ? 4 : off <= 12 ? 3 : off <= 20 ? 2 : 0;
    state.score += state.points;
    state.phase = 'reveal';
  } else if (msg.type === 'next' && state.phase === 'reveal') {
    if (state.round === ROUNDS) state.phase = 'over';
    else newRound(state.round + 1, 1 - state.giver);
  } else if (msg.type === 'again' && state.phase === 'over') {
    newGame();
  } else return;
  sync();
}
const doAction = msg => isHost ? act(msg, 0) : send(msg);

// ===== Screen =====
function render() {
  $('lobby').hidden = true;
  $('copy').hidden = true;
  $('game').hidden = false;

  const { phase, round, scale } = state;
  const giver = state.giver === me;
  const revealed = phase === 'reveal' || phase === 'over';

  $('info').textContent = `Round ${round}/${ROUNDS} · Team score: ${state.score}`;
  $('left').textContent = scale[0];
  $('right').textContent = scale[1];

  const step = `${round}-${phase}`;
  if (step !== shown) {          // reset inputs only when the step changes
    shown = step;
    $('slider').value = revealed ? state.guess : giver && phase === 'guess' ? state.target : 50;
    $('clue').value = '';
  }
  $('slider').disabled = !(giver ? phase === 'clue' : phase === 'guess');

  const seeTarget = revealed || (giver && phase === 'guess');
  $('target').hidden = !seeTarget;
  if (seeTarget) $('target').style.left = `calc(${state.target}% + ${15 - state.target * 0.3}px)`;

  $('clueText').textContent = phase === 'clue' ? '' : `Clue: ${state.clue || '(said on call)'}`;
  $('giverBox').hidden = !(giver && phase === 'clue');
  $('lock').hidden = !(!giver && phase === 'guess');
  $('next').hidden = !(phase === 'reveal' || phase === 'over');
  $('next').textContent = phase === 'over' ? 'Play again' : round === ROUNDS ? 'See final score' : 'Next round';

  const partner = state.names[1 - me];
  if (phase === 'clue') say(giver ? 'Slide to your spot, then give a clue' : `${partner} is thinking of a clue…`);
  if (phase === 'guess') say(giver ? `${partner} is guessing…` : `Where did ${partner} put it? Slide to guess`);
  if (phase === 'reveal') say(['Not this time 😅', '', 'Close! +2', 'So close! +3', 'Mind readers! +4 💞'][state.points]);
  if (phase === 'over') {
    const s = state.score;
    say(`Final: ${s}/${ROUNDS * 4}. ` + (s >= 30 ? 'Same brain! 🧠💞' : s >= 18 ? 'Pretty in sync 💕' : 'More calls needed 😂'));
  }
}

$('sendClue').onclick = () => doAction({ type: 'clue', value: $('slider').value, clue: $('clue').value.trim() });
$('skip').onclick = () => doAction({ type: 'skip' });
$('lock').onclick = () => doAction({ type: 'guess', value: $('slider').value });
$('next').onclick = () => doAction({ type: state.phase === 'over' ? 'again' : 'next' });

setupRoom({
  prefix: 'us-arcade-meter-',
  // the partner never receives the hidden spot while guessing
  viewFor: s => ({ ...s, target: s.giver === 1 || s.phase === 'reveal' || s.phase === 'over' ? s.target : null }),
  onJoin(name) {
    if (!state) newGame();
    state.names[1] = name;
    sync();
  },
  onMessage: msg => act(msg, 1)
});
