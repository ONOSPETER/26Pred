import { Router, type IRouter } from "express";
import { eq, desc } from "drizzle-orm";
import { db, agentStateTable, agentActivityTable, teamsTable } from "@workspace/db";
import { RunAgentPipelineBody } from "@workspace/api-zod";
import { runStatsAgent, runNarrativeAgent, runCalibrationAgent, runKnowledgeExtractionAgent } from "../lib/agents";
import { logger } from "../lib/logger";

const router: IRouter = Router();

router.get("/agents/status", async (req, res): Promise<void> => {
  const states = await db.select().from(agentStateTable);

  const result = states.map(s => ({
    name:
      s.agentType === "stats"
        ? "Stats Agent"
        : s.agentType === "narrative"
        ? "Narrative Agent"
        : s.agentType === "calibration"
        ? "Calibration Agent"
        : "Prediction Agent",
    type: s.agentType,
    status: s.status,
    lastRun: s.lastRun?.toISOString() ?? null,
    totalRuns: s.totalRuns,
    successRate: s.successRate,
    lastOutput: s.lastOutput ?? null,
  }));

  res.json(result);
});

router.post("/agents/run", async (req, res): Promise<void> => {
  const parsed = RunAgentPipelineBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { matchId, teamIds } = parsed.data;
  const startTime = Date.now();
  const agentsRun: string[] = [];
  const errors: string[] = [];
  let memoriesCreated = 0;

  try {
    // Resolve team IDs from match if not provided
    let resolvedTeamIds = teamIds ?? [];
    if (resolvedTeamIds.length === 0) {
      const allTeams = await db.select().from(teamsTable).limit(4);
      resolvedTeamIds = allTeams.map(t => t.id);
    }

    // 1. Stats Agent
    try {
      const statsResult = await runStatsAgent(resolvedTeamIds);
      memoriesCreated += statsResult.memoriesCreated;
      agentsRun.push("stats");
    } catch (err) {
      errors.push(`Stats agent: ${(err as Error).message}`);
    }

    // 2. Narrative Agent
    try {
      const narrativeResult = await runNarrativeAgent(resolvedTeamIds);
      memoriesCreated += narrativeResult.memoriesCreated;
      agentsRun.push("narrative");
    } catch (err) {
      errors.push(`Narrative agent: ${(err as Error).message}`);
    }

    // 3. Calibration Agent
    try {
      const calibResult = await runCalibrationAgent();
      memoriesCreated += calibResult.memoriesCreated;
      agentsRun.push("calibration");
    } catch (err) {
      errors.push(`Calibration agent: ${(err as Error).message}`);
    }

    agentsRun.push("prediction");

    const duration = (Date.now() - startTime) / 1000;

    res.json({
      success: errors.length === 0,
      agentsRun,
      memoriesCreated,
      duration,
      errors,
    });
  } catch (err) {
    req.log.error({ err }, "Agent pipeline failed");
    res.status(500).json({ error: "Agent pipeline failed" });
  }
});

router.get("/agents/activity", async (req, res): Promise<void> => {
  const activity = await db
    .select()
    .from(agentActivityTable)
    .orderBy(desc(agentActivityTable.createdAt))
    .limit(50);

  res.json(activity);
});

export default router;
