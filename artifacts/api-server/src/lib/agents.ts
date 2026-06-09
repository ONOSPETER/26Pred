import { db, teamsTable, matchesTable, predictionsTable, agentActivityTable, agentStateTable, knowledgeBeliefTable } from "@workspace/db";
import { eq, desc, and } from "drizzle-orm";
import { generateMomentumNarrative, extractKnowledgeBeliefs } from "./gemini";
import { storeMemory } from "./memory-service";
import { storeKnowledgeBelief } from "./memory-service";
import { logger } from "./logger";

async function logActivity(agentType: string, action: string, entityId: string, summary: string, metadata?: Record<string, unknown>): Promise<void> {
  await db.insert(agentActivityTable).values({ agentType, action, entityId, summary, metadata: metadata ?? {} });
  await db
    .update(agentStateTable)
    .set({ lastRun: new Date(), totalRuns: db.$count(agentStateTable), lastOutput: summary, updatedAt: new Date() })
    .where(eq(agentStateTable.agentType, agentType));
}

async function updateAgentState(agentType: string, status: string): Promise<void> {
  await db
    .update(agentStateTable)
    .set({ status, updatedAt: new Date() })
    .where(eq(agentStateTable.agentType, agentType));
}

/**
 * Stats Agent: Calculates form, fatigue, team performance metrics.
 */
export async function runStatsAgent(teamIds: string[]): Promise<{ memoriesCreated: number }> {
  let memoriesCreated = 0;

  await updateAgentState("stats", "running");

  try {
    for (const teamId of teamIds) {
      const [team] = await db.select().from(teamsTable).where(eq(teamsTable.id, teamId));
      if (!team) continue;

      // Get recent prediction outcomes for this team
      const recentPredictions = await db
        .select()
        .from(predictionsTable)
        .where(eq(predictionsTable.homeTeamId, teamId))
        .orderBy(desc(predictionsTable.createdAt))
        .limit(5);

      // Calculate form from correct predictions
      const wins = recentPredictions.filter(p => p.wasCorrect === true).length;
      const form = recentPredictions.length > 0 ? wins / recentPredictions.length : 0.5;

      // Fatigue increases with number of matches played
      const matchCount = recentPredictions.length;
      const fatigue = Math.min(0.9, matchCount * 0.08);

      // Calculate xG approximation from Elo
      const xG = (team.elo - 1400) / 1000;

      await db
        .update(teamsTable)
        .set({ form, fatigue, updatedAt: new Date() })
        .where(eq(teamsTable.id, teamId));

      const memData = { form, fatigue, xG: Math.max(0, xG), matchCount, calculatedAt: new Date().toISOString() };
      await storeMemory("team", teamId, "stats", memData);
      memoriesCreated++;

      await logActivity("stats", "calculate_stats", teamId, `Recalculated stats for ${team.name}: form=${form.toFixed(2)}, fatigue=${fatigue.toFixed(2)}, xG=${xG.toFixed(2)}`, memData);
    }

    await updateAgentState("stats", "idle");
  } catch (err) {
    logger.error({ err }, "Stats agent error");
    await updateAgentState("stats", "error");
  }

  return { memoriesCreated };
}

/**
 * Narrative Agent: Uses Gemini to generate momentum scores and tactical insights.
 */
export async function runNarrativeAgent(teamIds: string[]): Promise<{ memoriesCreated: number }> {
  let memoriesCreated = 0;

  await updateAgentState("narrative", "running");

  try {
    for (const teamId of teamIds) {
      const [team] = await db.select().from(teamsTable).where(eq(teamsTable.id, teamId));
      if (!team) continue;

      // Build recent result strings from predictions
      const recentPredictions = await db
        .select()
        .from(predictionsTable)
        .where(eq(predictionsTable.homeTeamId, teamId))
        .orderBy(desc(predictionsTable.createdAt))
        .limit(5);

      const recentResults = recentPredictions.map(p => {
        if (!p.actualOutcome) return "TBD";
        if (p.actualOutcome === "HOME_WIN") return "W";
        if (p.actualOutcome === "AWAY_WIN") return "L";
        return "D";
      });

      const result = await generateMomentumNarrative(
        team.name,
        recentResults,
        team.elo,
        team.form,
        team.fatigue
      );

      await db
        .update(teamsTable)
        .set({ momentum: result.momentum, tacticalTags: result.tacticalTags, updatedAt: new Date() })
        .where(eq(teamsTable.id, teamId));

      const memData = {
        momentum: result.momentum,
        narrative: result.narrative,
        tacticalTags: result.tacticalTags,
        generatedAt: new Date().toISOString(),
      };
      await storeMemory("team", teamId, "narrative", memData);
      memoriesCreated++;

      await logActivity(
        "narrative",
        "generate_momentum",
        teamId,
        `Momentum for ${team.name}: ${result.momentum.toFixed(2)} — ${result.narrative.slice(0, 80)}...`,
        memData
      );
    }

    await updateAgentState("narrative", "idle");
  } catch (err) {
    logger.error({ err }, "Narrative agent error");
    await updateAgentState("narrative", "error");
  }

  return { memoriesCreated };
}

/**
 * Calibration Agent: Tracks accuracy, detects biases, updates weights.
 */
export async function runCalibrationAgent(): Promise<{ memoriesCreated: number; adjustments: string[] }> {
  const adjustments: string[] = [];
  let memoriesCreated = 0;

  await updateAgentState("calibration", "running");

  try {
    // Get resolved predictions
    const resolved = await db
      .select()
      .from(predictionsTable)
      .where(eq(predictionsTable.wasCorrect, true))
      .orderBy(desc(predictionsTable.createdAt))
      .limit(100);

    const total = resolved.length;
    if (total === 0) {
      await updateAgentState("calibration", "idle");
      return { memoriesCreated, adjustments: ["No resolved predictions to calibrate"] };
    }

    const correct = resolved.filter(p => p.wasCorrect === true).length;
    const accuracy = correct / total;

    // Detect bias: if home win is over-predicted
    const homePredictions = resolved.filter(p => p.predictedOutcome === "HOME_WIN").length;
    const homeActual = resolved.filter(p => p.actualOutcome === "HOME_WIN").length;
    const homeBias = (homePredictions - homeActual) / total;

    if (homeBias > 0.1) {
      adjustments.push(`Detected home bias (+${(homeBias * 100).toFixed(1)}%): reducing Elo weight`);
    }
    if (accuracy < 0.4) {
      adjustments.push("Low accuracy detected: increasing momentum weight, reducing Elo weight");
    }
    if (accuracy > 0.7) {
      adjustments.push("High accuracy: model well-calibrated, minor momentum boost");
    }

    const calibrationData = {
      accuracy,
      total,
      correct,
      homeBias,
      adjustments,
      calibratedAt: new Date().toISOString(),
    };

    await storeMemory("meta", "calibration", "accuracy_report", calibrationData);
    memoriesCreated++;

    await logActivity(
      "calibration",
      "recalibrate",
      "global",
      `Accuracy: ${(accuracy * 100).toFixed(1)}% over ${total} predictions. ${adjustments.length} adjustments made.`,
      calibrationData
    );

    await updateAgentState("calibration", "idle");
  } catch (err) {
    logger.error({ err }, "Calibration agent error");
    await updateAgentState("calibration", "error");
  }

  return { memoriesCreated, adjustments };
}

/**
 * Prediction Agent: Post-match knowledge extraction after resolution.
 */
export async function runKnowledgeExtractionAgent(predictionId: number): Promise<{ memoriesCreated: number }> {
  let memoriesCreated = 0;

  await updateAgentState("prediction", "running");

  try {
    const [prediction] = await db
      .select()
      .from(predictionsTable)
      .where(eq(predictionsTable.id, predictionId));

    if (!prediction || !prediction.actualOutcome) {
      await updateAgentState("prediction", "idle");
      return { memoriesCreated };
    }

    const matchSummary = `${prediction.homeTeam} vs ${prediction.awayTeam}. Predicted: ${prediction.predictedOutcome}. Actual: ${prediction.actualOutcome}. Correct: ${prediction.wasCorrect}. Confidence: ${prediction.confidence.toFixed(2)}.`;

    const beliefs = await extractKnowledgeBeliefs(
      matchSummary,
      prediction.homeTeam,
      prediction.awayTeam,
      prediction.actualOutcome
    );

    for (const b of beliefs) {
      await storeKnowledgeBelief(b.belief, b.confidence, b.entityId);
      memoriesCreated++;
    }

    await logActivity(
      "prediction",
      "extract_knowledge",
      prediction.matchId,
      `Extracted ${beliefs.length} knowledge beliefs from ${prediction.homeTeam} vs ${prediction.awayTeam}`,
      { beliefs }
    );

    await updateAgentState("prediction", "idle");
  } catch (err) {
    logger.error({ err }, "Knowledge extraction agent error");
    await updateAgentState("prediction", "error");
  }

  return { memoriesCreated };
}

/**
 * Initialize agent state records if they don't exist.
 */
export async function initializeAgentStates(): Promise<void> {
  const agentTypes = ["stats", "narrative", "calibration", "prediction"];
  const names: Record<string, string> = {
    stats: "Stats Agent",
    narrative: "Narrative Agent",
    calibration: "Calibration Agent",
    prediction: "Prediction Agent",
  };

  for (const agentType of agentTypes) {
    const existing = await db
      .select()
      .from(agentStateTable)
      .where(eq(agentStateTable.agentType, agentType))
      .limit(1);

    if (existing.length === 0) {
      await db.insert(agentStateTable).values({
        id: agentType,
        agentType,
        status: "idle",
        totalRuns: 0,
        successRate: 1.0,
      });
    }
  }
}
