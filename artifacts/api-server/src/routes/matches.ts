import { Router, type IRouter } from "express";
import { eq, desc } from "drizzle-orm";
import { db, matchesTable, teamsTable } from "@workspace/db";
import { ListMatchesQueryParams } from "@workspace/api-zod";
import {
  fetchWorldCupMatches,
  fetchWorldCupTeams,
  normalizeMatchStatus,
  getWorldCupSeedMatches,
  getWorld2026SeedTeams,
} from "../lib/football-api";
import { logger } from "../lib/logger";

const router: IRouter = Router();

router.get("/matches", async (req, res): Promise<void> => {
  const parsed = ListMatchesQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { status, limit } = parsed.data;

  const matches = await db.select().from(matchesTable).orderBy(matchesTable.utcDate);
  const filtered = matches.filter(m => !status || m.status === status).slice(0, limit ?? 100);
  res.json(filtered);
});

router.post("/matches/refresh", async (req, res): Promise<void> => {
  try {
    // Attempt real API first
    const apiMatches = await fetchWorldCupMatches();
    const apiTeams = await fetchWorldCupTeams();
    let count = 0;

    if (apiTeams.length > 0) {
      for (const team of apiTeams) {
        await db
          .insert(teamsTable)
          .values({
            id: String(team.id),
            name: team.name,
            shortName: team.shortName || team.tla,
            flag: team.area?.flag ?? "",
            elo: 1800,
            form: 0.5,
            fatigue: 0,
            momentum: 0.5,
            tacticalTags: [],
            injuries: [],
            memoryCount: 0,
          })
          .onConflictDoUpdate({
            target: teamsTable.id,
            set: { name: team.name, shortName: team.shortName || team.tla, lastUpdated: new Date() },
          });
      }
    } else {
      // Fallback to seed data
      const seedTeams = getWorld2026SeedTeams();
      for (const team of seedTeams) {
        await db
          .insert(teamsTable)
          .values({ ...team, form: 0.5, fatigue: 0, momentum: 0.5, tacticalTags: [], injuries: [], memoryCount: 0 })
          .onConflictDoUpdate({
            target: teamsTable.id,
            set: { name: team.name, elo: team.elo, lastUpdated: new Date() },
          });
      }
    }

    const validApiMatches = apiMatches.filter(m => m.homeTeam?.name && m.awayTeam?.name);
    if (validApiMatches.length > 0) {
      for (const match of validApiMatches) {
        await db
          .insert(matchesTable)
          .values({
            id: String(match.id),
            homeTeam: match.homeTeam.name,
            homeTeamId: String(match.homeTeam.id),
            awayTeam: match.awayTeam.name,
            awayTeamId: String(match.awayTeam.id),
            homeScore: match.score.fullTime.home,
            awayScore: match.score.fullTime.away,
            status: normalizeMatchStatus(match.status),
            utcDate: match.utcDate,
            stage: match.stage,
            group: match.group,
            hasPrediction: false,
          })
          .onConflictDoUpdate({
            target: matchesTable.id,
            set: {
              status: normalizeMatchStatus(match.status),
              homeScore: match.score.fullTime.home,
              awayScore: match.score.fullTime.away,
              updatedAt: new Date(),
            },
          });
        count++;
      }
    }
    // Always seed our WC2026 matches so the app has good demo data
    {
      // Fallback to seed matches
      const seedMatches = getWorldCupSeedMatches();
      for (const m of seedMatches) {
        await db
          .insert(matchesTable)
          .values({ ...m, hasPrediction: false })
          .onConflictDoUpdate({
            target: matchesTable.id,
            set: { status: m.status, updatedAt: new Date() },
          });
        count++;
      }
    }

    req.log.info({ count }, "Matches refreshed");
    res.json({ success: true, message: `Refreshed ${count} matches`, count });
  } catch (err) {
    req.log.error({ err }, "Match refresh failed");
    res.status(500).json({ error: "Failed to refresh matches" });
  }
});

export default router;
