import { Router, type IRouter } from "express";
import { eq, count, desc } from "drizzle-orm";
import { db, predictionsTable, memoryRecordsTable, agentStateTable, agentActivityTable, matchesTable, teamsTable } from "@workspace/db";
import { logger } from "../lib/logger";

const router: IRouter = Router();

router.get("/dashboard/summary", async (req, res): Promise<void> => {
  const [{ totalPredictions }] = await db.select({ totalPredictions: count() }).from(predictionsTable);
  const [{ totalMemories }] = await db.select({ totalMemories: count() }).from(memoryRecordsTable);
  const [{ activeAgents }] = await db.select({ activeAgents: count() }).from(agentStateTable).where(eq(agentStateTable.status, "idle"));

  const allResolved = await db.select().from(predictionsTable).where(eq(predictionsTable.wasCorrect, true));
  const allPredictions = await db.select().from(predictionsTable);
  const resolved = allPredictions.filter(p => p.wasCorrect !== null);
  const correct = resolved.filter(p => p.wasCorrect === true).length;
  const accuracy = resolved.length > 0 ? correct / resolved.length : 0;

  const [{ upcomingCount }] = await db.select({ upcomingCount: count() }).from(matchesTable).where(eq(matchesTable.status, "upcoming"));
  const [{ liveCount }] = await db.select({ liveCount: count() }).from(matchesTable).where(eq(matchesTable.status, "live"));

  const topTeam = await db.select().from(teamsTable).orderBy(desc(teamsTable.momentum)).limit(1);

  const recentActivity = await db
    .select()
    .from(agentActivityTable)
    .orderBy(desc(agentActivityTable.createdAt))
    .limit(5);

  // Calculate tournament day
  const startDate = new Date("2026-06-11T00:00:00Z");
  const now = new Date();
  const tournamentDay = Math.max(1, Math.floor((now.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24)) + 1);

  res.json({
    totalPredictions: Number(totalPredictions),
    accuracy,
    memoriesStored: Number(totalMemories),
    activeAgents: Number(activeAgents),
    upcomingMatches: Number(upcomingCount),
    liveMatches: Number(liveCount),
    topMomentumTeam: topTeam[0]?.name ?? "No data",
    tournamentDay,
    recentActivity,
  });
});

export default router;
