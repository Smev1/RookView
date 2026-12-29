# RookView

RookView is a local chess game review app. It loads your Chess.com games (or any PGN) and grades your moves with Stockfish, all inside your browser. There is no server, no database and no account.

![RookView](https://img.shields.io/badge/build-static-brightgreen) ![React](https://img.shields.io/badge/React-19-blue) ![Vite](https://img.shields.io/badge/Vite-8-purple) ![Stockfish](https://img.shields.io/badge/Stockfish-19%20Lite-orange)

## Features

- **Local sign in.** Type your Chess.com username. The app saves it in this browser and opens your profile next time. No password is needed.
- **Game library.** Search any public Chess.com user and load their monthly game archives, or paste any PGN by hand.
- **Game Review.** A full workspace with a board, move list, evaluation graph, game summary and review rail.
- **Move grades.** Every move gets a label: Brilliant, Best, Good, Inaccuracy, Mistake or Blunder.
- **Accuracy.** Each side gets an accuracy score for the game, from 0% to 100%.
- **Coach notes.** One short note explains the selected move, with the better move shown by a blue arrow on the board.
- **What to fix.** A short list of your worst moves, with what went wrong and a tip on how to improve. Select a row to jump to that move.
- **Game Rating (est. Elo).** A local rating estimate for both players, from their ratings, both accuracies and the result.
- **Board controls.** Smooth piece slides, a move sound, flip, replay and drag pieces to try your own moves.
- **Profile.** Ratings, best ratings, win/loss/draw records, recent form and game history for your Chess.com account.

## How it works

RookView is a **static site**. The production build is a folder of plain HTML, CSS and JavaScript files.

- **Chess engine:** Stockfish 19 Lite runs as WebAssembly in a Web Worker in your browser. Your computer does all the analysis.
- **Saved data:** Your username and sign-in state stay in your browser's `localStorage` under the key `rookview:chesscom-username`.
- **Network:** The only outside requests go from your browser to the public Chess.com API (`api.chess.com`), to load profiles, stats and games. No data goes to any other server.

Because it is static, you can host it on any static host: GitHub Pages, Netlify, Cloudflare Pages, an S3 bucket or a simple web server.

## Quick start

You need Node.js 20.19+ or 22.12+ (required by Vite 8) and npm.

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

### Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the local dev server on port 3000. |
| `npm run build` | Build the static site into `dist/`. |
| `npm run preview` | Serve the built site from `dist/` on port 3000. |
| `npm run lint` | Run ESLint on the project. |
| `npx eslint src` | Lint only the source files (skip the generated site folder). |

### Build and host

```bash
npm run build
```

Upload the `dist/` folder to any static host.

#### GitHub Pages

The repo has a workflow at `.github/workflows/deploy-pages.yml`. It builds the app and deploys `dist/` to GitHub Pages on every push to `main`.

1. On GitHub, open **Settings → Pages**.
2. Under **Build and deployment → Source**, pick **GitHub Actions**.
3. Push to `main`, or run the **Deploy to GitHub Pages** workflow by hand.

The site is then at `https://<user>.github.io/RookView/`.

On GitHub Actions the config sets `base` to `/RookView/`. This makes the script, style, favicon and Stockfish files load from the right path. Local dev keeps `/`, so `http://localhost:3000` still works.

If you rename the repo or use a custom domain, change `base` in `vite.config.js`.

## Using the app

### Sign in or browse

- **Sign in:** On the first screen, type your Chess.com username. RookView checks the name against Chess.com, loads your profile and saves the name in this browser.
- **Browse without signing in:** Select **Browse games without signing in**. You can search any public Chess.com user, or paste a PGN.
- **Sign out:** Open your profile and select Sign out. This removes the saved username from this browser.

### Load a game

There are three ways:

1. **Your profile history.** Open a game from the list on your profile.
2. **Search.** On the browse screen, search a Chess.com username, pick a month and open a game.
3. **Paste a PGN.** On the browse screen, open the **Paste PGN** tab, paste a PGN, then select **Start Review** (or load the built-in sample game to try it).

Only standard chess games can be analyzed. Variants such as Chess960 are marked as unsupported.

### Game Review

When a game opens, RookView analyzes every position with Stockfish. Pick a depth in the header first:

| Depth | Label | Notes |
| --- | --- | --- |
| 10 | Fast | Quickest review. |
| 12 | Quick | Good for long games. |
| 14 | Balanced | Default. |
| 16 | Deep | Stronger, slower. |
| 18 | Slow | Strongest, slowest. |

The review depth is fixed when the game opens. To analyze again at a new depth, change the depth in the header and select **Review Again**.

#### Board and moves

- Select any move in the move list or on the evaluation graph to jump to it.
- On a bad move, the board shows the played move in yellow and the engine's better move in blue, with an arrow.
- Drag a piece on the board to try a variation. Select **Back to game** to return to the review.
- Captured pieces and material count show beside each player.

#### Keyboard shortcuts (Game Review)

| Key | Action |
| --- | --- |
| `←` / `↑` | Previous move |
| `→` / `↓` | Next move |
| `Home` | First position |
| `End` | Last position |
| `Space` | Start or stop replay |
| `F` | Flip the board |

Shortcuts are off while you type in a text field.

#### Review rail

From top to bottom, the rail shows:

1. **Coach feedback.** A note about the selected move, or a status message.
2. **Evaluation graph.** The engine score across the game. White is better above the middle, Black is better below it.
3. **Accuracy.** One accuracy score for White and for Black.
4. **Move summary.** Counts of each grade for White and Black.
5. **What to fix.** Up to 3 of your worst moves (Inaccuracy, Mistake or Blunder), worst first. Each row shows the move, the grade, what went wrong and one tip on how to improve. Select a row to jump to that move. If you made no clear mistake, the section says so.
6. **Game info.** Opening, time control, depth and engine.
7. **Game Rating (est. Elo).** A local rating estimate for both players.

## Move grading

RookView uses the change in expected score ("expected points lost") to grade a move.

1. Each engine evaluation is turned into White's win probability, like the Lichess curve: `50 + 50 * (2 / (1 + exp(-0.00368208 * centipawns)) - 1)`. A forced mate counts as 100% for the mating side and 0% for the other side.
2. The drop in the mover's win probability, in percentage points, decides the grade:

| Grade | Rule |
| --- | --- |
| Blunder | Missed forced mate, or drop of 10 points or more. |
| Mistake | Drop of 5 points or more. |
| Inaccuracy | Drop of 2 points or more. |
| Good | Drop of 0.5 points or more. |
| Best | Top engine move, or drop under 0.5 points. |
| Brilliant | Top engine move that is a sound sacrifice, not a missed mate, keeps winning chances and the drop is under 0.5 points. |

3. A move's accuracy comes from the same drop: `clamp(103.1668 * exp(-0.04354 * drop) - 3.1669, 0, 100)`. A player's game accuracy is the average of their move accuracies.

A "sound sacrifice" means the moved piece is worth more than any captured piece, and the moved piece can be captured on its new square.

## Game Rating (est. Elo)

Game Rating is a local estimate for one game. It is not an official rating and it is not saved.

Inputs:

- `R_A`: your rating. `R_B`: your opponent's rating.
- `A_A`: your accuracy. `A_B`: your opponent's accuracy.
- `result`: 1 for a win, 0.5 for a draw, 0 for a loss.

Formula:

```
R_base      = (R_A + R_B) / 2
E_acc       = clamp(64 + R_base / 100, 50, 95)
AccDelta    = 20 * (A_A - E_acc)
RelDelta    = 15 * (A_A - A_B)
ResultBonus = +200 (win) | 0 (draw) | -200 (loss)
EstElo      = clamp(R_base + 0.5 * AccDelta + 0.5 * RelDelta + ResultBonus, 100, 3500)
EstElo      = round to the nearest 50
```

Missing values use these hardcoded defaults (there is no database):

| Input | Default |
| --- | --- |
| Player rating | 1500 |
| Opponent rating | 1500 |
| Player accuracy | 50 |
| Opponent accuracy | 50 |
| Result | 0.5 (draw) |

If the result is not in the game data, RookView reads it from the PGN result. If that is missing too, it uses a draw.

## Project structure

```
.
├── index.html                  # Page shell
├── package.json                # Dependencies and scripts
├── vite.config.js              # Vite, React and Tailwind setup
├── eslint.config.js            # ESLint setup
├── public/
│   ├── favicon.svg
│   └── engine/                 # Stockfish 19 Lite WASM files
└── src/
    ├── main.jsx                # Entry point
    ├── App.jsx                 # Views, header, depth setting, session state
    ├── index.css               # Tailwind and theme styles
    ├── components/
    │   ├── Landing.jsx         # Browse screen: search, months, game list, Paste PGN tab
    │   ├── SignIn.jsx          # Local sign-in screen
    │   ├── ProfileView.jsx     # Chess.com profile, stats and game history
    │   ├── ReviewView.jsx      # Game Review workspace and keyboard shortcuts
    │   ├── BoardStage.jsx      # Board, players, clock, playback controls
    │   ├── GameReviewPanel.jsx # Review rail: coach, graph, accuracy, grades, What to fix, Elo
    │   ├── EvalGraph.jsx       # Evaluation graph
    │   ├── MoveList.jsx        # Scrollable score sheet
    │   ├── GameLibrary.jsx     # Game list
    │   ├── SearchPanel.jsx     # Username search and month picker
    │   ├── CoachAvatar.jsx     # Coach avatar
    │   ├── DefaultAvatar.jsx   # Default pawn avatar
    │   └── Badges.jsx          # Small UI badges
    ├── hooks/
    │   ├── useChessComLibrary.js  # Loads archives and games for the search screen
    │   └── useChessComProfile.js  # Loads profile, stats, country and recent games
    └── lib/
        ├── engine.js           # Stockfish Web Worker wrapper and full-game analysis
        ├── analysis.js         # PGN parsing, scoring, grading, accuracy, Elo, pointers, coach notes
        ├── classUi.js          # Icon and color for each move grade
        ├── chesscom.js         # Chess.com API calls with timeout and rate-limit retry
        ├── games.js            # Normalizes Chess.com games and pasted PGNs
        ├── profile.js          # Profile stats, rating cards, recent form, helpers
        ├── session.js          # Saves the username in localStorage
        ├── boardSlide.js       # Slide animation helper for board pieces
        ├── sound.js            # Move sound made with the Web Audio API
        ├── boardTheme.js       # Board colors
        ├── layout.js           # Workspace grid classes
        └── sample.js           # Built-in sample game (Morphy's Opera Game)
```

## Tech stack

- **React 19** and **Vite 8** for the app and build.
- **Tailwind CSS 4** for styles.
- **chess.js** for move rules, PGN parsing and FEN handling.
- **react-chessboard** for the board and piece drag.
- **stockfish** (Stockfish 19 Lite, single-threaded WASM) for the engine, run in a Web Worker.
- **lucide-react** for icons.
- **Fontsource** (Bricolage Grotesque, Figtree, JetBrains Mono) for fonts.

## Privacy

- RookView has no backend and collects nothing.
- Your Chess.com username is stored only in this browser.
- Games and profile data come from the public Chess.com API and are kept in memory for the visit. They are not uploaded anywhere.
- The engine runs on your device. Your game moves never leave your browser.

## Limitations

- Only standard chess games can be reviewed. Variants are flagged and cannot be opened in Game Review.
- Analysis is local, so long games at high depth take time.
- Game Rating is a heuristic estimate, not an official Elo rating.
- The app uses public Chess.com data. If Chess.com changes its API or rate-limits requests, search and profile loads can fail until you try again.

## Credits

- [Stockfish](https://stockfishchess.org/) chess engine (GPLv3).
- [Chess.com](https://www.chess.com/) public API for profiles and games.
- [chess.js](https://github.com/jhlywa/chess.js), [react-chessboard](https://github.com/Clariity/react-chessboard) and [Lichess](https://lichess.org/) for the win-probability curve idea.
