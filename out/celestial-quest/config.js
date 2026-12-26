const hostname = window.location.hostname.toLowerCase();
const localHost = hostname === "localhost" || hostname === "127.0.0.1";

window.CQ_API_BASE = hostname === "n0ctura.github.io"
  ? "https://celestial-quest-hub-api.onrender.com"
  : localHost
    ? `http://${hostname}:3001`
    : window.location.origin;
