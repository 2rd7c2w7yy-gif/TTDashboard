// Lokale Auswertung der DJK-Daten: Statusbericht-Quellen und regelbasierter
// Team-Assistent. Es werden keine externen Dienste, Schlüssel oder
// Netzwerkzugriffe benötigt.

import { PUBLIC_SOURCES } from './data';
import { TEAM_LIST, buildTeamProfile, buildTeamAnswer, type TeamProfile } from './teamData';

export type Source = { title: string; uri: string };
export type Answer = { text: string; sources: Source[] };

/** Standard-Profil (Herren 1) für Statusbericht-Fragen ohne Teamkontext. */
const DEFAULT_PROFILE = buildTeamProfile('h1');

export function buildStatusSources(): Source[] {
  return PUBLIC_SOURCES.map((s) => ({ title: s.title, uri: s.url }));
}

const has = (text: string, ...words: string[]) => words.some((w) => text.includes(w));

/** Beantwortet Fragen ausschließlich aus den lokalen Snapshot-Daten. */
export function answerQuestion(question: string, profile: TeamProfile = DEFAULT_PROFILE): Answer {
  const q = question.toLowerCase();

  if (has(q, 'alle mannschaft', 'alle teams', 'übersicht mannschaft', 'welche mannschaft')) {
    const list = buildTeamProfileList();
    return {
      text: `**Alle Mannschaften der ${profile.info.club} (${profile.info.season}):**\n${list}\n\nWähl oben im Kopf der Seite eine Mannschaft aus, um deren Tabelle, Spielplan und Analysen zu sehen.`,
      sources: buildStatusSources(),
    };
  }

  return buildTeamAnswer(profile, question);
}

function buildTeamProfileList(): string {
  return TEAM_LIST.map((t) => {
    const p = buildTeamProfile(t.key);
    const row = p.standings.find((s) => s.isDjk);
    return `• **${t.name}** – ${p.info.league}${row ? ` (Platz ${row.rank}, ${row.ptsPlus}:${row.ptsMinus} Pkt.)` : ''}`;
  }).join('\n');
}
