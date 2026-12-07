# AI Chess Arena contributor instructions

## Scope and workflow

- Read [plan.md](plan.md) before changing behavior. Work on the requested phase and update its status only after its exit check passes.
- Use Node.js 24 or later and npm. Use `npm ci` for a lockfile install and keep `package-lock.json` in sync with dependency changes.
- Run `npm run typecheck` and `npm run build` before handing off code changes. Use `npm run dev` for local checks and `npm run preview` to check the built app. Verify affected flows with scripted provider replies where possible.

## Where code belongs

- Keep the React UI and browser-side state in `src/`. Keep chess rules and series transitions independent of React components so they can be checked with scripted games.
- Keep provider requests and streaming in `server/`. `server/local-api.ts` registers the local routes and `vite.config.ts` connects them to development and preview. Preserve the loopback binding and `GET /api/health`.
- Use chess.js for legality, position, move history, and results. Use react-chessboard for rendering. Keep Stockfish in a browser worker and IndexedDB access in the browser.

## Match invariants

- Replay the opening prefix for each game. Keep model IDs fixed throughout the series, swap colors within each opening pair, and tally results by model ID.
- Build both models’ prompts with the same format. Include the color, current FEN, move history, and unranked legal moves. Accept exactly one legal move after a complete reply. Two invalid replies on the same turn forfeit the game. Stream errors and provider failures pause the series and preserve the retry count.
- Guard against late replies after pause or resume. Commit each accepted move and its next-turn state together. Restore from saved move history so repetition detection works across reloads.
- Use identical engine settings for both models. Keep grades and suggestions out of model prompts. Associate asynchronous grades with their game and ply, and keep the review board separate from the live position.

## Credentials and verification

- Use OpenRouter as the provider. Read `OPENROUTER_API_KEY` from the local server environment and exclude it from browser code, persistence, logs, URLs, and fixtures.
- Use scripted moves and streams to check illegal replies, forfeits, rate limits, interrupted streams, and restored turns. Use paid or quota-consuming calls only with a key and authorization for that run.
- When adapting En Croissant grading, document the upstream source and preserve applicable license notices. Verify score perspective for both White and Black before trusting move labels.
