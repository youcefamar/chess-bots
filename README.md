# AI Chess Arena

A local React and TypeScript app for chess matches between two OpenRouter models. The initial scaffold renders the starting position and exposes a local Node.js health endpoint. Model turns, series play, move grading, and saved games are planned in the [arena brief](https://chatgpt.com/space/page_d592e3963bc08191a9230f15c71a8e42).

## Run locally

Install Node.js 24 or later. From this directory, run:

```sh
npm ci
npm run dev
```

Open [the local arena](http://127.0.0.1:5173). The scaffold starts without an API key.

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
