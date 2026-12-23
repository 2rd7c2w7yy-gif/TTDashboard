import React, { useState, useEffect, useMemo } from 'react';
import {
  Trophy,
  Calendar,
  MapPin,
  RefreshCw,
  ExternalLink,
  Clock,
  TrendingUp,
  Flame,
  ChevronRight,
  Sparkles,
  Send,
  Sun,
  Moon,
  Award,
  Activity,
  Navigation,
  Info,
  FileText,
  BarChart3,
  Swords,
  ChevronDown,
  Gauge,
  LineChart as LineChartIcon,
  Users,
  User,
  CircleDot,
} from 'lucide-react';
import {
  ResponsiveContainer,
  ComposedChart,
  LineChart,
  BarChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ScatterChart,
  Scatter,
  ZAxis,
  ReferenceLine,
  ReferenceArea,
  Cell,
} from 'recharts';

import { VENUES, TRAINING_SCHEDULE, PUBLIC_SOURCES, CLUB } from './data';
import {
  TEAM_OPTIONS,
  DEFAULT_TEAM_KEY,
  buildTeamProfile,
  buildTeamAnswer,
  teamStatusReport,
  formatFetchedAt,
  aggregateGameCloud,
  SNAPSHOT_INFO,
} from './teamData';
import { buildStatusSources, answerQuestion } from './assistant';

// --- SMALL UI HELPERS ---

// Formatiert Zahlen im deutschen Zahlenformat mit genau einer Nachkommastelle
const fmt1 = (value) => Number(value).toFixed(1).replace('.', ',');

const nowLabel = () =>
  new Date().toLocaleString('de-DE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }) + ' Uhr (lokal berechnet)';

function FormBadges({ formArray }) {
  return (
    <div className="inline-flex items-center gap-1">
      {formArray.map((res, idx) => {
        const badgeStyle =
          res === 'S'
            ? 'bg-emerald-500 text-white'
            : res === 'U'
            ? 'bg-amber-500 text-white'
            : 'bg-rose-500/90 text-white';
        return (
          <span
            key={idx}
            title={res === 'S' ? 'Sieg' : res === 'U' ? 'Unentschieden' : 'Niederlage'}
            className={`w-5 h-5 rounded-md text-[10px] font-extrabold inline-flex items-center justify-center shadow-xs ${badgeStyle}`}
          >
            {res}
          </span>
        );
      })}
    </div>
  );
}

// --- MAIN APPLICATION COMPONENT ---

export default function App() {
  const [darkMode, setDarkMode] = useState(false);
  const [activeTab, setActiveTab] = useState('overview');
  // Aktive DJK-Mannschaft (Daten aus dem battv.de-Snapshot, siehe src/teamData.ts)
  const [teamKey, setTeamKey] = useState(DEFAULT_TEAM_KEY);
  const team = useMemo(() => buildTeamProfile(teamKey), [teamKey]);
  const standings = team.standings;
  const matches = team.matches;
  const gameLog = team.gameLog;
  const [matchFilter, setMatchFilter] = useState('all'); // 'all' | 'upcoming' | 'completed'
  const [chartMetric, setChartMetric] = useState('diff'); // 'diff' | 'matchesFor' | 'matchesAgainst'

  // Analytics States
  const [statsScope, setStatsScope] = useState('all'); // 'all' | 'home' | 'away'
  const [tableViewMode, setTableViewMode] = useState('all'); // 'all' | 'home' | 'away'
  const [compareOpponent, setCompareOpponent] = useState('none');
  const [powerWeightMode, setPowerWeightMode] = useState('50-50'); // '50-50' | '60-40'
  const [showSingleMatchScore, setShowSingleMatchScore] = useState(true);
  const [showOpponentStrengthBars, setShowOpponentStrengthBars] = useState(true);

  // Countdown state to next match
  const [countdown, setCountdown] = useState({ days: 0, hours: 0, minutes: 0, seconds: 0, isPast: false });

  // Status & Assistant states
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncTime, setLastSyncTime] = useState(`${formatFetchedAt(SNAPSHOT_INFO.fetchedAt)} (Datenstand, lokal berechnet)`);
  const [liveReport, setLiveReport] = useState({
    text: teamStatusReport(team),
    sources: buildStatusSources(),
  });

  const [questionInput, setQuestionInput] = useState('');
  const [isAsking, setIsAsking] = useState(false);
  const [chatHistory, setChatHistory] = useState([
    {
      role: 'assistant',
      text: 'Hallo! Ich beantworte Fragen zu den Mannschaften der DJK Käfertal/Vogelstang direkt aus den hinterlegten Saisondaten – ohne externe Dienste. Frag mich nach Tabelle, Form, dem nächsten Spiel oder den letzten Ergebnissen.',
      sources: [],
    },
  ]);

  // Countdown Timer Effect – rechnet bei jedem Mannschaftswechsel neu
  useEffect(() => {
    const nextMatch = matches.find((m) => m.status === 'upcoming' && m.isoDate);
    if (!nextMatch || !nextMatch.isoDate) {
      setCountdown({ days: 0, hours: 0, minutes: 0, seconds: 0, isPast: false });
      return;
    }

    const targetDate = new Date(nextMatch.isoDate).getTime();

    const updateTimer = () => {
      const now = new Date().getTime();
      const distance = targetDate - now;

      if (distance <= 0) {
        setCountdown({ days: 0, hours: 0, minutes: 0, seconds: 0, isPast: true });
        return;
      }

      setCountdown({
        days: Math.floor(distance / (1000 * 60 * 60 * 24)),
        hours: Math.floor((distance % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60)),
        minutes: Math.floor((distance % (1000 * 60 * 60)) / (1000 * 60)),
        seconds: Math.floor((distance % (1000 * 60)) / 1000),
        isPast: false,
      });
    };

    updateTimer();
    const interval = setInterval(updateTimer, 1000);
    return () => clearInterval(interval);
  }, [matches, teamKey]);

  // --- DERIVED ANALYTICS & METRICS ---

  const EMPTY_ROW = useMemo(() => ({
    rank: 0,
    team: team.info.name,
    played: 0, wins: 0, draws: 0, losses: 0,
    matchesFor: null, matchesAgainst: null, diff: null, ptsPlus: 0, ptsMinus: 0,
    home: { played: 0, wins: 0, draws: 0, losses: 0, mf: null, ma: null, ptsPlus: 0, ptsMinus: 0 },
    away: { played: 0, wins: 0, draws: 0, losses: 0, mf: null, ma: null, ptsPlus: 0, ptsMinus: 0 },
    form: [], rankHistory: [], isDjk: true,
  }), [team]);

  const djRow = useMemo(() => standings.find((t) => t.isDjk) || EMPTY_ROW, [standings, EMPTY_ROW]);

  const nextMatch = useMemo(() => matches.find((m) => m.status === 'upcoming') ?? null, [matches]);
  const nextMatchDayNo = gameLog.length + 1;

  // Wolken-Daten: Punkte nach (eigene:gegnerische Punkte) aggregiert, Größe = Anzahl Spiele
  const wolkenData = useMemo(() => aggregateGameCloud(gameLog), [gameLog]);
  const maxCloudCount = Math.max(1, ...wolkenData.map((p) => p.count));

  const leagueSize = Math.max(standings.length, 2);
  const rankTicks = useMemo(() => Array.from({ length: leagueSize }, (_, i) => i + 1), [leagueSize]);
  const zoneEdges = useMemo(() => {
    const third = leagueSize / 3;
    return [1, 1 + third, 1 + 2 * third, leagueSize];
  }, [leagueSize]);
  const djRankSeries = djRow.rankHistory.filter((r) => r > 0);
  const bestRank = djRankSeries.length ? Math.min(...djRankSeries) : 0;
  const bestRankDay = djRow.rankHistory.indexOf(bestRank) + 1;
  const worstRank = djRankSeries.length ? Math.max(...djRankSeries) : 0;

  const lastGame = gameLog.length ? gameLog[gameLog.length - 1] : null;

  // --- TABELLENPOSITION IM SAISONVERLAUF ---
  const rankTimelineData = useMemo(() => {
    let cumPtsPlus = 0;
    let cumPtsMinus = 0;
    let cumMf = 0;
    let cumMa = 0;

    const compTeamObj = compareOpponent !== 'none'
      ? standings.find((t) => t.team === compareOpponent)
      : null;

    return gameLog.map((g, idx) => {
      const ptsWon = g.result === 'S' ? 2 : g.result === 'U' ? 1 : 0;
      const ptsLost = g.result === 'N' ? 2 : g.result === 'U' ? 1 : 0;
      cumPtsPlus += ptsWon;
      cumPtsMinus += ptsLost;
      cumMf += g.mf;
      cumMa += g.ma;

      const prevRank = idx > 0 ? gameLog[idx - 1].djRankAfter : null;
      const rankDelta = prevRank !== null ? prevRank - g.djRankAfter : 0;

      return {
        matchDay: g.matchDay,
        shortLabel: g.shortLabel,
        date: g.date,
        djRank: g.djRankAfter,
        prevRank,
        rankDelta,
        compRank: compTeamObj ? compTeamObj.rankHistory[idx] : null,
        compName: compTeamObj ? compTeamObj.team : null,
        opponent: g.opponent,
        opponentRank: g.opponentRankAtMatch,
        isHome: g.isHome,
        scoreStr: `${g.mf}:${g.ma}`,
        result: g.result,
        cumPointsStr: `${cumPtsPlus}:${cumPtsMinus}`,
        cumDiff: cumMf - cumMa,
      };
    });
  }, [standings, compareOpponent, gameLog]);

  // --- RELATIVE SPIELSTÄRKE (POWER-INDEX) IM ZEITVERLAUF ---
  const relativeStrengthTimelineData = useMemo(() => {
    const clamp = (val, min, max) => Math.max(min, Math.min(max, val));

    const singleScores = gameLog.map((g) => {
      const matchDiff = g.mf - g.ma;
      const outcomeBonus = g.result === 'S' ? 8 : g.result === 'U' ? 0 : -8;
      const opponentFactor = (5.5 - g.opponentRankAtMatch) * 4.5;
      const rawScore = 50 + (matchDiff * 2.0 + outcomeBonus) + opponentFactor;
      const singleScore = Number(clamp(rawScore, 5, 98).toFixed(1));
      const opponentStrengthIdx = Math.round(((10 - g.opponentRankAtMatch) / 9) * 90 + 10);

      return {
        ...g,
        matchDiff,
        outcomeBonus,
        opponentFactor: Number(opponentFactor.toFixed(1)),
        singleScore,
        opponentStrengthIdx,
      };
    });

    return singleScores.map((curr, idx) => {
      const prev = idx > 0 ? singleScores[idx - 1] : null;
      let rss;
      if (!prev) {
        rss = curr.singleScore;
      } else if (powerWeightMode === '60-40') {
        rss = Number((curr.singleScore * 0.6 + prev.singleScore * 0.4).toFixed(1));
      } else {
        rss = Number(((curr.singleScore + prev.singleScore) / 2).toFixed(1));
      }

      const prevRss = idx > 0
        ? (idx === 1
            ? singleScores[0].singleScore
            : powerWeightMode === '60-40'
            ? Number((singleScores[idx - 1].singleScore * 0.6 + singleScores[idx - 2].singleScore * 0.4).toFixed(1))
            : Number(((singleScores[idx - 1].singleScore + singleScores[idx - 2].singleScore) / 2).toFixed(1)))
        : rss;

      const rssDelta = Number((rss - prevRss).toFixed(1));

      let ratingLabel = 'Solides Liga-Mittelfeld';
      let ratingColor = 'text-blue-400';
      if (rss >= 68) {
        ratingLabel = 'Top-Form / Spitzenniveau';
        ratingColor = 'text-emerald-400';
      } else if (rss >= 52) {
        ratingLabel = 'Über Ligaschnitt';
        ratingColor = 'text-emerald-300';
      } else if (rss < 42) {
        ratingLabel = 'Formdelle / Unter Druck';
        ratingColor = 'text-amber-400';
      }

      return {
        matchDay: curr.matchDay,
        shortLabel: curr.shortLabel,
        date: curr.date,
        rss,
        rssDelta,
        singleScore: curr.singleScore,
        opponentStrengthIdx: curr.opponentStrengthIdx,
        ratingLabel,
        ratingColor,
        currGame: {
          shortLabel: curr.shortLabel,
          opponent: curr.opponent,
          opponentRank: curr.opponentRankAtMatch,
          isHome: curr.isHome,
          result: curr.result,
          score: `${curr.mf}:${curr.ma}`,
          matchDiff: curr.matchDiff,
          opponentFactor: curr.opponentFactor,
          singleScore: curr.singleScore,
        },
        prevGame: prev
          ? {
              shortLabel: prev.shortLabel,
              opponent: prev.opponent,
              opponentRank: prev.opponentRankAtMatch,
              isHome: prev.isHome,
              result: prev.result,
              score: `${prev.mf}:${prev.ma}`,
              singleScore: prev.singleScore,
            }
          : null,
      };
    });
  }, [powerWeightMode, gameLog]);

  const latestPowerPoint = relativeStrengthTimelineData[relativeStrengthTimelineData.length - 1];
  const peakPowerPoint = useMemo(() => {
    if (!relativeStrengthTimelineData.length) return null;
    return relativeStrengthTimelineData.reduce((best, p) => (p.rss > best.rss ? p : best), relativeStrengthTimelineData[0]);
  }, [relativeStrengthTimelineData]);

  // Filtered Game Log for Stats Scope (Gesamt / Heim / Auswärts)
  const scopedGames = useMemo(() => {
    if (statsScope === 'home') return gameLog.filter((g) => g.isHome);
    if (statsScope === 'away') return gameLog.filter((g) => !g.isHome);
    return gameLog;
  }, [statsScope, gameLog]);

  const scopedMetrics = useMemo(() => {
    const count = scopedGames.length || 1;
    const wins = scopedGames.filter((g) => g.result === 'S').length;
    const draws = scopedGames.filter((g) => g.result === 'U').length;
    const losses = scopedGames.filter((g) => g.result === 'N').length;
    const mf = scopedGames.reduce((acc, g) => acc + g.mf, 0);
    const ma = scopedGames.reduce((acc, g) => acc + g.ma, 0);
    const ptsPlus = wins * 2 + draws;
    const ptsMinus = losses * 2 + draws;
    const closeGames = scopedGames.filter((g) => Math.abs(g.mf - g.ma) <= 1);

    return {
      played: scopedGames.length,
      wins,
      draws,
      losses,
      mf,
      ma,
      diff: mf - ma,
      ptsPlus,
      ptsMinus,
      avgMf: (mf / count).toFixed(1),
      avgMa: (ma / count).toFixed(1),
      winPct: Math.round((wins / count) * 100),
      ptsPerGame: (ptsPlus / count).toFixed(2),
      closeGamesCount: closeGames.length,
    };
  }, [scopedGames]);

  // Game-by-Game Chart Data
  const gameTrendChartData = useMemo(() => {
    return scopedGames.map((g) => ({
      ...g,
      diff: g.mf - g.ma,
      label: `${g.shortLabel} (${g.isHome ? 'H' : 'A'})`,
    }));
  }, [scopedGames]);

  // Dynamic Standings Table based on Total / Home / Away Switch
  const dynamicStandings = useMemo(() => {
    const mapped = standings.map((row) => {
      if (tableViewMode === 'home') {
        const h = row.home;
        return { ...row, vPlayed: h.played, vWins: h.wins, vDraws: h.draws, vLosses: h.losses, vMf: h.mf, vMa: h.ma, vDiff: (h.mf ?? 0) - (h.ma ?? 0), vPtsPlus: h.ptsPlus, vPtsMinus: h.ptsMinus };
      }
      if (tableViewMode === 'away') {
        const a = row.away;
        return { ...row, vPlayed: a.played, vWins: a.wins, vDraws: a.draws, vLosses: a.losses, vMf: a.mf, vMa: a.ma, vDiff: (a.mf ?? 0) - (a.ma ?? 0), vPtsPlus: a.ptsPlus, vPtsMinus: a.ptsMinus };
      }
      return {
        ...row,
        vPlayed: row.played,
        vWins: row.wins,
        vDraws: row.draws,
        vLosses: row.losses,
        vMf: row.matchesFor,
        vMa: row.matchesAgainst,
        vDiff: row.diff ?? ((row.matchesFor ?? 0) - (row.matchesAgainst ?? 0)),
        vPtsPlus: row.ptsPlus,
        vPtsMinus: row.ptsMinus,
      };
    });

    mapped.sort((a, b) => {
      if (b.vPtsPlus !== a.vPtsPlus) return b.vPtsPlus - a.vPtsPlus;
      if (a.vPtsMinus !== b.vPtsMinus) return a.vPtsMinus - b.vPtsMinus;
      return (b.vDiff ?? 0) - (a.vDiff ?? 0);
    });

    return mapped.map((item, idx) => ({ ...item, displayRank: idx + 1 }));
  }, [standings, tableViewMode]);

  const filteredMatches = useMemo(() => {
    if (matchFilter === 'upcoming') return matches.filter((m) => m.status === 'upcoming');
    if (matchFilter === 'completed') return matches.filter((m) => m.status === 'completed');
    return matches;
  }, [matches, matchFilter]);

  // Bei Mannschaftswechsel alles neu berechnen
  useEffect(() => {
    setLiveReport({ text: teamStatusReport(team), sources: buildStatusSources() });
    setLastSyncTime(nowLabel());
    const comparisonCandidates = team.standings.filter((t) => !t.isDjk);
    setCompareOpponent(
      comparisonCandidates[Math.min(3, Math.max(comparisonCandidates.length - 1, 0))]?.team ?? 'none'
    );
    setMatchFilter('all');
    setStatsScope('all');
    setTableViewMode('all');
    setChartMetric('diff');
    setChatHistory([
      {
        role: 'assistant',
        text: `Hallo! Ich beantworte Fragen zur **${team.info.name}** (${team.info.category}) direkt aus den hinterlegten Ligadaten – ohne externe Dienste. Frag mich nach Tabelle, Form, nächstem Spiel oder den letzten Ergebnissen.`,
        sources: [],
      },
    ]);
    try {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      /* in Testumgebungen ohne Scroll-Unterstützung ignorieren */
    }
  }, [team]);

  const handleLiveSync = () => {
    if (isSyncing) return;
    setIsSyncing(true);
    window.setTimeout(() => {
      setLastSyncTime(nowLabel());
      setLiveReport({ text: teamStatusReport(team), sources: buildStatusSources() });
      setIsSyncing(false);
    }, 350);
  };

  const handleAskAssistant = () => {
    const queryText = questionInput.trim();
    if (!queryText || isAsking) return;
    setQuestionInput('');
    setIsAsking(true);
    setChatHistory((prev) => [...prev, { role: 'user', text: queryText, sources: [] }]);
    window.setTimeout(() => {
      const result = answerQuestion(queryText, team) ?? buildTeamAnswer(team, queryText);
      setChatHistory((prev) => [...prev, { role: 'assistant', text: result.text, sources: result.sources }]);
      setIsAsking(false);
    }, 250);
  };

  // Simple Markdown bold/bullet renderer
  const renderFormattedText = (rawText) => {
    if (!rawText) return null;
    return rawText.split('\n').map((line, i) => {
      const trimmed = line.trim();
      if (!trimmed) return <div key={i} className="h-2" />;

      const parts = line.split(/(\*\*.*?\*\*)/g).map((part, idx) => {
        if (part.startsWith('**') && part.endsWith('**')) {
          return <strong key={idx} className="font-semibold text-red-500 dark:text-red-400">{part.slice(2, -2)}</strong>;
        }
        return part;
      });

      if (trimmed.startsWith('•') || trimmed.startsWith('-') || trimmed.startsWith('* ')) {
        return (
          <div key={i} className="flex items-start gap-2 pl-1 my-1">
            <span className="text-red-500 font-bold mt-0.5">•</span>
            <span className="flex-1">{parts.map((p) => (typeof p === 'string' ? p.replace(/^[•\-*]\s*/, '') : p))}</span>
          </div>
        );
      }

      return <p key={i} className="my-1 leading-relaxed">{parts}</p>;
    });
  };

  const navItems = [
    { id: 'overview', label: 'Übersicht', icon: Activity },
    { id: 'analytics', label: 'Statistiken & Analyse', icon: BarChart3 },
    { id: 'standings', label: 'Tabelle & Liga', icon: Trophy },
    { id: 'schedule', label: 'Spielplan & Ergebnisse', icon: Calendar },
    { id: 'players', label: 'Spieler', icon: User },
    { id: 'club', label: 'Verein & Assistent', icon: Users },
  ];

  // Max values for horizontal League Bar Chart
  const chartData = useMemo(() => {
    const copy = [...standings];
    if (chartMetric === 'diff') {
      copy.sort((a, b) => (b.diff ?? 0) - (a.diff ?? 0));
    } else if (chartMetric === 'matchesFor') {
      copy.sort((a, b) => (b.matchesFor ?? 0) - (a.matchesFor ?? 0));
    } else {
      copy.sort((a, b) => (a.matchesAgainst ?? 0) - (b.matchesAgainst ?? 0));
    }
    return copy;
  }, [standings, chartMetric]);

  const maxAbsDiff = Math.max(...standings.map((s) => Math.abs(s.diff ?? 0)), 10);
  const maxMatches = Math.max(...standings.map((s) => Math.max(s.matchesFor ?? 0, s.matchesAgainst ?? 0)), 10);

  // Custom Tooltips
  const CustomRankTimelineTooltip = ({ active, payload }: any) => {
    if (!active || !payload || !payload.length) return null;
    const d = payload[0].payload;
    return (
      <div className="bg-slate-900/95 text-white p-3.5 rounded-xl border border-slate-700 shadow-2xl text-xs space-y-2 min-w-[235px]">
        <div className="flex items-center justify-between gap-3 border-b border-slate-700 pb-1.5">
          <span className="font-extrabold text-red-400">{d.shortLabel} • {d.date}</span>
          {d.prevRank === null ? (
            <span className="px-1.5 py-0.5 rounded bg-blue-600/80 text-[10px] font-bold">Saisonstart</span>
          ) : d.rankDelta > 0 ? (
            <span className="px-1.5 py-0.5 rounded bg-emerald-600 text-[10px] font-extrabold">▲ +{d.rankDelta} Pl.</span>
          ) : d.rankDelta < 0 ? (
            <span className="px-1.5 py-0.5 rounded bg-rose-600 text-[10px] font-extrabold">▼ {d.rankDelta} Pl.</span>
          ) : (
            <span className="px-1.5 py-0.5 rounded bg-slate-700 text-slate-200 text-[10px] font-bold">● ±0</span>
          )}
        </div>

        <div className="flex items-center justify-between">
          <div>
            <span className="text-slate-400 block text-[11px]">{team.shortName} Tabellenplatz</span>
            <span className="text-lg font-black text-white">Platz {d.djRank}</span>
          </div>
          <div className="text-right">
            <span className="text-slate-400 block text-[11px]">Kumulierte Bilanz</span>
            <span className="font-bold text-blue-300">{d.cumPointsStr} Pkt</span>
            <span className="text-slate-400 ml-1">({d.cumDiff > 0 ? `+${d.cumDiff}` : d.cumDiff} Sp.)</span>
          </div>
        </div>

        {d.compRank && (
          <div className="flex items-center justify-between py-1 px-2 rounded-lg bg-blue-950/70 border border-blue-800/50 text-[11px]">
            <span className="text-blue-300 truncate max-w-[155px]">{d.compName}:</span>
            <strong className="text-blue-200">Platz {d.compRank}</strong>
          </div>
        )}

        <div className="pt-1 border-t border-slate-800 text-[11px] space-y-0.5">
          <div className="text-slate-400">Begegnung an {d.shortLabel} ({d.isHome ? 'Heim' : 'Auswärts'}):</div>
          <div className="flex items-center justify-between font-semibold">
            <span className="truncate pr-2">gg. #{d.opponentRank} {d.opponent}</span>
            <span className={d.result === 'S' ? 'text-emerald-400 font-extrabold' : 'text-rose-400 font-extrabold'}>
              {d.scoreStr} ({d.result})
            </span>
          </div>
        </div>
      </div>
    );
  };

  const CustomRelativeStrengthTooltip = ({ active, payload }: any) => {
    if (!active || !payload || !payload.length) return null;
    const d = payload[0].payload;
    return (
      <div className="bg-slate-900/95 text-white p-3.5 rounded-xl border border-slate-700 shadow-2xl text-xs space-y-2.5 min-w-[270px] max-w-[320px]">
        <div className="flex items-center justify-between gap-2 border-b border-slate-700 pb-1.5">
          <span className="font-extrabold text-red-400">{d.shortLabel} • {d.date}</span>
          <span className={`font-bold text-[11px] ${d.ratingColor}`}>{d.ratingLabel}</span>
        </div>

        <div className="flex items-baseline justify-between bg-slate-800/90 px-3 py-2 rounded-lg border border-slate-700">
          <div>
            <span className="text-[10px] uppercase tracking-wider text-slate-400 block">Relative Spielstärke</span>
            <span className="text-xl font-black text-white">{fmt1(d.rss)}</span>
            <span className="text-xs text-slate-400"> / 100</span>
          </div>
          <div className="text-right">
            <span className="text-[10px] uppercase tracking-wider text-slate-400 block">Trend</span>
            <span className={`font-extrabold ${d.rssDelta > 0 ? 'text-emerald-400' : d.rssDelta < 0 ? 'text-rose-400' : 'text-slate-300'}`}>
              {d.rssDelta > 0 ? `+${fmt1(d.rssDelta)}` : fmt1(d.rssDelta)}
            </span>
          </div>
        </div>

        <div className="space-y-1.5 text-[11px]">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Einfließende letzte 2 Begegnungen ({powerWeightMode === '60-40' ? 'Gewichtung 60% / 40%' : 'Gewichtung 50% / 50%'}):
          </div>

          <div className="p-2 rounded-lg bg-slate-800/70 border border-slate-700/70 space-y-0.5">
            <div className="flex items-center justify-between font-bold">
              <span className="text-red-300">Aktuell ({d.currGame.shortLabel}):</span>
              <span>Einzelwert S = {fmt1(d.currGame.singleScore)}</span>
            </div>
            <div className="flex items-center justify-between text-slate-200">
              <span className="truncate pr-2">gg. <strong>#{d.currGame.opponentRank}</strong> {d.currGame.opponent}</span>
              <span className={d.currGame.result === 'S' ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>
                {d.currGame.score} ({d.currGame.result})
              </span>
            </div>
            <div className="text-[10px] text-slate-400">
              Gegner-Faktor (#{d.currGame.opponentRank}): {d.currGame.opponentFactor > 0 ? `+${d.currGame.opponentFactor}` : d.currGame.opponentFactor} Pkt
            </div>
          </div>

          {d.prevGame ? (
            <div className="p-2 rounded-lg bg-slate-800/40 border border-slate-800 space-y-0.5">
              <div className="flex items-center justify-between font-semibold text-slate-300">
                <span>Vorspiel ({d.prevGame.shortLabel}):</span>
                <span>Einzelwert S = {fmt1(d.prevGame.singleScore)}</span>
              </div>
              <div className="flex items-center justify-between text-slate-300">
                <span className="truncate pr-2">gg. <strong>#{d.prevGame.opponentRank}</strong> {d.prevGame.opponent}</span>
                <span className={d.prevGame.result === 'S' ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>
                  {d.prevGame.score} ({d.prevGame.result})
                </span>
              </div>
            </div>
          ) : (
            <div className="text-[10px] text-slate-400 italic px-1">
              1. Spieltag: Entspricht dem gegnergewichteten Auftaktwert (S₁).
            </div>
          )}
        </div>
      </div>
    );
  };

  const CustomGameTooltip = ({ active, payload }: any) => {
    if (!active || !payload || !payload.length) return null;
    const g = payload[0].payload;
    return (
      <div className="bg-slate-900/95 text-white p-3.5 rounded-xl border border-slate-700 shadow-xl text-xs space-y-1.5">
        <div className="flex items-center justify-between gap-4 border-b border-slate-700 pb-1">
          <span className="font-bold text-red-400">{g.shortLabel} • {g.date}</span>
          <span className={`px-1.5 py-0.5 rounded font-bold text-[10px] ${g.result === 'S' ? 'bg-emerald-600' : g.result === 'U' ? 'bg-amber-600' : 'bg-rose-600'}`}>
            {g.result === 'S' ? 'SIEG' : g.result === 'U' ? 'REMIS' : 'NIEDERLAGE'}
          </span>
        </div>
        <div className="font-semibold text-sm">
          {g.isHome ? `${team.info.name} vs. ${g.opponent}` : `${g.opponent} vs. ${team.info.name}`}
        </div>
        <div className="grid grid-cols-2 gap-2 pt-1">
          <div>Spiele gewonnen: <strong className="text-emerald-400">{g.mf}</strong></div>
          <div>Spiele verloren: <strong className="text-rose-400">{g.ma}</strong></div>
        </div>
        <div className="text-[11px] text-slate-400 pt-0.5">
          Differenz: <strong className={g.diff >= 0 ? 'text-emerald-400' : 'text-rose-400'}>{g.diff > 0 ? `+${g.diff}` : g.diff}</strong> • {g.venue}
        </div>
      </div>
    );
  };

  const CustomGameScatterTooltip = ({ active, payload }: any) => {
    if (!active || !payload || !payload.length) return null;
    const g = payload[0].payload;
    return (
      <div className="bg-slate-900/95 text-white p-3 rounded-xl border border-slate-700 shadow-xl text-xs space-y-1">
        <div className="flex items-center justify-between gap-4 border-b border-slate-700 pb-1">
          <span className="font-bold text-red-400">{g.shortLabel} • {g.date}</span>
          <span className={`px-1.5 py-0.5 rounded font-bold text-[10px] ${g.result === 'S' ? 'bg-emerald-600' : g.result === 'U' ? 'bg-amber-600' : 'bg-rose-600'}`}>
            {g.result === 'S' ? 'SIEG' : g.result === 'U' ? 'REMIS' : 'NIEDERLAGE'}
          </span>
        </div>
        <div className="font-semibold text-sm">
          {g.mf}:{g.ma} – <strong>{g.count} Spiel{g.count === 1 ? '' : 'e'}</strong> mit dieser Punkte-Kombination
        </div>
        <div className="pt-0.5">
          Eigene Punkte: <strong className="text-emerald-400">{g.mf}</strong> • Gegner-Punkte: <strong className="text-rose-400">{g.ma}</strong>
        </div>
        {g.opponents?.length > 0 && (
          <div className="text-[11px] text-slate-400 pt-0.5 truncate">
            Gegner: {g.opponents.slice(0, 3).join(', ')}{g.opponents.length > 3 ? ` +${g.opponents.length - 3}` : ''} • zuletzt {g.lastDate}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className={darkMode ? 'dark' : ''}>
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors duration-200 font-sans">

        {/* TOP HEADER */}
        <header className="sticky top-0 z-30 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md shadow-sm">
          <div className="h-1.5 w-full bg-gradient-to-r from-blue-900 via-red-600 to-blue-800" />
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">

              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3.5 min-w-0 flex-1">
                  <div className="relative flex-shrink-0 w-12 h-12 rounded-xl bg-gradient-to-br from-blue-900 to-slate-900 border-2 border-red-600 flex items-center justify-center shadow-md">
                    <CircleDot className="w-6 h-6 text-red-500" />
                    <span className="absolute -bottom-1.5 -right-1.5 bg-red-600 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-md shadow">
                      {team.key.toUpperCase()}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      <h1 className="text-lg sm:text-xl font-extrabold tracking-tight text-slate-900 dark:text-white truncate">
                        {team.info.name} · Tischtennis
                      </h1>

                      {/* Mannschafts-Auswahl */}
                      <div className="relative inline-flex items-center">
                        <label htmlFor="team-select" className="sr-only">
                          Mannschaft auswählen
                        </label>
                        <select
                          id="team-select"
                          value={teamKey}
                          onChange={(e) => setTeamKey(e.target.value)}
                          title={team.info.league}
                          className="appearance-none max-w-full text-xs font-semibold rounded-full bg-red-100 text-red-800 dark:bg-red-950/80 dark:text-red-300 border border-red-200 dark:border-red-800/60 pl-2.5 pr-6 py-0.5 cursor-pointer focus:outline-none focus:ring-2 focus:ring-red-500"
                        >
                          {TEAM_OPTIONS.map((o) => (
                            <option key={o.key} value={o.key} className="text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-900">
                              {o.label}
                            </option>
                          ))}
                        </select>
                        <ChevronDown className="w-3 h-3 absolute right-2 pointer-events-none text-red-700 dark:text-red-300" />
                      </div>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      {team.info.league} · {team.info.season}
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => setDarkMode(!darkMode)}
                  className="lg:hidden p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition"
                  aria-label="Design wechseln"
                >
                  {darkMode ? <Sun className="w-5 h-5 text-amber-400" /> : <Moon className="w-5 h-5" />}
                </button>
              </div>

              <div className="flex items-center justify-end gap-2">
                <button
                  onClick={() => setDarkMode(!darkMode)}
                  className="hidden lg:inline-flex p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 transition cursor-pointer"
                  title={darkMode ? 'Zum hellen Design wechseln' : 'Zum dunklen Design wechseln'}
                >
                  {darkMode ? <Sun className="w-5 h-5 text-amber-400" /> : <Moon className="w-5 h-5" />}
                </button>
              </div>

            </div>

            {/* Navigation Tabs */}
            <nav className="mt-4 flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => setActiveTab(item.id)}
                    className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap transition cursor-pointer ${
                      active
                        ? 'bg-blue-900 text-white dark:bg-blue-700 shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    <Icon className={`w-4 h-4 ${active ? 'text-red-400' : ''}`} />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>
        </header>

        {/* MAIN CONTENT */}
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">

          {/* TAB 1: ÜBERSICHT */}
          {activeTab === 'overview' && (
            <div className="space-y-6">

              {/* KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 shadow-sm relative overflow-hidden">
                  <div className="absolute top-0 right-0 w-24 h-24 bg-blue-600/10 rounded-bl-full -mr-4 -mt-4" />
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Tabellenplatz & Form
                    </span>
                    <div className="p-2 rounded-lg bg-blue-50 dark:bg-blue-950/80 text-blue-700 dark:text-blue-300">
                      <Trophy className="w-5 h-5" />
                    </div>
                  </div>
                  <div className="mt-2.5 flex items-baseline gap-2">
                    <span className="text-3xl font-black text-slate-900 dark:text-white">Platz {djRow.rank || '–'}</span>
                    <span className="text-sm font-medium text-slate-500 dark:text-slate-400">von {Math.max(leagueSize, 10)}</span>
                  </div>
                  <div className="mt-2.5 flex items-center justify-between">
                    <span className="text-xs text-slate-500 dark:text-slate-400">Form (letzte 5):</span>
                    {djRow.form.length ? <FormBadges formArray={djRow.form} /> : <span className="text-xs text-slate-400">–</span>}
                  </div>
                </div>

                <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 shadow-sm relative overflow-hidden">
                  <div className="absolute top-0 right-0 w-24 h-24 bg-red-600/10 rounded-bl-full -mr-4 -mt-4" />
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Bilanz & Punkte
                    </span>
                    <div className="p-2 rounded-lg bg-red-50 dark:bg-red-950/80 text-red-600 dark:text-red-400">
                      <Award className="w-5 h-5" />
                    </div>
                  </div>
                  <div className="mt-2.5 flex items-baseline gap-2">
                    <span className="text-3xl font-black text-slate-900 dark:text-white">
                      {djRow.ptsPlus}:{djRow.ptsMinus}
                    </span>
                    <span className="text-sm font-semibold text-red-600 dark:text-red-400">{djRow.played ? `${Math.round((djRow.wins / djRow.played) * 100)}% Siege` : ''}</span>
                  </div>
                  <p className="mt-2.5 text-xs text-slate-500 dark:text-slate-400">
                    {djRow.wins} Siege • {djRow.draws} Remis • {djRow.losses} Niederlagen ({djRow.played} Begegnungen)
                  </p>
                </div>

                <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 shadow-sm relative overflow-hidden">
                  <div className="absolute top-0 right-0 w-24 h-24 bg-emerald-500/10 rounded-bl-full -mr-4 -mt-4" />
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Relative Spielstärke
                    </span>
                    <div className="p-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/80 text-emerald-600 dark:text-emerald-400">
                      <Gauge className="w-5 h-5" />
                    </div>
                  </div>
                  <div className="mt-2.5 flex items-baseline gap-2">
                    <span className="text-3xl font-black text-slate-900 dark:text-white">
                      {latestPowerPoint ? fmt1(latestPowerPoint.rss) : '–'}
                    </span>
                    <span className="text-sm font-semibold text-emerald-600 dark:text-emerald-400">/ 100 Pkt</span>
                  </div>
                  <p className="mt-2.5 text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                    {gameLog.length ? 'Aus letzten 2 Begegnungen & Gegnerplatz' : 'Noch keine Begegnungen gespielt'}
                  </p>
                </div>

                <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 shadow-sm relative overflow-hidden">
                  <div className="absolute top-0 right-0 w-24 h-24 bg-indigo-500/10 rounded-bl-full -mr-4 -mt-4" />
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Spielbilanz (Ø Spiele)
                    </span>
                    <div className="p-2 rounded-lg bg-indigo-50 dark:bg-indigo-950/80 text-indigo-600 dark:text-indigo-400">
                      <Flame className="w-5 h-5" />
                    </div>
                  </div>
                  <div className="mt-2.5 flex items-baseline gap-2">
                    <span className="text-3xl font-black text-slate-900 dark:text-white">
                      {scopedMetrics.played ? scopedMetrics.avgMf : '–'}
                    </span>
                    <span className="text-sm font-medium text-slate-500 dark:text-slate-400">Ø gew. Spiele / Begegnung</span>
                  </div>
                  <p className="mt-2.5 text-xs text-slate-500 dark:text-slate-400">
                    {scopedMetrics.mf}:{scopedMetrics.ma} Spiele gesamt ({scopedMetrics.played} Begegnungen)
                  </p>
                </div>
              </div>

              {/* NEXT MATCH HERO + LAST RESULTS */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

                <div className="lg:col-span-2 rounded-2xl bg-gradient-to-br from-blue-950 via-slate-900 to-blue-900 text-white p-6 sm:p-7 shadow-lg border border-blue-800/60 relative overflow-hidden flex flex-col justify-between">
                  <div className="absolute -right-12 -bottom-12 w-56 h-56 rounded-full bg-red-600/15 blur-2xl pointer-events-none" />

                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-red-600 text-white shadow">
                        <Clock className="w-3.5 h-3.5" />
                        {nextMatch ? `Spieltag ${nextMatchDayNo} • ${nextMatch.isHome ? 'Heimspiel' : 'Auswärtsspiel'}` : 'Winterpause'}
                      </span>
                      <button
                        onClick={() => setActiveTab('analytics')}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-red-300 hover:text-white bg-white/10 px-3 py-1 rounded-full transition cursor-pointer"
                      >
                        <Swords className="w-3.5 h-3.5" /> Zum Verlaufs-Check
                      </button>
                    </div>

                    <div className="my-5 grid grid-cols-1 sm:grid-cols-7 items-center gap-4 bg-white/5 backdrop-blur-sm rounded-2xl p-4 sm:p-5 border border-white/10">
                      <div className="sm:col-span-3 text-center sm:text-left">
                        <span className="text-xs uppercase tracking-wider text-blue-300 font-semibold">Heim</span>
                        <h3 className="text-lg sm:text-xl font-extrabold mt-0.5 leading-snug">
                          {nextMatch ? nextMatch.homeTeam : (lastGame ? lastGame.opponent : '–')}
                        </h3>
                      </div>

                      <div className="sm:col-span-1 flex flex-col items-center justify-center">
                        <span className="px-3 py-1 rounded-lg bg-red-600/90 text-white font-black text-sm tracking-widest">
                          VS
                        </span>
                      </div>

                      <div className="sm:col-span-3 text-center sm:text-right">
                        <span className="text-xs uppercase tracking-wider text-red-300 font-semibold">Gast</span>
                        <h3 className="text-lg sm:text-xl font-extrabold mt-0.5 text-white leading-snug">
                          {nextMatch ? nextMatch.awayTeam : team.info.name}
                        </h3>
                      </div>
                    </div>
                  </div>

                  <div className="mt-2 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                    <div className="space-y-1.5 text-sm text-blue-100">
                      <div className="flex items-center gap-2 font-semibold text-white">
                        <Calendar className="w-4 h-4 text-red-400 flex-shrink-0" />
                        <span>{nextMatch ? `${nextMatch.dateStr} • Anpfiff: ${nextMatch.timeStr}` : 'Nächster Termin folgt nach der Winterpause'}</span>
                      </div>
                      <div className="flex items-center gap-2 text-blue-200 text-xs sm:text-sm">
                        <MapPin className="w-4 h-4 text-red-400 flex-shrink-0" />
                        <span>{nextMatch?.venue ?? 'DJK Sporthalle Vogelstang, Sachsenstr. 101, Mannheim'}</span>
                        {nextMatch && (
                          <a
                            href={`https://www.google.com/maps/search/?api=1&query=${nextMatch.mapsQuery}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-semibold text-red-300 hover:text-white underline ml-1"
                          >
                            Route <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    </div>

                    {!nextMatch ? (
                      <div className="px-3.5 py-2 rounded-xl bg-emerald-600/30 border border-emerald-400/40 text-xs font-semibold text-emerald-200">
                        Alle hinterlegten Begegnungen gespielt – Rückrunde startet nach der Winterpause
                      </div>
                    ) : !countdown.isPast ? (
                      <div className="flex items-center gap-2 self-start sm:self-auto">
                        {[
                          { label: 'Tage', val: countdown.days },
                          { label: 'Std', val: countdown.hours },
                          { label: 'Min', val: countdown.minutes },
                          { label: 'Sek', val: countdown.seconds },
                        ].map((unit, idx) => (
                          <div
                            key={idx}
                            className="w-14 sm:w-16 bg-slate-950/70 border border-blue-700/50 rounded-xl py-2 px-1 text-center shadow-inner"
                          >
                            <div className="text-lg sm:text-xl font-black text-white tabular-nums">
                              {String(unit.val).padStart(2, '0')}
                            </div>
                            <div className="text-[10px] uppercase tracking-wider text-blue-300 font-semibold">
                              {unit.label}
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="px-3.5 py-2 rounded-xl bg-emerald-600/30 border border-emerald-400/40 text-xs font-semibold text-emerald-200">
                        Spieltag erreicht
                      </div>
                    )}
                  </div>
                </div>

                {/* Quick Snapshot: letzte Ergebnisse */}
                <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3 mb-4">
                      <h2 className="font-bold text-base flex items-center gap-2">
                        <FileText className="w-5 h-5 text-red-600" />
                        Letzte Ergebnisse
                      </h2>
                      <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-blue-100 text-blue-900 dark:bg-blue-950 dark:text-blue-200">
                        {gameLog.length} Begegnungen
                      </span>
                    </div>

                    <div className="space-y-2.5">
                      {matches.filter((m) => m.status === 'completed').slice(0, 3).map((m) => (
                        <div
                          key={m.id}
                          className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60"
                        >
                          <div className="min-w-0">
                            <div className="text-xs sm:text-sm font-bold truncate">
                              {m.isHome ? m.awayTeam : m.homeTeam}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">{m.dateStr} • {m.isHome ? 'Heim' : 'Auswärts'}</div>
                          </div>
                          <span
                            className={`text-sm font-black tabular-nums ${
                              m.resultType === 'win' ? 'text-emerald-600 dark:text-emerald-400' : m.resultType === 'draw' ? 'text-amber-500' : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {m.score}
                          </span>
                        </div>
                      ))}
                      {!matches.some((m) => m.status === 'completed') && (
                        <p className="text-xs text-slate-500 dark:text-slate-400">Noch keine Ergebnisse im Snapshot hinterlegt.</p>
                      )}
                    </div>

                    {team.info.contact && (
                      <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 flex justify-between">
                        <span>Mannschaftskontakt:</span>
                        <strong className="text-slate-800 dark:text-slate-200">{team.info.contact}</strong>
                      </div>
                    )}
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                    <button
                      onClick={() => setActiveTab('analytics')}
                      className="text-xs font-bold text-red-600 dark:text-red-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      Alle Saison-Charts öffnen <ChevronRight className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => setActiveTab('schedule')}
                      className="text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      Spielplan
                    </button>
                  </div>
                </div>
              </div>

              {/* HEAD-TO-HEAD gegen nächsten Gegner inkl. Prognose */}
              {team.h2h && (
                <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800 mb-4">
                    <div className="min-w-0">
                      <span className="text-xs font-bold uppercase tracking-wider text-red-600 dark:text-red-400">
                        Nächster Gegner • {team.h2h.dateStr}, {team.h2h.timeStr} • {team.h2h.isHome ? 'Heim' : 'Auswärts'}
                      </span>
                      <h2 className="text-lg sm:text-xl font-extrabold flex items-center gap-2 mt-0.5">
                        <Swords className="w-5 h-5 text-red-600" />
                        Head-to-Head: {team.h2h.opponent}
                      </h2>
                    </div>
                    <div className="text-center">
                      <div className="text-2xl font-black tabular-nums text-slate-900 dark:text-white">
                        {team.h2h.prediction.predictedOwn}:{team.h2h.prediction.predictedOpponent}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        Prognose {Math.round(team.h2h.prediction.winProb * 100)} % Sieg-Wahrscheinlichkeit
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60 p-4 text-center">
                      <div className="text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400 font-bold mb-1">Duell-Bilanz</div>
                      {team.h2h.played ? (
                        <>
                          <div className="text-xl font-black tabular-nums">
                            <span className="text-emerald-600">{team.h2h.wins}</span>:<span className="text-amber-500">{team.h2h.draws}</span>:<span className="text-rose-600 dark:text-rose-400">{team.h2h.losses}</span>
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                            S:U:N aus {team.h2h.played} Begegnung{team.h2h.played === 1 ? '' : 'en'} • Spiele {team.h2h.mf}:{team.h2h.ma}
                          </div>
                        </>
                      ) : (
                        <div className="text-sm text-slate-500 dark:text-slate-400">Noch kein Duell in dieser Saison</div>
                      )}
                    </div>
                    <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60 p-4 text-center">
                      <div className="text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400 font-bold mb-1">Letztes Duell</div>
                      {team.h2h.lastMeeting ? (
                        <>
                          <div className="text-xl font-black tabular-nums text-slate-900 dark:text-white">{team.h2h.lastMeeting.score}</div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{team.h2h.lastMeeting.date}</div>
                        </>
                      ) : (
                        <div className="text-sm text-slate-500 dark:text-slate-400">–</div>
                      )}
                    </div>
                    <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60 p-4">
                      <div className="text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400 font-bold mb-2 text-center">Sieg-Wahrscheinlichkeit</div>
                      <div className="h-3 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${team.h2h.prediction.winProb >= 0.5 ? 'bg-emerald-500' : 'bg-rose-500'}`}
                          style={{ width: `${Math.round(team.h2h.prediction.winProb * 100)}%` }}
                        />
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5 text-center">{team.h2h.prediction.note}</div>
                    </div>
                  </div>
                </div>
              )}

              {/* DUAL TIME-SERIES PREVIEW */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm">
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-blue-700 dark:text-blue-400">
                        Saisonverlauf • Spieltag 1 – {gameLog.length || '–'}
                      </span>
                      <h2 className="text-base sm:text-lg font-extrabold flex items-center gap-2">
                        <LineChartIcon className="w-5 h-5 text-red-600" />
                        Tabellenposition im Zeitverlauf
                      </h2>
                    </div>
                    <button
                      onClick={() => setActiveTab('analytics')}
                      className="text-xs font-bold px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-red-50 dark:hover:bg-red-950/50 text-red-600 dark:text-red-400 transition cursor-pointer"
                    >
                      Detail-Analyse →
                    </button>
                  </div>

                  {gameLog.length ? (
                    <>
                      <div className="h-52 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <LineChart data={rankTimelineData} margin={{ top: 10, right: 14, left: -20, bottom: 0 }}>
                            <ReferenceArea y1={zoneEdges[0]} y2={zoneEdges[1]} fill="#10b981" fillOpacity={0.07} />
                            <ReferenceArea y1={zoneEdges[1]} y2={zoneEdges[2]} fill="#3b82f6" fillOpacity={0.05} />
                            <ReferenceArea y1={zoneEdges[2]} y2={zoneEdges[3]} fill="#ef4444" fillOpacity={0.06} />
                            <CartesianGrid strokeDasharray="3 3" stroke={darkMode ? '#1e293b' : '#e2e8f0'} />
                            <XAxis dataKey="shortLabel" tick={{ fontSize: 11, fill: darkMode ? '#94a3b8' : '#475569', fontWeight: 600 }} />
                            <YAxis reversed domain={[1, Math.max(leagueSize, 2)]} ticks={rankTicks} tick={{ fontSize: 11, fill: darkMode ? '#94a3b8' : '#475569' }} />
                            <Tooltip content={<CustomRankTimelineTooltip />} />
                            <Legend wrapperStyle={{ fontSize: '11px' }} />
                            <Line
                              type="monotone"
                              dataKey="djRank"
                              name={team.shortName}
                              stroke="#dc2626"
                              strokeWidth={3}
                              dot={{ r: 4.5, fill: '#dc2626', stroke: '#ffffff', strokeWidth: 1.5 }}
                              activeDot={{ r: 6.5 }}
                            />
                          </LineChart>
                        </ResponsiveContainer>
                      </div>
                      <div className="mt-2 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                        <span>Bestwert: <strong className="text-slate-800 dark:text-slate-200">Platz {bestRank || '–'} (ST {bestRankDay || '–'})</strong></span>
                        <span>Aktuell <strong className="text-red-600 dark:text-red-400">Platz {djRow.rank}</strong></span>
                      </div>
                    </>
                  ) : (
                    <p className="text-sm text-slate-500 dark:text-slate-400 py-10 text-center">Noch keine Begegnungen gespielt – Chart erscheint nach dem ersten Spieltag.</p>
                  )}
                </div>

                <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm">
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                        Letzte 2 Ergebnisse + Gegner-Tabellenplatz
                      </span>
                      <h2 className="text-base sm:text-lg font-extrabold flex items-center gap-2">
                        <Gauge className="w-5 h-5 text-blue-700 dark:text-blue-400" />
                        Relative Spielstärke (Power-Index)
                      </h2>
                    </div>
                    <button
                      onClick={() => setActiveTab('analytics')}
                      className="text-xs font-bold px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-blue-950/50 text-blue-700 dark:text-blue-300 transition cursor-pointer"
                    >
                      Formel & Details →
                    </button>
                  </div>

                  {gameLog.length ? (
                    <>
                      <div className="h-52 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <ComposedChart data={relativeStrengthTimelineData} margin={{ top: 10, right: 14, left: -20, bottom: 0 }}>
                            <CartesianGrid strokeDasharray="3 3" stroke={darkMode ? '#1e293b' : '#e2e8f0'} />
                            <XAxis dataKey="shortLabel" tick={{ fontSize: 11, fill: darkMode ? '#94a3b8' : '#475569', fontWeight: 600 }} />
                            <YAxis domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} tick={{ fontSize: 11, fill: darkMode ? '#94a3b8' : '#475569' }} />
                            <Tooltip content={<CustomRelativeStrengthTooltip />} />
                            <ReferenceLine y={50} stroke="#64748b" strokeDasharray="4 4" />
                            <Bar dataKey="opponentStrengthIdx" name="Gegnerstärke" fill={darkMode ? '#334155' : '#cbd5e1'} fillOpacity={0.55} maxBarSize={22} radius={[4, 4, 0, 0]} />
                            <Line type="monotone" dataKey="rss" name="Relative Spielstärke" stroke="#1d4ed8" strokeWidth={3} dot={{ r: 4.5, fill: '#dc2626', stroke: '#ffffff', strokeWidth: 1.5 }} activeDot={{ r: 6.5 }} />
                          </ComposedChart>
                        </ResponsiveContainer>
                      </div>
                      <div className="mt-2 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                        <span>Ligaschnitt: <strong>50,0</strong> • Peak: <strong className="text-emerald-600">{peakPowerPoint ? fmt1(peakPowerPoint.rss) : '–'}</strong></span>
                        <span>Aktuell: <strong className="text-blue-700 dark:text-blue-400">{latestPowerPoint ? `${fmt1(latestPowerPoint.rss)} / 100` : '–'}</strong></span>
                      </div>
                    </>
                  ) : (
                    <p className="text-sm text-slate-500 dark:text-slate-400 py-10 text-center">Noch keine Begegnungen gespielt – Chart erscheint nach dem ersten Spieltag.</p>
                  )}
                </div>
              </div>

              {/* TABLE EXCERPT + BILANZ */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">

                <div className="lg:col-span-7 bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="text-base sm:text-lg font-bold flex items-center gap-2">
                      <Trophy className="w-5 h-5 text-blue-700 dark:text-blue-400" />
                      Tabelle {team.shortName}
                    </h2>
                    <button
                      onClick={() => setActiveTab('standings')}
                      className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition cursor-pointer"
                    >
                      Heim / Auswärts / Gesamt
                    </button>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs sm:text-sm">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                          <th className="py-2.5 px-2 font-semibold">Pl.</th>
                          <th className="py-2.5 px-2 font-semibold">Mannschaft</th>
                          <th className="py-2.5 px-2 font-semibold text-center">Beg.</th>
                          <th className="py-2.5 px-2 font-semibold text-center">Spiele</th>
                          <th className="py-2.5 px-2 font-semibold text-center hidden sm:table-cell">Form</th>
                          <th className="py-2.5 px-2 font-semibold text-right">Pkt.</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                        {standings.map((row) => (
                          <tr
                            key={row.team}
                            className={
                              row.isDjk
                                ? 'bg-red-50/90 dark:bg-red-950/40 font-bold text-slate-900 dark:text-white'
                                : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                            }
                          >
                            <td className="py-2.5 px-2">
                              <span className={`inline-flex items-center justify-center w-6 h-6 rounded-md text-xs font-bold ${row.isDjk ? 'bg-red-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'}`}>
                                {row.rank}
                              </span>
                            </td>
                            <td className="py-2.5 px-2">
                              <div className="flex items-center gap-2">
                                <span className="truncate max-w-[220px]">{row.team}</span>
                                {row.isDjk && (
                                  <span className="hidden md:inline-block text-[10px] px-1.5 py-0.5 rounded bg-blue-900 text-white uppercase">DJK</span>
                                )}
                              </div>
                            </td>
                            <td className="py-2.5 px-2 text-center">{row.played}</td>
                            <td className="py-2.5 px-2 text-center tabular-nums">
                              {row.matchesFor !== null && row.matchesAgainst !== null ? `${row.matchesFor}:${row.matchesAgainst}` : '–'}
                            </td>
                            <td className="py-2.5 px-2 text-center hidden sm:table-cell">
                              {row.form.length ? <FormBadges formArray={row.form} /> : <span className="text-slate-400">–</span>}
                            </td>
                            <td className="py-2.5 px-2 text-right font-bold tabular-nums">
                              {row.ptsPlus}:{row.ptsMinus}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {team.partialTable && (
                    <p className="mt-3 text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                      <Info className="w-3.5 h-3.5 flex-shrink-0" />
                      Snapshot enthält die eigene Tabellenzeile – vollständige Liga-Tabelle siehe battv.de, Sport (Link im Tab „Verein & Assistent“). `npm run fetch:data` lädt den vollständigen Snapshot.
                    </p>
                  )}
                </div>

                <div className="lg:col-span-5 bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-4">
                      <h2 className="text-base sm:text-lg font-bold flex items-center gap-2">
                        <FileText className="w-5 h-5 text-red-600" />
                        Bilanz im Snapshot
                      </h2>
                      <div className="inline-flex rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5">
                        {[['all', 'Gesamt'], ['home', 'Heim'], ['away', 'Auswärts']].map(([id, label]) => (
                          <button
                            key={id}
                            onClick={() => setStatsScope(id as string)}
                            className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition cursor-pointer ${statsScope === id ? 'bg-white dark:bg-slate-900 text-blue-900 dark:text-white shadow-sm' : 'text-slate-500 dark:text-slate-400'}`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5 text-xs">
                      <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60">
                        <span className="text-slate-500 dark:text-slate-400 block">Begegnungen</span>
                        <strong className="text-base text-slate-900 dark:text-white">{scopedMetrics.played}</strong>
                      </div>
                      <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60">
                        <span className="text-slate-500 dark:text-slate-400 block">Siege / Remis / Ndl.</span>
                        <strong className="text-base text-slate-900 dark:text-white">{scopedMetrics.wins} / {scopedMetrics.draws} / {scopedMetrics.losses}</strong>
                      </div>
                      <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60">
                        <span className="text-slate-500 dark:text-slate-400 block">Spiele</span>
                        <strong className="text-base text-slate-900 dark:text-white">{scopedMetrics.mf}:{scopedMetrics.ma}</strong>
                      </div>
                      <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60">
                        <span className="text-slate-500 dark:text-slate-400 block">Punkte</span>
                        <strong className="text-base text-slate-900 dark:text-white">{scopedMetrics.ptsPlus}:{scopedMetrics.ptsMinus}</strong>
                      </div>
                      <div className="p-3 rounded-xl bg-blue-50/70 dark:bg-blue-950/40 col-span-2">
                        <span className="text-slate-500 dark:text-slate-400 block">Ø Spiele pro Begegnung</span>
                        <strong className="text-blue-900 dark:text-blue-200">{scopedMetrics.avgMf} gewonnen : {scopedMetrics.avgMa} verloren</strong>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* SPIELLOKALE & TRAINING */}
              <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                  <h2 className="text-base sm:text-lg font-bold flex items-center gap-2">
                    <MapPin className="w-5 h-5 text-red-600" />
                    Spiellokale & Trainingszeiten
                  </h2>
                  {team.info.contact && (
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      Mannschaftskontakt {team.shortName}: <strong>{team.info.contact}</strong>
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {VENUES.map((v) => (
                    <div key={v.name} className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60">
                      <div className="text-sm font-extrabold">{v.name}</div>
                      <div className="text-xs text-slate-600 dark:text-slate-300 mt-1">{v.address}</div>
                      <a
                        href={v.mapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-2 px-3 py-1.5 rounded-lg text-xs font-bold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-red-500 text-blue-900 dark:text-blue-300 inline-flex items-center gap-1 transition"
                      >
                        <Navigation className="w-3.5 h-3.5 text-red-600" /> Maps
                      </a>
                    </div>
                  ))}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4">
                  {TRAINING_SCHEDULE.map((t) => (
                    <div key={t.day} className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60">
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded text-[11px] font-extrabold uppercase bg-blue-900 text-white">{t.day}</span>
                        <span className="text-xs font-bold">{t.time}</span>
                      </div>
                      <div className="text-xs text-slate-600 dark:text-slate-300 mt-1 font-medium">{t.venue} • {t.address}</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* LIGA-VERGLEICH BALKENCHART */}
              <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                  <div>
                    <h2 className="text-base sm:text-lg font-bold flex items-center gap-2">
                      <TrendingUp className="w-5 h-5 text-red-600" />
                      Liga-Vergleich {standings.length > 1 ? `aller ${standings.length} Teams` : '(Snapshot-Auszug)'}
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                      Vergleich nach Spieldifferenz, gewonnenen und verlorenen Spielen
                    </p>
                  </div>

                  <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1 self-start">
                    {[
                      { id: 'diff', label: 'Spieldifferenz' },
                      { id: 'matchesFor', label: 'Gew. Spiele' },
                      { id: 'matchesAgainst', label: 'Verl. Spiele' },
                    ].map((tab) => (
                      <button
                        key={tab.id}
                        onClick={() => setChartMetric(tab.id)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                          chartMetric === tab.id
                            ? 'bg-white dark:bg-slate-900 text-blue-900 dark:text-white shadow-sm'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-3">
                  {chartData.map((row, idx) => {
                    const mf = row.matchesFor ?? 0;
                    const ma = row.matchesAgainst ?? 0;
                    const diff = (row.diff ?? mf - ma);
                    if (chartMetric === 'diff') {
                      const pct = Math.min(Math.abs(diff) / maxAbsDiff, 1) * 50;
                      const isPositive = diff >= 0;
                      return (
                        <div key={row.team} className={`p-2.5 rounded-xl transition ${row.isDjk ? 'bg-red-50/90 dark:bg-red-950/30 border border-red-300 dark:border-red-800/70' : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'}`}>
                          <div className="flex items-center justify-between text-xs sm:text-sm mb-1.5">
                            <span className={`truncate pr-2 ${row.isDjk ? 'font-extrabold text-red-700 dark:text-red-300' : 'font-medium'}`}>
                              {idx + 1}. {row.team}
                            </span>
                            <span className={`font-bold tabular-nums ${isPositive ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                              {diff > 0 ? `+${diff}` : diff} ({mf}:{ma})
                            </span>
                          </div>
                          <div className="relative h-3.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                            <div className="absolute left-1/2 top-0 bottom-0 w-0.5 bg-slate-300 dark:bg-slate-600 z-10" />
                            {isPositive ? (
                              <div style={{ left: '50%', width: `${pct}%` }} className={`absolute top-0 bottom-0 rounded-r-full transition-all duration-500 ${row.isDjk ? 'bg-red-600' : 'bg-emerald-500'}`} />
                            ) : (
                              <div style={{ left: `${50 - pct}%`, width: `${pct}%` }} className={`absolute top-0 bottom-0 rounded-l-full transition-all duration-500 ${row.isDjk ? 'bg-red-600' : 'bg-blue-800 dark:bg-blue-600'}`} />
                            )}
                          </div>
                        </div>
                      );
                    }

                    const val = chartMetric === 'matchesFor' ? mf : ma;
                    const perGame = row.played ? (val / row.played).toFixed(1).replace('.', ',') : '–';
                    const widthPct = Math.min((val / maxMatches) * 100, 100);

                    return (
                      <div key={row.team} className={`p-2.5 rounded-xl transition ${row.isDjk ? 'bg-red-50/90 dark:bg-red-950/30 border border-red-300 dark:border-red-800/70' : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'}`}>
                        <div className="flex items-center justify-between text-xs sm:text-sm mb-1.5">
                          <span className={`truncate pr-2 ${row.isDjk ? 'font-extrabold text-red-700 dark:text-red-300' : 'font-medium'}`}>
                            {idx + 1}. {row.team}
                          </span>
                          <span className="font-bold tabular-nums">
                            {val} {chartMetric === 'matchesFor' ? 'gew. Spiele' : 'verl. Spiele'} (Ø {perGame}/Beg.)
                          </span>
                        </div>
                        <div className="h-3.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                          <div
                            style={{ width: `${widthPct}%` }}
                            className={`h-full rounded-full transition-all duration-500 ${
                              row.isDjk
                                ? 'bg-gradient-to-r from-red-600 to-red-500'
                                : chartMetric === 'matchesFor'
                                ? 'bg-blue-700 dark:bg-blue-500'
                                : 'bg-slate-500 dark:bg-slate-600'
                            }`}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

            </div>
          )}

          {/* TAB 2: STATISTIKEN & ANALYSE */}
          {activeTab === 'analytics' && (
            <div className="space-y-6">

              <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">

                {/* CHART A: Tabellenposition im Saisonverlauf */}
                <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between">
                  <div>
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
                      <div>
                        <span className="text-xs font-bold uppercase tracking-wider text-red-600 dark:text-red-400">
                          Zeitverlauf • {team.info.league}
                        </span>
                        <h3 className="text-lg sm:text-xl font-extrabold flex items-center gap-2 mt-0.5">
                          <LineChartIcon className="w-5 h-5 text-red-600" />
                          Tabellenposition im Saisonverlauf (ST 1 – {gameLog.length || '–'})
                        </h3>
                      </div>

                      <div className="flex flex-col gap-1 self-start">
                        <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          Vergleichsteam einblenden:
                        </label>
                        <select
                          value={compareOpponent}
                          onChange={(e) => setCompareOpponent(e.target.value)}
                          className="px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-red-500 cursor-pointer"
                        >
                          <option value="none">Kein Vergleich</option>
                          {standings.filter((t) => !t.isDjk).map((t) => (
                            <option key={t.team} value={t.team}>#{t.rank} {t.team}</option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="mt-3 mb-2 flex flex-wrap items-center gap-2 text-[11px]">
                      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300 border border-emerald-200/60 dark:border-emerald-800/50">
                        <span className="w-2 h-2 rounded-full bg-emerald-500" /> oberes Drittel
                      </span>
                      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-blue-50 text-blue-800 dark:bg-blue-950/50 dark:text-blue-300 border border-blue-200/60 dark:border-blue-800/50">
                        <span className="w-2 h-2 rounded-full bg-blue-500" /> Mittelfeld
                      </span>
                      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-rose-50 text-rose-800 dark:bg-rose-950/50 dark:text-rose-300 border border-rose-200/60 dark:border-rose-800/50">
                        <span className="w-2 h-2 rounded-full bg-rose-500" /> unteres Drittel
                      </span>
                    </div>

                    {gameLog.length ? (
                      <div className="h-72 sm:h-80 w-full mt-2">
                        <ResponsiveContainer width="100%" height="100%">
                          <LineChart data={rankTimelineData} margin={{ top: 12, right: 18, left: -12, bottom: 5 }}>
                            <ReferenceArea y1={zoneEdges[0]} y2={zoneEdges[1]} fill="#10b981" fillOpacity={darkMode ? 0.1 : 0.08} />
                            <ReferenceArea y1={zoneEdges[1]} y2={zoneEdges[2]} fill="#3b82f6" fillOpacity={darkMode ? 0.08 : 0.06} />
                            <ReferenceArea y1={zoneEdges[2]} y2={zoneEdges[3]} fill="#f43f5e" fillOpacity={darkMode ? 0.1 : 0.07} />
                            <CartesianGrid strokeDasharray="3 3" stroke={darkMode ? '#1e293b' : '#e2e8f0'} />
                            <XAxis dataKey="shortLabel" tick={{ fontSize: 11, fill: darkMode ? '#cbd5e1' : '#334155', fontWeight: 700 }} />
                            <YAxis reversed domain={[1, Math.max(leagueSize, 2)]} ticks={rankTicks} tickFormatter={(v) => `#${v}`} tick={{ fontSize: 11, fill: darkMode ? '#cbd5e1' : '#334155', fontWeight: 700 }} />
                            <Tooltip content={<CustomRankTimelineTooltip />} />
                            <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '6px' }} />
                            {compareOpponent !== 'none' && (
                              <Line type="monotone" dataKey="compRank" name={compareOpponent} stroke="#2563eb" strokeWidth={2.5} strokeDasharray="5 5" dot={{ r: 3.5, fill: '#2563eb' }} activeDot={{ r: 5.5 }} />
                            )}
                            <Line type="monotone" dataKey="djRank" name={team.shortName} stroke="#dc2626" strokeWidth={3.5} dot={{ r: 5, fill: '#dc2626', stroke: '#ffffff', strokeWidth: 2 }} activeDot={{ r: 7.5, fill: '#dc2626', stroke: '#ffffff', strokeWidth: 2 }} />
                          </LineChart>
                        </ResponsiveContainer>
                      </div>
                    ) : (
                      <p className="text-sm text-slate-500 dark:text-slate-400 py-16 text-center">Noch keine Begegnungen gespielt.</p>
                    )}
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 grid grid-cols-3 gap-2 text-xs">
                    <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                      <span className="text-slate-500 block text-[11px]">Höchste Platzierung</span>
                      <strong className="text-emerald-600 dark:text-emerald-400 text-sm">Platz {bestRank || '–'} (ST {bestRankDay || '–'})</strong>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                      <span className="text-slate-500 block text-[11px]">Saison-Korridor</span>
                      <strong className="text-slate-900 dark:text-white text-sm">Platz {bestRank || '–'} – {worstRank || '–'}</strong>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                      <span className="text-slate-500 block text-[11px]">Aktuell</span>
                      <strong className="text-red-600 dark:text-red-400 text-sm">Platz {djRow.rank} ({djRow.ptsPlus}:{djRow.ptsMinus} Pkt)</strong>
                    </div>
                  </div>
                </div>

                {/* CHART B: Relative Spielstärke */}
                <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between">
                  <div>
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
                      <div>
                        <span className="text-xs font-bold uppercase tracking-wider text-blue-700 dark:text-blue-400">
                          Gegnergewichteter Form-Indikator (Skala 0 – 100)
                        </span>
                        <h3 className="text-lg sm:text-xl font-extrabold flex items-center gap-2 mt-0.5">
                          <Gauge className="w-5 h-5 text-blue-700 dark:text-blue-400" />
                          Relative Spielstärke (Power-Index)
                        </h3>
                      </div>

                      <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1 self-start flex-shrink-0">
                        <button
                          onClick={() => setPowerWeightMode('50-50')}
                          className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer ${powerWeightMode === '50-50' ? 'bg-blue-900 text-white dark:bg-red-600 shadow-xs' : 'text-slate-600 dark:text-slate-400'}`}
                          title="Beide letzten Begegnungen fließen zu je 50% ein"
                        >
                          50/50 Gleich
                        </button>
                        <button
                          onClick={() => setPowerWeightMode('60-40')}
                          className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer ${powerWeightMode === '60-40' ? 'bg-blue-900 text-white dark:bg-red-600 shadow-xs' : 'text-slate-600 dark:text-slate-400'}`}
                          title="60% Fokus auf die aktuellste Begegnung, 40% auf das Vorspiel"
                        >
                          60/40 Aktuell
                        </button>
                      </div>
                    </div>

                    <div className="mt-3 mb-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          onClick={() => setShowSingleMatchScore(!showSingleMatchScore)}
                          className={`px-2.5 py-1 rounded-lg font-semibold border transition cursor-pointer ${showSingleMatchScore ? 'bg-emerald-50 text-emerald-800 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800' : 'bg-slate-100 text-slate-500 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700'}`}
                        >
                          {showSingleMatchScore ? '✓' : '+'} Einzelspiel-Wert (S_t)
                        </button>
                        <button
                          onClick={() => setShowOpponentStrengthBars(!showOpponentStrengthBars)}
                          className={`px-2.5 py-1 rounded-lg font-semibold border transition cursor-pointer ${showOpponentStrengthBars ? 'bg-slate-200/80 text-slate-800 border-slate-300 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-600' : 'bg-slate-100 text-slate-500 border-slate-200 dark:bg-slate-800/40 dark:text-slate-400 dark:border-slate-700'}`}
                        >
                          {showOpponentStrengthBars ? '✓' : '+'} Gegnerstärke-Balken
                        </button>
                      </div>
                      <span className="text-slate-500 dark:text-slate-400 font-semibold">Liga-Mittelwert = 50,0</span>
                    </div>

                    {gameLog.length ? (
                      <div className="h-72 sm:h-80 w-full mt-2">
                        <ResponsiveContainer width="100%" height="100%">
                          <ComposedChart data={relativeStrengthTimelineData} margin={{ top: 12, right: 18, left: -12, bottom: 5 }}>
                            <ReferenceArea y1={50} y2={100} fill="#10b981" fillOpacity={darkMode ? 0.06 : 0.04} />
                            <ReferenceArea y1={0} y2={50} fill="#f59e0b" fillOpacity={darkMode ? 0.05 : 0.03} />
                            <CartesianGrid strokeDasharray="3 3" stroke={darkMode ? '#1e293b' : '#e2e8f0'} />
                            <XAxis dataKey="shortLabel" tick={{ fontSize: 11, fill: darkMode ? '#cbd5e1' : '#334155', fontWeight: 700 }} />
                            <YAxis domain={[0, 100]} ticks={[0, 20, 40, 50, 60, 80, 100]} tick={{ fontSize: 11, fill: darkMode ? '#cbd5e1' : '#334155', fontWeight: 700 }} />
                            <Tooltip content={<CustomRelativeStrengthTooltip />} />
                            <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '6px' }} />
                            <ReferenceLine y={50} stroke={darkMode ? '#94a3b8' : '#475569'} strokeDasharray="5 5" strokeWidth={1.5} />
                            {showOpponentStrengthBars && (
                              <Bar dataKey="opponentStrengthIdx" name="Gegnerstärke-Index (#1=100)" fill={darkMode ? '#334155' : '#cbd5e1'} fillOpacity={0.6} maxBarSize={26} radius={[5, 5, 0, 0]} />
                            )}
                            {showSingleMatchScore && (
                              <Line type="monotone" dataKey="singleScore" name="Einzelwert S_t" stroke="#10b981" strokeWidth={1.5} strokeDasharray="4 4" dot={{ r: 2.5, fill: '#10b981' }} />
                            )}
                            <Line type="monotone" dataKey="rss" name="Relative Spielstärke" stroke="#1d4ed8" strokeWidth={3.5} dot={{ r: 5, fill: '#dc2626', stroke: '#ffffff', strokeWidth: 2 }} activeDot={{ r: 7.5 }} />
                          </ComposedChart>
                        </ResponsiveContainer>
                      </div>
                    ) : (
                      <p className="text-sm text-slate-500 dark:text-slate-400 py-16 text-center">Noch keine Begegnungen gespielt.</p>
                    )}
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    <strong className="text-slate-700 dark:text-slate-300">Methodik:</strong> Pro Spieltag t wird aus Spieldifferenz, Sieg/Niederlage-Bonus und der Tabellenposition des Gegners ein Einzelwert S<sub>t</sub> (5–98) berechnet. Der Power-Index mittelt die letzten beiden Werte (50/50 oder 60/40). Ligaschnitt = 50.
                  </div>
                </div>
              </div>

              {/* SPIEL-FÜR-SPIEL-VERLAUF */}
              <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                  <div>
                    <h2 className="text-base sm:text-lg font-bold flex items-center gap-2">
                      <BarChart3 className="w-5 h-5 text-red-600" />
                      Spiel-für-Spiel-Verlauf (Spieldifferenz je Begegnung)
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{team.info.league}</p>
                  </div>
                  <div className="inline-flex rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5">
                    {[['all', 'Gesamt'], ['home', 'Heim'], ['away', 'Auswärts']].map(([id, label]) => (
                      <button
                        key={id}
                        onClick={() => setStatsScope(id as string)}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition cursor-pointer ${statsScope === id ? 'bg-white dark:bg-slate-900 text-blue-900 dark:text-white shadow-sm' : 'text-slate-500 dark:text-slate-400'}`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {gameTrendChartData.length ? (
                  <div className="h-72 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={gameTrendChartData} margin={{ top: 10, right: 14, left: -18, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke={darkMode ? '#1e293b' : '#e2e8f0'} />
                        <XAxis dataKey="label" tick={{ fontSize: 11, fill: darkMode ? '#94a3b8' : '#475569', fontWeight: 600 }} />
                        <YAxis tick={{ fontSize: 11, fill: darkMode ? '#94a3b8' : '#475569' }} />
                        <Tooltip content={<CustomGameTooltip />} />
                        <ReferenceLine y={0} stroke={darkMode ? '#64748b' : '#94a3b8'} />
                        <Bar dataKey="diff" name="Spieldifferenz" radius={[4, 4, 0, 0]}>
                          {gameTrendChartData.map((g, idx) => (
                            <Cell key={idx} fill={g.result === 'S' ? '#059669' : g.result === 'U' ? '#d97706' : '#e11d48'} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <p className="text-sm text-slate-500 dark:text-slate-400 py-12 text-center">Noch keine Begegnungen gespielt.</p>
                )}
              </div>

              {/* WOLKEN-DIAGRAMM: eigene vs. Gegner-Punkte je Spiel */}
              <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 pb-4 border-b border-slate-100 dark:border-slate-800 mb-4">
                  <div>
                    <span className="text-xs font-bold uppercase tracking-wider text-red-600 dark:text-red-400">
                      Spielerebene • {team.info.league}
                    </span>
                    <h2 className="text-base sm:text-lg font-extrabold flex items-center gap-2 mt-0.5">
                      <CircleDot className="w-5 h-5 text-red-600" />
                      Wolken-Diagramm: eigene vs. Gegner-Punkte
                    </h2>
                  </div>
                  <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-blue-100 text-blue-900 dark:bg-blue-950 dark:text-blue-200 self-start">
                    {gameLog.length} Spiele
                  </span>
                </div>
                {gameLog.length ? (
                  <div className="h-80 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <ScatterChart margin={{ top: 10, right: 20, left: -10, bottom: 10 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke={darkMode ? '#1e293b' : '#e2e8f0'} />
                        <XAxis type="number" dataKey="mf" name="Eigene Punkte" domain={[0, 10]} tick={{ fontSize: 11, fill: darkMode ? '#94a3b8' : '#475569' }} label={{ value: 'Eigene Punkte (gewonnene Einzel)', position: 'insideBottom', offset: -5, fontSize: 11, fill: darkMode ? '#94a3b8' : '#64748b' }} />
                        <YAxis type="number" dataKey="ma" name="Gegner-Punkte" domain={[0, 10]} tick={{ fontSize: 11, fill: darkMode ? '#94a3b8' : '#475569' }} label={{ value: 'Gegner-Punkte (verlorene Einzel)', angle: -90, position: 'insideLeft', fontSize: 11, fill: darkMode ? '#94a3b8' : '#64748b' }} />
                        <ZAxis type="number" dataKey="count" name="Anzahl Spiele" range={[70, 70 + maxCloudCount * 45]} />
                        <Tooltip content={<CustomGameScatterTooltip />} />
                        <ReferenceLine segment={[{ x: 0, y: 0 }, { x: 10, y: 10 }]} stroke={darkMode ? '#64748b' : '#94a3b8'} strokeDasharray="4 4" label={{ value: 'Remis-Linie', position: 'top', fontSize: 10, fill: darkMode ? '#94a3b8' : '#64748b' }} />
                        <Scatter data={wolkenData}>
                          {wolkenData.map((p, idx) => {
                            const wins = p.results.filter((r) => r === 'S').length;
                            const draws = p.results.filter((r) => r === 'U').length;
                            const color = wins > p.count / 2 ? '#059669' : draws > 0 && wins + draws >= p.count / 2 ? '#d97706' : '#e11d48';
                            return <Cell key={idx} fill={color} />;
                          })}
                        </Scatter>
                      </ScatterChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <p className="text-sm text-slate-500 dark:text-slate-400 py-12 text-center">Noch keine Begegnungen gespielt.</p>
                )}
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-3">
                  Jeder Punkt ist eine Punkte-Kombination: rechts oben = viele eigene, wenige Gegner-Punkte (sicherer Sieg), diagonal = Remis-Linie. Punktgröße = Anzahl Spiele mit dieser Kombination. Grün = überwiegend Siege, Amber = Remis, Rot = überwiegend Niederlagen.
                </p>
              </div>

            </div>
          )}

          {/* TAB 3: TABELLE & LIGA */}
          {activeTab === 'standings' && (
            <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div>
                  <h2 className="text-base sm:text-lg font-bold flex items-center gap-2">
                    <Trophy className="w-5 h-5 text-red-600" />
                    {team.info.league}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{team.info.season} • {team.info.federation}</p>
                </div>
                <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1">
                  {[['all', 'Gesamt'], ['home', 'Heim'], ['away', 'Auswärts']].map(([id, label]) => (
                    <button
                      key={id}
                      onClick={() => setTableViewMode(id as string)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${tableViewMode === id ? 'bg-white dark:bg-slate-900 text-blue-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'}`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                      <th className="py-2.5 px-2 font-semibold">Pl.</th>
                      <th className="py-2.5 px-2 font-semibold">Mannschaft</th>
                      <th className="py-2.5 px-2 font-semibold text-center">Beg.</th>
                      <th className="py-2.5 px-2 font-semibold text-center hidden sm:table-cell">S</th>
                      <th className="py-2.5 px-2 font-semibold text-center hidden sm:table-cell">U</th>
                      <th className="py-2.5 px-2 font-semibold text-center hidden sm:table-cell">N</th>
                      <th className="py-2.5 px-2 font-semibold text-center">Spiele</th>
                      <th className="py-2.5 px-2 font-semibold text-center hidden md:table-cell">Form</th>
                      <th className="py-2.5 px-2 font-semibold text-right">Pkt.</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                    {dynamicStandings.map((row) => (
                      <tr key={row.team} className={row.isDjk ? 'bg-red-50/90 dark:bg-red-950/40 font-bold text-slate-900 dark:text-white' : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'}>
                        <td className="py-2.5 px-2">
                          <span className={`inline-flex items-center justify-center w-6 h-6 rounded-md text-xs font-bold ${row.isDjk ? 'bg-red-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'}`}>
                            {row.displayRank}
                          </span>
                        </td>
                        <td className="py-2.5 px-2">
                          <div className="flex items-center gap-2">
                            <span className="truncate max-w-[240px]">{row.team}</span>
                            {row.isDjk && <span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-900 text-white uppercase">DJK</span>}
                          </div>
                        </td>
                        <td className="py-2.5 px-2 text-center">{row.vPlayed}</td>
                        <td className="py-2.5 px-2 text-center hidden sm:table-cell text-emerald-600 dark:text-emerald-400">{row.vWins}</td>
                        <td className="py-2.5 px-2 text-center hidden sm:table-cell text-amber-500">{row.vDraws}</td>
                        <td className="py-2.5 px-2 text-center hidden sm:table-cell text-rose-600 dark:text-rose-400">{row.vLosses}</td>
                        <td className="py-2.5 px-2 text-center tabular-nums">{row.vMf !== null && row.vMa !== null ? `${row.vMf}:${row.vMa}` : '–'}</td>
                        <td className="py-2.5 px-2 text-center hidden md:table-cell">{row.form.length ? <FormBadges formArray={row.form} /> : <span className="text-slate-400">–</span>}</td>
                        <td className="py-2.5 px-2 text-right font-bold tabular-nums">{row.vPtsPlus}:{row.vPtsMinus}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {team.partialTable && (
                <p className="mt-3 text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <Info className="w-3.5 h-3.5 flex-shrink-0" />
                  Im Snapshot liegt nur die eigene Tabellenzeile (Platz {djRow.rank}, {djRow.ptsPlus}:{djRow.ptsMinus} Pkt.) – vollständige Tabelle beim Verband: battv.de, Sport (Verein VNr. 502).
                </p>
              )}
            </div>
          )}

          {/* TAB 4: SPIELPLAN & ERGEBNISSE */}
          {activeTab === 'schedule' && (
            <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                <div>
                  <h2 className="text-base sm:text-lg font-bold flex items-center gap-2">
                    <Calendar className="w-5 h-5 text-red-600" />
                    Spielplan & Ergebnisse – {team.info.name}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{team.info.league} · {team.info.season}</p>
                </div>
                <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1">
                  {[['all', 'Alle'], ['upcoming', 'Kommend'], ['completed', 'Gespielt']].map(([id, label]) => (
                    <button
                      key={id}
                      onClick={() => setMatchFilter(id as string)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${matchFilter === id ? 'bg-white dark:bg-slate-900 text-blue-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'}`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                {filteredMatches.map((m) => (
                  <div
                    key={m.id}
                    className={`p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center gap-3 justify-between ${
                      m.status === 'upcoming'
                        ? 'bg-blue-50/60 dark:bg-blue-950/30 border-blue-200 dark:border-blue-800/60'
                        : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200/70 dark:border-slate-700/60'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                        <span className="font-semibold">{m.dateStr}</span>
                        <span>•</span>
                        <span>{m.timeStr}</span>
                        <span>•</span>
                        <span className={`px-1.5 py-0.5 rounded font-bold ${m.isHome ? 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200' : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300'}`}>
                          {m.isHome ? 'HEIM' : 'AUSWÄRTS'}
                        </span>
                        {m.note && <span>• {m.note}</span>}
                      </div>
                      <div className="text-sm sm:text-base font-bold mt-1 truncate">
                        {m.homeTeam} – {m.awayTeam}
                      </div>
                      <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        <MapPin className="w-3.5 h-3.5 flex-shrink-0" />
                        <span className="truncate">{m.venue}</span>
                        <a
                          href={`https://www.google.com/maps/search/?api=1&query=${m.mapsQuery}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-600 dark:text-red-400 hover:underline flex-shrink-0"
                        >
                          Route <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    </div>
                    <div className="flex-shrink-0">
                      {m.status === 'completed' ? (
                        <span
                          className={`px-3 py-1.5 rounded-xl text-sm font-extrabold tabular-nums ${
                            m.resultType === 'win'
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300/50'
                              : m.resultType === 'draw'
                              ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border border-amber-300/50'
                              : 'bg-rose-100/70 text-rose-900 dark:bg-rose-950/60 dark:text-rose-200'
                          }`}
                        >
                          {m.score}
                        </span>
                      ) : (
                        <span className="px-3 py-1.5 rounded-xl text-xs font-bold bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200">
                          {m.highlight ? 'NÄCHSTES SPIEL' : 'KOMMEND'}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
                {!filteredMatches.length && (
                  <p className="text-sm text-slate-500 dark:text-slate-400 py-12 text-center">
                    {matchFilter === 'upcoming' ? 'Keine kommenden Termine im Snapshot – die Rückrunde startet nach der Winterpause.' : 'Keine Begegnungen im Snapshot hinterlegt.'}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* TAB: SPIELERSTATISTIKEN */}
          {activeTab === 'players' && (
            <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm">
              <div className="pb-4 border-b border-slate-100 dark:border-slate-800 mb-4">
                <span className="text-xs font-bold uppercase tracking-wider text-red-600 dark:text-red-400">
                  Spielerebene • {team.info.league}
                </span>
                <h2 className="text-lg sm:text-xl font-extrabold flex items-center gap-2 mt-0.5">
                  <User className="w-5 h-5 text-red-600" />
                  Spielerstatistiken – {team.info.name}
                </h2>
              </div>
              <div className="py-12 text-center">
                <Info className="w-10 h-10 mx-auto mb-3 text-slate-300 dark:text-slate-600" />
                <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                  Aktuell sind keine Spielerdaten öffentlich verfügbar. battv.de veröffentlicht
                  Spielerstatistiken auf Spielerebene derzeit nicht maschinenlesbar.
                </p>
              </div>
            </div>
          )}

          {/* TAB 5: VEREIN & ASSISTENT */}
          {activeTab === 'club' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

              {/* Status-Panel */}
              <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm">
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-base font-bold flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-red-600" />
                    Statusbericht
                  </h2>
                  <button
                    onClick={handleLiveSync}
                    disabled={isSyncing}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-blue-900 text-white hover:bg-blue-800 disabled:opacity-60 transition cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                    {isSyncing ? 'Aktualisiere…' : 'Neu berechnen'}
                  </button>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-3">Letzter Datenstand: {lastSyncTime}</p>
                <div className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800/60 rounded-xl p-4 border border-slate-200/70 dark:border-slate-700/60 max-h-96 overflow-y-auto">
                  {renderFormattedText(liveReport.text)}
                </div>

                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mt-5 mb-2">Quellen</h3>
                <ul className="space-y-1.5">
                  {liveReport.sources.map((s) => (
                    <li key={s.uri}>
                      <a
                        href={s.uri}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline inline-flex items-center gap-1"
                      >
                        {s.title} <ExternalLink className="w-3 h-3" />
                      </a>
                    </li>
                  ))}
                </ul>

                <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">Verein</h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    <strong>{CLUB.fullName}</strong><br />
                    {CLUB.verband} · Vereins-Nr. {CLUB.vereinsNr}<br />
                    <a href={CLUB.website} target="_blank" rel="noopener noreferrer" className="text-blue-700 dark:text-blue-400 hover:underline font-semibold inline-flex items-center gap-1 mt-1">
                      {CLUB.website} <ExternalLink className="w-3 h-3" />
                    </a>
                  </p>
                </div>
              </div>

              {/* Assistenten-Chat */}
              <div className="lg:col-span-2 bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col">
                <h2 className="text-base font-bold flex items-center gap-2 mb-1">
                  <Sparkles className="w-5 h-5 text-blue-700 dark:text-blue-400" />
                  Team-Assistent – {team.info.name}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
                  Beantwortet Fragen lokal aus dem Snapshot ({SNAPSHOT_INFO.season}) – kein API-Key, keine externen Dienste.
                </p>

                <div className="flex-1 min-h-[280px] max-h-[420px] overflow-y-auto space-y-3 pr-1">
                  {chatHistory.map((msg, idx) => (
                    <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                      <div
                        className={`max-w-[85%] rounded-2xl px-4 py-3 text-xs sm:text-sm ${
                          msg.role === 'user'
                            ? 'bg-blue-900 text-white rounded-br-sm'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 rounded-bl-sm border border-slate-200/70 dark:border-slate-700/60'
                        }`}
                      >
                        {renderFormattedText(msg.text)}
                        {msg.sources?.length > 0 && (
                          <div className="mt-2 pt-2 border-t border-slate-300/40 dark:border-slate-600/40 space-y-1">
                            {msg.sources.map((s) => (
                              <a key={s.uri} href={s.uri} target="_blank" rel="noopener noreferrer" className="block text-[11px] font-semibold text-blue-500 dark:text-blue-300 hover:underline">
                                → {s.title}
                              </a>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                  {isAsking && (
                    <div className="flex justify-start">
                      <div className="bg-slate-100 dark:bg-slate-800 rounded-2xl rounded-bl-sm px-4 py-3 text-xs text-slate-500 dark:text-slate-400 italic">
                        Assistent rechnet lokal…
                      </div>
                    </div>
                  )}
                </div>

                <div className="mt-4 flex items-center gap-2">
                  <input
                    type="text"
                    value={questionInput}
                    onChange={(e) => setQuestionInput(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleAskAssistant()}
                    placeholder={`Frag z. B.: „Wie steht ${team.shortName} in der Tabelle?“`}
                    className="flex-1 px-4 py-2.5 rounded-xl text-sm bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-red-500 text-slate-900 dark:text-slate-100"
                  />
                  <button
                    onClick={handleAskAssistant}
                    disabled={!questionInput.trim() || isAsking}
                    className="p-2.5 rounded-xl bg-red-600 text-white hover:bg-red-700 disabled:opacity-50 transition cursor-pointer"
                    aria-label="Frage senden"
                  >
                    <Send className="w-5 h-5" />
                  </button>
                </div>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {['Tabelle & Platz', 'Letzte Ergebnisse', 'Alle Mannschaften', 'Nächster Termin', 'Spiellokale & Training'].map((hint) => (
                    <button
                      key={hint}
                      onClick={() => setQuestionInput(hint)}
                      className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-red-50 dark:hover:bg-red-950/50 hover:text-red-600 dark:hover:text-red-400 transition cursor-pointer"
                    >
                      {hint}
                    </button>
                  ))}
                </div>
              </div>

            </div>
          )}

        </main>
      </div>
    </div>
  );
}
