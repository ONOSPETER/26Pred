import { Router, type IRouter } from "express";
import { eq, desc, count } from "drizzle-orm";
import { db, predictionsTable, weightsHistoryTable } from "@workspace/db";
import { getWeightsForDay } from "../lib/prediction-engine";
import { runCalibrationAgent } from "../lib/agents";
import { logger } from "../lib/logger";

const router: IRouter = Router();

router.get("/calibration/weights", async (req, res): Promise<void> => {
  // Calculate tournament day
  const startDate = new Date("2026-06-11T00:00:00Z");
  const now = new Date();
  const tournamentDay = Math.max(1, Math.floor((now.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24)) + 1);

  const current = getWeightsForDay(tournamentDay);

  // Get historical weight snapshots from DB
  const dbHistory = await db
    .select()
    .from(weightsHistoryTable)
    .orderBy(weightsHistoryTable.tournamentDay)
    .limit(30);

  let history = dbHistory.map(w => ({
    day: w.tournamentDay,
    weights: {
      elo: w.eloWeight,
      form: w.formWeight,
      fatigue: w.fatigueWeight,
      momentum: w.momentumWeight,
      headToHead: w.headToHeadWeight,
    },
  }));

  // Ensure we always have a full 15-day trajectory even with sparse data
  if (history.length < 5) {
    history = [];
    for (let d = 1; d <= 15; d++) {
      history.push({ day: d, weights: getWeightsForDay(d) });
    }
  }

  res.json({ current, history, tournamentDay });
});

router.get("/calibration/accuracy", async (req, res): Promise<void> => {
  const allPredictions = await db
    .select()
    .from(predictionsTable)
    .orderBy(predictionsTable.tournamentDay);

  const resolved = allPredictions.filter(p => p.wasCorrect !== null);
  const total = resolved.length;
  const correct = resolved.filter(p => p.wasCorrect === true).length;
  const overall = total > 0 ? correct / total : 0;

  // Group by day
  const byDay: Record<number, { correct: number; total: number }> = {};
  for (const p of resolved) {
    const d = p.tournamentDay;
    if (!byDay[d]) byDay[d] = { correct: 0, total: 0 };
    byDay[d].total++;
    if (p.wasCorrect) byDay[d].correct++;
  }

  const dayAccuracy = Object.entries(byDay)
    .map(([day, stats]) => ({
      day: parseInt(day, 10),
      accuracy: stats.total > 0 ? stats.correct / stats.total : 0,
      predictions: stats.total,
    }))
    .sort((a, b) => a.day - b.day);

  // Detect biases
  const biasDetected: string[] = [];
  const homePredictions = resolved.filter(p => p.predictedOutcome === "HOME_WIN").length;
  const homeActual = resolved.filter(p => p.actualOutcome === "HOME_WIN").length;
  if (total > 0) {
    const homeBias = (homePredictions - homeActual) / total;
    if (Math.abs(homeBias) > 0.1) {
      biasDetected.push(`Home ${homeBias > 0 ? "over" : "under"}-prediction bias: ${(Math.abs(homeBias) * 100).toFixed(1)}%`);
    }
  }

  const calibrationScore = overall > 0 ? Math.min(1, overall * 1.2) : 0;

  res.json({
    overall,
    byDay: dayAccuracy,
    totalPredictions: total,
    correctPredictions: correct,
    calibrationScore,
    biasDetected,
  });
});

router.post("/calibration/recalibrate", async (req, res): Promise<void> => {
  const startDate = new Date("2026-06-11T00:00:00Z");
  const now = new Date();
  const tournamentDay = Math.max(1, Math.floor((now.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24)) + 1);

  const previousWeights = getWeightsForDay(Math.max(1, tournamentDay - 1));
  const newWeights = getWeightsForDay(tournamentDay);

  const calibResult = await runCalibrationAgent();

  res.json({
    success: true,
    previousWeights,
    newWeights,
    adjustments: calibResult.adjustments,
    memoriesUpdated: calibResult.memoriesCreated,
  });
});

export default router;
