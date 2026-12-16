/**
 * Aktualisiert den click-TT-Snapshot src/data/leagues.json für die
 * DJK Käfertal/Vogelstang (BaTTV, VNr. 502 / club=6769).
 *
 * Aufruf: npm run fetch:data
 *
 * Quelle: click-TT des Badischen Tischtennis-Verbands (ttbw.click-tt.de).
 * click-TT liefert HTML (keine öffentliche JSON-API), daher werden die
 * Vereinsseiten geparst:
 *   - clubTeams?club=6769   -> "Mannschaften und Ligeneinteilung" (Liga, Rang, Punkte je Team)
 *   - clubMeetings?club=6769 -> "Spielbetrieb und Ergebnisse" (Begegnungen der letzten Woche)
 *   - clubInfoDisplay?club=6769 -> Spiellokale
 *
 * Hinweis: Für vollständige Liga-Tabellen aller Gegner müssten zusätzlich die
 * einzelnen Ligaseiten (leaguePage?championship=...) geparst werden; die
 * Championship-IDs ändern sich pro Saison. Der Snapshot enthält daher die
 * eigene Tabellenzeile je Liga (Platz/Punkte laut Verband) plus alle im
 * Abrufzeitraum sichtbaren Begegnungen.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');
const outFile = resolve(root, 'src/data/leagues.json');

const CLUB_ID = '6769'; // click-TT club id der DJK Käfertal/Vogelstang (VNr. 502)
const HOST = 'https://ttbw.click-tt.de/cgi-bin/WebObjects/nuLigaTTDE.woa/wa';
const SEASON = '2026/27';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchText(url) {
  const res = await fetch(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (TTDashboard Datenabgleich)',
      Accept: 'text/html,application/xhtml+xml',
    },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} für ${url}`);
  return res.text();
}

/** Entfernt HTML-Tags und dekodiert die wichtigsten Entities. */
function textOf(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, '|')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&auml;/g, 'ä')
    .replace(/&ouml;/g, 'ö')
    .replace(/&uuml;/g, 'ü')
    .replace(/&Auml;/g, 'Ä')
    .replace(/&Ouml;/g, 'Ö')
    .replace(/&Uuml;/g, 'Ü')
    .replace(/&szlig;/g, 'ß')
    .replace(/\|+/g, '|')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Parst die Tabelle "Mannschaften und Ligeneinteilung" (clubTeams). */
function parseClubTeams(html) {
  const rows = [];
  // Zeilen der Form: | Mannschaft | Liga | Kontakt | Rang | Punkte |
  const rowRe = /\|\s*([^|]+?)\s*\|\s*([^|]+?)\s*\|\s*([^|]+?)\s*\|\s*(\d+)?\s*\|\s*(\d+):(\d+)\s*\|/g;
  let m;
  let currentGroup = null;
  const groupRe = /##\s*([^#\n]+)/g;
  // Gruppenüberschriften merken (Verbandsoberliga / Verbandsspielklassen / Bezirk ...)
  let gm;
  const groupPositions = [];
  while ((gm = groupRe.exec(html)) !== null) {
    groupPositions.push({ pos: gm.index, name: textOf(gm[1]) });
  }
  while ((m = rowRe.exec(html)) !== null) {
    const group = groupPositions.filter((g) => g.pos < m.index).pop()?.name ?? '';
    const name = textOf(m[1]);
    if (!name || /^(Mannschaft|Erwachsene|Damen|Jugend|Mädchen)/i.test(name) && !/II|III|IV|V|VI/.test(name)) {
      // Kopfzeile oder Gruppenbegriff ohne Teamnummer überspringen, aber "Erwachsene" allein ist Team I
    }
    rows.push({
      name,
      league: textOf(m[2]),
      contact: textOf(m[3]),
      rank: m[4] ? Number(m[4]) : null,
      ptsPlus: Number(m[5]),
      ptsMinus: Number(m[6]),
      group,
    });
  }
  return rows;
}

/** Parst die Rückschau-Tabelle der clubInfoDisplay-Seite (Begegnungen letzte 7 Tage). */
function parseRecentMeetings(html) {
  const games = [];
  const rowRe = /\|\s*(Mo|Di|Mi|Do|Fr|Sa|So)\s*\|\s*(\d{2}\.\d{2}\.\d{4})\s*\|\s*(\d{2}:\d{2})\s*([a-z/ ]*?)\s*\|[^|]*\|\s*([^|]*?)\s*\|\s*([^|]+?)\s*\|\s*([^|]+?)\s*\|\s*(\d+):(\d+)\s*(NA)?\s*\|/g;
  let m;
  while ((m = rowRe.exec(html)) !== null) {
    const [, weekday, date, time, tag, , league, home, guest, mh, mg, na] = m;
    const [d, mo, y] = date.split('.');
    games.push({
      weekday,
      date: `20${y}-${mo}-${d}`,
      dateShort: date,
      time,
      league: textOf(league),
      home: textOf(home),
      guest: textOf(guest),
      matchesHome: Number(mh),
      matchesGuest: Number(mg),
      na: Boolean(na),
      note: textOf(tag).trim(),
    });
  }
  return games;
}

function leagueKey(name) {
  return (name ?? 'liga')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function teamKey(name, existing) {
  const base = name.toLowerCase().startsWith('damen') ? 'd' : name.toLowerCase().startsWith('jugend') ? 'j15' : 'h';
  const suffix = (name.match(/(II|III|IV|V|VI|I)\s*$/)?.[1] ?? '1');
  const map = { I: '', II: '2', III: '3', IV: '4', V: '5', VI: '6' };
  let key = `${base}${map[suffix] ?? '1'}`;
  if (base === 'j15') key = suffix === 'I' ? 'j15' : `j15${suffix.toLowerCase()}`;
  let i = 2;
  while (existing.has(key)) key = `${base}${map[suffix] ?? '1'}-${i++}`;
  existing.add(key);
  return key;
}

function gameNameFor(name) {
  const suffixMap = { 'I': '', 'II': ' II', 'III': ' III', 'IV': ' IV', 'V': ' V', 'VI': ' VI' };
  const suffix = (name.match(/(II|III|IV|V|VI|I)\s*$/)?.[1] ?? 'I');
  return `DJK Käfertal/Vogelst.${suffixMap[suffix] ?? ''}`.trim();
}

async function main() {
  console.log('Lese Vereinsseiten von click-TT (club=' + CLUB_ID + ') ...');
  const [teamsHtml, infoHtml] = await Promise.all([
    fetchText(`${HOST}/clubTeams?club=${CLUB_ID}`),
    fetchText(`${HOST}/clubInfoDisplay?club=${CLUB_ID}`),
  ]);
  await sleep(400);

  const teamRows = parseClubTeams(teamsHtml).filter((r) => r.rank !== null && r.league);
  const recent = parseRecentMeetings(infoHtml);

  const existing = new Set();
  const teams = teamRows.map((r) => ({
    key: teamKey(r.name, existing),
    name: r.name.replace(/^Erwachsene\s*/, 'Herren ').replace(/^Erwachsene$/, 'Herren 1').replace(/^Jugend 15\s*/, 'Jugend 15 ').trim() || r.name,
    gameName: gameNameFor(r.name),
    gender: r.name.toLowerCase().startsWith('damen') ? 'w' : 'm',
    ageGroup: r.name.toLowerCase().includes('jugend') ? 'U15' : 'Erwachsene',
    leagueId: leagueKey(r.league),
    leagueName: r.league,
    district: r.group,
    rank: r.rank,
    ptsPlus: r.ptsPlus,
    ptsMinus: r.ptsMinus,
    hasTable: true,
  }));

  const leagues = {};
  for (const t of teams) {
    const games = recent
      .filter((g) => g.home.startsWith('DJK') || g.guest.startsWith('DJK'))
      .filter((g) => g.league && t.leagueName && g.league.toLowerCase().replace(/\s+/g, '') === t.leagueName.toLowerCase().replace(/\s+/g, '').slice(0, 6))
      .map((g, i) => ({
        id: `g-${t.leagueId}-${i}`,
        no: '',
        date: g.date,
        dateShort: g.dateShort,
        weekday: g.weekday,
        time: g.time,
        home: g.home,
        guest: g.guest,
        matchesHome: g.matchesHome,
        matchesGuest: g.matchesGuest,
        live: false,
        venue: g.home.startsWith('DJK') ? 'DJK Sporthalle Vogelstang, Sachsenstr. 101, 68309 Mannheim' : `Auswärts (${g.home})`,
        reportId: '',
        note: [g.note, g.na ? 'nicht angetreten' : ''].filter(Boolean).join(' '),
      }));
    const played = (t.ptsPlus + t.ptsMinus) / 2;
    leagues[t.leagueId] = {
      id: t.leagueId,
      name: t.leagueName,
      shortName: t.leagueName,
      district: t.district,
      round: `Spielklassen ${SEASON}`,
      updated: 'Abruf ' + new Date().toLocaleDateString('de-DE'),
      partial: true,
      standings: [
        {
          rank: t.rank,
          team: t.gameName,
          played,
          won: t.ptsPlus / 2,
          draw: 0,
          lost: t.ptsMinus / 2,
          matchesFor: null,
          matchesAgainst: null,
          diff: null,
          ptsPlus: t.ptsPlus,
          ptsMinus: t.ptsMinus,
        },
      ],
      games,
    };
  }

  mkdirSync(dirname(outFile), { recursive: true });
  writeFileSync(
    outFile,
    JSON.stringify(
      {
        source: `click-TT BaTTV (ttbw.click-tt.de), Verein DJK Käfertal/Vogelstang, VNr. 502 (club=${CLUB_ID})`,
        fetchedAt: new Date().toISOString(),
        season: SEASON,
        teams,
        leagues,
      },
      null,
      2
    ) + '\n',
    'utf8'
  );
  console.log(`${teams.length} Mannschaften, ${recent.length} Begegnungen im Abrufzeitraum.`);
  console.log(`Geschrieben: ${outFile}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
