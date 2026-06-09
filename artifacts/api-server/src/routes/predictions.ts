import { Router, type IRouter } from "express";
import { eq, desc, and } from "drizzle-orm";
import { db, predictionsTable, matchesTable, weightsHistoryTable } from "@workspace/db";
import {
  CreatePredictionBody,
  ResolvePredictionBody,
  GetPredictionParams,
  ResolvePredictionParams,
  ListPredictionsQueryParams,
  GetPredictionEvolutionQueryParams,
} from "@workspace/api-zod";
import { runPredictionEngine, getWeightsForDay } from "../lib/prediction-engine";
import { runKnowledgeExtractionAgent } from "../lib/agents";
import { logger } from "../lib/logger";

const router: IRouter = Router();

router.get("/predictions", async (req, res): Promise<void> => {
  const parsed = ListPredictionsQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { teamId, day, limit } = parsed.data;
  let query = db.select().from(predictionsTable).orderBy(desc(predictionsTable.createdAt));

  const predictions = await db
    .select()
    .from(predictionsTable)
    .orderBy(desc(predictionsTable.createdAt))
    .limit(limit ?? 50);

  const filtered = predictions
    .filter(p => !teamId || p.homeTeamId === teamId || p.awayTeamId === teamId)
    .filter(p => !day || p.tournamentDay === day);

  res.json(filtered);
});

router.post("/predictions", async (req, res): Promise<void> => {
  const parsed = CreatePredictionBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { homeTeamId, awayTeamId, matchId, forceDay } = parsed.data;

  try {
    const result = await runPredictionEngine(homeTeamId, awayTeamId, matchId, forceDay ?? undefined);

    const [prediction] = await db
      .insert(predictionsTable)
      .values({
        matchId,
        homeTeam: "",
        homeTeamId,
        awayTeam: "",
        awayTeamId,
        homeWinProb: result.homeWinProb,
        drawProb: result.drawProb,
        awayWinProb: result.awayWinProb,
        confidence: result.confidence,
        tournamentDay: result.tournamentDay,
        predictedOutcome: result.predictedOutcome,
        narrative: result.narrative,
        memoriesUsed: result.memoriesUsed,
        signals: result.signals,
      })
      .returning();

    // Update match teams from DB
    const [match] = await db.select().from(matchesTable).where(eq(matchesTable.id, matchId));
    if (match) {
      await db
        .update(predictionsTable)
        .set({ homeTeam: match.homeTeam, awayTeam: match.awayTeam })
        .where(eq(predictionsTable.id, prediction.id));

      await db
        .update(matchesTable)
        .set({ hasPrediction: true })
        .where(eq(matchesTable.id, matchId));

      res.status(201).json({ ...prediction, homeTeam: match.homeTeam, awayTeam: match.awayTeam });
    } else {
      res.status(201).json(prediction);
    }
  } catch (err) {
    req.log.error({ err }, "Prediction generation failed");
    res.status(500).json({ error: "Failed to generate prediction" });
  }
});

router.get("/predictions/evolution", async (req, res): Promise<void> => {
  const parsed = GetPredictionEvolutionQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { matchId } = parsed.data;

  // Get all predictions, optionally filtered by match
  const allPredictions = await db
    .select()
    .from(predictionsTable)
    .orderBy(desc(predictionsTable.createdAt));

  // Group by matchId
  const byMatch: Record<string, typeof allPredictions> = {};
  for (const p of allPredictions) {
    if (!byMatch[p.matchId]) byMatch[p.matchId] = [];
    byMatch[p.matchId].push(p);
  }

  const evolutions = [];

  for (const [mId, preds] of Object.entries(byMatch)) {
    if (matchId && mId !== matchId) continue;
    if (preds.length < 1) continue;

    const sorted = preds.sort((a, b) => a.tournamentDay - b.tournamentDay);
    const earliest = sorted[0];
    const latest = sorted[sorted.length - 1];

    // Get weights history for this match's days
    const weightsHistory = await db
      .select()
      .from(weightsHistoryTable)
      .orderBy(weightsHistoryTable.tournamentDay);

    const weightEvolution = weightsHistory.slice(0, 15).map(w => ({
      day: w.tournamentDay,
      weights: {
        elo: w.eloWeight,
        form: w.formWeight,
        fatigue: w.fatigueWeight,
        momentum: w.momentumWeight,
        headToHead: w.headToHeadWeight,
      },
    }));

    // Add synthetic day points if not enough history
    if (weightEvolution.length < 2) {
      for (let d = 1; d <= 15; d += 3) {
        const w = getWeightsForDay(d);
        weightEvolution.push({ day: d, weights: w });
      }
      weightEvolution.sort((a, b) => a.day - b.day);
    }

    const [match] = await db.select().from(matchesTable).where(eq(matchesTable.id, mId));

    evolutions.push({
      matchId: mId,
      homeTeam: earliest.homeTeam || match?.homeTeam || "Home",
      awayTeam: earliest.awayTeam || match?.awayTeam || "Away",
      day1: {
        homeWinProb: earliest.homeWinProb,
        drawProb: earliest.drawProb,
        awayWinProb: earliest.awayWinProb,
        confidence: earliest.confidence,
        predictedOutcome: earliest.predictedOutcome,
        memoriesUsed: earliest.memoriesUsed,
        keyFactors: ["Elo differential", "Initial form assessment"],
      },
      day15: {
        homeWinProb: latest.homeWinProb,
        drawProb: latest.drawProb,
        awayWinProb: latest.awayWinProb,
        confidence: latest.confidence,
        predictedOutcome: latest.predictedOutcome,
        memoriesUsed: latest.memoriesUsed,
        keyFactors: ["Accumulated momentum", "Fatigue tracking", "Knowledge beliefs", "Form evolution"],
      },
      weightEvolution,
      memoryDelta: latest.memoriesUsed - earliest.memoriesUsed,
      reasoning: `Over ${latest.tournamentDay - earliest.tournamentDay + 1} tournament days, ${latest.memoriesUsed - earliest.memoriesUsed} new memories were accumulated. The model shifted from Elo-heavy weighting to form and momentum signals, resulting in ${earliest.predictedOutcome === latest.predictedOutcome ? "consistent" : "updated"} prediction outcome.`,
    });
  }

  res.json(evolutions);
});

router.get("/predictions/:id", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const params = GetPredictionParams.safeParse({ id: parseInt(raw, 10) });
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [prediction] = await db
    .select()
    .from(predictionsTable)
    .where(eq(predictionsTable.id, params.data.id));

  if (!prediction) {
    res.status(404).json({ error: "Prediction not found" });
    return;
  }

  res.json(prediction);
});

router.post("/predictions/:id/resolve", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const params = ResolvePredictionParams.safeParse({ id: parseInt(raw, 10) });
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const body = ResolvePredictionBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  const [existing] = await db
    .select()
    .from(predictionsTable)
    .where(eq(predictionsTable.id, params.data.id));

  if (!existing) {
    res.status(404).json({ error: "Prediction not found" });
    return;
  }

  const wasCorrect = existing.predictedOutcome === body.data.actualOutcome;

  const [updated] = await db
    .update(predictionsTable)
    .set({
      actualOutcome: body.data.actualOutcome,
      wasCorrect,
      resolvedAt: new Date(),
    })
    .where(eq(predictionsTable.id, params.data.id))
    .returning();

  // Run knowledge extraction in background
  runKnowledgeExtractionAgent(params.data.id).catch(err =>
    logger.error({ err }, "Knowledge extraction failed")
  );

  res.json(updated);
});

export default router;
