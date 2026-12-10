import { DurableObject } from 'cloudflare:workers';
import {
  aDesPoints,
  evaluerReponse,
  extraireSolutionPublique,
  normaliserTexte,
  preparerQuestionPublique,
} from './scoring.mjs';

const PIN_RE = /^\d{6}$/;

const ROBOTS_HEADER = {
  'X-Robots-Tag': 'noindex, nofollow, noarchive, nosnippet, noai, noimageai',
};

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  ...ROBOTS_HEADER,
};

function parseAllowedOrigins(env) {
  return new Set(
    String(env?.ALLOWED_ORIGINS || '')
      .split(',')
      .map((s) => s.trim().replace(/\/$/, ''))
      .filter(Boolean)
  );
}

function verifierOrigine(request, env) {
  const allowed = parseAllowedOrigins(env);
  if (allowed.size === 0) {
    return { ok: true, cors: CORS_HEADERS };
  }
  const origin = (request.headers.get('Origin') || '').trim().replace(/\/$/, '');
  if (origin && allowed.has(origin)) {
    return {
      ok: true,
      cors: {
        'Access-Control-Allow-Origin': origin,
        Vary: 'Origin',
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
        ...ROBOTS_HEADER,
      },
    };
  }
  return {
    ok: false,
    cors: {
      Vary: 'Origin',
      ...ROBOTS_HEADER,
    },
  };
}

function jsonResponse(data, status = 200, extraHeaders = CORS_HEADERS) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...extraHeaders,
    },
  });
}

function nettoyerMotsNuage(texte, maxMots = 2) {
  return String(texte ?? '')
    .trim()
    .split(/[\n,;]+/)
    .map((m) => m.trim().slice(0, 32))
    .filter(Boolean)
    .slice(0, maxMots);
}

export class QuizRoom extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sessions = new Map();
    this.metaCache = null;
    this.progressTimerPending = false;
    this.lastProgressBroadcastAt = 0;

    for (const ws of this.ctx.getWebSockets()) {
      const att = ws.deserializeAttachment();
      if (att) {
        this.sessions.set(ws, att);
      }
    }

    this.ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));

    this.ctx.blockConcurrencyWhile(async () => {
      this.ctx.storage.sql.exec(`
        CREATE TABLE IF NOT EXISTS room_meta (
          id INTEGER PRIMARY KEY,
          pin TEXT NOT NULL,
          host_secret TEXT NOT NULL,
          phase TEXT NOT NULL,
          settings_json TEXT NOT NULL,
          round_json TEXT
        );
        CREATE TABLE IF NOT EXISTS players (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          team_index INTEGER,
          score INTEGER NOT NULL DEFAULT 0,
          streak INTEGER NOT NULL DEFAULT 0,
          best_streak INTEGER NOT NULL DEFAULT 0,
          mid_rank INTEGER,
          total_latency_ms INTEGER NOT NULL DEFAULT 0,
          latency_count INTEGER NOT NULL DEFAULT 0,
          joined_at INTEGER NOT NULL,
          kicked INTEGER NOT NULL DEFAULT 0
        );
        CREATE TABLE IF NOT EXISTS bets (
          player_id TEXT PRIMARY KEY,
          bet TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS answers (
          player_id TEXT PRIMARY KEY,
          payload_json TEXT NOT NULL,
          elapsed_ms INTEGER NOT NULL,
          ratio REAL NOT NULL,
          est_exacte INTEGER NOT NULL,
          delta_points INTEGER NOT NULL,
          bonus_serie INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS hidden_words (
          mot_norm TEXT PRIMARY KEY
        );
        CREATE TABLE IF NOT EXISTS drafts (
          player_id TEXT PRIMARY KEY,
          payload_json TEXT NOT NULL,
          updated_at INTEGER NOT NULL
        );
      `);
    });
  }

  getMeta() {
    if (this.metaCache) return this.metaCache;
    const rows = this.ctx.storage.sql.exec('SELECT * FROM room_meta WHERE id = 1').toArray();
    if (rows.length === 0) return null;
    const r = rows[0];
    this.metaCache = {
      pin: r.pin,
      hostSecret: r.host_secret,
      phase: r.phase,
      settings: JSON.parse(r.settings_json),
      round: r.round_json ? JSON.parse(r.round_json) : null,
    };
    return this.metaCache;
  }

  saveMeta(meta) {
    this.metaCache = meta;
    this.ctx.storage.sql.exec(
      'INSERT OR REPLACE INTO room_meta (id, pin, host_secret, phase, settings_json, round_json) VALUES (1, ?, ?, ?, ?, ?)',
      meta.pin,
      meta.hostSecret,
      meta.phase,
      JSON.stringify(meta.settings),
      meta.round ? JSON.stringify(meta.round) : null
    );
  }

  async fetch(request) {
    const url = new URL(request.url);

    if (url.pathname === '/internal/init' && request.method === 'POST') {
      const body = await request.json();
      const existing = this.getMeta();
      const defaultSettings = {
        modeEquipes: false,
        nombreEquipes: 4,
        nomsEquipes: ['Équipe Corail', 'Équipe Saphir', 'Équipe Émeraude', 'Équipe Ambre'],
        activerBonusSerie: true,
      };
      // Réinitialise la salle proprement lors d'une nouvelle création.
      this.ctx.storage.sql.exec('DELETE FROM players; DELETE FROM bets; DELETE FROM answers; DELETE FROM hidden_words;');
      const meta = {
        pin: body.pin,
        hostSecret: body.hostSecret,
        phase: 'lobby',
        settings: existing?.settings && body.keepSettings ? existing.settings : defaultSettings,
        round: null,
      };
      this.saveMeta(meta);
      return jsonResponse({ ok: true, pin: meta.pin });
    }

    if (url.pathname === '/internal/exists') {
      const meta = this.getMeta();
      return jsonResponse({ exists: Boolean(meta), phase: meta?.phase || null });
    }

    if (request.headers.get('Upgrade') !== 'websocket') {
      return new Response('Connexion WebSocket requise.', { status: 426 });
    }

    const meta = this.getMeta();
    if (!meta) {
      return new Response('Cette salle n’existe pas ou a été fermée.', { status: 404 });
    }

    const role = url.searchParams.get('role') === 'host' ? 'host' : 'player';
    if (role === 'host') {
      const secret = url.searchParams.get('hostSecret') || '';
      if (secret !== meta.hostSecret) {
        return new Response('Jeton enseignant invalide.', { status: 403 });
      }
      return this.connectHost(meta);
    }

    const rawName = (url.searchParams.get('name') || 'Joueur').trim().slice(0, 28) || 'Joueur';
    const token = (url.searchParams.get('playerToken') || '').trim();
    return this.connectPlayer(meta, rawName, token);
  }

  connectHost(meta) {
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    this.ctx.acceptWebSocket(server, ['host']);
    const session = { id: 'host', role: 'host' };
    server.serializeAttachment(session);
    this.sessions.set(server, session);

    this.sendJson(server, {
      type: 'HOST_WELCOME',
      pin: meta.pin,
      phase: meta.phase,
      settings: meta.settings,
      players: this.listPublicPlayers(),
    });

    return new Response(null, { status: 101, webSocket: client });
  }

  connectPlayer(meta, name, requestedToken) {
    let playerRow = null;
    if (requestedToken) {
      const rows = this.ctx.storage.sql.exec('SELECT * FROM players WHERE id = ?', requestedToken).toArray();
      if (rows.length > 0) {
        playerRow = rows[0];
        if (Number(playerRow.kicked) === 1) {
          return new Response('Vous avez été retiré de cette salle.', { status: 403 });
        }
      }
    }

    const playerId = playerRow
      ? playerRow.id
      : /^[0-9a-f-]{16,64}$/i.test(requestedToken)
      ? requestedToken
      : crypto.randomUUID();
    let teamIndex = playerRow ? playerRow.team_index : null;
    if (!playerRow && meta.settings.modeEquipes) {
      const countRow = this.ctx.storage.sql.exec('SELECT COUNT(*) AS c FROM players WHERE kicked = 0').one();
      teamIndex = Number(countRow.c || 0) % Math.max(2, meta.settings.nombreEquipes || 4);
    }

    if (!playerRow) {
      this.ctx.storage.sql.exec(
        'INSERT INTO players (id, name, team_index, score, streak, best_streak, joined_at, kicked) VALUES (?, ?, ?, 0, 0, 0, ?, 0)',
        playerId,
        name,
        teamIndex,
        Date.now()
      );
    } else if (name && name !== playerRow.name) {
      this.ctx.storage.sql.exec('UPDATE players SET name = ? WHERE id = ?', name, playerId);
    }

    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    this.ctx.acceptWebSocket(server, ['player', `p:${playerId}`]);
    const session = { id: playerId, role: 'player', name: playerRow ? playerRow.name : name };
    server.serializeAttachment(session);
    this.sessions.set(server, session);

    const hasAnswered =
      this.ctx.storage.sql.exec('SELECT 1 FROM answers WHERE player_id = ?', playerId).toArray().length > 0;
    const betRows = this.ctx.storage.sql.exec('SELECT bet FROM bets WHERE player_id = ?', playerId).toArray();

    this.sendJson(server, {
      type: 'PLAYER_WELCOME',
      playerToken: playerId,
      player: {
        id: playerId,
        name: session.name,
        teamIndex,
        score: playerRow ? Number(playerRow.score) : 0,
        streak: playerRow ? Number(playerRow.streak) : 0,
      },
      phase: meta.phase,
      settings: meta.settings,
      roundPublic: meta.round
        ? {
            roundIndex: meta.round.roundIndex,
            totalQuestions: meta.round.totalQuestions,
            question: meta.round.publicPayload,
            locked: meta.round.locked,
            clueStep: meta.round.clueStep,
            openedAt: meta.round.openedAt,
            hasAnswered,
            bet: betRows[0]?.bet || null,
          }
        : null,
    });

    this.broadcastLobbyState();
    return new Response(null, { status: 101, webSocket: client });
  }

  getSession(ws) {
    let s = this.sessions.get(ws);
    if (!s) {
      s = ws.deserializeAttachment();
      if (s) this.sessions.set(ws, s);
    }
    return s;
  }

  connectedPlayerIds(excludeWs) {
    const ids = new Set();
    for (const sock of this.ctx.getWebSockets('player')) {
      if (sock === excludeWs) continue;
      const s = this.getSession(sock);
      if (s?.id) ids.add(s.id);
    }
    return ids;
  }

  listPublicPlayers(excludeWs) {
    const connectedIds = this.connectedPlayerIds(excludeWs);
    return this.ctx.storage.sql
      .exec('SELECT id, name, team_index, score, streak FROM players WHERE kicked = 0 ORDER BY joined_at ASC')
      .toArray()
      .map((r) => ({
        id: r.id,
        name: r.name,
        teamIndex: r.team_index === null ? null : Number(r.team_index),
        score: Number(r.score),
        streak: Number(r.streak),
        connected: connectedIds.has(r.id),
      }));
  }

  getAnsweredCount() {
    return Number(
      this.ctx.storage.sql
        .exec('SELECT COUNT(*) AS c FROM answers a INNER JOIN players p ON p.id = a.player_id WHERE p.kicked = 0')
        .one().c || 0
    );
  }

  sendJson(ws, payload) {
    try {
      ws.send(JSON.stringify(payload));
    } catch {
      this.sessions.delete(ws);
    }
  }

  broadcastHosts(payload) {
    const encoded = JSON.stringify(payload);
    for (const sock of this.ctx.getWebSockets('host')) {
      try {
        sock.send(encoded);
      } catch {
        this.sessions.delete(sock);
      }
    }
  }

  broadcastPlayers(payload) {
    const encoded = JSON.stringify(payload);
    for (const sock of this.ctx.getWebSockets('player')) {
      try {
        sock.send(encoded);
      } catch {
        this.sessions.delete(sock);
      }
    }
  }

  broadcastLobbyState(excludeWs) {
    this.broadcastHosts({
      type: 'LOBBY_UPDATE',
      players: this.listPublicPlayers(excludeWs),
    });
  }

  async webSocketMessage(ws, rawMessage) {
    const session = this.getSession(ws);
    if (!session) {
      ws.close(1008, 'Session inconnue');
      return;
    }

    let msg;
    try {
      const txt = typeof rawMessage === 'string' ? rawMessage : new TextDecoder().decode(rawMessage);
      msg = JSON.parse(txt);
    } catch {
      return;
    }

    if (session.role === 'host') {
      await this.handleHostMessage(msg);
    } else {
      await this.handlePlayerMessage(ws, session, msg);
    }
  }

  async webSocketClose(ws) {
    const session = this.getSession(ws);
    this.sessions.delete(ws);
    if (session?.role === 'player') {
      this.broadcastLobbyState(ws);
    }
  }

  async webSocketError(ws) {
    const session = this.getSession(ws);
    this.sessions.delete(ws);
    if (session?.role === 'player') {
      this.broadcastLobbyState(ws);
    }
  }

  async handleHostMessage(msg) {
    const meta = this.getMeta();
    if (!meta || !msg || typeof msg !== 'object') return;

    switch (msg.type) {
      case 'CONFIGURE_ROOM': {
        const settings = {
          modeEquipes: Boolean(msg.settings?.modeEquipes),
          nombreEquipes: Math.min(8, Math.max(2, Number(msg.settings?.nombreEquipes || 4))),
          nomsEquipes: Array.isArray(msg.settings?.nomsEquipes) ? msg.settings.nomsEquipes.slice(0, 8) : meta.settings.nomsEquipes,
          activerBonusSerie: msg.settings?.activerBonusSerie !== false,
        };
        meta.settings = settings;

        const players = this.ctx.storage.sql.exec('SELECT id FROM players WHERE kicked = 0 ORDER BY joined_at ASC').toArray();
        players.forEach((p, idx) => {
          const teamIdx = settings.modeEquipes ? idx % settings.nombreEquipes : null;
          this.ctx.storage.sql.exec('UPDATE players SET team_index = ? WHERE id = ?', teamIdx, p.id);
        });

        this.saveMeta(meta);
        this.broadcastHosts({ type: 'ROOM_CONFIGURED', settings, players: this.listPublicPlayers() });
        this.broadcastPlayers({ type: 'ROOM_CONFIGURED', settings, players: this.listPublicPlayers() });
        break;
      }

      case 'KICK_PLAYER': {
        const targetId = String(msg.playerId || '');
        if (!targetId) return;
        this.ctx.storage.sql.exec('UPDATE players SET kicked = 1 WHERE id = ?', targetId);
        this.ctx.storage.sql.exec('DELETE FROM answers WHERE player_id = ?', targetId);
        this.ctx.storage.sql.exec('DELETE FROM bets WHERE player_id = ?', targetId);
        this.ctx.storage.sql.exec('DELETE FROM drafts WHERE player_id = ?', targetId);
        for (const sock of this.ctx.getWebSockets(`p:${targetId}`)) {
          this.sendJson(sock, { type: 'KICKED' });
          try {
            sock.close(4003, 'Exclu par l’enseignant');
          } catch {
            // Ignore
          }
        }
        this.broadcastLobbyState();
        break;
      }

      case 'ASSIGN_TEAM': {
        const targetId = String(msg.playerId || '');
        const teamIndex = msg.teamIndex === null ? null : Number(msg.teamIndex);
        this.ctx.storage.sql.exec('UPDATE players SET team_index = ? WHERE id = ?', teamIndex, targetId);
        this.broadcastLobbyState();
        for (const sock of this.ctx.getWebSockets(`p:${targetId}`)) {
          this.sendJson(sock, { type: 'TEAM_UPDATED', teamIndex });
        }
        break;
      }

      case 'START_ROUND': {
        const question = msg.question;
        if (!question || !question.type) return;
        const roundIndex = Number(msg.roundIndex ?? 0);
        const totalQuestions = Math.max(1, Number(msg.totalQuestions ?? 1));
        const seed = Date.now() & 0xfffffff;
        const publicPayload = preparerQuestionPublique(question, seed, msg.medias || {});
        const hasAudioLock = question.type === 'audio_ecoute' && Number(question.verrouillerPendantEcouteSecondes || 0) > 0;
        const isBetting = question.multiplicateur === 'pari' && aDesPoints(question);

        this.ctx.storage.sql.exec('DELETE FROM answers; DELETE FROM bets; DELETE FROM hidden_words; DELETE FROM drafts;');

        const phase = isBetting ? 'betting' : 'question';
        const openedAt = Date.now();
        meta.phase = phase;
        meta.round = {
          roundIndex,
          totalQuestions,
          question,
          publicPayload,
          locked: hasAudioLock,
          clueStep: 0,
          openedAt,
        };
        this.saveMeta(meta);

        const roundMsg = {
          type: phase === 'betting' ? 'BETTING_OPEN' : 'QUESTION_OPEN',
          roundIndex,
          totalQuestions,
          question: publicPayload,
          locked: hasAudioLock,
          clueStep: 0,
          openedAt,
        };
        this.broadcastHosts(roundMsg);
        this.broadcastPlayers(roundMsg);
        break;
      }

      case 'END_BETTING': {
        if (!meta.round || meta.phase !== 'betting') return;
        meta.phase = 'question';
        meta.round.openedAt = Date.now();
        this.saveMeta(meta);
        const payload = {
          type: 'QUESTION_OPEN',
          roundIndex: meta.round.roundIndex,
          totalQuestions: meta.round.totalQuestions,
          question: meta.round.publicPayload,
          locked: meta.round.locked,
          clueStep: meta.round.clueStep,
          openedAt: meta.round.openedAt,
        };
        this.broadcastHosts(payload);
        this.broadcastPlayers(payload);
        break;
      }

      case 'UNLOCK_ANSWERS': {
        if (!meta.round) return;
        meta.round.locked = false;
        meta.round.openedAt = Date.now();
        this.saveMeta(meta);
        this.broadcastHosts({ type: 'ANSWERS_UNLOCKED', openedAt: meta.round.openedAt });
        this.broadcastPlayers({ type: 'ANSWERS_UNLOCKED', openedAt: meta.round.openedAt });
        break;
      }

      case 'NEXT_CLUE': {
        if (!meta.round) return;
        meta.round.clueStep = Math.min(2, Number(meta.round.clueStep || 0) + 1);
        this.saveMeta(meta);
        this.broadcastHosts({ type: 'CLUE_UPDATED', clueStep: meta.round.clueStep });
        this.broadcastPlayers({ type: 'CLUE_UPDATED', clueStep: meta.round.clueStep });
        break;
      }

      case 'HIDE_CLOUD_WORD': {
        const motNorm = normaliserTexte(msg.mot, { ignorerAccents: false, ignorerCasse: true });
        if (!motNorm) return;
        this.ctx.storage.sql.exec('INSERT OR IGNORE INTO hidden_words (mot_norm) VALUES (?)', motNorm);
        this.broadcastHosts({
          type: 'WORD_CLOUD_UPDATE',
          mots: this.computeWordCloud(),
        });
        break;
      }

      case 'REVEAL_ROUND': {
        if (meta.phase !== 'question' || !meta.round) return;
        meta.phase = 'reveal';
        const question = meta.round.question;

        // Pour les questions curseur, convertir les derniers brouillons enregistrés en réponses si le joueur n'a pas cliqué sur Valider.
        if (question.type === 'curseur') {
          const drafts = this.ctx.storage.sql.exec('SELECT player_id, payload_json, updated_at FROM drafts').toArray();
          for (const d of drafts) {
            const dejaRepondu = this.ctx.storage.sql
              .exec('SELECT 1 FROM answers WHERE player_id = ?', d.player_id)
              .toArray();
            if (dejaRepondu.length > 0) continue;
            const pRows = this.ctx.storage.sql
              .exec('SELECT streak, kicked FROM players WHERE id = ?', d.player_id)
              .toArray();
            if (pRows.length === 0 || Number(pRows[0].kicked) !== 0) continue;

            const payload = JSON.parse(d.payload_json);
            const betRows = this.ctx.storage.sql.exec('SELECT bet FROM bets WHERE player_id = ?', d.player_id).toArray();
            const elapsedMs = Math.max(0, Number(d.updated_at) - Number(meta.round.openedAt || d.updated_at));
            const evalRes = evaluerReponse(question, payload, {
              elapsedMs,
              streakActuelle: Number(pRows[0].streak || 0),
              activerBonusSerie: meta.settings.activerBonusSerie !== false,
              pari: betRows[0]?.bet || 'prudent',
              clueStep: Number(meta.round.clueStep || 0),
            });
            this.ctx.storage.sql.exec(
              'INSERT INTO answers (player_id, payload_json, elapsed_ms, ratio, est_exacte, delta_points, bonus_serie) VALUES (?, ?, ?, ?, ?, ?, ?)',
              d.player_id,
              JSON.stringify(payload),
              elapsedMs,
              evalRes.ratio,
              evalRes.estExacte ? 1 : 0,
              evalRes.deltaPoints,
              evalRes.bonusSerie
            );
          }
        }

        const answersRows = this.ctx.storage.sql.exec('SELECT * FROM answers').toArray();
        const answersByPlayer = new Map();
        for (const r of answersRows) {
          answersByPlayer.set(r.player_id, {
            payload: JSON.parse(r.payload_json),
            elapsedMs: Number(r.elapsed_ms),
            ratio: Number(r.ratio),
            estExacte: Number(r.est_exacte) === 1,
            deltaPoints: Number(r.delta_points),
            bonusSerie: Number(r.bonus_serie),
          });
        }

        const playersRows = this.ctx.storage.sql.exec('SELECT * FROM players WHERE kicked = 0').toArray();
        const playerResults = [];
        for (const p of playersRows) {
          const ans = answersByPlayer.get(p.id);
          let nouveauScore = Number(p.score);
          let nouvelleSerie = Number(p.streak);
          let bestStreak = Number(p.best_streak);
          let delta = 0;
          let bonusSerie = 0;

          if (aDesPoints(question)) {
            if (ans) {
              delta = ans.deltaPoints;
              bonusSerie = ans.bonusSerie;
              nouveauScore = Math.max(0, nouveauScore + delta);
              nouvelleSerie = ans.estExacte ? nouvelleSerie + 1 : 0;
              bestStreak = Math.max(bestStreak, nouvelleSerie);

              this.ctx.storage.sql.exec(
                'UPDATE players SET score = ?, streak = ?, best_streak = ?, total_latency_ms = total_latency_ms + ?, latency_count = latency_count + 1 WHERE id = ?',
                nouveauScore,
                nouvelleSerie,
                bestStreak,
                ans.elapsedMs,
                p.id
              );
            } else {
              // Pas de réponse : la série retombe à zéro et un pari quitte-ou-double coûte 500 pts.
              const betRow = this.ctx.storage.sql.exec('SELECT bet FROM bets WHERE player_id = ?', p.id).toArray();
              if (question.multiplicateur === 'pari' && betRow[0]?.bet === 'quitte_ou_double') {
                delta = -500;
                nouveauScore = Math.max(0, nouveauScore - 500);
              }
              nouvelleSerie = 0;
              this.ctx.storage.sql.exec('UPDATE players SET score = ?, streak = 0 WHERE id = ?', nouveauScore, p.id);
            }
          }

          playerResults.push({
            id: p.id,
            score: nouveauScore,
            streak: nouvelleSerie,
            delta,
            bonusSerie,
            estExacte: ans ? ans.estExacte : false,
            ratio: ans ? ans.ratio : 0,
            answered: Boolean(ans),
          });
        }

        const { leaderboard, teamLeaderboard } = this.computeLeaderboards(meta.settings, playerResults);

        // Sauvegarde du rang à mi-parcours pour calculer « Plus belle remontée ».
        const midRound = Math.max(0, Math.floor(meta.round.totalQuestions / 2) - 1);
        if (meta.round.roundIndex === midRound) {
          leaderboard.forEach((entry, idx) => {
            this.ctx.storage.sql.exec('UPDATE players SET mid_rank = ? WHERE id = ?', idx + 1, entry.id);
          });
        }

        const agregats = this.computeAgregats(question, answersRows);
        const solution = extraireSolutionPublique(question);
        this.saveMeta(meta);

        this.broadcastHosts({
          type: 'ROUND_RESULTS',
          questionId: question.id,
          typeQuestion: question.type,
          explication: question.explication,
          answeredCount: answersRows.length,
          playersCount: playersRows.length,
          aDesPoints: aDesPoints(question),
          solution,
          agregats,
          leaderboard,
          teamLeaderboard,
        });

        const rankById = new Map(leaderboard.map((e, i) => [e.id, i + 1]));
        const resultById = new Map(playerResults.map((r) => [r.id, r]));
        for (const sock of this.ctx.getWebSockets('player')) {
          const s = this.getSession(sock);
          const pr = s ? resultById.get(s.id) : null;
          if (!pr) continue;
          this.sendJson(sock, {
            type: 'PLAYER_RESULT',
            aDesPoints: aDesPoints(question),
            estExacte: pr.estExacte,
            ratio: pr.ratio,
            delta: pr.delta,
            bonusSerie: pr.bonusSerie,
            score: pr.score,
            streak: pr.streak,
            rank: rankById.get(s.id) || null,
            totalPlayers: leaderboard.length,
            answered: pr.answered,
            solution,
            explication: question.explication,
          });
        }
        break;
      }

      case 'SHOW_LEADERBOARD': {
        meta.phase = 'leaderboard';
        this.saveMeta(meta);
        const { leaderboard, teamLeaderboard } = this.computeLeaderboards(meta.settings, []);
        this.broadcastHosts({ type: 'LEADERBOARD_SHOW', leaderboard, teamLeaderboard });
        this.broadcastPlayers({ type: 'LEADERBOARD_SHOW', leaderboard, teamLeaderboard });
        break;
      }

      case 'FINISH_QUIZ': {
        meta.phase = 'podium';
        this.saveMeta(meta);
        const rows = this.ctx.storage.sql
          .exec('SELECT * FROM players WHERE kicked = 0 ORDER BY score DESC, best_streak DESC, joined_at ASC')
          .toArray();

        const leaderboard = rows.map((r, idx) => {
          const finalRank = idx + 1;
          const midRank = r.mid_rank === null ? finalRank : Number(r.mid_rank);
          const latencyCount = Number(r.latency_count || 0);
          const avgLatencyMs = latencyCount > 0 ? Math.round(Number(r.total_latency_ms) / latencyCount) : null;
          return {
            id: r.id,
            name: r.name,
            teamIndex: r.team_index === null ? null : Number(r.team_index),
            score: Number(r.score),
            bestStreak: Number(r.best_streak),
            avgLatencyMs,
            rankGain: midRank - finalRank,
          };
        });

        let reflexeEclair = null;
        for (const p of leaderboard) {
          if (p.avgLatencyMs !== null && p.score > 0 && (!reflexeEclair || p.avgLatencyMs < reflexeEclair.avgLatencyMs)) {
            reflexeEclair = { name: p.name, avgLatencyMs: p.avgLatencyMs };
          }
        }

        let serieImperiale = null;
        for (const p of leaderboard) {
          if (p.bestStreak >= 2 && (!serieImperiale || p.bestStreak > serieImperiale.bestStreak)) {
            serieImperiale = { name: p.name, bestStreak: p.bestStreak };
          }
        }

        let plusBelleRemontee = null;
        for (const p of leaderboard) {
          if (p.rankGain > 0 && (!plusBelleRemontee || p.rankGain > plusBelleRemontee.gain)) {
            plusBelleRemontee = { name: p.name, gain: p.rankGain };
          }
        }

        const { teamLeaderboard } = this.computeLeaderboards(meta.settings, []);
        const summary = {
          type: 'FINAL_PODIUM',
          leaderboard,
          teamLeaderboard,
          mentions: { reflexeEclair, serieImperiale, plusBelleRemontee },
        };

        this.broadcastHosts(summary);
        this.broadcastPlayers(summary);
        break;
      }
    }
  }

  async handlePlayerMessage(ws, session, msg) {
    const meta = this.getMeta();
    if (!meta || !msg || typeof msg !== 'object') return;

    if (msg.type === 'PLACE_BET' && meta.phase === 'betting') {
      const bet = msg.bet === 'quitte_ou_double' ? 'quitte_ou_double' : 'prudent';
      this.ctx.storage.sql.exec('INSERT OR REPLACE INTO bets (player_id, bet) VALUES (?, ?)', session.id, bet);
      this.sendJson(ws, { type: 'BET_ACK', bet });
      return;
    }

    if (msg.type === 'DRAFT_ANSWER') {
      if (meta.phase !== 'question' || !meta.round || meta.round.locked) return;
      if (meta.round.question?.type !== 'curseur') return;
      const existingAnswer = this.ctx.storage.sql
        .exec('SELECT 1 FROM answers WHERE player_id = ?', session.id)
        .toArray();
      if (existingAnswer.length > 0) return;
      this.ctx.storage.sql.exec(
        'INSERT OR REPLACE INTO drafts (player_id, payload_json, updated_at) VALUES (?, ?, ?)',
        session.id,
        JSON.stringify(msg.payload ?? {}),
        Date.now()
      );
      return;
    }

    if (msg.type !== 'SUBMIT_ANSWER') return;
    if (meta.phase !== 'question' || !meta.round || meta.round.locked) return;

    const existing = this.ctx.storage.sql
      .exec('SELECT 1 FROM answers WHERE player_id = ?', session.id)
      .toArray();
    if (existing.length > 0) return;

    const question = meta.round.question;
    const playerRow = this.ctx.storage.sql.exec('SELECT streak FROM players WHERE id = ?', session.id).one();
    const betRows = this.ctx.storage.sql.exec('SELECT bet FROM bets WHERE player_id = ?', session.id).toArray();
    const elapsedMs = Math.max(0, Date.now() - Number(meta.round.openedAt || Date.now()));

    const evalRes = evaluerReponse(question, msg.payload, {
      elapsedMs,
      streakActuelle: Number(playerRow.streak || 0),
      activerBonusSerie: meta.settings.activerBonusSerie !== false,
      pari: betRows[0]?.bet || 'prudent',
      clueStep: Number(meta.round.clueStep || 0),
    });

    this.ctx.storage.sql.exec(
      'INSERT INTO answers (player_id, payload_json, elapsed_ms, ratio, est_exacte, delta_points, bonus_serie) VALUES (?, ?, ?, ?, ?, ?, ?)',
      session.id,
      JSON.stringify(msg.payload ?? {}),
      elapsedMs,
      evalRes.ratio,
      evalRes.estExacte ? 1 : 0,
      evalRes.deltaPoints,
      evalRes.bonusSerie
    );

    this.sendJson(ws, { type: 'ANSWER_ACK', elapsedMs });

    if (question.type === 'nuage_mots') {
      this.broadcastHosts({ type: 'WORD_CLOUD_UPDATE', mots: this.computeWordCloud() });
    } else if (question.type === 'sondage' && question.afficherResultatsTempsReel !== false) {
      const counts = new Array(question.choix.length).fill(0);
      for (const r of this.ctx.storage.sql.exec('SELECT payload_json FROM answers').toArray()) {
        const idx = Number(JSON.parse(r.payload_json).index);
        if (idx >= 0 && idx < counts.length) counts[idx] += 1;
      }
      this.broadcastHosts({ type: 'POLL_LIVE', distribution: counts });
    }

    this.scheduleProgressBroadcast(meta.round.roundIndex);
  }

  scheduleProgressBroadcast(roundIndex) {
    const answeredCount = this.getAnsweredCount();
    const totalPlayers = Number(
      this.ctx.storage.sql.exec('SELECT COUNT(*) AS c FROM players WHERE kicked = 0').one().c || 0
    );

    const now = Date.now();
    if (now - this.lastProgressBroadcastAt >= 80 || answeredCount >= totalPlayers) {
      this.lastProgressBroadcastAt = now;
      this.broadcastHosts({
        type: 'ROUND_PROGRESS',
        answeredCount,
        playersCount: totalPlayers,
      });
      return;
    }

    if (!this.progressTimerPending) {
      this.progressTimerPending = true;
      setTimeout(() => {
        this.progressTimerPending = false;
        const currentMeta = this.getMeta();
        if (!currentMeta || currentMeta.phase !== 'question' || currentMeta.round?.roundIndex !== roundIndex) {
          return;
        }
        const count = this.getAnsweredCount();
        const total = Number(
          this.ctx.storage.sql.exec('SELECT COUNT(*) AS c FROM players WHERE kicked = 0').one().c || 0
        );
        this.lastProgressBroadcastAt = Date.now();
        this.broadcastHosts({
          type: 'ROUND_PROGRESS',
          answeredCount: count,
          playersCount: total,
        });
      }, 90);
    }
  }

  computeWordCloud() {
    const hidden = new Set(
      this.ctx.storage.sql.exec('SELECT mot_norm FROM hidden_words').toArray().map((r) => r.mot_norm)
    );
    const freq = new Map();
    const display = new Map();

    for (const r of this.ctx.storage.sql.exec('SELECT payload_json FROM answers').toArray()) {
      const payload = JSON.parse(r.payload_json);
      const mots = Array.isArray(payload.mots) ? payload.mots : nettoyerMotsNuage(payload.texte, 3);
      for (const brut of mots) {
        const clean = String(brut || '').trim().slice(0, 32);
        const norm = normaliserTexte(clean, { ignorerAccents: false, ignorerCasse: true });
        if (!norm || hidden.has(norm)) continue;
        freq.set(norm, (freq.get(norm) || 0) + 1);
        if (!display.has(norm)) display.set(norm, clean);
      }
    }

    return Array.from(freq.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 60)
      .map(([norm, count]) => ({ mot: display.get(norm) || norm, count }));
  }

  computeAgregats(question, answersRows) {
    const payloads = answersRows.map((r) => ({
      payload: JSON.parse(r.payload_json),
      ratio: Number(r.ratio),
      estExacte: Number(r.est_exacte) === 1,
    }));

    const tauxReussitePct =
      payloads.length > 0
        ? Math.round((payloads.filter((p) => p.estExacte).length / payloads.length) * 100)
        : 0;

    if (
      question.type === 'qcm_unique' ||
      question.type === 'qcm_multiple' ||
      question.type === 'sondage' ||
      ((question.type === 'revelation_progressive' || question.type === 'audio_ecoute') && question.modeReponse === 'qcm')
    ) {
      const n = (question.choix || []).length;
      const distribution = new Array(n).fill(0);
      for (const item of payloads) {
        if (Array.isArray(item.payload.indices)) {
          for (const idx of item.payload.indices) {
            const k = Number(idx);
            if (k >= 0 && k < n) distribution[k] += 1;
          }
        } else {
          const k = Number(item.payload.index);
          if (k >= 0 && k < n) distribution[k] += 1;
        }
      }
      return { distribution, tauxReussitePct };
    }

    if (question.type === 'vrai_faux') {
      let vrai = 0;
      let faux = 0;
      for (const item of payloads) {
        if (item.payload.valeur) vrai += 1;
        else faux += 1;
      }
      return { vraiFauxCounts: { vrai, faux }, tauxReussitePct };
    }

    if (question.type === 'chasse_faute') {
      const distribution = new Array(question.segments.length).fill(0);
      for (const item of payloads) {
        const k = Number(item.payload.indexSegment);
        if (k >= 0 && k < distribution.length) distribution[k] += 1;
      }
      return { distribution, tauxReussitePct };
    }

    if (question.type === 'epingle_image') {
      const epinglePoints = payloads
        .map((item) => ({
          x: Number(item.payload.x),
          y: Number(item.payload.y),
          ok: item.ratio > 0,
        }))
        .filter((pt) => Number.isFinite(pt.x) && Number.isFinite(pt.y));
      return { epinglePoints, tauxReussitePct };
    }

    if (question.type === 'curseur') {
      const vals = payloads
        .map((item) => Number(item.payload.valeur))
        .filter((v) => Number.isFinite(v))
        .sort((a, b) => a - b);
      const moyenne = vals.length ? Number((vals.reduce((s, v) => s + v, 0) / vals.length).toFixed(1)) : null;
      const mediane = vals.length ? vals[Math.floor(vals.length / 2)] : null;
      return { curseurValeurs: vals, curseurMoyenne: moyenne, curseurMediane: mediane, tauxReussitePct };
    }

    if (question.type === 'nuage_mots') {
      return { nuageMots: this.computeWordCloud(), tauxReussitePct: 100 };
    }

    if (
      question.type === 'texte_court' ||
      question.type === 'lettres_melangees' ||
      ((question.type === 'revelation_progressive' || question.type === 'audio_ecoute') && question.modeReponse === 'texte')
    ) {
      const counts = new Map();
      for (const item of payloads) {
        const txt = Array.isArray(item.payload.jetons)
          ? item.payload.jetons.join('')
          : String(item.payload.texte ?? '').trim();
        if (!txt) continue;
        const prev = counts.get(txt) || { texte: txt, count: 0, ok: item.estExacte };
        prev.count += 1;
        prev.ok = prev.ok || item.estExacte;
        counts.set(txt, prev);
      }
      const reponsesTexteFrequentes = Array.from(counts.values())
        .sort((a, b) => b.count - a.count)
        .slice(0, 8);
      return { reponsesTexteFrequentes, tauxReussitePct };
    }

    return { tauxReussitePct };
  }

  computeLeaderboards(settings, playerResults) {
    const deltaById = new Map(playerResults.map((r) => [r.id, r.delta]));
    const rows = this.ctx.storage.sql
      .exec('SELECT id, name, team_index, score, streak FROM players WHERE kicked = 0 ORDER BY score DESC, streak DESC, joined_at ASC')
      .toArray();

    const leaderboard = rows.map((r) => ({
      id: r.id,
      name: r.name,
      teamIndex: r.team_index === null ? null : Number(r.team_index),
      score: Number(r.score),
      streak: Number(r.streak),
      delta: deltaById.get(r.id) || 0,
    }));

    let teamLeaderboard = [];
    if (settings.modeEquipes) {
      const nb = Math.max(2, settings.nombreEquipes || 4);
      const buckets = Array.from({ length: nb }, (_, i) => ({
        teamIndex: i,
        name: settings.nomsEquipes?.[i] || `Équipe ${i + 1}`,
        scoreTotal: 0,
        membersCount: 0,
        scoreMoyen: 0,
      }));
      for (const p of leaderboard) {
        if (p.teamIndex !== null && p.teamIndex >= 0 && p.teamIndex < nb) {
          buckets[p.teamIndex].scoreTotal += p.score;
          buckets[p.teamIndex].membersCount += 1;
        }
      }
      for (const b of buckets) {
        b.scoreMoyen = b.membersCount > 0 ? Math.round(b.scoreTotal / b.membersCount) : 0;
      }
      teamLeaderboard = buckets.sort((a, b) => b.scoreMoyen - a.scoreMoyen || b.scoreTotal - a.scoreTotal);
    }

    return { leaderboard, teamLeaderboard };
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === '/robots.txt') {
      return new Response('User-agent: *\nDisallow: /\n', {
        status: 200,
        headers: {
          'Content-Type': 'text/plain; charset=utf-8',
          ...ROBOTS_HEADER,
        },
      });
    }

    const check = verifierOrigine(request, env);

    if (url.pathname === '/health') {
      return jsonResponse({ ok: true, service: 'lequizduprof' }, 200, check.cors);
    }

    if (request.method === 'OPTIONS') {
      if (!check.ok) {
        return jsonResponse({ error: 'Origine non autorisée.' }, 403, check.cors);
      }
      return new Response(null, { status: 204, headers: check.cors });
    }

    if (url.pathname === '/api/create-room' && request.method === 'POST') {
      if (!check.ok) {
        return jsonResponse({ error: 'Origine non autorisée.' }, 403, check.cors);
      }
      let body;
      try {
        body = await request.json();
      } catch {
        return jsonResponse({ error: 'Requête JSON invalide.' }, 400, check.cors);
      }

      const expectedCode = String(env.TEACHER_CODE || '').trim();
      if (!expectedCode) {
        return jsonResponse({ error: 'Code enseignant non configuré côté serveur.' }, 503, check.cors);
      }
      if (String(body.teacherCode || '').trim() !== expectedCode) {
        return jsonResponse({ error: 'Code enseignant incorrect.' }, 403, check.cors);
      }

      // Cherche un code PIN à 6 chiffres libre (jusqu'à 8 essais).
      let pin = '';
      for (let i = 0; i < 8; i += 1) {
        const candidate = String(Math.floor(100000 + Math.random() * 900000));
        const stub = env.QUIZ_ROOM.get(env.QUIZ_ROOM.idFromName(candidate));
        const res = await stub.fetch('https://room/internal/exists');
        const info = await res.json();
        if (!info.exists || info.phase === 'podium') {
          pin = candidate;
          break;
        }
      }
      if (!pin) {
        pin = String(Math.floor(100000 + Math.random() * 900000));
      }

      const hostSecret = crypto.randomUUID();
      const stub = env.QUIZ_ROOM.get(env.QUIZ_ROOM.idFromName(pin));
      await stub.fetch('https://room/internal/init', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin, hostSecret }),
      });

      return jsonResponse({ pin, hostSecret }, 200, check.cors);
    }

    if (url.pathname === '/ws') {
      if (!check.ok) {
        return jsonResponse({ error: 'Origine non autorisée.' }, 403, check.cors);
      }
      const pin = (url.searchParams.get('room') || '').trim();
      if (!PIN_RE.test(pin)) {
        return new Response('Code PIN invalide (6 chiffres attendus).', { status: 400, headers: check.cors });
      }
      const stub = env.QUIZ_ROOM.get(env.QUIZ_ROOM.idFromName(pin));
      return stub.fetch(request);
    }

    return new Response('Route introuvable.', { status: 404, headers: check.cors });
  },
};
