"use strict";

const $ = (id) => document.getElementById(id);
const API_BASE = String(window.CQ_API_BASE || window.location.origin).replace(/\/+$/, "");
const SESSION_KEY = "cq-multiplayer-session";
const teamName = (team) => team === "elfi" ? "🧝 Elfi" : "🦌 Renne";
const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
})[char]);

const tileDescriptions = {
  start: "Inizia il viaggio.",
  gem: "+2 frammenti.",
  quiz: "Una risposta corretta: +2.",
  duel: "Il primo avversario a rispondere correttamente vince +3.",
  gift: "Ricevi da 2 a 4 frammenti.",
  curse: "Perdi 2 frammenti oppure retrocedi di 2 caselle.",
  portal: "Avanza di 2 o 3 caselle oppure retrocedi di 3.",
  ice: "Salti il prossimo turno.",
  fate: "Perdi 2 oppure guadagni 1 o 3 frammenti.",
  ally: "Una risposta corretta assegna +2 a entrambi gli alleati.",
  steal: "Ruba 1 frammento a un avversario, o trovane uno se nessuno ne ha.",
  finish: "Bonus di arrivo: 10, 7, 5, 3, poi 2 frammenti.",
};
const tileColors = {
  start: "#c79a52", gem: "#78a783", quiz: "#7d9bb4", duel: "#b87368",
  gift: "#b9859a", curse: "#8f7dab", portal: "#c58a53", ice: "#91b5b5",
  fate: "#a28bad", ally: "#99a76f", steal: "#bd995e", finish: "#c79a52",
};
const boardSpot = (position, offset = 0) => {
  const angle = -0.78 * Math.PI + position * 4 * Math.PI;
  const cosine = Math.cos(angle);
  const sine = Math.sin(angle);
  return [
    500 + (440 - 200 * position + offset) * Math.sign(cosine) * Math.abs(cosine) ** 0.65,
    360 + (305 - 200 * position + offset) * Math.sign(sine) * Math.abs(sine) ** 0.65,
  ];
};
const boardCuts = (() => {
  const lengths = [0];
  let previous = boardSpot(0);
  for (let index = 1; index <= 2000; index++) {
    const point = boardSpot(index / 2000);
    lengths.push(lengths[index - 1] + Math.hypot(point[0] - previous[0], point[1] - previous[1]));
    previous = point;
  }
  return Array.from({ length: 33 }, (_, index) =>
    lengths.findIndex((length) => length >= lengths[2000] * index / 32 - 0.01) / 2000);
})();

let session = null;
let state = null;
let signature = "";
let clockOffset = 0;
let noticeTimer = 0;
let polling = false;
let connectionError = false;
let occupiedPawns = new Set();
let roomPreview = null;
let roomPreviewRequest = 0;
let lastBoardPositions = new Map();
let diceAnimationTimer = 0;
let audioContext = null;
let soundEnabled = true;

function notice(message) {
  $("notice").textContent = message;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => { $("notice").textContent = ""; }, 5000);
}

function setConnection(online) {
  $("connection").textContent = online ? "● Server multiplayer online" : "● Server non raggiungibile";
  $("connection").classList.toggle("offline", !online);
}

async function request(path, { method = "GET", token, body } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const response = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    cache: "no-store",
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || `Errore server (${response.status})`);
  return data;
}

function saveSession() {
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

function showGame(nextState) {
  state = nextState;
  signature = "";
  $("home").hidden = true;
  $("game").hidden = false;
  update(nextState);
}

function leaveRoom() {
  if (!confirm("Uscire dalla stanza? Potrai rientrare con il codice e il tuo nickname.")) return;
  const roomCode = session?.roomCode;
  sessionStorage.removeItem(SESSION_KEY);
  session = null;
  state = null;
  signature = "";
  $("game").hidden = true;
  $("home").hidden = false;
  if (roomCode) $("roomCodeInput").value = roomCode;
}

async function createRoom(event) {
  event.preventDefault();
  activateAudio();
  const button = $("createRoom");
  button.disabled = true;
  try {
    const result = await request("/api/create", {
      method: "POST",
      body: {
        rollSeconds: Number($("rollSeconds").value),
        quizSeconds: Number($("quizSeconds").value),
        duration: Number($("duration").value),
      },
    });
    session = { roomCode: result.code, token: result.token };
    saveSession();
    connectionError = false;
    setConnection(true);
    showGame(result.state);
  } catch (error) {
    notice(error.message);
    setConnection(false);
  } finally {
    button.disabled = false;
  }
}

async function joinRoom(event) {
  event.preventDefault();
  activateAudio();
  const button = $("joinForm").querySelector('button[type="submit"]');
  if (!roomPreview) return;
  const code = roomPreview.code;
  button.disabled = true;
  try {
    const formData = new FormData(event.currentTarget);
    const pawn = formData.get("pawn");
    if (pawn === null) throw new Error("Scegli una pedina disponibile.");
    const result = await request(`/api/room/${code}/join`, {
      method: "POST",
      body: {
        name: $("nickname").value,
        team: formData.get("team"),
        pawn: Number(pawn),
      },
    });
    session = { roomCode: code, token: result.token };
    saveSession();
    connectionError = false;
    setConnection(true);
    showGame(result.state);
  } catch (error) {
    notice(error.message);
    setConnection(false);
  } finally {
    button.disabled = false;
  }
}

async function connectToRoom(event) {
  event?.preventDefault();
  activateAudio();
  const button = $("roomCodeForm").querySelector('button[type="submit"]');
  const code = $("roomCodeInput").value.trim().toUpperCase();
  if (!/^[A-F0-9]{6}$/.test(code)) {
    notice("Inserisci un codice stanza valido di 6 caratteri.");
    return;
  }

  button.disabled = true;
  const requestId = ++roomPreviewRequest;
  try {
    const preview = await request(`/api/room/${code}`);
    if (requestId !== roomPreviewRequest || $("roomCodeInput").value.trim().toUpperCase() !== code) return;
    if (preview.status !== "lobby") throw new Error("Questa partita è già iniziata e non accetta nuovi giocatori.");
    if (preview.players.length >= 32) throw new Error("La stanza è piena.");

    roomPreview = preview;
    occupiedPawns = new Set(preview.players.map((player) => player.pawn));
    $("roomPreview").innerHTML = `<strong>Connesso alla stanza ${escapeHtml(preview.code)}</strong><p>${preview.players.length} partecipanti. Ora scegli il tuo nickname, la fazione e una pedina libera.</p><div class="room-roster">${preview.players.length
      ? preview.players.map((player) => `<span>${escapeHtml(player.name)} · ${teamName(player.team)}</span>`).join("")
      : "<span>Sei il primo a entrare nella stanza.</span>"}</div>`;
    $("roomPreview").hidden = false;
    $("joinForm").hidden = false;
    renderPawnPicker();
    $("nickname").focus();
    connectionError = false;
    setConnection(true);
  } catch (error) {
    if (requestId === roomPreviewRequest) {
      roomPreview = null;
      occupiedPawns = new Set();
      $("roomPreview").hidden = true;
      $("joinForm").hidden = true;
      renderPawnPicker();
      notice(error.message);
    }
  } finally {
    if (requestId === roomPreviewRequest) button.disabled = false;
  }
}

async function action(name, payload = {}) {
  if (!session) return;
  activateAudio();
  try {
    const nextState = await request(`/api/room/${session.roomCode}/${name}`, {
      method: "POST",
      token: session.token,
      body: payload,
    });
    connectionError = false;
    setConnection(true);
    update(nextState);
  } catch (error) {
    notice(error.message);
  }
}

function update(nextState) {
  if (state && state.code === nextState.code && nextState.v < state.v) return;
  const previousLogAt = state?.logs[0]?.at ?? 0;
  const rolled = Boolean(state && nextState.logs.some((entry) =>
    entry.at > previousLogAt && / lancia \d/.test(entry.s)));
  state = nextState;
  clockOffset = nextState.serverNow - Date.now();
  const { serverNow, ...visibleState } = nextState;
  const nextSignature = JSON.stringify(visibleState);
  if (nextSignature !== signature) {
    signature = nextSignature;
    render(nextState);
  }
  if (rolled && nextState.dice !== null) animateDice(nextState.dice);
  timer();
}

function tileCenter(index) {
  return index === 32 ? [500, 360] : boardSpot((boardCuts[index] + boardCuts[index + 1]) / 2);
}

function drawBoard(currentState) {
  let cells = "";
  let marks = "";
  let pawns = "";
  const nextBoardPositions = new Map();
  const current = currentState.players.find((player) => player.id === currentState.turn);

  for (const tile of currentState.board) {
    const index = tile.i;
    const finish = index === 32;
    const start = boardCuts[index];
    const end = boardCuts[index + 1];
    const [x, y] = tileCenter(index);
    const active = current?.pos === index && currentState.status === "playing";
    const attributes = `fill="${tileColors[tile.type] || tileColors.start}" stroke="${active ? "#874b32" : "#31443b"}" stroke-width="${active ? 9 : 5}" stroke-linejoin="round"`;
    const title = `<title>${index + 1}. ${escapeHtml(tile.name)}: ${escapeHtml(tileDescriptions[tile.type] || "")}</title>`;

    if (finish) {
      cells += `<ellipse cx="500" cy="360" rx="130" ry="56" ${attributes}>${title}</ellipse>`;
    } else {
      const outside = [];
      const inside = [];
      for (let segment = 0; segment <= 12; segment++) {
        const position = start + (end - start) * segment / 12;
        outside.push(boardSpot(position, 50));
        inside.unshift(boardSpot(position, -50));
      }
      const path = outside.concat(inside).map((point) =>
        point.map((coordinate) => coordinate.toFixed(1)).join(",")).join("L");
      cells += `<path d="M${path}Z" ${attributes}>${title}</path>`;
    }

    marks += `<image href="img/t-${tile.type}.png" x="${x - (finish ? 32 : 23)}" y="${y - (finish ? 36 : 18)}" width="${finish ? 64 : 46}" height="${finish ? 64 : 46}"/><text x="${x}" y="${finish ? y + 46 : y - 23}">${index + 1}</text>`;
    const occupants = currentState.players.filter((player) => player.pos === index);
    const count = occupants.length;
    const columns = count > 16 ? 6 : count > 4 ? 4 : 2;
    const size = count > 16 ? 19 : count > 4 ? 26 : 40;
    occupants.forEach((player, occupantIndex) => {
      const px = x + (occupantIndex % columns - (Math.min(count, columns) - 1) / 2) * size;
      const py = y + (Math.floor(occupantIndex / columns) - (Math.ceil(count / columns) - 1) / 2) * size;
      const previous = lastBoardPositions.get(player.id);
      const previousPosition = previous?.position;
      const isMoving = previousPosition !== undefined && previousPosition !== index
        && currentState.status === "playing"
        && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      nextBoardPositions.set(player.id, { position: index, x: px, y: py });
      const visibleName = escapeHtml(player.name.length > 12 ? `${player.name.slice(0, 11)}…` : player.name);
      const pawn = `<title>${escapeHtml(player.name)}</title><text class="pawn-name" x="0" y="${-size * 0.65}">${visibleName}</text><circle cx="0" cy="0" r="${size / 2}" fill="${player.team === "elfi" ? "#286748" : "#a44842"}" stroke="${player.id === currentState.me ? "#bd853c" : "#fff8e9"}" stroke-width="3"/><image href="img/pawn-${player.pawn}.png" x="${-size * 0.4}" y="${-size * 0.4}" width="${size * 0.8}" height="${size * 0.8}"/>`;
      if (isMoving) {
        const fromX = previous.x;
        const fromY = previous.y;
        const step = index > previousPosition ? 1 : -1;
        let path = "M0 0";
        for (let position = previousPosition + step; step > 0 ? position <= index : position >= index; position += step) {
          const [stepX, stepY] = position === index ? [px, py] : tileCenter(position);
          path += ` L${(stepX - fromX).toFixed(1)} ${(stepY - fromY).toFixed(1)}`;
        }
        const duration = Math.min(2.4, Math.max(0.45, Math.abs(index - previousPosition) * 0.16));
        pawns += `<g class="pawn-moving" transform="translate(${fromX} ${fromY})">${pawn}<animateMotion path="${path}" dur="${duration}s" fill="freeze" calcMode="paced"/></g>`;
      } else {
        pawns += `<g transform="translate(${px} ${py})">${pawn}</g>`;
      }
    });
  }

  $("board").innerHTML = `<svg viewBox="0 0 1000 720" role="img" aria-label="Tabellone a spirale"><g>${cells}</g><g class="marks">${marks}</g>${pawns}</svg>`;
  lastBoardPositions = nextBoardPositions;
}

function render(currentState) {
  const me = currentState.players.find((player) => player.id === currentState.me);
  const current = currentState.players.find((player) => player.id === currentState.turn);
  $("roomCode").textContent = currentState.code;
  $("identity").textContent = currentState.admin
    ? "👑 Staff · gestione stanza"
    : me ? `${me.name} · ${teamName(me.team)}` : "Spettatore";
  $("teams").innerHTML = ["elfi", "renne"].map((team) => {
    const players = currentState.players.filter((player) => player.team === team);
    const total = players.reduce((sum, player) => sum + player.points, 0);
    const average = players.length ? total / players.length : 0;
    return `<div class="teamcard ${team}"><div><h3>${teamName(team)}</h3><small>${players.length} giocatori · ${total} frammenti</small></div><div><strong>${average.toFixed(2).replace(".", ",")} 💎</strong><small>media per giocatore</small></div></div>`;
  }).join("");

  drawBoard(currentState);
  const uniqueTiles = currentState.board.filter((tile, index, tiles) =>
    tiles.findIndex((candidate) => candidate.type === tile.type) === index);
  $("legend").innerHTML = uniqueTiles.map((tile) =>
    `<span title="${escapeHtml(tileDescriptions[tile.type] || "")}">${escapeHtml(tile.icon)} ${escapeHtml(tile.name)}</span>`
  ).join("");

  const phaseLabels = {
    lobby: "LOBBY", roll: "LANCIO DEL DADO", challenge: "PROVA IN CORSO",
    result: "ESITO DEL TURNO", ended: "PARTITA CONCLUSA",
  };
  $("phaseLabel").textContent = currentState.paused ? "IN PAUSA" : phaseLabels[currentState.phase] || "IN ATTESA";
  $("turnTitle").textContent = currentState.status === "lobby" ? "La partita sta per iniziare"
    : currentState.status === "ended" ? "Il destino del Trono"
      : current?.name || "In attesa";
  $("turnDetail").textContent = currentState.status === "lobby"
    ? `${currentState.players.length} partecipanti · attendi lo staff`
    : currentState.status === "ended" ? "Risultati definitivi"
      : currentState.phase === "roll" ? (currentState.me === currentState.turn
        ? "È il tuo turno: lancia il dado." : "Il dado partirà automaticamente allo scadere.")
        : currentState.phase === "challenge" ? "Rispondi prima che scada il tempo."
          : "Il prossimo turno inizia tra poco.";
  $("dice").textContent = currentState.dice ? "⚀⚁⚂⚃⚄⚅"[currentState.dice - 1] : "⚄";
  $("dice").setAttribute("aria-label", currentState.dice ? `Dado: ${currentState.dice}` : "Dado in attesa");
  $("roll").disabled = !(currentState.status === "playing" && !currentState.paused
    && currentState.phase === "roll" && currentState.me === currentState.turn);
  $("roll").textContent = currentState.me === currentState.turn ? "Lancia il dado" : "Attendi il tuo turno";

  const challenge = currentState.challenge;
  $("challenge").innerHTML = "";
  if (challenge) {
    const allowed = challenge.ids.includes(currentState.me)
      && !challenge.answered.includes(currentState.me) && !currentState.paused;
    const names = challenge.ids.map((id) =>
      currentState.players.find((player) => player.id === id)?.name || "Giocatore").join(" · ");
    $("challenge").innerHTML = `<div class="challengebox"><div class="eyebrow">📜 PROVA · ${escapeHtml(names)}</div>
      <p>${escapeHtml(challenge.q)}</p><div class="answers">${challenge.opts.map((option, index) =>
        `<button class="secondary" data-answer="${index}" ${allowed ? "" : "disabled"}>${String.fromCharCode(65 + index)}. ${escapeHtml(option)}</button>`
      ).join("")}</div><small class="muted">${allowed ? "Sei tra i partecipanti alla prova." : "In attesa delle risposte."}</small></div>`;
    for (const button of $("challenge").querySelectorAll("[data-answer]")) {
      button.onclick = () => action("answer", { id: challenge.id, index: Number(button.dataset.answer) });
    }
  }

  const teams = ["elfi", "renne"].map((team) => {
    const players = currentState.players.filter((player) => player.team === team);
    return players.length ? players.reduce((sum, player) => sum + player.points, 0) / players.length : 0;
  });
  $("result").innerHTML = currentState.status === "ended"
    ? `<div class="challengebox"><h3>♛ ${teams[0] === teams[1] ? "Vittoria condivisa!" : `${teamName(teams[0] > teams[1] ? "elfi" : "renne")} conquistano il Polo Nord!`}</h3><p>La Stella Celeste è stata ricomposta.</p></div>`
    : "";

  $("adminPanel").hidden = !currentState.admin;
  if (currentState.admin) {
    const commands = currentState.status === "lobby"
      ? [["start", "Inizia partita"]]
      : currentState.status === "playing"
        ? [["pause", currentState.paused ? "Riprendi" : "Pausa"], ["skip", "Salta turno"], ["end", "Concludi"]]
        : [];
    const hasBothTeams = ["elfi", "renne"].every((team) =>
      currentState.players.some((player) => player.team === team));
    $("adminButtons").innerHTML = commands.map(([command, label]) =>
      `<button class="${command === "start" ? "primary" : "secondary"}" data-action="${command}" ${command === "start" && !hasBothTeams ? "disabled" : ""}>${label}</button>`
    ).join("");
    for (const button of $("adminButtons").querySelectorAll("[data-action]")) {
      button.onclick = () => {
        const command = button.dataset.action;
        if (command === "end" && !confirm("Concludere la partita?")) return;
        action(command);
      };
    }
    $("adjustments").innerHTML = currentState.players.map((player) =>
      `<div class="adjustrow"><span>${escapeHtml(player.name)} · ${player.points} 💎</span>
        ${currentState.status === "lobby"
          ? `<button class="secondary" data-remove="${player.id}" type="button">Rimuovi</button>`
          : currentState.status === "playing"
            ? `<button class="secondary" data-id="${player.id}" data-delta="-1" type="button">−</button><button class="secondary" data-id="${player.id}" data-delta="1" type="button">+</button>`
            : ""}</div>`
    ).join("");
    for (const button of $("adjustments").querySelectorAll("button")) {
      button.onclick = () => button.dataset.remove
        ? action("remove", { id: button.dataset.remove })
        : action("adjust", { id: button.dataset.id, delta: Number(button.dataset.delta) });
    }
  }

  $("logs").innerHTML = currentState.logs.map((entry) =>
    `<div class="logline"><time>${new Date(entry.at).toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}</time>${escapeHtml(entry.s)}</div>`
  ).join("");
  const ranked = [...currentState.players].sort((a, b) =>
    b.points - a.points || b.pos - a.pos || a.name.localeCompare(b.name));
  $("players").innerHTML = ranked.length ? ranked.map((player, index) =>
    `<div class="playerrow"><span>${index + 1}.</span><strong><img class="mini" src="img/pawn-${player.pawn}.png" alt=""> ${escapeHtml(player.name)}${player.id === currentState.me ? " (tu)" : ""}</strong><span class="${player.team}">${teamName(player.team)}</span><span>${player.finished ? `♛ ${player.place}` : `${player.pos + 1}/33`}</span><span class="points">${player.points} 💎</span></div>`
  ).join("") : '<p class="muted">Nessun partecipante ancora.</p>';
  $("rulesText").innerHTML = `<p>Ogni giocatore si collega dal proprio dispositivo usando il codice stanza. Il server sincronizza turni, prove, punteggi e timer. Il dado viene lanciato automaticamente allo scadere del turno.</p>
    <ul>${uniqueTiles.map((tile) => `<li>${escapeHtml(tile.icon)} <b>${escapeHtml(tile.name)}</b> — ${escapeHtml(tileDescriptions[tile.type] || "")}</li>`).join("")}</ul>`;
}

function timer() {
  if (!state || state.status !== "playing") {
    $("timerText").textContent = "—";
    $("timerBar").style.width = "0%";
    $("gameClock").textContent = "";
    return;
  }
  const now = Date.now() + clockOffset;
  const remaining = state.paused ? state.remaining : Math.max(0, state.deadline - now);
  const maximum = (state.phase === "roll" ? state.rollSeconds
    : state.phase === "challenge" ? state.quizSeconds : 2.5) * 1000;
  $("timerText").textContent = `${Math.ceil(remaining / 1000)} s`;
  $("timerBar").style.width = `${Math.max(0, Math.min(100, remaining / maximum * 100))}%`;
  let gameRemaining = Math.max(0, Math.ceil((state.gameEnd - now) / 1000));
  if (state.paused) gameRemaining = Math.max(0, Math.ceil(state.gameRemaining / 1000));
  $("gameClock").textContent = `Partita${state.paused ? " in pausa" : ""} · ${Math.floor(gameRemaining / 60)}:${String(gameRemaining % 60).padStart(2, "0")}`;
}

async function pollState() {
  if (!session || polling) return;
  polling = true;
  try {
    const nextState = await request(`/api/room/${session.roomCode}`, { token: session.token });
    connectionError = false;
    setConnection(true);
    $("home").hidden = true;
    $("game").hidden = false;
    update(nextState);
  } catch (error) {
    setConnection(false);
    if (!connectionError) notice(`Connessione al server persa: ${error.message}`);
    connectionError = true;
  } finally {
    polling = false;
  }
}

async function copyInvite() {
  const invite = new URL(window.location.href);
  invite.search = "";
  invite.hash = "";
  invite.searchParams.set("room", session.roomCode);
  try {
    await navigator.clipboard.writeText(invite.href);
    notice("Link d'invito copiato.");
  } catch {
    window.prompt("Copia questo link per invitare i giocatori:", invite.href);
  }
}

function updateSoundToggle() {
  const button = $("soundToggle");
  button.textContent = soundEnabled ? "🔊 Audio" : "🔇 Audio";
  button.setAttribute("aria-pressed", String(soundEnabled));
  button.title = soundEnabled ? "Disattiva i suoni" : "Attiva i suoni";
}

function activateAudio() {
  if (!soundEnabled || !window.AudioContext) return;
  if (!audioContext) audioContext = new AudioContext();
  if (audioContext.state === "suspended") {
    audioContext.resume().catch(() => {
      console.error("Attivazione audio non riuscita.");
      notice("Audio non disponibile in questo browser.");
      soundEnabled = false;
      updateSoundToggle();
    });
  }
}

function playDiceTick() {
  if (!soundEnabled || !audioContext || audioContext.state !== "running") return;
  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();
  const now = audioContext.currentTime;
  oscillator.type = "triangle";
  oscillator.frequency.setValueAtTime(620, now);
  oscillator.frequency.exponentialRampToValueAtTime(240, now + 0.07);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.12, now + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.085);
  oscillator.connect(gain);
  gain.connect(audioContext.destination);
  oscillator.start(now);
  oscillator.stop(now + 0.09);
}

function animateDice(finalValue) {
  const dice = $("dice");
  const faces = "⚀⚁⚂⚃⚄⚅";
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  clearInterval(diceAnimationTimer);
  dice.classList.remove("is-rolling");
  dice.textContent = faces[finalValue - 1];
  dice.setAttribute("aria-label", `Dado: ${finalValue}`);
  if (reducedMotion) {
    playDiceTick();
    return;
  }

  void dice.offsetWidth;
  dice.classList.add("is-rolling");
  let ticks = 0;
  diceAnimationTimer = setInterval(() => {
    ticks += 1;
    dice.textContent = faces[Math.floor(Math.random() * faces.length)];
    playDiceTick();
    if (ticks >= 9) {
      clearInterval(diceAnimationTimer);
      diceAnimationTimer = 0;
      dice.textContent = faces[finalValue - 1];
      dice.setAttribute("aria-label", `Dado: ${finalValue}`);
      dice.classList.remove("is-rolling");
    }
  }, 85);
}

function initializePawnOptions() {
  renderPawnPicker();
}

function renderPawnPicker() {
  const previousSelection = new FormData($("joinForm")).get("pawn");
  let selected = previousSelection === null ? 0 : Number(previousSelection);
  if (occupiedPawns.has(selected)) selected = Array.from({ length: 44 }, (_, index) => index)
    .find((index) => !occupiedPawns.has(index)) ?? -1;

  $("pawnPicker").innerHTML = Array.from({ length: 44 }, (_, index) => {
    const taken = occupiedPawns.has(index);
    return `<label class="pawn-option ${taken ? "is-taken" : ""}" title="${taken ? "Pedina già scelta" : `Pedina ${index + 1}`}">
      <input type="radio" name="pawn" value="${index}" ${taken ? "disabled" : ""} ${selected === index ? "checked" : ""}>
      <img src="img/pawn-${index}.png" alt="Pedina ${index + 1}">
    </label>`;
  }).join("");
}

async function refreshOccupiedPawns() {
  if (!roomPreview) return;
  const code = roomPreview.code;
  try {
    const preview = await request(`/api/room/${code}`);
    if (roomPreview?.code !== code) return;
    if (preview.status !== "lobby") {
      roomPreview = null;
      $("joinForm").hidden = true;
      $("roomPreview").hidden = true;
      notice("La partita è iniziata: non puoi più unirti.");
      return;
    }
    roomPreview = preview;
    occupiedPawns = new Set(preview.players.map((player) => player.pawn));
  } catch {
    return;
  }
  renderPawnPicker();
  $("roomPreview").innerHTML = `<strong>Connesso alla stanza ${escapeHtml(preview.code)}</strong><p>${preview.players.length} partecipanti. Ora scegli il tuo nickname, la fazione e una pedina libera.</p><div class="room-roster">${preview.players.length
    ? preview.players.map((player) => `<span>${escapeHtml(player.name)} · ${teamName(player.team)}</span>`).join("")
    : "<span>Sei il primo a entrare nella stanza.</span>"}</div>`;
}

async function initialize() {
  initializePawnOptions();
  updateSoundToggle();
  $("createForm").addEventListener("submit", createRoom);
  $("roomCodeForm").addEventListener("submit", connectToRoom);
  $("joinForm").addEventListener("submit", joinRoom);
  $("roomCodeInput").addEventListener("input", () => {
    roomPreviewRequest++;
    roomPreview = null;
    occupiedPawns = new Set();
    $("roomCodeForm").querySelector('button[type="submit"]').disabled = false;
    $("roomPreview").hidden = true;
    $("joinForm").hidden = true;
    renderPawnPicker();
  });
  $("roll").addEventListener("click", () => action("roll", { deadline: state?.deadline }));
  $("copyInvite").addEventListener("click", copyInvite);
  $("soundToggle").addEventListener("click", () => {
    soundEnabled = !soundEnabled;
    updateSoundToggle();
    if (soundEnabled) activateAudio();
  });
  $("leave").addEventListener("click", leaveRoom);
  const requestedRoom = new URLSearchParams(window.location.search).get("room")?.toUpperCase();
  if (requestedRoom && /^[A-F0-9]{6}$/.test(requestedRoom)) {
    $("roomCodeInput").value = requestedRoom;
    await connectToRoom();
  }

  const savedSession = sessionStorage.getItem(SESSION_KEY);
  if (savedSession) {
    try {
      const parsed = JSON.parse(savedSession);
      if (parsed && /^[A-F0-9]{6}$/.test(parsed.roomCode) && typeof parsed.token === "string") {
        if (!requestedRoom || requestedRoom === parsed.roomCode) {
          session = parsed;
          await pollState();
          return;
        }
      }
    } catch (error) {
      console.error("Lettura sessione Celestial Quest:", error);
      sessionStorage.removeItem(SESSION_KEY);
      notice("La sessione salvata non è valida. Inserisci di nuovo il codice stanza.");
    }
  }

  try {
    await request("/api/health");
    setConnection(true);
  } catch {
    setConnection(false);
  }
}

initialize();
setInterval(timer, 150);
setInterval(pollState, 1000);
setInterval(refreshOccupiedPawns, 3000);
