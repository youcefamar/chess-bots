# AI Chess Arena implementation plan

Build a local browser app that compares two OpenRouter models in a chess series. Keep the board and series score visible during play, grade moves independently with Stockfish, and let the user resume an interrupted series from the same turn.

Implement the phases in order. Each phase has a specific deliverable and an exit check. Mark it complete after its check passes.

## Phase 0 — Local scaffold

- [x] **Deliverable** — Vite, React, TypeScript, a read-only starting board, and a loopback Node.js API route.
- **Exit check** — The production build passes and the page and `GET /api/health` respond in development and preview.

## Phase 1 — Connect OpenRouter

- [ ] **Deliverable** — Paste one key, load the model catalog, and select two distinct model IDs. Show free and paid options. Keep the key in the local Node process’s memory and stream replies through the local API.
- **Exit check** — Script catalog success, invalid credentials, and a split streaming response. Confirm that saved browser data and logs contain no key.

## Phase 2 — Play one legal game

- [ ] **Deliverable** — Use chess.js to alternate turns and decide when a game ends. Send a fresh request containing the mover’s color, FEN, move history, and an unranked list of legal moves. Validate a complete reply before applying it. Retry one invalid reply at the same position and record a forfeit on the second.
- **Exit check** — Play a scripted game to checkmate. Check promotion, a successful retry, a forfeit, and a truncated stream. Complete a real game when an OpenRouter key is available.

## Phase 3 — Schedule and score the series

- [ ] **Deliverable** — Offer 2, 4, or 8 games with 2 selected by default. Bundle at least four named opening lines. Replay the same opening for both games in a pair and swap model colors in game two. Advance automatically and score by model identity.
- **Exit check** — Verify all three schedules. A model with a win, draw, loss, and forfeit win scores 2½ points against 1½. Check that the series stops after its final game.

## Phase 4 — Save and resume

- [ ] **Deliverable** — Persist the schedule, accepted moves, results, pending turn, and invalid reply count in IndexedDB. Pause on a provider outage or quota limit. Reconstruct the position by replaying the move history and resume with the same model.
- **Exit check** — Interrupt a retry with a simulated rate limit and reload after an accepted move. In both cases, verify the restored board, score, pending model, and retry count. Confirm the interrupted reply adds neither a move nor a forfeit.

## Phase 5 — Grade moves live

- [ ] **Deliverable** — Run Stockfish WebAssembly in a browser worker at fixed settings. Use En Croissant’s grading rules for evaluation loss and label the engine’s first choice **Top move**. Grade only model moves and attach each result to its game and ply.
- **Exit check** — Check a known top move and blunder for both colors. Hold back an analysis result until the next turn and verify that it lands on the original move. Confirm model requests contain no engine analysis.

## Phase 6 — Finish the watch and review flow

- [ ] **Deliverable** — Put the series score above the live board and open **Moves** by default. Selecting a graded move shows the position before it and the engine’s suggested arrow. The **Series** tab lists completed and upcoming games and provides a way back to live play.
- **Exit check** — Review game one while game two continues, then return to the current move. Check a paused series, a tied result, and a narrow browser window. Run the full two-game flow with scripted replies and repeat with real models when credentials and quota are available.
