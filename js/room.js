// Shared by every game: lobby, room codes and the two-player connection.
// The room creator's device holds the game and sends it to the partner.
const $ = id => document.getElementById(id);
let peer, conn, game, isHost = false, me = 0, state = null, myName = '';

// ===== Online rooms =====
const say = text => { $('status').textContent = text; };
const busy = on => { $('create').disabled = $('join').disabled = on; };

function fail(text) {
  say(text);
  busy(false);
  if (peer) peer.destroy();
  peer = conn = state = null;
  $('lobby').hidden = false;
  $('game').hidden = true;
  $('copy').hidden = true;
}

function sync() {
  if (conn && conn.open) conn.send({ type: 'state', state: game.viewFor ? game.viewFor(state) : state });
  render();
}
const send = msg => { if (conn && conn.open) conn.send(msg); };

function startPeer(id) {
  if (!window.Peer) { fail('Could not load the connection library. Check your internet and refresh.'); return null; }
  const p = id ? new Peer(id) : new Peer();
  p.on('disconnected', () => { if (!p.destroyed) p.reconnect(); });
  p.on('error', err => {
    if (err.type === 'peer-unavailable') fail('Room not found. Check the code and that your partner still has the page open.');
    else if (!conn || !conn.open) fail('Connection problem. Please try again.');
  });
  return p;
}

function createRoom() {
  isHost = true; me = 0; busy(true); say('Creating room…');
  const code = Array.from({ length: 5 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 31)]).join('');
  peer = startPeer(game.prefix + code);
  if (!peer) return;

  peer.once('open', () => {
    $('lobby').hidden = true;
    $('copy').hidden = false;
    $('copy').onclick = async () => {
      const link = `${location.origin}${location.pathname}?room=${code}`;
      try { await navigator.clipboard.writeText(link); $('copy').textContent = 'Copied!'; }
      catch { prompt('Copy this link:', link); }
    };
    say(`Room code: ${code}. Waiting for your partner…`);
  });

  peer.on('connection', incoming => {
    if (conn && conn.open) { incoming.on('open', () => { incoming.send({ type: 'full' }); }); return; }
    conn = incoming;
    conn.on('data', msg => {
      if (msg.type === 'hello') game.onJoin(msg.name);
      else if (state) game.onMessage(msg);
    });
    conn.on('close', () => say(`Partner disconnected. They can rejoin with code ${code}.`));
  });
}

function joinRoom() {
  const code = $('code').value.trim().toUpperCase();
  if (code.length !== 5) return say('Enter the 5-character room code.');
  isHost = false; me = 1; busy(true); say('Joining…');
  peer = startPeer();
  if (!peer) return;

  peer.once('open', () => {
    conn = peer.connect(game.prefix + code, { reliable: true });
    const timer = setTimeout(() => fail('Could not connect. Try again, or try a different network.'), 15000);
    conn.on('open', () => { clearTimeout(timer); conn.send({ type: 'hello', name: myName }); });
    conn.on('data', msg => {
      if (msg.type === 'full') return fail('That room already has two players.');
      state = msg.state;
      render();
    });
    conn.on('close', () => { if (state) fail('Disconnected. Tap "Join room" to get back in.'); });
  });
}

function readName(fallback) {
  myName = $('name').value.trim() || fallback;
}
$('create').onclick = () => { readName('Player 1'); createRoom(); };
$('join').onclick = () => { readName('Player 2'); joinRoom(); };
function setupRoom(options) {
  game = options;
  const readName = fallback => { myName = $('name').value.trim() || fallback; };
  $('create').onclick = () => { readName('Player 1'); createRoom(); };
  $('join').onclick = () => { readName('Player 2'); joinRoom(); };
  $('code').value = new URLSearchParams(location.search).get('room') || '';
}
