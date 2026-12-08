// ===== Settings =====
const PAIRS = 8;                 // 8 pairs = 16 cards
const EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp', 'gif', 'JPG', 'JPEG', 'PNG'];
const FILLERS = ['💖', '🌙', '🍓', '🧸', '🍜', '✈️', '🌷', '🐱']; // used when there are not enough photos


// ===== Photos: images/1.jpg, images/2.png, ... =====
function exists(src) {
  return new Promise(resolve => {
    const img = new Image();
    img.onload = () => resolve(src);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}
async function loadPhotos() {
  const found = await Promise.all(Array.from({ length: 30 }, async (_, i) => {
    const tries = await Promise.all(EXTENSIONS.map(ext => exists(`../images/${i + 1}.${ext}`)));
    return tries.find(Boolean);
  }));
  return found.filter(Boolean);
}

function shuffle(list) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

// ===== Game rules (run only on the room creator's device) =====
async function newGame() {
  const photos = shuffle(await loadPhotos()).slice(0, PAIRS);
  const faces = photos.concat(FILLERS.slice(0, PAIRS - photos.length));
  state = {
    names: state ? state.names : [myName, 'Partner'],
    cards: shuffle(faces.concat(faces)).map(face => ({ face, open: false, done: false })),
    scores: [0, 0],
    turn: state ? 1 - state.turn : 0,
    picks: []
  };
}

function flip(index, player) {
  const card = state && state.cards[index];
  if (!card || player !== state.turn || card.open || state.picks.length === 2) return;
  card.open = true;
  state.picks.push(index);

  if (state.picks.length === 2) {
    const [a, b] = state.picks.map(i => state.cards[i]);
    if (a.face === b.face) {
      a.done = b.done = true;
      state.scores[player]++;
      state.picks = [];
    } else {
      const round = state;
      setTimeout(() => {
        if (state !== round) return;
        a.open = b.open = false;
        state.picks = [];
        state.turn = 1 - state.turn;
        sync();
      }, 1200);
    }
  }
  sync();
}

// ===== Screen =====
function render() {
  $('lobby').hidden = true;
  $('copy').hidden = true;
  $('game').hidden = false;
  const board = $('board');

  if (board.children.length !== state.cards.length) {
    board.innerHTML = '';
    state.cards.forEach((_, i) => {
      const el = document.createElement('button');
      el.className = 'card';
      el.setAttribute('aria-label', `Card ${i + 1}`);
      el.innerHTML = '<span class="inner"><span class="face front"></span><span class="face rear"></span></span>';
      el.onclick = () => isHost ? flip(i, 0) : send({ type: 'flip', index: i });
      board.appendChild(el);
    });
  }

  state.cards.forEach((card, i) => {
    const el = board.children[i];
    const rear = el.querySelector('.rear');
    if (rear.dataset.face !== card.face) {
      rear.dataset.face = card.face;
      rear.textContent = '';
      if (card.face.startsWith('../')) {
        const img = document.createElement('img');
        img.src = card.face;
        img.alt = '';
        rear.appendChild(img);
      } else {
        rear.textContent = card.face;
      }
    }
    el.classList.toggle('open', card.open);
    el.classList.toggle('done', card.done);
  });

  [0, 1].forEach(p => {
    $('p' + p).textContent = `${state.names[p]}${p === me ? ' (you)' : ''}: ${state.scores[p]}`;
    $('p' + p).classList.toggle('turn', state.turn === p);
  });

  const over = state.cards.every(c => c.done);
  const [x, y] = state.scores;
  $('status').textContent = over
    ? (x === y ? "It's a tie! 🤝" : `${state.names[x > y ? 0 : 1]} wins! 🎉`)
    : (state.turn === me ? 'Your turn' : `${state.names[state.turn]}'s turn`);
  $('again').hidden = !over;
}

// ===== Connect to the shared room code (js/room.js) =====
$('again').onclick = async () => {
  if (isHost) { await newGame(); sync(); }
  else send({ type: 'again' });
};

setupRoom({
  prefix: 'us-arcade-mm-',
  async onJoin(name) {
    if (!state) await newGame();
    state.names[1] = name;
    sync();
  },
  async onMessage(msg) {
    if (msg.type === 'flip') flip(msg.index, 1);
    if (msg.type === 'again' && state.cards.every(c => c.done)) { await newGame(); sync(); }
  }
});
