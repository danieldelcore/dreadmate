<div align="center">
  <a href="https://dreadmate.danieldelcore.wtf/"><img src="screenshots/dreadmate.png" width="100%" alt="Dreadmate title screen. The crowned Pale Warden leans over the chessboard."></a>
  <p><em>“Take your time. I have centuries.”</em></p>
  <p><strong><a href="https://dreadmate.danieldelcore.wtf/">Play Dreadmate</a></strong>　·　<a href="#the-descent">The Descent</a>　·　<a href="#rules">Rules</a>　·　<a href="#under-the-hood">Under the hood</a></p>
</div>

**Dreadmate** is a single-player chess roguelite with the look of a haunted PlayStation game. You play White. Across the board, a skeletal king watches your moves. Take one of his pieces and watch his eyes.

**Begin duel** gives you a full chess game against the Pale Warden. **Begin descent** drops you into a series of seven games already in progress. Your first opponent has a king and a handful of pawns. By the time you meet the Warden, you may be glad you brought an extra knight.

## Your first move

Select a white piece, then choose a highlighted square. In a duel, try moving the pawn in front of your king from **e2** to **e4**. That opens a diagonal for both your queen and your bishop. Black replies automatically.

| Table | Side |
| :---: | :---: |
| ![The Warden facing a full board from White's perspective](screenshots/table.png) | ![A side view showing the floating board and the Warden's hands](screenshots/side.png) |

| Action | Control |
| --- | --- |
| Move | Click or tap a piece, then its destination. Select it again to cancel. |
| Play by keyboard | Focus the board, use the arrow keys, then press **Enter** or **Space** to select and move. |
| Look around | Right-drag with a mouse or swipe on a touchscreen. Choose **Table**, **Side** or **Overhead** to reset the view. From overhead, the models fade into upright chess symbols. |
| Review a game | **Moves** shows the move record. **Undo** takes back a turn in a duel or practice game. |
| Pause | Click **Dreadmate** or press **Esc**. If a piece is selected, the first press clears it. |

## The Descent

Each encounter starts from a different position. Win to move on, draw to retry, or lose and start a fresh run. Pieces reset between encounters. **Relics stay with you for the rest of the run.**

| II · The Gatekeeper | IV · The Drowned Bishop | VI · The Widow |
| :---: | :---: | :---: |
| ![An undead knight in rounded steel armour](screenshots/gatekeeper.png) | ![A dark hood beneath a split mitre, beside a coiled staff](screenshots/bishop.png) | ![A white ghost with a torn veil reaching over the board](screenshots/widow.png) |

The **Frail Skeleton** guards the entrance. Beat **The Gatekeeper** to earn your first relic. Then come **The Fool**, **The Drowned Bishop**, **Red Skeleton** and **The Widow**. Survive all six and you face **The Pale Warden**.

The three bosses pictured above each offer a choice of relics. Before the next fight, you can apply **one** setup relic or leave the board as it is. Take a moment to look for a fork before deciding where that spare knight belongs.

| Relic | Effect |
| --- | --- |
| ♞ Spare Knight | Replace one of your pawns with a knight. |
| ♟ Pawn’s Oath | Advance a pawn one square into empty space. |
| ♝ Ivory Mitre | Turn a knight into a bishop. |
| ♞ Iron Spur | Move a knight to an empty square it can legally reach. |
| ♟ Grave Coin | Add a pawn to an empty square on your second rank. |
| ↶ Second Breath | Rewind one turn per fight, even after a loss. This leaves your setup choice free. |

**Practice** unlocks positions you’ve beaten. Your browser saves these unlocks locally when storage is available. An active run lasts only until you close or reload the page.

## Rules

Checkmate wins. If your king is under attack, your next move must get it out of check. The board highlights only legal moves.

<details>
<summary><strong>How the pieces move</strong></summary>

| Piece | Movement |
| --- | --- |
| ♔ King | One square in any direction, always to safety. |
| ♕ Queen | Any distance in a straight line or diagonally. |
| ♖ Rook | Any distance along a rank or file. |
| ♗ Bishop | Any distance diagonally, always on the same colour. |
| ♘ Knight | Two squares along one axis and one along the other. It can jump over pieces. |
| ♙ Pawn | One square forward, or two from its starting rank if clear. Captures one square diagonally forward. |

</details>

- **Castling** moves the king two squares toward a rook and brings the rook across. Both must be unmoved, the path clear, and the king safe before, during and after the move. Descent positions start without castling rights.
- **En passant** lets a pawn capture an opposing pawn that just advanced two squares beside it. Move diagonally onto the square it passed over on your very next move.
- **Promotion** lets a pawn reaching the last rank become a queen, rook, bishop or knight. You can have more than one queen.
- **Draws** happen automatically on stalemate, insufficient mating material, threefold repetition or 50 moves by each side without a capture or pawn move.

## Under the hood

Everything runs in the browser. Download the [game files](https://github.com/danieldelcore/dreadmate/archive/refs/heads/gh-pages.zip), unzip them and open `index.html` to play offline. There are no packages to install or build commands to run.

- [Chess engine](chess.js) · The computer searches one move deeper at a time, trying captures and promotions early. Alpha–beta pruning lets it skip branches that cannot improve its choice. Later opponents get more time and can search deeper.
- [Encounters](descent.js) · Each opponent has a starting layout, a search depth and a time budget. [Game logic](game.js) handles turns, reactions, setup choices and rewards.
- [Rendering](render.js) · WebGL draws the board and [opponents](opponents.js) from low-poly geometry. Ordered dithering, scanlines and slight vertex wobble give the chamber its flicker. The board stays still, and the outlines share the pieces’ pixel grid.

<details>
<summary><strong>Inspect the models and tune the lighting</strong></summary>

Open **Debug** from the menu or press **F2** or the backtick key. Preview any opponent, adjust the lights, or toggle individual effects. Try turning off dithering, then slowly rotating the key light to see the facets of the Warden’s skull.

Closing the panel restores your match. **Jump to level** replaces the board with the chosen encounter and keeps your relics. Skipped fights grant no rewards or practice unlocks. **Reset visuals** restores the defaults.

</details>

<p align="center"><a href="https://dreadmate.danieldelcore.wtf/"><strong>♟　Take a seat across from the Warden</strong></a></p>
