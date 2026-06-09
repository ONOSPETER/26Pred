import { db, teamsTable, predictionsTable, weightsHistoryTable, knowledgeBeliefTable } from "@workspace/db";
import { eq, and, desc } from "drizzle-orm";
import { generatePredictionNarrative } from "./gemini";
import { storeMemory, retrieveKnowledgeBeliefs } from "./memory-service";
import { logger } from "./logger";

export interface PredictionSignals {
  elo: number;
  form: number;
  fatigue: number;
  momentum: number;
  headToHead: number;
  knowledge: number;
  weights: SignalWeights;
}

export interface SignalWeights {
  elo: number;
  form: number;
  fatigue: number;
  momentum: number;
  headToHead: number;
}

/**
 * Get prediction weights for the current tournament day.
 * Early: trust Elo heavily.
 * Later: shift toward Form, Fatigue, Momentum.
 */
export function getWeightsForDay(tournamentDay: number): SignalWeights {
  // Linear interpolation from early to late tournament
  const progress = Math.min(1, tournamentDay / 30); // 30-day tournament

  return {
    elo: 0.40 - progress * 0.20,       // 0.40 → 0.20
    form: 0.20 + progress * 0.15,      // 0.20 → 0.35
    fatigue: 0.10 + progress * 0.10,   // 0.10 → 0.20
    momentum: 0.20 + progress * 0.05,  // 0.20 → 0.25
    headToHead: 0.10,                  // constant
  };
}

/**
 * Softmax normalization of probability array.
 */
function softmax(values: number[]): number[] {
  const max = Math.max(...values);
  const exps = values.map((v) => Math.exp(v - max));
  const sum = exps.reduce((a, b) => a + b, 0);
  return exps.map((e) => e / sum);
}

/**
 * Run the full prediction pipeline for a match.
 */
export async function runPredictionEngine(
  homeTeamId: string,
  awayTeamId: string,
  matchId: string,
  forceDay?: number
): Promise<{
  homeWinProb: number;
  drawProb: number;
  awayWinProb: number;
  confidence: number;
  predictedOutcome: "HOME_WIN" | "DRAW" | "AWAY_WIN";
  narrative: string;
  signals: PredictionSignals;
  memoriesUsed: number;
  tournamentDay: number;
}> {
  const tournamentDay = forceDay ?? calculateTournamentDay();

  // Fetch both teams
  const [homeTeam] = await db.select().from(teamsTable).where(eq(teamsTable.id, homeTeamId));
  const [awayTeam] = await db.select().from(teamsTable).where(eq(teamsTable.id, awayTeamId));

  if (!homeTeam || !awayTeam) {
    throw new Error(`Team not found: ${homeTeamId} or ${awayTeamId}`);
  }

  // Get current weights for tournament day
  const weights = getWeightsForDay(tournamentDay);

  // Calculate raw signals
  const eloSignal = (homeTeam.elo - awayTeam.elo) / 400; // normalize Elo diff
  const formSignal = homeTeam.form - awayTeam.form;
  const fatigueSignal = awayTeam.fatigue - homeTeam.fatigue; // positive = home less tired
  const momentumSignal = homeTeam.momentum - awayTeam.momentum;

  // Head-to-head from memory
  const h2hSignal = await getHeadToHeadSignal(homeTeamId, awayTeamId);

  // Knowledge memory signal
  const { knowledgeSignal, memoriesUsed } = await getKnowledgeSignal(
    homeTeamId,
    awayTeamId
  );

  // Signal fusion: weighted sum → softmax
  const homeAdvantage = 0.05; // home field bonus
  const homeRawScore =
    weights.elo * eloSignal +
    weights.form * formSignal +
    weights.fatigue * fatigueSignal +
    weights.momentum * momentumSignal +
    weights.headToHead * h2hSignal +
    0.05 * knowledgeSignal +
    homeAdvantage;

  const drawBase = -0.5 + Math.abs(eloSignal) * -0.3; // draws more likely when teams are close
  const awayRawScore = -homeRawScore * 0.7;

  const [homeWinProb, drawProb, awayWinProb] = softmax([homeRawScore, drawBase, awayRawScore]);

  // Determine predicted outcome
  let predictedOutcome: "HOME_WIN" | "DRAW" | "AWAY_WIN";
  const maxProb = Math.max(homeWinProb, drawProb, awayWinProb);
  if (maxProb === homeWinProb) predictedOutcome = "HOME_WIN";
  else if (maxProb === drawProb) predictedOutcome = "DRAW";
  else predictedOutcome = "AWAY_WIN";

  // Confidence = how certain the model is (max prob normalized)
  const confidence = maxProb;

  const signals: PredictionSignals = {
    elo: eloSignal,
    form: formSignal,
    fatigue: fatigueSignal,
    momentum: momentumSignal,
    headToHead: h2hSignal,
    knowledge: knowledgeSignal,
    weights,
  };

  // Generate narrative via Gemini
  const narrative = await generatePredictionNarrative(
    homeTeam.name,
    awayTeam.name,
    homeWinProb,
    drawProb,
    awayWinProb,
    { elo: eloSignal, form: formSignal, fatigue: fatigueSignal, momentum: momentumSignal, headToHead: h2hSignal, knowledge: knowledgeSignal },
    memoriesUsed,
    tournamentDay
  );

  // Store this prediction in match memory layer
  await storeMemory("match", matchId, `prediction:day${tournamentDay}`, {
    homeTeamId,
    awayTeamId,
    homeWinProb,
    drawProb,
    awayWinProb,
    confidence,
    predictedOutcome,
    signals,
    tournamentDay,
  });

  // Save weights snapshot
  await db.insert(weightsHistoryTable).values({
    tournamentDay,
    eloWeight: weights.elo,
    formWeight: weights.form,
    fatigueWeight: weights.fatigue,
    momentumWeight: weights.momentum,
    headToHeadWeight: weights.headToHead,
  });

  logger.info({ matchId, predictedOutcome, confidence, tournamentDay }, "Prediction generated");

  return {
    homeWinProb,
    drawProb,
    awayWinProb,
    confidence,
    predictedOutcome,
    narrative,
    signals,
    memoriesUsed,
    tournamentDay,
  };
}

async function getHeadToHeadSignal(homeTeamId: string, awayTeamId: string): Promise<number> {
  // Look up past predictions for this matchup where we have actual outcomes
  const past = await db
    .select()
    .from(predictionsTable)
    .where(and(eq(predictionsTable.homeTeamId, homeTeamId), eq(predictionsTable.awayTeamId, awayTeamId)))
    .orderBy(desc(predictionsTable.createdAt))
    .limit(5);

  if (past.length === 0) return 0;

  // Count home wins vs away wins in historical data
  let homeWins = 0;
  let awayWins = 0;
  for (const p of past) {
    if (p.actualOutcome === "HOME_WIN") homeWins++;
    else if (p.actualOutcome === "AWAY_WIN") awayWins++;
  }

  return (homeWins - awayWins) / past.length;
}

async function getKnowledgeSignal(
  homeTeamId: string,
  awayTeamId: string
): Promise<{ knowledgeSignal: number; memoriesUsed: number }> {
  const homeBeliefs = await retrieveKnowledgeBeliefs(homeTeamId);
  const awayBeliefs = await retrieveKnowledgeBeliefs(awayTeamId);
  const generalBeliefs = await retrieveKnowledgeBeliefs("general");

  const allBeliefs = [...homeBeliefs, ...awayBeliefs, ...generalBeliefs];
  const memoriesUsed = allBeliefs.length;

  if (memoriesUsed === 0) return { knowledgeSignal: 0, memoriesUsed: 0 };

  // Score beliefs: positive mentions of home team = +, negative mentions = -
  let signal = 0;
  for (const belief of homeBeliefs) {
    if (belief.belief.toLowerCase().includes("strong") || belief.belief.toLowerCase().includes("elite")) {
      signal += belief.confidence * 0.1;
    }
  }
  for (const belief of awayBeliefs) {
    if (belief.belief.toLowerCase().includes("strong") || belief.belief.toLowerCase().includes("elite")) {
      signal -= belief.confidence * 0.05;
    }
  }

  return { knowledgeSignal: Math.max(-0.5, Math.min(0.5, signal)), memoriesUsed };
}

function calculateTournamentDay(): number {
  // World Cup 2026 starts June 11, 2026
  const startDate = new Date("2026-06-11T00:00:00Z");
  const now = new Date();
  const daysDiff = Math.floor((now.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));
  return Math.max(1, daysDiff + 1);
}
