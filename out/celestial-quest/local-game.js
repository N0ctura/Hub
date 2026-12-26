(function (root, factory) {
  const game = factory();
  if (typeof module === 'object' && module.exports) module.exports = game;
  else root.LocalGame = game;
})(globalThis, function () {
  'use strict';

  const types = {
    start: ['✦', 'Partenza'], gem: ['💎', 'Frammento'], quiz: ['📜', 'Enigma'],
    duel: ['⚔', 'Duello'], gift: ['🎁', 'Dono'], curse: ['👹', 'Maledizione'],
    portal: ['🌀', 'Portale'], ice: ['❄', 'Gelo'], fate: ['🔮', 'Destino'],
    ally: ['🤝', 'Alleanza'], steal: ['🗝', 'Furto'], finish: ['♛', 'Trono']
  };
  const layout = 'start gem quiz gift duel curse portal ally gem ice quiz fate duel gem steal gift portal quiz curse ally gem duel ice fate quiz gift steal portal gem duel curse gem finish'.split(' ');
  const regions = ['Villaggio degli Elfi', 'Valle delle Renne', 'Foresta dei Sussurri', 'Lago di Cristallo', 'Tana del Krampus', 'Fabbrica dei Doni', 'Regno dell’Aurora', 'Trono del Polo Nord'];
  const board = layout.map((type, i) => ({
    i, type, icon: types[type][0], name: types[type][1],
    region: regions[Math.min(7, Math.floor(i / 4.5))]
  }));
  board[32].region = regions[7];

  const questions = [
    ['Quale pianeta è noto come pianeta rosso?', ['Venere', 'Marte', 'Giove', 'Mercurio'], 1],
    ['Quanti lati ha un esagono?', ['5', '6', '7', '8'], 1],
    ['Quale animale traina la slitta di Babbo Natale?', ['Cavallo', 'Orso', 'Renna', 'Lupo'], 2],
    ['In quale paese si trova Rovaniemi?', ['Norvegia', 'Islanda', 'Finlandia', 'Svezia'], 2],
    ['Cosa diventa acqua quando si scioglie?', ['Sale', 'Ghiaccio', 'Sabbia', 'Vetro'], 1],
    ['Quale di questi numeri è primo?', ['9', '15', '21', '17'], 3],
    ['Qual è il più grande oceano?', ['Atlantico', 'Indiano', 'Pacifico', 'Artico'], 2],
    ['Chi ha scritto Canto di Natale?', ['Dickens', 'Dante', 'Hugo', 'Shakespeare'], 0],
    ['Quale colore si ottiene mescolando blu e giallo?', ['Viola', 'Verde', 'Arancio', 'Rosso'], 1],
    ['Quanti minuti ci sono in due ore e mezza?', ['120', '130', '150', '180'], 2],
    ['Quale animale è un mammifero?', ['Squalo', 'Polpo', 'Delfino', 'Trota'], 2],
    ['Quale parola non appartiene al gruppo?', ['Stella', 'Luna', 'Sole', 'Albero'], 3],
    ['Completa: 2, 4, 8, 16, …', ['20', '24', '32', '36'], 2],
    ['Quale paese ha la forma di uno stivale?', ['Italia', 'Grecia', 'Spagna', 'Portogallo'], 0],
    ['Quale elemento chimico ha simbolo Au?', ['Argento', 'Oro', 'Rame', 'Ossigeno'], 1],
    ['Quante renne trainano la slitta nella poesia A Visit from St. Nicholas?', ['6', '7', '8', '9'], 2],
    ['Quale fiaba ha una scarpetta di cristallo?', ['Biancaneve', 'Cenerentola', 'Rapunzel', 'Ariel'], 1],
    ['Qual è la capitale della Svizzera (città federale)?', ['Zurigo', 'Ginevra', 'Berna', 'Losanna'], 2],
    ['Un padre ha quattro figlie, ognuna ha un fratello. Quanti figli ha?', ['4', '5', '8', '9'], 1],
    ['Quale numero manca: 1, 1, 2, 3, 5, …', ['6', '7', '8', '10'], 2],
    ['In quale mese cade il solstizio d’inverno boreale?', ['Novembre', 'Dicembre', 'Gennaio', 'Febbraio'], 1],
    ['Quale animale non va in letargo in inverno?', ['Riccio', 'Marmotta', 'Renna', 'Ghiro'], 2],
    ['Quale città è famosa per la Torre Eiffel?', ['Londra', 'Parigi', 'Roma', 'Madrid'], 1],
    ['Quanto fa 7 × 8?', ['48', '54', '56', '64'], 2],
    ['Quale parola indica un fenomeno luminoso polare?', ['Aurora', 'Eclissi', 'Marea', 'Cometa'], 0],
    ['Qual è il simbolo chimico dell’acqua?', ['CO₂', 'H₂O', 'O₂', 'NaCl'], 1],
    ['Quanti secondi ci sono in tre minuti?', ['90', '120', '150', '180'], 3],
    ['Cosa ha denti ma non morde?', ['Un pettine', 'Una nuvola', 'Un libro', 'Una candela'], 0],
    ['Quale di questi è uno strumento a corde?', ['Flauto', 'Tromba', 'Violino', 'Tamburo'], 2],
    ['Quanti giorni ha un anno bisestile?', ['364', '365', '366', '367'], 2],
    ['Quale numero è il doppio di 19?', ['28', '36', '38', '40'], 2],
    ['Quale personaggio vuole rubare il Natale?', ['Grinch', 'Pinocchio', 'Peter Pan', 'Aladino'], 0],
    ['Cosa si trova una volta in minuto, due volte in momento e mai in ora?', ['La M', 'La O', 'La T', 'La N'], 0],
    ['Quale metallo è liquido a temperatura ambiente?', ['Ferro', 'Mercurio', 'Oro', 'Alluminio'], 1],
    ['Quanti punti cardinali principali esistono?', ['2', '3', '4', '8'], 2],
    ['Quale parola è un palindromo?', ['Renna', 'Natale', 'Oro', 'Stella'], 2],
    ['Quale tra questi è il numero più piccolo?', ['0,5', '0,05', '0,15', '0,25'], 1],
    ['Quale animale è simbolo della squadra opposta agli Elfi?', ['Volpe', 'Orso', 'Renna', 'Lupo'], 2],
    ['Quante caselle ha Celestial Quest?', ['21', '30', '33', '45'], 2],
    ['Quale continente ospita il Polo Sud?', ['Europa', 'Asia', 'Antartide', 'America'], 2]
  ];

  const now = () => Date.now();
  const rand = (length, random) => Math.floor(Math.min(0.999999999, Math.max(0, random())) * length);
  const pick = (items, random) => items[rand(items.length, random)];
  const log = (game, text, time) => {
    game.logs.unshift({ at: time, s: text });
    game.logs = game.logs.slice(0, 40);
  };
  const score = (game, player, amount, time = now()) => {
    const previous = player.points;
    player.points = Math.max(0, player.points + amount);
    const change = player.points - previous;
    if (change) log(game, `${player.name}: ${change > 0 ? '+' : ''}${change} 💎`, time);
  };
  const current = game => game.players[game.turn];

  function createLobby() {
    return { players: [] };
  }

  function addPlayer(lobby, details) {
    const name = String(details.name || '').trim();
    if (!name || name.length > 22) throw new Error('Inserisci un nickname da 1 a 22 caratteri.');
    if (!['elfi', 'renne'].includes(details.team)) throw new Error('Scegli una fazione.');
    if (lobby.players.length >= 32) throw new Error('La partita può avere al massimo 32 giocatori.');
    if (lobby.players.some(player => player.name.toLocaleLowerCase() === name.toLocaleLowerCase())) {
      throw new Error('Nickname già utilizzato.');
    }
    const usedPawns = lobby.players.map(player => player.pawn);
    let pawn = Number(details.pawn);
    if (!Number.isInteger(pawn) || pawn < 0 || pawn > 43 || usedPawns.includes(pawn)) {
      pawn = Array.from({ length: 44 }, (_, i) => i).find(i => !usedPawns.includes(i));
    }
    lobby.players.push({
      id: Math.random().toString(36).slice(2, 14), name, team: details.team, pawn,
      pos: 0, points: 0, skip: 0, finished: false
    });
  }

  function createGame(lobby, options, time = now()) {
    if (!lobby.players.some(player => player.team === 'elfi') || !lobby.players.some(player => player.team === 'renne')) {
      throw new Error('Aggiungi almeno un giocatore per ciascuna fazione.');
    }
    const bounded = (value, min, max, fallback) => {
      const number = Number(value);
      return Number.isFinite(number) ? Math.max(min, Math.min(max, Math.round(number))) : fallback;
    };
    const game = {
      code: 'LOCALE', v: 0, status: 'playing', phase: 'roll', paused: false,
      deadline: 0, gameEnd: 0, dice: null, turn: -1, logs: [], used: [],
      rollSeconds: bounded(options.rollSeconds, 3, 60, 20),
      quizSeconds: bounded(options.quizSeconds, 5, 90, 30),
      duration: bounded(options.duration, 5, 180, 90),
      players: lobby.players.map(player => ({ ...player })),
      board: board.map(tile => ({ ...tile }))
    };
    game.gameEnd = time + game.duration * 60000;
    log(game, 'Partita locale creata.', time);
    next(game, time);
    return game;
  }

  function finish(game, player, time) {
    if (player.pos !== 32 || player.finished) return false;
    player.finished = true;
    player.place = game.players.filter(item => item.finished).length;
    score(game, player, [10, 7, 5, 3][player.place - 1] ?? 2, time);
    log(game, `${player.name} conquista il Trono: posizione ${player.place}!`, time);
    return true;
  }

  function move(game, player, amount, time) {
    player.pos = Math.min(32, Math.max(0, player.pos + amount));
    log(game, `${player.name} → casella ${player.pos + 1}`, time);
    return finish(game, player, time);
  }

  function end(game, message, time) {
    game.status = 'ended';
    game.phase = 'ended';
    game.deadline = 0;
    game.challenge = null;
    game.paused = false;
    log(game, message, time);
  }

  function next(game, time) {
    game.challenge = null;
    if (game.players.every(player => player.finished)) return end(game, 'Tutti hanno raggiunto il Trono!', time);
    if (game.gameEnd && time >= game.gameEnd) return end(game, 'Tempo di partita terminato.', time);
    for (let i = 0; i < game.players.length * 2; i++) {
      game.turn = (game.turn + 1) % game.players.length;
      const player = current(game);
      if (player.finished) continue;
      if (player.skip) {
        player.skip--;
        log(game, `${player.name} salta il turno per il gelo.`, time);
        continue;
      }
      game.phase = 'roll';
      game.deadline = time + game.rollSeconds * 1000;
      log(game, `Turno di ${player.name}.`, time);
      return;
    }
    game.phase = 'roll';
    game.deadline = time + game.rollSeconds * 1000;
  }

  function settle(game, time) {
    game.challenge = null;
    game.phase = 'result';
    game.deadline = time + 2500;
  }

  function makeQuestion(game, player, mode, time, random) {
    let others = game.players.filter(other => other.id !== player.id && !other.finished
      && (mode === 'duel' ? other.team !== player.team : other.team === player.team));
    if (mode !== 'quiz' && !others.length) mode = 'quiz';
    const opponent = mode === 'quiz' ? null : pick(others, random);
    let available = questions.map((_, i) => i).filter(i => !game.used.includes(i));
    if (!available.length) {
      game.used = [];
      available = questions.map((_, i) => i);
    }
    const questionId = pick(available, random);
    game.used.push(questionId);
    const [question, answers, correctAnswer] = questions[questionId];
    const order = [0, 1, 2, 3];
    for (let i = 3; i > 0; i--) {
      const j = rand(i + 1, random);
      [order[i], order[j]] = [order[j], order[i]];
    }
    game.challenge = {
      id: Math.random().toString(36).slice(2, 14), mode, q: question,
      opts: order.map(i => answers[i]), correct: order.indexOf(correctAnswer),
      ids: opponent ? [player.id, opponent.id] : [player.id], answered: []
    };
    game.phase = 'challenge';
    game.deadline = time + game.quizSeconds * 1000;
    log(game, `${types[mode][1]}: ${player.name}${opponent ? ` e ${opponent.name}` : ''}.`, time);
  }

  function event(game, player, time, random) {
    const type = game.board[player.pos].type;
    log(game, `${player.name} — ${game.board[player.pos].name}`, time);
    if (['quiz', 'duel', 'ally'].includes(type)) return makeQuestion(game, player, type, time, random);
    switch (type) {
      case 'gem': score(game, player, 2, time); break;
      case 'gift': score(game, player, pick([2, 3, 4], random), time); break;
      case 'curse':
        if (rand(2, random)) score(game, player, -2, time);
        else move(game, player, -2, time);
        break;
      case 'portal': move(game, player, pick([-3, 2, 3], random), time); break;
      case 'ice':
        player.skip++;
        log(game, `${player.name} è congelato per un turno.`, time);
        break;
      case 'fate': score(game, player, pick([-2, 1, 3], random), time); break;
      case 'steal': {
        const victims = game.players.filter(other => other.team !== player.team && other.points > 0);
        if (victims.length) {
          const victim = pick(victims, random);
          score(game, victim, -1, time);
          score(game, player, 1, time);
          log(game, `${player.name} ruba un frammento a ${victim.name}.`, time);
        } else score(game, player, 1, time);
        break;
      }
    }
    settle(game, time);
  }

  function roll(game, time = now(), random = Math.random) {
    if (game.status !== 'playing' || game.paused || game.phase !== 'roll') return false;
    const player = current(game);
    const die = rand(6, random) + 1;
    game.dice = die;
    log(game, `${player.name} lancia ${die}.`, time);
    if (move(game, player, die, time)) settle(game, time);
    else event(game, player, time, random);
    return true;
  }

  function answer(game, playerId, index, time = now()) {
    const challenge = game.challenge;
    if (game.status !== 'playing' || game.paused || game.phase !== 'challenge' || !challenge
      || !challenge.ids.includes(playerId) || challenge.answered.includes(playerId)
      || !Number.isInteger(index) || index < 0 || index > 3) return false;
    challenge.answered.push(playerId);
    if (index === challenge.correct) {
      if (challenge.mode === 'ally') {
        for (const id of challenge.ids) score(game, game.players.find(player => player.id === id), 2, time);
      } else {
        score(game, game.players.find(player => player.id === playerId), challenge.mode === 'duel' ? 3 : 2, time);
      }
      log(game, `${game.players.find(player => player.id === playerId).name} risponde correttamente: ${challenge.opts[challenge.correct]}.`, time);
      settle(game, time);
    } else {
      log(game, `${game.players.find(player => player.id === playerId).name}: risposta errata.`, time);
      if (challenge.answered.length === challenge.ids.length) {
        log(game, `Risposta corretta: ${challenge.opts[challenge.correct]}.`, time);
        settle(game, time);
      }
    }
    return true;
  }

  function tick(game, time = now(), random = Math.random) {
    if (game.status !== 'playing' || game.paused) return false;
    if (game.gameEnd && time >= game.gameEnd) {
      end(game, 'Tempo di partita terminato.', time);
      return true;
    }
    if (time < game.deadline) return false;
    if (game.phase === 'roll') roll(game, time, random);
    else if (game.phase === 'challenge') {
      log(game, `Tempo scaduto! Risposta: ${game.challenge.opts[game.challenge.correct]}.`, time);
      settle(game, time);
    } else if (game.phase === 'result') next(game, time);
    return true;
  }

  function command(game, action, payload = {}, time = now()) {
    if (action === 'pause') {
      if (game.status !== 'playing') return false;
      if (game.paused) {
        game.paused = false;
        game.deadline = time + game.remaining;
        game.gameEnd = time + game.gameRemaining;
        log(game, 'Partita ripresa.', time);
      } else {
        game.paused = true;
        game.remaining = Math.max(0, game.deadline - time);
        game.gameRemaining = Math.max(0, game.gameEnd - time);
        log(game, 'Partita in pausa.', time);
      }
    } else if (action === 'skip') {
      if (game.status !== 'playing' || game.paused) return false;
      log(game, 'Turno saltato.', time);
      next(game, time);
    } else if (action === 'end') {
      if (game.status !== 'playing') return false;
      end(game, 'Partita conclusa dallo staff.', time);
    } else if (action === 'adjust') {
      if (game.status !== 'playing' || !Number.isInteger(payload.delta) || Math.abs(payload.delta) > 20) return false;
      const target = game.players.find(player => player.id === payload.id);
      if (!target) return false;
      score(game, target, payload.delta, time);
      log(game, 'Correzione dello staff.', time);
    } else return false;
    return true;
  }

  function view(game, time = now()) {
    const challenge = game.challenge;
    const me = challenge
      ? challenge.ids.find(id => !challenge.answered.includes(id)) || current(game)?.id
      : current(game)?.id;
    return {
      v: game.v, local: true, code: game.code, status: game.status, phase: game.phase,
      paused: game.paused, deadline: game.deadline,
      remaining: game.paused ? game.remaining : null,
      gameRemaining: game.paused ? game.gameRemaining : null,
      gameEnd: game.gameEnd, serverNow: time, dice: game.dice, turn: current(game)?.id,
      players: game.players.map(player => ({ ...player })),
      logs: game.logs, board: game.board, rollSeconds: game.rollSeconds,
      quizSeconds: game.quizSeconds, duration: game.duration, me, admin: true,
      challenge: challenge ? {
        id: challenge.id, mode: challenge.mode, q: challenge.q,
        opts: challenge.opts, ids: challenge.ids, answered: challenge.answered
      } : null
    };
  }

  return { createLobby, addPlayer, createGame, roll, answer, tick, command, view };
});
