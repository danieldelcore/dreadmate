'use strict';

const Descent = (() => {
  const encounters = [
    { id: 'frail', name: 'Frail Skeleton', depth: 1, budget: 75, line: 'Are you lost, too?',
      layout: '4k3/1p3pp1/p7/4P3/3P4/8/PP3PPP/3RK3' },
    { id: 'gatekeeper', name: 'The Gatekeeper', depth: 2, budget: 140, line: 'The gate opens for no one.',
      layout: '2r3k1/1p3p1p/p3p1p1/3p4/P2P4/2P1B3/1P3PPP/2R1R1K1' },
    { id: 'fool', name: 'The Fool', depth: 2, budget: 140, line: 'A knight walks into a fork…',
      layout: '5k2/1p3pp1/p1n4p/3p4/3P4/2N2P2/PP4PP/4RK2' },
    { id: 'bishop', name: 'The Drowned Bishop', depth: 3, budget: 220, line: 'All roads end beneath the water.',
      layout: '6k1/1b3pp1/p2b3p/2p5/2P5/1P2PN2/P3BPPP/3R2K1' },
    { id: 'red', name: 'Red Skeleton', depth: 3, budget: 260, line: 'I still remember how to break bones.',
      layout: '2r3k1/1p3pp1/p2p3p/3n4/3P4/1P3NP1/P4P1P/2R1K3' },
    { id: 'widow', name: 'The Widow', depth: 4, budget: 350, line: 'You can stay here with me.',
      layout: '6k1/1p3pp1/p6p/3q4/2P5/1P2nP2/P3Q1PP/3R2K1' },
    { id: 'warden', name: 'The Pale Warden', depth: 5, budget: 520, line: 'I have been waiting for you.',
      layout: '2r3k1/pp1q1pp1/2n1p2p/2bpP3/3P4/2P1BN2/PP2QPPP/3R2K1' },
  ];

  const relics = [
    { id: 'spare', name: 'Spare Knight', description: 'Replace one white pawn with a knight.', transform: 'N' },
    { id: 'oath', name: 'Pawn’s Oath', description: 'Advance one white pawn by one empty square.' },
    { id: 'breath', name: 'Second Breath', description: 'Rewind one turn per fight, even after a loss.' },
    { id: 'mitre', name: 'Ivory Mitre', description: 'Replace one white knight with a bishop.', transform: 'B' },
    { id: 'spur', name: 'Iron Spur', description: 'Move a white knight to an empty square it can reach.' },
    { id: 'pawn', name: 'Grave Coin', description: 'Place a white pawn on an empty second-rank square.' },
  ];

  function position(encounter) {
    const board = encounter.layout.split('/').reverse().flatMap(row =>
      [...row].flatMap(cell => /^[1-8]$/.test(cell) ? Array(Number(cell)).fill('') : [cell]));
    return { board, side: 'w', rights: '', ep: -1, halfmove: 0 };
  }

  function placements(state, relic) {
    const board = state.board;
    const candidates = [];
    for (let square = 0; square < 64; square++) {
      if (relic.id === 'spare' && board[square] === 'P') candidates.push({ square });
      if (relic.id === 'mitre' && board[square] === 'N') candidates.push({ square });
      if (relic.id === 'oath' && board[square] === 'P' && square < 48 && !board[square + 8]) {
        candidates.push({ square: square + 8, from: square, piece: 'P' });
      }
      if (relic.id === 'pawn' && square >= 8 && square < 16 && !board[square]) {
        candidates.push({ square, piece: 'P' });
      }
    }
    if (relic.id === 'spur') {
      for (const { from, to } of Chess.legal(state)) {
        if (board[from] === 'N' && !board[to]) candidates.push({ square: to, from, piece: 'N' });
      }
    }
    return candidates.flatMap(({ square, from, piece }) => {
      const next = { ...state, board: [...board] };
      if (from !== undefined) next.board[from] = '';
      next.board[square] = relic.transform || piece;
      // Setups must leave both kings safe and leave White with a move.
      return Chess.check(next) || Chess.check(next, 'b') || !Chess.legal(next).length
        ? [] : [{ label: from === undefined ? Chess.name(square) : Chess.name(from) + ' → ' + Chess.name(square), next }];
    });
  }

  function offerings(owned) {
    const firstReward = owned.length === 0 ? relics[0] : null;
    const available = relics.filter(relic => relic !== firstReward && !owned.includes(relic));
    for (let i = available.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [available[i], available[j]] = [available[j], available[i]];
    }
    if (firstReward) return [firstReward, ...available.slice(0, 2)];
    return available.slice(0, 3);
  }

  return { encounters, position, placements, offerings };
})();
