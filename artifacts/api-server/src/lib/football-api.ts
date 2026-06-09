import { logger } from "./logger";

const FOOTBALL_API_KEY = process.env.FOOTBALL_DATA_API_KEY;
const BASE_URL = "https://api.football-data.org/v4";

// FIFA World Cup 2026 competition ID
const WC_2026_ID = 2000;

interface FootballMatch {
  id: number;
  homeTeam: { id: number; name: string; shortName: string; tla: string };
  awayTeam: { id: number; name: string; shortName: string; tla: string };
  score: { fullTime: { home: number | null; away: number | null }; winner: string | null };
  status: string;
  utcDate: string;
  stage: string;
  group: string | null;
}

interface FootballTeam {
  id: number;
  name: string;
  shortName: string;
  tla: string;
  area: { flag: string };
}

async function footballFetch<T>(path: string): Promise<T | null> {
  if (!FOOTBALL_API_KEY) {
    logger.warn("FOOTBALL_DATA_API_KEY not set");
    return null;
  }

  try {
    const res = await fetch(`${BASE_URL}${path}`, {
      headers: { "X-Auth-Token": FOOTBALL_API_KEY },
      signal: AbortSignal.timeout(10000),
    });

    if (!res.ok) {
      logger.error({ status: res.status, path }, "Football API error");
      return null;
    }

    return (await res.json()) as T;
  } catch (err) {
    logger.error({ err, path }, "Football API fetch failed");
    return null;
  }
}

export async function fetchWorldCupMatches(): Promise<FootballMatch[]> {
  const data = await footballFetch<{ matches: FootballMatch[] }>(`/competitions/${WC_2026_ID}/matches`);
  return data?.matches ?? [];
}

export async function fetchWorldCupTeams(): Promise<FootballTeam[]> {
  const data = await footballFetch<{ teams: FootballTeam[] }>(`/competitions/${WC_2026_ID}/teams`);
  return data?.teams ?? [];
}

export function normalizeMatchStatus(status: string): "live" | "upcoming" | "finished" {
  if (status === "IN_PLAY" || status === "PAUSED" || status === "HALFTIME") return "live";
  if (status === "FINISHED" || status === "AWARDED") return "finished";
  return "upcoming";
}

export function determineOutcome(homeScore: number | null, awayScore: number | null, winner: string | null): string | null {
  if (winner === "HOME_TEAM") return "HOME_WIN";
  if (winner === "AWAY_TEAM") return "AWAY_WIN";
  if (winner === "DRAW") return "DRAW";
  if (homeScore !== null && awayScore !== null) {
    if (homeScore > awayScore) return "HOME_WIN";
    if (awayScore > homeScore) return "AWAY_WIN";
    return "DRAW";
  }
  return null;
}

/**
 * Seed World Cup 2026 teams with initial data when no real API data is available.
 */
export function getWorld2026SeedTeams(): Array<{
  id: string;
  name: string;
  shortName: string;
  flag: string;
  elo: number;
  group: string;
}> {
  return [
    { id: "BRA", name: "Brazil", shortName: "BRA", flag: "🇧🇷", elo: 2020, group: "A" },
    { id: "ARG", name: "Argentina", shortName: "ARG", flag: "🇦🇷", elo: 2015, group: "A" },
    { id: "FRA", name: "France", shortName: "FRA", flag: "🇫🇷", elo: 2005, group: "B" },
    { id: "ENG", name: "England", shortName: "ENG", flag: "🏴󠁧󠁢󠁥󠁮󠁧󠁿", elo: 1990, group: "B" },
    { id: "ESP", name: "Spain", shortName: "ESP", flag: "🇪🇸", elo: 1985, group: "C" },
    { id: "GER", name: "Germany", shortName: "GER", flag: "🇩🇪", elo: 1975, group: "C" },
    { id: "NED", name: "Netherlands", shortName: "NED", flag: "🇳🇱", elo: 1965, group: "D" },
    { id: "POR", name: "Portugal", shortName: "POR", flag: "🇵🇹", elo: 1960, group: "D" },
    { id: "BEL", name: "Belgium", shortName: "BEL", flag: "🇧🇪", elo: 1950, group: "E" },
    { id: "URU", name: "Uruguay", shortName: "URU", flag: "🇺🇾", elo: 1940, group: "E" },
    { id: "USA", name: "United States", shortName: "USA", flag: "🇺🇸", elo: 1930, group: "F" },
    { id: "MEX", name: "Mexico", shortName: "MEX", flag: "🇲🇽", elo: 1920, group: "F" },
    { id: "MAR", name: "Morocco", shortName: "MAR", flag: "🇲🇦", elo: 1910, group: "G" },
    { id: "SEN", name: "Senegal", shortName: "SEN", flag: "🇸🇳", elo: 1900, group: "G" },
    { id: "JPN", name: "Japan", shortName: "JPN", flag: "🇯🇵", elo: 1895, group: "H" },
    { id: "KOR", name: "South Korea", shortName: "KOR", flag: "🇰🇷", elo: 1885, group: "H" },
  ];
}

export function getWorldCupSeedMatches(): Array<{
  id: string;
  homeTeamId: string;
  awayTeamId: string;
  homeTeam: string;
  awayTeam: string;
  utcDate: string;
  status: string;
  stage: string;
  group: string;
}> {
  const now = new Date();
  const addDays = (d: number) => new Date(now.getTime() + d * 86400000).toISOString();

  return [
    { id: "WC26-001", homeTeamId: "BRA", awayTeamId: "ARG", homeTeam: "Brazil", awayTeam: "Argentina", utcDate: addDays(1), status: "upcoming", stage: "GROUP_STAGE", group: "A" },
    { id: "WC26-002", homeTeamId: "FRA", awayTeamId: "ENG", homeTeam: "France", awayTeam: "England", utcDate: addDays(2), status: "upcoming", stage: "GROUP_STAGE", group: "B" },
    { id: "WC26-003", homeTeamId: "ESP", awayTeamId: "GER", homeTeam: "Spain", awayTeam: "Germany", utcDate: addDays(3), status: "upcoming", stage: "GROUP_STAGE", group: "C" },
    { id: "WC26-004", homeTeamId: "NED", awayTeamId: "POR", homeTeam: "Netherlands", awayTeam: "Portugal", utcDate: addDays(4), status: "upcoming", stage: "GROUP_STAGE", group: "D" },
    { id: "WC26-005", homeTeamId: "MAR", awayTeamId: "USA", homeTeam: "Morocco", awayTeam: "United States", utcDate: addDays(0), status: "live", stage: "GROUP_STAGE", group: "G" },
    { id: "WC26-006", homeTeamId: "JPN", awayTeamId: "KOR", homeTeam: "Japan", awayTeam: "South Korea", utcDate: addDays(-1), status: "finished", stage: "GROUP_STAGE", group: "H" },
  ];
}
