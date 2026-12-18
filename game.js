'use strict';

const boardElement = document.querySelector('#board');
const stage = document.querySelector('#stage');
const coordinates = document.querySelector('#coordinates');
const turn = document.querySelector('#turn');
const speech = document.querySelector('#speech');
const instructions = document.querySelector('#instructions');
const moveList = document.querySelector('#moves');
const historyBox = document.querySelector('#history');
const noMoves = document.querySelector('#no-moves');
const undo = document.querySelector('#undo');
const promotion = document.querySelector('#promotion');
const restart = document.querySelector('#restart');
const menu = document.querySelector('#start-menu');
const begin = document.querySelector('#begin');
const newMatch = document.querySelector('#new-match');
const beginDescent = document.querySelector('#begin-descent');
const practice = document.querySelector('#practice');
const encounterDialog = document.querySelector('#encounter');
const encounterActions = document.querySelector('#encounter-actions');
const opponentName = document.querySelector('#opponent-name');
const openMenu = document.querySelector('#open-menu');
const showMoves = document.querySelector('#show-moves');
const viewButtons = [...document.querySelectorAll('.preset')];
const touchControls = matchMedia('(hover: none) and (pointer: coarse)');
const pieceNames = { p: 'pawn', r: 'rook', n: 'knight', b: 'bishop', q: 'queen', k: 'king' };
const pieceSymbols = { K: '♔', Q: '♕', R: '♖', B: '♗', N: '♘', P: '♙', k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' };

const lines = {
  idle: ['I have been waiting for you.', 'The chamber remembers.', 'Take your time. I have centuries.'],
  thinking: ['Let me see what you’ve left exposed.', 'I see the space between your moves.', 'There is a cost to every step.'],
  anger: ['You will pay for that.', 'Keep your hands off my court.', 'I will remember this.'],
  threat: ['Your king has nowhere to hide.', 'Hear that? Your king is trembling.'],
  capture: ['Another piece for the chamber.', 'You don’t get that one back.', 'I could hear it break.'],
  victory: ['The chamber keeps what it takes.'],
  defeat: ['The dark will remember this.'],
  draw: ['Then we wait in silence.'],
};

const boardView = DreadRender.boardView(document.querySelector('#board-art'), stage, nextProject => {
  project = nextProject;
  const [, boardCenter] = project([0, 0, 0]);
  stage.style.setProperty('--board-center', boardCenter + '%');
  placeSquares();
});
stage.classList.toggle('flat', !boardView);

const squares = [];
const rows = [];
for (let row = 0; row < 8; row++) {
  const element = document.createElement('div');
  element.className = 'board-row';
  element.setAttribute('role', 'row');
  rows.push(element);
  boardElement.append(element);
}
for (let index = 0; index < 64; index++) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'square';
  button.classList.toggle('dark-tile', (index % 8 + (index >> 3)) % 2 === 0);
  button.setAttribute('role', 'gridcell');
  button.dataset.square = Chess.name(index);
  button.dataset.index = index;
  squares.push(button);
}
const labels = Array.from({ length: 16 }, () => {
  const label = document.createElement('span');
  coordinates.append(label);
  return label;
});

let state, legal, positions, snapshots, log, selected, last, result;
let focused = 12;
let awaitingPromotion = [];
let replyTimer;
let thoughtTimer;
let project;
let begun = false;
let pointer;
let dragged = false;
let run = null;
let opponent = null;
let rewindUsed = false;
let unlocked = [];
try {
  const saved = JSON.parse(localStorage.getItem('dreadmate-practice') || '[]');
  if (Array.isArray(saved)) unlocked = saved.map(id => id === 'hound' ? 'fool' : id);
} catch {
  // Play also works when the browser restricts storage for local files.
}
practice.hidden = !unlocked.length;

function setReaction(mood, text = mood) {
  const choices = lines[text];
  const line = opponent && text === 'idle' ? opponent.line : choices[log.length % choices.length];
  speech.textContent = '“' + line + '”';
  boardView?.mood(text === 'capture' ? 'threat' : mood);
}

function setOrder() {
  for (let row = 0; row < 8; row++) {
    rows[row].setAttribute('aria-rowindex', row + 1);
    for (let column = 0; column < 8; column++) {
      const index = (7 - row) * 8 + column;
      squares[index].setAttribute('aria-colindex', column + 1);
      rows[row].append(squares[index]);
    }
  }
}

function placeSquares() {
  if (!project) return;
  squares.forEach((button, index) => {
    const [x, , z] = DreadRender.world(index);
    const corners = [[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5]].map(([dx, dz]) => project([x + dx, 0, z + dz]));
    const left = Math.min(...corners.map(point => point[0]));
    const right = Math.max(...corners.map(point => point[0]));
    const top = Math.min(...corners.map(point => point[1]));
    const bottom = Math.max(...corners.map(point => point[1]));
    const width = right - left;
    const height = bottom - top;
    Object.assign(button.style, {
      left: left + '%', top: top + '%', width: width + '%', height: height + '%',
      clipPath: 'polygon(' + corners.map(([px, py]) =>
        ((px - left) * 100 / width) + '% ' + ((py - top) * 100 / height) + '%').join(',') + ')',
    });
  });
  labels.forEach((label, index) => {
    const n = index % 8;
    const fileLabel = index < 8;
    const where = fileLabel ? [n - 3.5, -.22, 4.65] : [-4.62, -.23, 3.5 - n];
    const [left, top] = project(where);
    label.textContent = fileLabel ? Chess.name(n)[0] : n + 1;
    label.style.left = left + '%';
    label.style.top = top + '%';
  });
}

function renderBoard(previousBoard) {
  const targets = new Set(legal.filter(move => move.from === selected).map(move => move.to));
  const checked = Chess.check(state) ? state.board.indexOf(state.side === 'w' ? 'K' : 'k') : -1;
  squares.forEach((button, index) => {
    const piece = state.board[index];
    const description = piece ? ', ' + (Chess.color(piece) === 'w' ? 'white ' : 'black ') + pieceNames[piece.toLowerCase()] : ', empty';
    const target = targets.has(index);
    button.setAttribute('aria-label', Chess.name(index) + description + (target ? ', legal move' : '') + (checked === index ? ', in check' : ''));
    button.setAttribute('aria-selected', index === selected);
    button.tabIndex = index === focused ? 0 : -1;
    button.classList.toggle('light-piece', Boolean(piece && Chess.color(piece) === 'w'));
    button.classList.toggle('legal', target);
    button.classList.toggle('selected', index === selected);
    button.classList.toggle('last', Boolean(last && (index === last.from || index === last.to)));
    button.classList.toggle('checked', index === checked);
    if (!boardView) button.textContent = piece ? pieceSymbols[piece] : '';
  });
  boardView?.update({ board: state.board, selected, targets, last, checked }, previousBoard);
}

function renderLog() {
  moveList.replaceChildren();
  noMoves.hidden = log.length > 0;
  for (let index = 0; index < log.length; index += 2) {
    const row = document.createElement('li');
    for (const text of [(index / 2 + 1) + '.', log[index], log[index + 1] || '']) {
      const item = document.createElement('span');
      item.textContent = text;
      row.append(item);
    }
    moveList.append(row);
  }
  historyBox.scrollTop = historyBox.scrollHeight;
}

function render(previousBoard) {
  const inCheck = Chess.check(state);
  let status = state.side === 'w' ? 'WHITE TO MOVE' : 'BLACK THINKING';
  const orbitHint = touchControls.matches ? 'Swipe to orbit' : 'Right-drag to orbit';
  instructions.textContent = selected === null
    ? (log.length ? 'Select a piece.' : 'Select a piece · ' + orbitHint)
    : 'Select a highlighted square to move.';
  if (!boardView && selected === null) instructions.textContent = 'Select a piece to see legal moves.';
  if (inCheck && state.side === 'w') {
    status = 'WHITE IN CHECK';
    instructions.textContent = 'Your king is in check.';
  }
  if (result) {
    status = result.winner === 'w' ? 'YOU WIN' : result.winner === 'b' ? 'BLACK WINS' : 'DRAW';
    instructions.textContent = result.reason + (result.winner ? '.' : ' ends the match.');
  }
  turn.dataset.state = result || inCheck ? 'alert' : state.side === 'b' ? 'thinking' : 'ready';
  turn.lastElementChild.textContent = status;
  undo.disabled = !canRewind();
  undo.hidden = Boolean(run && !run.relics.some(relic => relic.id === 'breath'));
  undo.textContent = run ? 'Second Breath' : 'Undo';
  renderBoard(previousBoard);
  renderLog();
}

function clearTimers() {
  clearTimeout(replyTimer);
  clearTimeout(thoughtTimer);
}

function queueReply(reacts = false) {
  if (reacts) {
    setReaction('anger');
    thoughtTimer = setTimeout(() => setReaction('thinking'), 980);
  } else {
    setReaction('thinking');
  }
  replyTimer = setTimeout(() => commit(Chess.choose(state, legal, opponent || undefined)), reacts ? 1450 : 690);
}

function start(nextState = opponent ? Descent.position(opponent) : Chess.initial()) {
  clearTimers();
  state = nextState;
  legal = Chess.legal(state);
  positions = [Chess.key(state, legal)];
  snapshots = [];
  log = [];
  selected = null;
  last = null;
  result = null;
  rewindUsed = false;
  opponentName.textContent = run
    ? opponent.name.toUpperCase() + ' · ' + (run.index + 1) + '/' + Descent.encounters.length
    : (opponent?.name || 'The Pale Warden').toUpperCase();
  boardView?.opponent(opponent?.id || 'warden');
  setReaction('idle');
  render();
}

function commit(move) {
  const previousBoard = state.board;
  const capture = Chess.isCapture(state, move);
  const player = state.side === 'w';
  const next = Chess.play(state, move);
  const nextMoves = Chess.legal(next);
  snapshots.push({ state, legal, last, focused });
  log.push(Chess.notation(state, move, legal, next, nextMoves));
  positions.push(Chess.key(next, nextMoves));
  state = next;
  legal = nextMoves;
  last = move;
  selected = null;
  result = Chess.outcome(state, legal, positions);
  const inCheck = Chess.check(state);

  if (result) {
    if (result.winner) setReaction(result.winner === 'w' ? 'defeat' : 'victory');
    else setReaction('idle', 'draw');
  } else if (player) {
    queueReply(capture || inCheck);
  } else {
    if (inCheck) setReaction('threat');
    else if (capture) setReaction('idle', 'capture');
    else setReaction('idle');
  }
  render(previousBoard);
  if (result && run) {
    if (boardView) boardView.afterMove(endEncounter);
    else endEncounter();
  }
}

function addPromotionIcons() {
  const icons = boardView ? DreadRender.promotionIcons() : {};
  for (const button of promotion.querySelectorAll('[data-piece]')) {
    const code = button.dataset.piece.toUpperCase();
    const icon = icons[code] || document.createElement('span');
    if (!icons[code]) icon.textContent = pieceSymbols[code];
    icon.setAttribute('aria-hidden', 'true');
    button.prepend(icon);
  }
}

function chooseSquare(index) {
  if (!menu.hidden || result || state.side !== 'w' || promotion.open) return;
  if (index === selected) {
    selected = null;
    render();
    return;
  }
  const choices = legal.filter(move => move.from === selected && move.to === index);
  if (choices.length > 1) {
    awaitingPromotion = choices;
    if (!promotion.querySelector('[data-piece] > *')) addPromotionIcons();
    promotion.showModal();
  } else if (choices.length) {
    commit(choices[0]);
  } else {
    const piece = state.board[index];
    selected = piece && Chess.color(piece) === 'w' ? index : null;
    render();
  }
}

function clickedSquare(event, index) {
  if (!project || boardView?.overhead || event.detail === 0) return index;
  if (selected !== null && legal.some(move => move.from === selected && move.to === index)) return index;
  const rect = stage.getBoundingClientRect();
  const pointerX = event.clientX - rect.left;
  const pointerY = event.clientY - rect.top;
  // Prefer the square's own piece near its base when silhouettes overlap.
  if (state.board[index] && Chess.color(state.board[index]) === 'w') {
    const [x, , z] = DreadRender.world(index);
    const [baseX, baseY] = project([x, 0, z]);
    const [nearX, nearY] = project([x + .22, .12, z + .19]);
    if (Math.abs(pointerX - baseX * rect.width / 100) < Math.max(6, Math.abs(nearX - baseX) * rect.width / 100) &&
        Math.abs(pointerY - baseY * rect.height / 100) < Math.max(5, Math.abs(nearY - baseY) * rect.height / 100)) {
      return index;
    }
  }
  let hit = index;
  let nearest = -Infinity;
  state.board.forEach((piece, candidate) => {
    if (!piece || (Chess.color(piece) !== 'w' && !legal.some(move => move.from === selected && move.to === candidate))) return;
    const [x, , z] = DreadRender.world(candidate);
    const height = { p: .74, n: 1.35, b: 1.24, r: 1, q: 1.29, k: 1.51 }[piece.toLowerCase()];
    const [px, py] = project([x, 0, z]);
    const [, tip] = project([x, height, z]);
    const [edge] = project([x + .32, 0, z]);
    const baseY = py * rect.height / 100;
    if (Math.abs(pointerX - px * rect.width / 100) < Math.abs(edge - px) * rect.width / 100 &&
        pointerY >= tip * rect.height / 100 && pointerY <= baseY + 3 && baseY > nearest) {
      hit = candidate;
      nearest = baseY;
    }
  });
  return hit;
}

function setFocus(index, focus = false) {
  squares[focused].tabIndex = -1;
  focused = index;
  squares[index].tabIndex = 0;
  if (focus) squares[index].focus({ preventScroll: true });
}

boardElement.addEventListener('click', event => {
  if (dragged && event.detail !== 0) return;
  const button = event.target.closest('.square');
  const index = clickedSquare(event, button ? Number(button.dataset.index) : -1);
  if (index < 0) return;
  setFocus(index, Boolean(button && document.activeElement === button));
  chooseSquare(index);
});

boardElement.addEventListener('pointerdown', event => {
  if (!event.isPrimary || !boardView) return;
  dragged = false;
  const touch = event.pointerType === 'touch';
  if (event.button !== (touch ? 0 : 2)) return;
  pointer = { id: event.pointerId, x: event.clientX, y: event.clientY, buttons: touch ? 1 : 2 };
  if (!touch) event.preventDefault();
});

boardElement.addEventListener('pointermove', event => {
  if (event.pointerId !== pointer?.id) return;
  if (!(event.buttons & pointer.buttons)) {
    endDrag(event);
    return;
  }
  const dx = event.clientX - pointer.x;
  const dy = event.clientY - pointer.y;
  if (!dragged && Math.hypot(dx, dy) < 6) return;
  if (!dragged) {
    dragged = true;
    boardElement.classList.add('dragging');
    boardElement.setPointerCapture(event.pointerId);
    viewButtons.forEach(button => button.setAttribute('aria-pressed', 'false'));
  }
  boardView.orbit(dx, dy);
  pointer.x = event.clientX;
  pointer.y = event.clientY;
});

boardElement.addEventListener('contextmenu', event => {
  if (boardView && event.button === 2) event.preventDefault();
});

function endDrag(event) {
  if (event.pointerId !== pointer?.id) return;
  pointer = null;
  boardElement.classList.remove('dragging');
}

for (const event of ['pointerup', 'pointercancel', 'lostpointercapture', 'pointerleave']) {
  boardElement.addEventListener(event, endDrag);
}

boardElement.addEventListener('keydown', event => {
  if (event.key === 'Escape') {
    if (selected === null) return;
    event.stopPropagation();
    selected = null;
    render();
    return;
  }
  const delta = { ArrowUp: [0, 1], ArrowDown: [0, -1], ArrowRight: [1, 0], ArrowLeft: [-1, 0] }[event.key];
  if (!delta) return;
  event.preventDefault();
  const file = Math.max(0, Math.min(7, focused % 8 + delta[0]));
  const rank = Math.max(0, Math.min(7, (focused >> 3) + delta[1]));
  setFocus(rank * 8 + file, true);
});

function canRewind() {
  return Boolean(log.length && (!run || (!rewindUsed && run.relics.some(relic => relic.id === 'breath'))));
}

function rewind() {
  if (!canRewind()) return;
  if (run) rewindUsed = true;
  clearTimers();
  do {
    ({ state, legal, last, focused } = snapshots.pop());
    log.pop();
    positions.pop();
  } while (state.side === 'b' && snapshots.length);
  selected = null;
  result = null;
  setReaction('idle');
  render();
  if (encounterDialog.open) encounterDialog.close();
  if (undo.disabled) squares[focused].focus({ preventScroll: true });
}

undo.addEventListener('click', rewind);

for (const button of viewButtons) {
  button.addEventListener('click', () => {
    boardView?.preset(button.dataset.view);
    viewButtons.forEach(preset => preset.setAttribute('aria-pressed', preset === button));
  });
}

function setMoveHistory(show) {
  historyBox.hidden = !show;
  showMoves.setAttribute('aria-expanded', show);
  if (show) historyBox.scrollTop = historyBox.scrollHeight;
}

function showMenu(show) {
  // A finished encounter opens its result dialog as the final piece lands.
  if (show && run && result) return;
  menu.hidden = !show;
  boardElement.inert = show;
  for (const element of [openMenu, turn, document.querySelector('#opponent-voice'), document.querySelector('#controls'), instructions]) {
    element.hidden = show;
  }
  if (show) {
    clearTimers();
    setMoveHistory(false);
    begin.textContent = 'Resume duel';
    newMatch.hidden = false;
    newMatch.textContent = run ? 'Abandon descent' : 'New match';
    beginDescent.hidden = Boolean(run);
    practice.hidden = Boolean(run || !unlocked.length);
    begin.focus();
  } else {
    begun = true;
    if (state.side === 'b' && !result) queueReply();
    squares[focused].focus({ preventScroll: true });
  }
}

function encounterPanel(title, detail, choices, step = '') {
  document.querySelector('#encounter-step').textContent = step;
  document.querySelector('#encounter-title').textContent = title;
  document.querySelector('#encounter-detail').textContent = detail;
  encounterActions.replaceChildren();
  for (const { label, action, description } of choices) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'button';
    button.textContent = label;
    if (description) {
      const note = document.createElement('small');
      note.textContent = description;
      button.append(note);
    }
    button.addEventListener('click', action);
    encounterActions.append(button);
  }
  if (!encounterDialog.open) encounterDialog.showModal();
  encounterActions.firstElementChild?.focus();
}

function beginFight() {
  if (encounterDialog.open) encounterDialog.close();
  showMenu(false);
}

function setUpEncounter() {
  opponent = Descent.encounters[run.index];
  start();
  const step = 'Encounter ' + (run.index + 1) + ' of ' + Descent.encounters.length;
  const enter = { label: 'Begin duel', action: beginFight };
  const openingRelics = run.relics.flatMap(relic => {
    const placements = Descent.placements(state, relic);
    if (!placements.length) return [];
    return [{
      label: relic.name,
      description: relic.description,
      action: () => encounterPanel(relic.name, relic.description, [
        ...placements.map(({ label, next }) => ({
          label,
          action: () => {
            start(next);
            beginFight();
          },
        })),
        { label: 'Back', action: setUpEncounter },
      ], step),
    }];
  });
  encounterPanel(opponent.name, openingRelics.length ? 'Choose one setup relic or play the position as shown.' : opponent.line,
    [...openingRelics, enter], step);
}

function beginRun() {
  run = { index: 0, relics: [] };
  showMenu(false);
  setUpEncounter();
}

function returnToTitle() {
  if (encounterDialog.open) encounterDialog.close();
  run = null;
  opponent = null;
  start();
  showMenu(true);
  begun = false;
  begin.textContent = 'Begin duel';
  newMatch.hidden = true;
}

function endEncounter() {
  const title = { w: 'Encounter won', b: 'The descent ends' }[result.winner] || 'Draw';
  const leave = { label: 'Main menu', action: returnToTitle };
  if (result.winner !== 'w') {
    const choices = [];
    if (canRewind()) choices.push({ label: 'Second Breath', action: rewind });
    if (!result.winner) choices.push({ label: 'Retry encounter', action: setUpEncounter });
    else choices.push({ label: 'New descent', action: beginRun });
    encounterPanel(title, result.reason, [...choices, leave], opponent.name);
    return;
  }
  if (!unlocked.includes(opponent.id)) {
    unlocked.push(opponent.id);
    practice.hidden = false;
    try {
      localStorage.setItem('dreadmate-practice', JSON.stringify(unlocked));
    } catch {
      // The current session still has access to the practice position.
    }
  }
  if (run.index === Descent.encounters.length - 1) {
    encounterPanel('Descent complete', 'The Pale Warden has fallen.', [
      { label: 'New descent', action: beginRun }, leave,
    ]);
    return;
  }
  const next = () => {
    run.index++;
    setUpEncounter();
  };
  const isBoss = ['gatekeeper', 'bishop', 'widow'].includes(opponent.id);
  const rewards = isBoss ? Descent.offerings(run.relics) : [];
  const choices = rewards.map(relic => ({
    label: relic.name,
    description: relic.description,
    action: () => {
      run.relics.push(relic);
      next();
    },
  }));
  if (!choices.length) choices.push({ label: 'Continue descent', action: next });
  encounterPanel(title, rewards.length ? 'Choose a relic to carry deeper.' : result.reason, choices, opponent.name);
}

beginDescent.addEventListener('click', beginRun);
encounterDialog.addEventListener('cancel', event => event.preventDefault());
practice.addEventListener('click', () => encounterPanel('Practice', 'Choose a position you’ve cleared.', [
  ...Descent.encounters.filter(enemy => unlocked.includes(enemy.id)).map(enemy => ({
    label: enemy.name,
    action: () => {
      run = null;
      opponent = enemy;
      start();
      beginFight();
    },
  })),
  { label: 'Back', action: () => encounterDialog.close() },
]));
showMoves.addEventListener('click', () => setMoveHistory(historyBox.hidden));
openMenu.addEventListener('click', () => showMenu(true));
begin.addEventListener('click', () => showMenu(false));

document.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || !begun || document.querySelector('dialog[open]')) return;
  if (!historyBox.hidden) {
    setMoveHistory(false);
    showMoves.focus();
  } else {
    showMenu(menu.hidden);
  }
});

newMatch.addEventListener('click', () => {
  if (run || (log.length && !result)) {
    document.querySelector('#restart-title').textContent = run ? 'Abandon descent?' : 'Start a new match?';
    restart.querySelector('p').textContent = run ? 'Your current run and relics will be lost.' : 'Your current move record will be cleared.';
    document.querySelector('#confirm-restart').textContent = run ? 'Abandon descent' : 'New match';
    restart.showModal();
  }
  else {
    start();
    showMenu(false);
  }
});
document.querySelector('#cancel-restart').addEventListener('click', () => restart.close());
document.querySelector('#confirm-restart').addEventListener('click', () => {
  restart.close();
  if (run) returnToTitle();
  else {
    start();
    showMenu(false);
  }
});
document.querySelector('#cancel-promotion').addEventListener('click', () => promotion.close());
promotion.querySelectorAll('[data-piece]').forEach(button => {
  button.addEventListener('click', () => {
    const move = awaitingPromotion.find(move => move.promotion === button.dataset.piece);
    promotion.close();
    if (move) commit(move);
  });
});

setOrder();
start();

if (boardView) {
  let resumeGame;
  setupDebug(boardView, {
    pause() {
      if (run && result) return;
      resumeGame = menu.hidden;
      if (resumeGame) showMenu(true);
      menu.hidden = true;
      return opponent?.id || 'warden';
    },
    jumpToLevel(index) {
      run = { index, relics: run?.relics ?? [] };
      setUpEncounter();
    },
    resume() {
      if (resumeGame) showMenu(false);
      else {
        menu.hidden = false;
        document.querySelector('#open-debug').focus();
      }
    },
  });
}
