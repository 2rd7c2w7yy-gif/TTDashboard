/**
 * Aktualisiert den Snapshot src/data/leagues.json für die
 * DJK Käfertal/Vogelstang (BaTTV, VNr. 502).
 *
 * Aufruf: npm run fetch:data
 *
 * Quelle: battv.de – die offizielle Website des Badischen Tischtennis-Verbands.
 * click-TT (ttbw.click-tt.de) wird vom Verband abgeschaltet und wird hier
 * nicht abgefragt. battv.de veröffentlicht die Ligen, Tabellen und Spielpläne
 * als maschinenlesbare JSON-Dateien (nächtlich aus nuLiga synchronisiert):
 *   - https://www.battv.de/fileadmin/nuportal/data/ligen.json     (alle Gruppen + Mannschaften)
 *   - https://www.battv.de/fileadmin/nuportal/data/ligen/<id>.json  (Tabelle + kompletter Spielplan je Liga)
 *
 * Der Snapshot enthält damit ALLE Tabellenzeilen und ALLE Begegnungen der
 * Saison (nicht mehr nur die eigene Zeile / die letzten 7 Tage).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');
const outFile = resolve(root, 'src/data/leagues.json');

const CLUB_NR = '502'; // DJK Käfertal/Vogelstang
const BASE = 'https://www.battv.de/fileadmin/nuportal/data';
const SEASON = '2026/27';

// Unsere 11 Mannschaften: nuPortal-Gruppen-ID -> Team-Metadaten.
// leagueId bleibt stabil, damit bestehende Daten (z. B. Kontakte) kompatibel bleiben.
const TEAMS = [
  { group: '523304', key: 'd1', name: 'Damen 1', gender: 'w', ageGroup: 'Erwachsene', leagueId: 'damen-vol-gr1' },
  { group: '523508', key: 'h1', name: 'Herren 1', gender: 'm', ageGroup: 'Erwachsene', leagueId: 'erw-vbkl-nord' },
  { group: '523464', key: 'h2', name: 'Herren 2', gender: 'm', ageGroup: 'Erwachsene', leagueId: 'erw-bezirksliga-nord' },
  { group: '523396', key: 'd2', name: 'Damen 2', gender: 'w', ageGroup: 'Erwachsene', leagueId: 'damen-vbkl-nord' },
  { group: '523418', key: 'h3', name: 'Herren 3', gender: 'm', ageGroup: 'Erwachsene', leagueId: 'erw-kreisliga-2' },
  { group: '523459', key: 'h4', name: 'Herren 4', gender: 'm', ageGroup: 'Erwachsene', leagueId: 'erw-kreisklasse-a-1' },
  { group: '523470', key: 'h5', name: 'Herren 5', gender: 'm', ageGroup: 'Erwachsene', leagueId: 'erw-kreisklasse-b-1' },
  { group: '523431', key: 'h6', name: 'Herren 6', gender: 'm', ageGroup: 'Erwachsene', leagueId: 'erw-kreisklasse-c-1' },
  { group: '523384', key: 'j15', name: 'Jugend 15', gender: 'm', ageGroup: 'U15', leagueId: 'ju15-kreisliga' },
  { group: '523415', key: 'j15b', name: 'Jugend 15 II', gender: 'm', ageGroup: 'U15', leagueId: 'ju15-kreisklasse-a' },
  { group: '523457', key: 'j15c', name: 'Jugend 15 III', gender: 'm', ageGroup: 'U15', leagueId: 'ju15-kreisklasse-b1' },
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchJson(url) {
  const res = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0 (TTDashboard Datenabgleich battv.de)' },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} für ${url}`);
  return res.json();
}

const pad = (n) => String(n).padStart(2, '0');
const WEEKDAYS = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];

/** UTC-ISO -> lokales Datum/Zeit in Europe/Berlin (Europe/Berlin deckt die Saison ab). */
function berlinParts(isoUtc) {
  const d = new Date(isoUtc);
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Berlin',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hour12: false,
    weekday: 'short',
  }).formatToParts(d);
  const get = (type) => parts.find((p) => p.type === type)?.value ?? '';
  const dayIdx = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(get('weekday'));
  return {
    date: `${get('year')}-${get('month')}-${get('day')}`,
    time: `${get('hour')}:${get('minute')}`,
    weekday: WEEKDAYS[dayIdx] ?? '',
  };
}

/** NuPortal-Kürzel für die Anzeige aufhübschen. */
function prettyLeagueName(name) {
  return String(name ?? '')
    .replace(/Verbandskl\b/g, 'Verbandsklasse')
    .replace(/Bezirkskl\b/g, 'Bezirksklasse')
    .replace(/Kr Kl/g, 'Kreisklasse')
    .replace(/Kr Li/g, 'Kreisliga');
}

function districtOf(champ) {
  if (/Bz\.\s*R-?N/i.test(champ)) return 'Bezirk Rhein-Neckar';
  if (/VSK/i.test(champ)) return 'Verbandsspielklassen Baden';
  if (/VOL/i.test(champ)) return 'Verbandsoberliga Baden-Württemberg';
  return 'Badischer Tischtennis-Verband';
}

function venueOf(hall, homeTeam) {
  if (hall && (hall.name || hall.street)) {
    return [hall.name, hall.street, [hall.zip, hall.city].filter(Boolean).join(' ')].filter(Boolean).join(', ');
  }
  return homeTeam ? `Heimspiel (${homeTeam})` : 'Ort offen';
}

async function main() {
  console.log('Lade Ligen-Übersicht von battv.de ...');
  const index = await fetchJson(`${BASE}/ligen.json`);
  console.log(`  ${Object.keys(index.groups).length} Gruppen, Stand ${index.stand}`);

  const teams = [];
  const leagues = {};

  for (const t of TEAMS) {
    const group = index.groups[t.group];
    if (!group) throw new Error(`Gruppe ${t.group} nicht in ligen.json gefunden`);
    const own = (group.teams ?? []).find((x) => String(x[1]) === CLUB_NR);
    if (!own) throw new Error(`Verein ${CLUB_NR} nicht in Gruppe ${t.group} (${group.name}) gefunden`);
    const gameName = own[0];

    console.log(`Lade Liga ${group.name} (Gruppe ${t.group}) ...`);
    const detail = await fetchJson(`${BASE}/ligen/${t.group}.json`);
    await sleep(300);

    const ownRow = (detail.table ?? []).find((r) => r.t === gameName);
    teams.push({
      key: t.key,
      name: t.name,
      gameName,
      gender: t.gender,
      ageGroup: t.ageGroup,
      leagueId: t.leagueId,
      leagueName: prettyLeagueName(group.name),
      district: districtOf(group.champ),
      rank: ownRow?.r ?? null,
      ptsPlus: ownRow?.p?.[0] ?? null,
      ptsMinus: ownRow?.p?.[1] ?? null,
      hasTable: true,
    });

    const games = (detail.meetings ?? [])
      .slice()
      .sort((a, b) => String(a.d).localeCompare(String(b.d)))
      .map((m, i) => {
        const { date, time, weekday } = berlinParts(m.d);
        const [y, mo, da] = date.split('-');
        const done = Boolean(m.done) && m.mh !== undefined && m.mh !== null;
        return {
          id: `g-${t.leagueId}-${m.id ?? i}`,
          no: m.rd !== undefined && m.rd !== null ? String(m.rd + 1) : '',
          date,
          dateShort: `${da}.${mo}.${y.slice(2)}`,
          weekday,
          time,
          home: m.h,
          guest: m.a,
          matchesHome: done ? m.mh : null,
          matchesGuest: done ? m.ma : null,
          live: m.st === 'live',
          venue: venueOf(m.hall, m.h),
          reportId: done ? String(m.id ?? '') : '',
          note: m.rd !== undefined && m.rd !== null ? `Spieltag ${m.rd + 1}` : '',
        };
      });

    const stand = detail.stand ?? index.stand;
    leagues[t.leagueId] = {
      id: t.leagueId,
      name: prettyLeagueName(group.name),
      shortName: group.league ?? group.name,
      district: districtOf(group.champ),
      round: `${group.champ} – ${SEASON}`,
      updated: `Stand ${new Date(stand).toLocaleDateString('de-DE')}`,
      partial: false,
      standings: (detail.table ?? []).map((r) => ({
        rank: r.r,
        team: r.t,
        played: r.sp,
        won: r.gun?.[0] ?? 0,
        draw: r.gun?.[1] ?? 0,
        lost: r.gun?.[2] ?? 0,
        matchesFor: r.m?.[0] ?? null,
        matchesAgainst: r.m?.[1] ?? null,
        diff: r.m ? r.m[0] - r.m[1] : null,
        ptsPlus: r.p?.[0] ?? 0,
        ptsMinus: r.p?.[1] ?? 0,
      })),
      games,
    };
    console.log(`  ${group.name}: ${detail.table?.length ?? 0} Tabellenzeilen, ${games.length} Begegnungen`);
  }

  mkdirSync(dirname(outFile), { recursive: true });
  writeFileSync(
    outFile,
    JSON.stringify(
      {
        source: 'battv.de nuPortal-Daten (fileadmin/nuportal/data) – nächtlicher nuLiga-Abgleich, Verein DJK Käfertal/Vogelstang, VNr. 502',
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
  console.log(`${teams.length} Mannschaften, ${Object.keys(leagues).length} Ligen mit vollständiger Tabelle und Spielplan.`);
  console.log(`Geschrieben: ${outFile}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
