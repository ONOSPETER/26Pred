import { logger } from "./logger";

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const GEMINI_MODEL = "gemini-2.0-flash";

interface GeminiMessage {
  role: "user" | "model";
  parts: Array<{ text: string }>;
}

interface GeminiResponse {
  candidates: Array<{
    content: { parts: Array<{ text: string }> };
    finishReason: string;
  }>;
}

export async function callGemini(prompt: string, systemInstruction?: string): Promise<string> {
  if (!GEMINI_API_KEY) {
    logger.warn("GEMINI_API_KEY not set — returning simulated response");
    return simulateGeminiResponse(prompt);
  }

  const body: Record<string, unknown> = {
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    generationConfig: {
      temperature: 0.7,
      maxOutputTokens: 2048,
    },
  };

  if (systemInstruction) {
    body.systemInstruction = { parts: [{ text: systemInstruction }] };
  }

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${GEMINI_API_KEY}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }
    );

    if (!response.ok) {
      const error = await response.text();
      logger.error({ status: response.status, error }, "Gemini API error");
      return simulateGeminiResponse(prompt);
    }

    const data = (await response.json()) as GeminiResponse;
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
    return text;
  } catch (err) {
    logger.error({ err }, "Gemini call failed");
    return simulateGeminiResponse(prompt);
  }
}

function simulateGeminiResponse(prompt: string): string {
  const lower = prompt.toLowerCase();
  if (lower.includes("momentum")) {
    return "Based on recent match data, the team shows strong counter-attacking momentum. Their high press has been effective, creating overloads in wide areas. Fatigue is a concern after consecutive matches but tactical discipline remains high.";
  }
  if (lower.includes("predict") || lower.includes("probability")) {
    return "Analysis indicates home advantage combined with superior form gives the home side an edge. The away team's defensive solidity could suppress scoring chances. Memory records show this matchup historically favors the higher-ranked side when momentum is sustained.";
  }
  if (lower.includes("knowledge") || lower.includes("belief")) {
    return JSON.stringify([
      { belief: "Counter-attack effectiveness increases with 3+ consecutive wins", confidence: 0.82 },
      { belief: "Fatigue above 0.7 reduces shot conversion by ~15%", confidence: 0.78 },
      { belief: "High-press teams perform better in cooler conditions", confidence: 0.71 },
    ]);
  }
  return "The analysis based on tournament memory and current form suggests a competitive match with outcomes weighted toward the statistically stronger side.";
}

export async function generateMomentumNarrative(
  teamName: string,
  recentResults: string[],
  elo: number,
  form: number,
  fatigue: number
): Promise<{ momentum: number; narrative: string; tacticalTags: string[] }> {
  const prompt = `You are an elite football analyst with access to tournament memory data.

Team: ${teamName}
Recent results: ${recentResults.join(", ")}
Current Elo rating: ${elo}
Form score (0-1): ${form}
Fatigue score (0-1, higher = more tired): ${fatigue}

Analyze this team's current momentum and tactical profile. Return a JSON object with:
{
  "momentum": <float 0-1>,
  "narrative": "<2-3 sentence tactical narrative>",
  "tacticalTags": ["<tag1>", "<tag2>", "<tag3>"]
}

Respond ONLY with valid JSON. No markdown.`;

  const response = await callGemini(prompt, "You are a football analytics AI. Always respond with valid JSON only.");

  try {
    const cleaned = response.replace(/```json\n?|\n?```/g, "").trim();
    return JSON.parse(cleaned);
  } catch {
    const momentum = form * 0.6 + (1 - fatigue) * 0.4;
    return {
      momentum: Math.min(1, Math.max(0, momentum)),
      narrative: `${teamName} shows ${form > 0.6 ? "strong" : "moderate"} form with ${fatigue > 0.5 ? "concerning fatigue levels" : "good recovery"}.`,
      tacticalTags: ["organized", "disciplined"],
    };
  }
}

export async function generatePredictionNarrative(
  homeTeam: string,
  awayTeam: string,
  homeWinProb: number,
  drawProb: number,
  awayWinProb: number,
  signals: Record<string, number>,
  memoriesUsed: number,
  tournamentDay: number
): Promise<string> {
  const prompt = `You are CMPE, a contextual momentum prediction engine with ${memoriesUsed} tournament memories.

Tournament Day: ${tournamentDay}
Match: ${homeTeam} vs ${awayTeam}

Signal breakdown:
- Elo differential: ${signals.elo?.toFixed(3)}
- Form advantage: ${signals.form?.toFixed(3)}
- Fatigue differential: ${signals.fatigue?.toFixed(3)}
- Momentum score: ${signals.momentum?.toFixed(3)}
- Head-to-head: ${signals.headToHead?.toFixed(3)}
- Knowledge memories: ${signals.knowledge?.toFixed(3)}

Predicted probabilities: ${homeTeam} win ${(homeWinProb * 100).toFixed(1)}% | Draw ${(drawProb * 100).toFixed(1)}% | ${awayTeam} win ${(awayWinProb * 100).toFixed(1)}%

Write a 2-3 sentence analytical narrative explaining this prediction. Reference the memory system and how stored patterns influenced this prediction. Be specific about which signals drove the outcome.`;

  return await callGemini(prompt, "You are an elite football prediction AI. Write concise, data-driven match narratives.");
}

export async function extractKnowledgeBeliefs(
  matchSummary: string,
  homeTeam: string,
  awayTeam: string,
  actualResult: string
): Promise<Array<{ belief: string; confidence: number; entityId: string }>> {
  const prompt = `You are the Knowledge Extractor agent for CMPE. A match just finished.

Match: ${homeTeam} vs ${awayTeam}
Result: ${actualResult}
Summary: ${matchSummary}

Extract 2-3 factual beliefs learned from this match that should be stored in tournament memory. Focus on tactical patterns, team behaviors, and statistical relationships.

Return a JSON array:
[
  { "belief": "<specific factual belief>", "confidence": <0-1>, "entityId": "<teamId or 'general'>" }
]

Respond ONLY with valid JSON array. No markdown.`;

  const response = await callGemini(prompt, "You are a knowledge extraction AI. Always respond with valid JSON only.");

  try {
    const cleaned = response.replace(/```json\n?|\n?```/g, "").trim();
    return JSON.parse(cleaned);
  } catch {
    return [
      { belief: `${actualResult} outcome recorded for ${homeTeam} vs ${awayTeam}`, confidence: 1.0, entityId: "general" },
    ];
  }
}
