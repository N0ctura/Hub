# Celestial Quest multiplayer

The Hub's static game page connects to a Node.js room server. `render.yaml` defines the Render web service; deploy it as a Blueprint from this repository. The service exposes `/api/health` and serves the multiplayer page at `/`.

The static Hub page uses `https://celestial-quest-hub-api.onrender.com` as its API. If Render assigns a different service URL, update `public/celestial-quest/config.js` and redeploy the Hub. If the Hub is published under a different domain, add its origin to `CORS_ORIGINS` in `render.yaml`.

Rooms are stored in memory and a temporary file under `/tmp`; they are lost when the service restarts. Render's free service may sleep while idle, so the first request after inactivity can take longer.

For local testing, stop any existing process using port 3000, then run `npm run celestial-quest:server`. The server listens on `PORT` (3000 by default).
