# AI Chess Arena

A local React and TypeScript app for chess matches between two OpenRouter models. See [plan.md](plan.md) for the implementation phases.

## Run locally

Install Node.js 24 or later. From this directory, run:

```sh
npm ci
npm run dev
```

Copy `.env.example` to `.env` if needed and set `OPENROUTER_API_KEY`. Restart the local server after editing `.env`. Open [the local arena](http://127.0.0.1:5173), select **Load models**, and choose two distinct models. **Test Model A** and **Test Model B** each send one request and display the streamed reply.

Choose 2, 4, or 8 games, then select **Start series**. The models play both sides of each preset opening. Games advance automatically and the scoreboard tracks points by model.

If a provider request fails, use **Resume series** to retry the pending turn. The browser saves the latest series, including its score and retry count, on the current app origin. After a reload, select **Load models** and then **Resume series**.

## Move analysis

The Moves list grades model moves as analysis finishes. Stockfish 19 Lite runs locally in a single-threaded browser worker at depth 12. Opening moves are marked **Preset**. Grades are recalculated from the saved move history when you reload.

Select a graded move to see the position before it and Stockfish’s suggested arrow. The **Series** panel lists the schedule and results. Open a completed game there, then use **Back to live game** to return to play.

Stockfish WebAssembly is provided by [Stockfish.js 19.0.1](https://github.com/nmrugg/stockfish.js/tree/v19.0.1) under GPL-3.0. The build retains the engine script's upstream notice. The estimated win-chance curve and loss thresholds follow [En Croissant’s score.ts](https://github.com/franciscoBSalgueiro/en-croissant/blob/master/src/utils/score.ts).

## Check the build

```sh
npm run build
npm run preview
```

The build type-checks the frontend and server code. Preview serves the built app at [the local preview](http://127.0.0.1:4173). Both commands that start the app bind to the loopback interface. Stop either process with Ctrl+C.

## Project layout

- `src/` contains the React interface and chessboard.
- `server/local-api.ts` registers the local Node.js routes. Request `GET /api/health` to check the server.
- `vite.config.ts` connects the frontend and local routes on the same port in development and preview.
