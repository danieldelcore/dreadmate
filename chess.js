'use strict';

const Chess = (() => {
  const files = 'abcdefgh';
  const backRank = 'RNBQKBNR';
  const orthogonal = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const diagonal = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
  const adjacent = [...orthogonal, ...diagonal];
  const knight = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]];
  const cornerRights = { 0: 'Q', 7: 'K', 56: 'q', 63: 'k' };
  const values = { P: 100, N: 320, B: 335, R: 500, Q: 930, K: 0 };
  const opposite = side => side === 'w' ? 'b' : 'w';
  const color = piece => piece === piece.toUpperCase() ? 'w' : 'b';
  const file = index => index % 8;
  const rank = index => index >> 3;
  const square = (x, y) => x >= 0 && x < 8 && y >= 0 && y < 8 ? y * 8 + x : -1;
  const name = index => files[file(index)] + (rank(index) + 1);

  function initial() {
    return {
      board: [...backRank, ...'PPPPPPPP', ...Array(32).fill(''), ...'pppppppp', ...backRank.toLowerCase()],
      side: 'w',
      rights: 'KQkq',
      ep: -1,
      halfmove: 0,
    };
  }

  function attacked(board, target, by) {
    const x = file(target);
    const y = rank(target);
    const pawn = by === 'w' ? 'P' : 'p';
    for (const dx of [-1, 1]) {
      if (board[square(x + dx, y + (by === 'w' ? -1 : 1))] === pawn) return true;
    }
    const jumper = by === 'w' ? 'N' : 'n';
    for (const [dx, dy] of knight) {
      if (board[square(x + dx, y + dy)] === jumper) return true;
    }
    for (const [dx, dy] of adjacent) {
      for (let distance = 1; distance < 8; distance++) {
        const index = square(x + dx * distance, y + dy * distance);
        if (index < 0) break;
        const piece = board[index];
        if (!piece) continue;
        if (color(piece) === by) {
          const type = piece.toUpperCase();
          if (type === 'Q' || (distance === 1 && type === 'K') ||
              (dx && dy ? type === 'B' : type === 'R')) return true;
        }
        break;
      }
    }
    return false;
  }

  function check(state, side = state.side) {
    const king = state.board.indexOf(side === 'w' ? 'K' : 'k');
    return attacked(state.board, king, opposite(side));
  }

  function pseudoMoves(state) {
    const { board, side, rights, ep } = state;
    const moves = [];
    for (let from = 0; from < 64; from++) {
      const piece = board[from];
      if (!piece || color(piece) !== side) continue;
      const type = piece.toUpperCase();
      const x = file(from);
      const y = rank(from);

      if (type === 'P') {
        const forward = side === 'w' ? 1 : -1;
        const next = square(x, y + forward);
        const addPawn = (to, extra) => {
          if (rank(to) === 0 || rank(to) === 7) {
            for (const promotion of 'qrbn') moves.push({ from, to, promotion });
          } else {
            moves.push({ from, to, ...extra });
          }
        };
        if (next >= 0 && !board[next]) {
          addPawn(next);
          const twice = square(x, y + 2 * forward);
          if (y === (side === 'w' ? 1 : 6) && !board[twice]) addPawn(twice, { double: true });
        }
        for (const dx of [-1, 1]) {
          const to = square(x + dx, y + forward);
          if (to < 0) continue;
          if (board[to] && color(board[to]) !== side) addPawn(to);
          else if (to === ep) addPawn(to, { enPassant: true });
        }
        continue;
      }

      const steps = { N: knight, B: diagonal, R: orthogonal, Q: adjacent, K: adjacent }[type];
      const maxDistance = type === 'N' || type === 'K' ? 1 : 7;
      for (const [dx, dy] of steps) {
        for (let distance = 1; distance <= maxDistance; distance++) {
          const to = square(x + dx * distance, y + dy * distance);
          if (to < 0) break;
          const target = board[to];
          if (target && color(target) === side) break;
          moves.push({ from, to });
          if (target) break;
        }
      }

      if (type !== 'K' || from !== (side === 'w' ? 4 : 60)) continue;
      const enemy = opposite(side);
      const kingRight = side === 'w' ? 'K' : 'k';
      const queenRight = side === 'w' ? 'Q' : 'q';
      if (rights.includes(kingRight) && !board[from + 1] && !board[from + 2] &&
          !attacked(board, from, enemy) && !attacked(board, from + 1, enemy)) {
        moves.push({ from, to: from + 2, castle: 'king' });
      }
      if (rights.includes(queenRight) && !board[from - 1] && !board[from - 2] && !board[from - 3] &&
          !attacked(board, from, enemy) && !attacked(board, from - 1, enemy)) {
        moves.push({ from, to: from - 2, castle: 'queen' });
      }
    }
    return moves;
  }

  function play(state, move) {
    const { from, to, promotion, enPassant, castle } = move;
    const board = state.board.slice();
    const piece = board[from];
    const taken = board[to];
    const pawn = piece.toUpperCase() === 'P';
    let rights = state.rights;
    board[from] = '';
    board[to] = promotion ? (state.side === 'w' ? promotion.toUpperCase() : promotion) : piece;
    if (enPassant) board[square(file(to), rank(from))] = '';
    if (castle) {
      const kingside = castle === 'king';
      const rookFrom = from + (kingside ? 3 : -4);
      board[from + (kingside ? 1 : -1)] = board[rookFrom];
      board[rookFrom] = '';
    }
    if (piece === 'K') rights = rights.replace(/[KQ]/g, '');
    if (piece === 'k') rights = rights.replace(/[kq]/g, '');
    if (cornerRights[from]) rights = rights.replace(cornerRights[from], '');
    if (cornerRights[to]) rights = rights.replace(cornerRights[to], '');
    return {
      board, rights, side: opposite(state.side),
      ep: move.double ? (from + to) / 2 : -1,
      halfmove: pawn || taken ? 0 : state.halfmove + 1,
    };
  }

  function legal(state) {
    return pseudoMoves(state).filter(move => !check(play(state, move), state.side));
  }

  function key(state, moves = legal(state)) {
    const ep = moves.some(move => move.enPassant) ? state.ep : '-';
    return state.board.map(piece => piece || '.').join('') + state.side + state.rights + ep;
  }

  function insufficient(board) {
    const material = [];
    board.forEach((piece, index) => {
      if (piece && piece.toUpperCase() !== 'K') material.push([piece.toUpperCase(), index]);
    });
    if (!material.length) return true;
    if (material.length === 1) return ['N', 'B'].includes(material[0][0]);
    return material.every(([type, pos]) =>
      type === 'B' && (file(pos) + rank(pos)) % 2 === (file(material[0][1]) + rank(material[0][1])) % 2);
  }

  function outcome(state, moves, positions) {
    if (!moves.length) return check(state) ? { winner: opposite(state.side), reason: 'Checkmate' } : { reason: 'Stalemate' };
    if (insufficient(state.board)) return { reason: 'Insufficient material' };
    if (state.halfmove >= 100) return { reason: 'Fifty-move rule' };
    const current = positions.at(-1);
    if (positions.filter(position => position === current).length >= 3) return { reason: 'Threefold repetition' };
    return null;
  }

  function isCapture(state, move) {
    return Boolean(state.board[move.to] || move.enPassant);
  }

  function notation(state, move, moves, next, nextMoves) {
    const type = state.board[move.from].toUpperCase();
    const capture = isCapture(state, move);
    let san = type === 'P' ? (capture ? files[file(move.from)] : '') : type;
    if (type !== 'P' && !move.castle) {
      const rivals = moves.filter(other => other.from !== move.from && other.to === move.to &&
        state.board[other.from] === state.board[move.from]);
      if (rivals.length) {
        if (!rivals.some(other => file(other.from) === file(move.from))) san += files[file(move.from)];
        else if (!rivals.some(other => rank(other.from) === rank(move.from))) san += rank(move.from) + 1;
        else san += name(move.from);
      }
    }
    san += (capture ? 'x' : '') + name(move.to);
    if (move.promotion) san += '=' + move.promotion.toUpperCase();
    if (move.castle) san = move.castle === 'king' ? 'O-O' : 'O-O-O';
    if (check(next)) san += nextMoves.length ? '+' : '#';
    return san;
  }

  function evaluate(state) {
    let score = 0;
    state.board.forEach((piece, pos) => {
      if (!piece) return;
      const side = color(piece);
      const type = piece.toUpperCase();
      const advance = side === 'w' ? rank(pos) : 7 - rank(pos);
      const center = 7 - Math.abs(file(pos) - 3.5) - Math.abs(rank(pos) - 3.5);
      const positional = {
        P: advance * 8 + center * 4,
        N: center * 13,
        B: center * 8,
        R: advance * 3,
        Q: center * 3,
        K: advance === 0 && [1, 2, 6].includes(file(pos)) ? 28 : -center * 5,
      }[type];
      score += (side === state.side ? 1 : -1) * (values[type] + positional);
    });
    return score;
  }

  function priority(state, move) {
    const victim = state.board[move.to]?.toUpperCase();
    return (victim ? 10 * values[victim] - values[state.board[move.from].toUpperCase()] : 0) +
      (move.enPassant ? 900 : 0) + (move.promotion ? values[move.promotion.toUpperCase()] : 0);
  }

  function choose(state, options, { depth: maxDepth = 3, budget = 235 } = {}) {
    const deadline = performance.now() + budget;
    const timeout = Symbol('search time');
    let visited = 0;
    function search(node, depth, alpha, beta, ply) {
      if (++visited % 128 === 0 && performance.now() > deadline) throw timeout;
      const moves = legal(node);
      if (!moves.length) return check(node) ? -100000 + ply : 0;
      if (insufficient(node.board) || node.halfmove >= 100) return 0;
      if (depth === 0) return evaluate(node) + moves.length * 2;
      moves.sort((a, b) => priority(node, b) - priority(node, a));
      for (const move of moves) {
        const score = -search(play(node, move), depth - 1, -beta, -alpha, ply + 1);
        if (score >= beta) return score;
        alpha = Math.max(alpha, score);
      }
      return alpha;
    }
    const ordered = [...options].sort((a, b) => priority(state, b) - priority(state, a));
    let best = ordered[0];
    for (let depth = 1; depth <= maxDepth; depth++) {
      let top = -Infinity;
      let candidate = best;
      try {
        for (const move of ordered) {
          const score = -search(play(state, move), depth - 1, -Infinity, -top, 1);
          if (score > top) {
            top = score;
            candidate = move;
          }
        }
      } catch (error) {
        if (error !== timeout) throw error;
        break;
      }
      best = candidate;
      ordered.splice(ordered.indexOf(best), 1);
      ordered.unshift(best);
    }
    return best;
  }

  return { initial, legal, play, check, key, outcome, notation, isCapture, choose, name, color };
})();
