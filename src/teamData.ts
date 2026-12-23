/**
 * Baut aus dem battv.de-Snapshot (src/data/leagues.json) je DJK-Mannschaft
 * genau die Datenstrukturen, die das Dashboard erwartet:
 * Tabelle (inkl. Heim/Auswärts-Split, Form, Rangverlauf), Spiellog und Termine.
 *
 * Der Snapshot wird mit `npm run fetch:data` aktualisiert – die App selbst
 * arbeitet weiterhin vollständig offline.
 */
import raw from './data/leagues.json';
import { PUBLIC_SOURCES, TEAM_CONTACTS, CLUB } from './data';

type RawStanding = {
  rank: number;
  team: string;
  played: number;
  won: number;
  draw: number;
  lost: number;
  matchesFor: number | null;
  matchesAgainst: number | null;
  diff: number | null;
  ptsPlus: number;
  ptsMinus: number;
};

type RawGame = {
  id: string;
  no: string;
  date: string | null;
  dateShort: string;
  weekday: string;
  time: string;
  home: string;
  guest: string;
  matchesHome: number | null;
  matchesGuest: number | null;
  live: boolean;
  venue: string;
  reportId: string;
  note?: string;
};

export type RawPlayer = {
  rank: string;
  name: string;
  team: string;
  wins: number;
  losses: number;
  balance: number;
};

type RawLeague = {
  id: string;
  name: string | null;
  shortName: string | null;
  district: string | null;
  round: string | null;
  updated: string | null;
  partial?: boolean;
  standings: RawStanding[];
  games: RawGame[];
  players?: RawPlayer[];
  error?: string;
};

type RawTeam = {
  key: string;
  name: string;
  gameName: string;
  gender: string;
  ageGroup: string;
  leagueId: string;
  leagueName: string | null;
  district: string | null;
  rank: number | null;
  ptsPlus: number | null;
  ptsMinus: number | null;
  hasTable: boolean;
};

type Snapshot = {
  source: string;
  fetchedAt: string;
  season: string;
  teams: RawTeam[];
  leagues: Record<string, RawLeague>;
};

const snapshot = raw as unknown as Snapshot;

export const SNAPSHOT_INFO = {
  source: snapshot.source,
  fetchedAt: snapshot.fetchedAt,
  season: snapshot.season ?? '2026/27',
};

export const TEAM_LIST = snapshot.teams;

/** Auswahllisten-Beschriftung: Erwachsene nach Teamname, Jugend nach Klasse. */
export const TEAM_OPTIONS = TEAM_LIST.map((t) => ({
  key: t.key,
  label: t.ageGroup === 'U15' ? `${t.name} (U15)` : t.name,
}));

export const DEFAULT_TEAM_KEY = TEAM_LIST.some((t) => t.key === 'j15b') ? 'j15b' : TEAM_LIST[0]?.key ?? 'j15b';

export type StandingRow = {
  rank: number;
  team: string;
  played: number;
  wins: number;
  draws: number;
  losses: number;
  matchesFor: number | null;
  matchesAgainst: number | null;
  diff: number | null;
  ptsPlus: number;
  ptsMinus: number;
  home: { played: number; wins: number; draws: number; losses: number; mf: number | null; ma: number | null; ptsPlus: number; ptsMinus: number };
  away: { played: number; wins: number; draws: number; losses: number; mf: number | null; ma: number | null; ptsPlus: number; ptsMinus: number };
  form: string[];
  rankHistory: number[];
  isDjk: boolean;
};

export type GameLogEntry = {
  matchDay: number;
  shortLabel: string;
  date: string;
  isoDate: string;
  opponent: string;
  opponentRankAtMatch: number;
  djRankAfter: number;
  isHome: boolean;
  venue: string;
  mf: number;
  ma: number;
  result: 'S' | 'U' | 'N';
  note?: string;
};

export type MatchCard = {
  id: string;
  dateStr: string;
  timeStr: string;
  isoDate: string | null;
  homeTeam: string;
  awayTeam: string;
  isHome: boolean;
  venue: string;
  mapsQuery: string;
  status: 'upcoming' | 'completed';
  highlight: boolean;
  note?: string;
  score?: string;
  resultType?: 'win' | 'loss' | 'draw';
  report?: string;
  reportUrl?: string;
};

export type GameCloudPoint = {
  mf: number;
  ma: number;
  count: number;
  results: Array<'S' | 'U' | 'N'>;
  opponents: string[];
  lastDate: string;
};

/** Gruppiert den Spiellog zu Wolken-Punkten: eine Koordinate (mf:ma) mit Anzahl. */
export function aggregateGameCloud(gameLog: GameLogEntry[]): GameCloudPoint[] {
  const map = new Map<string, GameCloudPoint>();
  for (const g of gameLog) {
    const key = `${g.mf}:${g.ma}`;
    const p = map.get(key) ?? { mf: g.mf, ma: g.ma, count: 0, results: [], opponents: [], lastDate: g.date };
    p.count += 1;
    p.results.push(g.result);
    if (!p.opponents.includes(g.opponent)) p.opponents.push(g.opponent);
    if (g.date > p.lastDate) p.lastDate = g.date;
    map.set(key, p);
  }
  return [...map.values()].sort((a, b) => b.count - a.count || b.mf - a.mf || a.ma - b.ma);
}

export type H2HInfo = {
  opponent: string;
  isHome: boolean;
  dateStr: string;
  timeStr: string;
  venue: string;
  played: number;
  wins: number;
  draws: number;
  losses: number;
  mf: number;
  ma: number;
  lastMeeting: { date: string; score: string; result: 'S' | 'U' | 'N' } | null;
  prediction: { winProb: number; predictedOwn: number; predictedOpponent: number; note: string };
};

export type TeamProfile = {
  key: string;
  shortName: string;
  leagueId: string;
  info: {
    name: string;
    category: string;
    club: string;
    ageGroup: string;
    league: string;
    season: string;
    federation: string;
    contact: string;
  };
  hasTable: boolean;
  partialTable: boolean;
  standings: StandingRow[];
  gameLog: GameLogEntry[];
  matches: MatchCard[];
  players: RawPlayer[];
  h2h: H2HInfo | null;
  updated: string | null;
  source: string;
};

const CLUB_NAME = CLUB.name;
const FEDERATION = 'Badischer Tischtennis-Verband (BaTTV) – battv.de';
const WEEKDAYS_DE = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];

/**
 * Der Verband (battv.de) meldet noch nicht gespielte Begegnungen ohne Ergebnis.
 * Gespielt ist eine Begegnung daher nur mit vorhandenem Ergebnis.
 */
const SNAPSHOT_DAY = (snapshot.fetchedAt ?? new Date().toISOString()).slice(0, 10);

const isPlayed = (g: RawGame) =>
  g.matchesHome !== null &&
  g.matchesGuest !== null &&
  !!g.date &&
  g.date <= SNAPSHOT_DAY;

const outcome = (own: number, other: number): 'S' | 'U' | 'N' => (own > other ? 'S' : own === other ? 'U' : 'N');

/** Tabellenstand, gerechnet aus den Spielen bis einschließlich `untilDate`. */
function tableAsOf(league: RawLeague, untilDate: string | null, inclusive: boolean) {
  const bucket = new Map<string, { team: string; played: number; won: number; draw: number; lost: number; mf: number; ma: number }>();
  for (const g of league.games) {
    if (!isPlayed(g) || !g.date) continue;
    if (untilDate) {
      if (inclusive ? g.date > untilDate : g.date >= untilDate) continue;
    }
    for (const [name, mf, ma] of [
      [g.home, g.matchesHome as number, g.matchesGuest as number],
      [g.guest, g.matchesGuest as number, g.matchesHome as number],
    ] as Array<[string, number, number]>) {
      const entry = bucket.get(name) ?? { team: name, played: 0, won: 0, draw: 0, lost: 0, mf: 0, ma: 0 };
      entry.played += 1;
      entry.mf += mf;
      entry.ma += ma;
      if (mf > ma) entry.won += 1;
      else if (mf === ma) entry.draw += 1;
      else entry.lost += 1;
      bucket.set(name, entry);
    }
  }
  return [...bucket.values()]
    .map((e) => ({ ...e, diff: e.mf - e.ma, ptsPlus: e.won * 2 + e.draw }))
    .sort((a, b) => b.ptsPlus - a.ptsPlus || b.diff - a.diff || b.mf - a.mf);
}

function rankOf(rows: Array<{ team: string }>, name: string) {
  const idx = rows.findIndex((r) => r.team === name);
  return idx >= 0 ? idx + 1 : 0;
}

function formatDate(iso: string | null, weekday: string) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-');
  const day = weekday || WEEKDAYS_DE[new Date(`${iso}T12:00:00`).getDay()] || '';
  return `${day}, ${d}.${m}.${y}`;
}

function isoDateTime(iso: string | null, time: string) {
  if (!iso || !time) return null;
  // Saison läuft über die Zeitumstellung: grobe Zeitzonenwahl nach Monat.
  const month = Number(iso.slice(5, 7));
  const offset = month >= 4 && month <= 10 ? '+02:00' : '+01:00';
  return `${iso}T${time.padStart(5, '0')}:00${offset}`;
}

function mapsQuery(venue: string) {
  return venue.replace(/[\s,]+/g, '+');
}

function categoryFromLeague(leagueName: string | null, team: RawTeam) {
  const name = (leagueName ?? '').toLowerCase();
  if (name.startsWith('damen')) return team.name; // Damen 1 / Damen 2
  if (team.ageGroup === 'U15') return 'Jugend 15 (U15)';
  return team.name; // Herren 1 … Herren 6
}

function buildProfile(team: RawTeam): TeamProfile {
  const league = snapshot.leagues[team.leagueId] ?? {
    id: team.leagueId,
    name: team.leagueName,
    shortName: null,
    district: team.district,
    round: null,
    updated: null,
    standings: [],
    games: [],
  };
  const ownSide = team.gameName;
  const ownFull = league.standings.find((r) => r.team === ownSide)?.team ?? ownSide;

  // Eigene Spiele chronologisch
  const ownGames = league.games
    .filter((g) => g.home === ownSide || g.guest === ownSide)
    .slice()
    .sort((a, b) => (a.date ?? '').localeCompare(b.date ?? '') || a.time.localeCompare(b.time));

  const gameLog: GameLogEntry[] = ownGames
    .filter((g) => isPlayed(g))
    .map((g, idx) => {
      const side = g.home === ownSide ? 'home' : 'guest';
      const mf = (side === 'home' ? g.matchesHome : g.matchesGuest) as number;
      const ma = (side === 'home' ? g.matchesGuest : g.matchesHome) as number;
      const before = g.date ? tableAsOf(league, g.date, false) : [];
      const after = g.date ? tableAsOf(league, g.date, true) : [];
      const opponentSide = side === 'home' ? g.guest : g.home;
      return {
        matchDay: idx + 1,
        shortLabel: `ST ${idx + 1}`,
        date: formatDate(g.date, g.weekday),
        isoDate: g.date ?? '',
        opponent: opponentSide,
        opponentRankAtMatch: rankOf(before, opponentSide) || 1,
        djRankAfter: rankOf(after, ownSide) || 0,
        isHome: side === 'home',
        venue: g.venue,
        mf,
        ma,
        result: outcome(mf, ma),
        note: g.note,
      };
    });

  // Rangverlauf aller Teams nach jedem Spieltag der aktiven Mannschaft
  const rankHistoryByTeam = new Map<string, number[]>(
    (league.standings.length ? league.standings : []).map((row) => [row.team, [] as number[]])
  );
  for (const g of gameLog) {
    if (!g.isoDate) {
      for (const list of rankHistoryByTeam.values()) list.push(0);
      continue;
    }
    const table = tableAsOf(league, g.isoDate, true);
    const rankByTeam = new Map<string, number>();
    table.forEach((row, idx) => rankByTeam.set(row.team, idx + 1));
    const teamCount = league.standings.length || 10;
    for (const [teamName, list] of rankHistoryByTeam) {
      const previous = list.length ? list[list.length - 1] : teamCount;
      list.push(rankByTeam.get(teamName) ?? previous);
    }
  }

  // Tabelle inkl. Heim/Auswärts-Split (offizielle Verbandszeile + aus Spielen gerechnete Splits).
  let lastRank = 0;
  const standings: StandingRow[] = (league.standings.length ? league.standings : []).map((row, idx) => {
    lastRank = row.rank || lastRank || idx + 1;
    const own = league.games.filter((g) => isPlayed(g) && (g.home === row.team || g.guest === row.team));
    const split = (isHome: boolean) => {
      const games = own.filter((g) => (g.home === row.team) === isHome);
      let wins = 0;
      let draws = 0;
      let losses = 0;
      let mf = 0;
      let ma = 0;
      for (const g of games) {
        const side = g.home === row.team ? 'home' : 'guest';
        const ownM = (side === 'home' ? g.matchesHome : g.matchesGuest) as number;
        const otherM = (side === 'home' ? g.matchesGuest : g.matchesHome) as number;
        mf += ownM;
        ma += otherM;
        if (ownM > otherM) wins += 1;
        else if (ownM === otherM) draws += 1;
        else losses += 1;
      }
      return { played: games.length, wins, draws, losses, mf, ma, ptsPlus: wins * 2 + draws, ptsMinus: losses * 2 + draws };
    };
    const form = own
      .slice()
      .sort((a, b) => (a.date ?? '').localeCompare(b.date ?? '') || a.time.localeCompare(b.time))
      .slice(-5)
      .map((g) => {
        const side = g.home === row.team ? 'home' : 'guest';
        return outcome(
          (side === 'home' ? g.matchesHome : g.matchesGuest) as number,
          (side === 'home' ? g.matchesGuest : g.matchesHome) as number
        );
      });

    return {
      rank: lastRank,
      team: row.team,
      played: row.played,
      wins: row.won,
      draws: row.draw,
      losses: row.lost,
      matchesFor: row.matchesFor,
      matchesAgainst: row.matchesAgainst,
      diff: row.diff,
      ptsPlus: row.ptsPlus,
      ptsMinus: row.ptsMinus,
      home: split(true),
      away: split(false),
      form,
      rankHistory: rankHistoryByTeam.get(row.team) ?? [],
      isDjk: row.team === ownFull,
    };
  });

  // Termine & Ergebnisse als Karten
  const upcoming: MatchCard[] = ownGames
    .filter((g) => !isPlayed(g))
    .map((g) => {
      const isHome = g.home === ownSide;
      return {
        id: `next-${g.id}`,
        dateStr: formatDate(g.date, g.weekday),
        timeStr: g.time ? `${g.time} Uhr` : 'Termin offen',
        isoDate: isoDateTime(g.date, g.time),
        homeTeam: isHome ? ownFull : g.home,
        awayTeam: isHome ? g.guest : ownFull,
        isHome,
        venue: g.venue,
        mapsQuery: mapsQuery(g.venue),
        status: 'upcoming' as const,
        highlight: false,
        note: `${league.shortName ?? ''}${league.shortName ? ' · ' : ''}${g.weekday} ${g.dateShort}, ${g.time} Uhr`.trim(),
      };
    })
    .sort((a, b) => (a.isoDate ?? '').localeCompare(b.isoDate ?? ''));
  if (upcoming.length) upcoming[0].highlight = true;

  const completed: MatchCard[] = ownGames
    .filter((g) => isPlayed(g))
    .map((g) => {
      const isHome = g.home === ownSide;
      const own = (isHome ? g.matchesHome : g.matchesGuest) as number;
      const other = (isHome ? g.matchesGuest : g.matchesHome) as number;
      return {
        id: `past-${g.id}`,
        dateStr: formatDate(g.date, g.weekday),
        timeStr: `${g.time} Uhr`,
        isoDate: isoDateTime(g.date, g.time),
        homeTeam: isHome ? ownFull : g.home,
        awayTeam: isHome ? g.guest : ownFull,
        isHome,
        venue: g.venue,
        mapsQuery: mapsQuery(g.venue),
        status: 'completed' as const,
        highlight: false,
        score: `${g.matchesHome}:${g.matchesGuest}`,
        resultType: own > other ? ('win' as const) : own === other ? ('draw' as const) : ('loss' as const),
        report: `${outcome(own, other) === 'S' ? 'Sieg' : outcome(own, other) === 'U' ? 'Remis' : 'Niederlage'} ${own}:${other} ${isHome ? 'zu Hause' : 'auswärts'} gegen ${isHome ? g.guest : g.home} (${g.weekday}, ${g.dateShort})${g.note ? ` – ${g.note}` : ''}.`,
      };
    })
    .sort((a, b) => (b.isoDate ?? '').localeCompare(a.isoDate ?? ''));

  // Head-to-Head gegen den nächsten Gegner inkl. Prognose
  const nextUp = upcoming[0] ?? null;
  let h2h: H2HInfo | null = null;
  if (nextUp) {
    const opponent = nextUp.isHome ? nextUp.awayTeam : nextUp.homeTeam;
    const ownRow = standings.find((s) => s.isDjk);
    const oppRow = standings.find((s) => s.team === opponent);
    const vs = gameLog.filter((g) => g.opponent === opponent);
    const wins = vs.filter((g) => g.result === 'S').length;
    const draws = vs.filter((g) => g.result === 'U').length;
    const losses = vs.filter((g) => g.result === 'N').length;
    const mf = vs.reduce((a, g) => a + g.mf, 0);
    const ma = vs.reduce((a, g) => a + g.ma, 0);
    const last = vs[vs.length - 1] ?? null;
    const ownPpg = ownRow && ownRow.played ? ownRow.ptsPlus / ownRow.played : 1;
    const oppPpg = oppRow && oppRow.played ? oppRow.ptsPlus / oppRow.played : 1;
    const formPts = (ownRow?.form ?? []).reduce((a, r) => a + pointsOfResult(r), 0);
    const formAdj = ownRow?.form?.length ? formPts / (ownRow.form.length * 2) - 0.5 : 0;
    const homeBonus = nextUp.isHome ? 0.2 : -0.2;
    const z = (ownPpg - oppPpg) * 0.8 + homeBonus + formAdj;
    const winProb = Math.min(0.95, Math.max(0.05, 1 / (1 + Math.exp(-z))));
    const predictedOwn = Math.max(0, Math.min(10, Math.round(10 * winProb)));
    h2h = {
      opponent,
      isHome: nextUp.isHome,
      dateStr: nextUp.dateStr,
      timeStr: nextUp.timeStr,
      venue: nextUp.venue,
      played: vs.length,
      wins,
      draws,
      losses,
      mf,
      ma,
      lastMeeting: last ? { date: last.date, score: `${last.mf}:${last.ma}`, result: last.result } : null,
      prediction: {
        winProb,
        predictedOwn,
        predictedOpponent: 10 - predictedOwn,
        note: 'Heuristik aus Punkteschnitt, Form (letzte 5) und Heimvorteil',
      },
    };
  }

  return {
    key: team.key,
    shortName: team.name,
    leagueId: team.leagueId,
    info: {
      name: ownFull,
      category: categoryFromLeague(league.name, team),
      club: CLUB_NAME,
      ageGroup: team.ageGroup === 'U15' ? 'Jugend 15' : 'Erwachsene',
      league: `${league.district ?? 'Bezirk Rhein-Neckar'} – ${league.name ?? team.leagueName ?? 'Liga'}`,
      season: `Saison ${SNAPSHOT_INFO.season}`,
      federation: FEDERATION,
      contact: TEAM_CONTACTS.find((c) => c.key === team.key)?.contact ?? '',
    },
    hasTable: standings.length > 0,
    partialTable: Boolean(league.partial),
    standings,
    gameLog,
    matches: [...upcoming, ...completed],
    players: (league.players ?? []).filter((p) => p.team === ownSide || p.team.startsWith('DJK Käfertal')),
    h2h,
    updated: league.updated,
    source: snapshot.source,
  };
}

const cache = new Map<string, TeamProfile>();

export function buildTeamProfile(key: string): TeamProfile {
  const cached = cache.get(key);
  if (cached) return cached;
  const team = TEAM_LIST.find((t) => t.key === key) ?? TEAM_LIST[0];
  const profile = buildProfile(team);
  cache.set(key, profile);
  return profile;
}

export function teamLabel(key: string) {
  const team = TEAM_LIST.find((t) => t.key === key);
  if (!team) return key;
  return team.name;
}

export function formatFetchedAt(iso: string) {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}, ${pad(d.getHours())}:${pad(d.getMinutes())} Uhr`;
}

// ---------------------------------------------------------------- Textausgaben

const de = (value: number, digits = 1) => value.toFixed(digits).replace('.', ',');

const pointsOfResult = (result: string) => (result === 'S' ? 2 : result === 'U' ? 1 : 0);

const resultWord = (result: string) => (result === 'S' ? 'Sieg' : result === 'U' ? 'Remis' : 'Niederlage');

/** Kurzer Statusbericht für das Status-Panel der aktiven Mannschaft. */
export function teamStatusReport(profile: TeamProfile): string {
  const dj = profile.standings.find((s) => s.isDjk);
  const last = profile.gameLog[profile.gameLog.length - 1];
  const next = profile.matches.find((m) => m.status === 'upcoming');
  const today = new Date().toLocaleDateString('de-DE', { day: '2-digit', month: 'long', year: 'numeric' });

  if (!profile.hasTable) {
    return `**${profile.info.name} · ${profile.info.category} (Stand: ${today})**\nFür diese Mannschaft führt der Verband keine Tabelle.\n\n${next ? `• **Nächster Termin:** ${next.dateStr}, ${next.timeStr} – ${next.homeTeam} vs. ${next.awayTeam}\n${next.venue}` : '• Aktuell ist kein Termin hinterlegt.'}\n\nDie Daten stammen aus dem battv.de-Snapshot vom ${formatFetchedAt(SNAPSHOT_INFO.fetchedAt)}.`;
  }

  const form = dj?.form ?? [];
  const own = profile.standings.find((s) => s.isDjk);
  const games = own ? `${own.wins} Siege, ${own.draws} Remis, ${own.losses} Niederlagen` : '';
  return `**Liga-Status (Stand: ${today}, ${profile.info.season}):**\nDie **${profile.info.name}** (${profile.info.category}) steht in der **${profile.info.league}** nach ${dj?.played ?? 0} Begegnungen auf **Platz ${dj?.rank ?? '–'}** mit **${dj?.ptsPlus ?? 0}:${dj?.ptsMinus ?? 0} Punkten** (${games}).

${last ? `• **Letztes Ergebnis (${last.shortLabel}):** ${resultWord(last.result)} ${last.mf}:${last.ma} ${last.isHome ? 'gegen' : 'bei'} ${last.opponent} (${last.date}).` : '• Noch keine Begegnung absolviert.'}
• **Form der letzten 5 Spiele:** ${form.length ? form.join(' – ') : '–'} (${form.reduce((acc, r) => acc + pointsOfResult(r), 0)} von ${form.length * 2} möglichen Punkten).
• **Nächster Termin:** ${next ? `${next.dateStr}, ${next.timeStr} – ${next.homeTeam} vs. ${next.awayTeam} (${next.venue})` : 'kein Termin hinterlegt'}

Alle Werte stammen aus dem battv.de-Snapshot vom ${formatFetchedAt(SNAPSHOT_INFO.fetchedAt)} – ohne externe Dienste, ohne API-Schlüssel.`;
}

export type TeamAnswer = { text: string; sources: Array<{ title: string; uri: string }> };

const teamSources = () =>
  PUBLIC_SOURCES.map((s) => ({ title: s.title, uri: s.url })).concat([
    { title: 'battv.de – Sport: Ligen, Spielpläne, Tabellen 2026/27', uri: 'https://www.battv.de/sport' },
  ]);

/** Regelbasierte Antworten je Mannschaft aus den lokalen Snapshot-Daten. */
export function buildTeamAnswer(profile: TeamProfile, question: string): TeamAnswer {
  const q = question.toLowerCase();
  const sources = teamSources();
  const dj = profile.standings.find((s) => s.isDjk);
  const next = profile.matches.find((m) => m.status === 'upcoming');
  const last = profile.gameLog[profile.gameLog.length - 1];

  if (/hallo|^hi|moin|servus|hilfe/.test(q)) {
    return {
      text: `Hallo! Ich beantworte Fragen zur **${profile.info.name}** (${profile.info.category}) direkt aus den hinterlegten Ligadaten – ohne externe Dienste. Frag mich nach Tabelle, Form, dem nächsten Spiel oder den letzten Ergebnissen.`,
      sources,
    };
  }

  if (/tabelle|platz|punkt|rang/.test(q)) {
    if (!profile.hasTable) {
      return { text: `Für die **${profile.info.category}** führt der Verband keine Tabelle.`, sources };
    }
    return {
      text: `**${profile.info.league}** – Stand nach ${dj?.played ?? 0} Begegnungen:\n\n${profile.info.name}: **Platz ${dj?.rank}** mit **${dj?.ptsPlus}:${dj?.ptsMinus} Punkten** (${dj?.wins} Siege, ${dj?.draws} Remis, ${dj?.losses} Niederlagen).${profile.partialTable ? '\n\nHinweis: Im Snapshot liegt nur die eigene Tabellenzeile – die vollständige Tabelle findest du beim Verband (battv.de, Sport).' : ''}`,
      sources,
    };
  }

  if (/nächst|naechst|termin|spielplan|wann|begegnung/.test(q)) {
    const list = profile.matches
      .filter((m) => m.status === 'upcoming')
      .slice(0, 3)
      .map((m) => `• ${m.dateStr}, ${m.timeStr} – ${m.homeTeam} vs. ${m.awayTeam} (${m.venue})`)
      .join('\n');
    return { text: list ? `**Kommende Termine (${profile.info.name}):**\n${list}` : 'Aktuell ist kein Termin hinterlegt – die Rückrunde beginnt nach der Winterpause.', sources };
  }

  if (/ergebnis|letzte|verlauf|form|bilanz/.test(q)) {
    const list = profile.matches
      .filter((m) => m.status === 'completed' && m.score)
      .slice(0, 5)
      .map((m) => `• ${m.dateStr}: ${m.homeTeam} ${m.score} ${m.awayTeam}`)
      .join('\n');
    return {
      text: `**Letzte Ergebnisse (${profile.info.name}):**\n${list || 'Noch keine Ergebnisse gemeldet.'}${dj ? `\n\nForm: ${dj.form.join(' – ') || '–'}` : ''}`,
      sources,
    };
  }

  if (/halle|train|spiellokal|wo/.test(q)) {
    return {
      text: `**Spiellokale & Training (${CLUB.name}):**\n• DJK Sporthalle Vogelstang, Sachsenstr. 101, 68309 Mannheim\n• DJK Sport- und Gemeindezentrum Käfertal, Wormser Str. 12-16, 68309 Mannheim\n• Sporthalle Franklin-Schule, Thomas-Jefferson-Str. 2, 68309 Mannheim\n\nTrainingszeiten und Details: ${CLUB.website}`,
      sources,
    };
  }

  return {
    text: `**${profile.info.name}** (${profile.info.category}) spielt in der ${profile.info.league}.${dj ? ` Aktuell Platz ${dj.rank} mit ${dj.ptsPlus}:${dj.ptsMinus} Punkten.` : ''}${next ? `\nNächste Begegnung: ${next.dateStr}, ${next.timeStr} gegen ${next.isHome ? next.awayTeam : next.homeTeam}.` : ''}${last ? `\nLetztes Ergebnis: ${resultWord(last.result)} ${last.mf}:${last.ma} ${last.isHome ? 'gegen' : 'bei'} ${last.opponent}.` : ''}`,
    sources,
  };
}
