import { Router, type IRouter } from "express";
import { eq, desc, and } from "drizzle-orm";
import { db, tabsTable, tabMessagesTable, teamsTable, memoryRecordsTable } from "@workspace/db";
import { callGemini } from "../lib/gemini";
import { storeInWalrus } from "../lib/walrus";
import { logger } from "../lib/logger";

const router: IRouter = Router();

const TEAM_EMOJI_FLAGS: Record<string, string> = {
  "758": "🇺🇾", "759": "🇩🇪", "760": "🇪🇸", "761": "🇵🇾", "762": "🇦🇷",
  "763": "🇬🇭", "764": "🇧🇷", "765": "🇵🇹", "766": "🇯🇵", "769": "🇲🇽",
  "770": "🏴󠁧󠁢󠁥󠁮󠁧󠁿", "771": "🇺🇸", "772": "🇰🇷", "773": "🇫🇷", "774": "🇿🇦",
  "778": "🇩🇿", "779": "🇦🇺", "783": "🇳🇿", "788": "🇨🇭", "791": "🇪🇨",
  "792": "🇸🇪", "798": "🇨🇿", "799": "🇭🇷", "801": "🇸🇦", "802": "🇹🇳",
  "803": "🇹🇷", "804": "🇸🇳", "805": "🇧🇪", "815": "🇲🇦", "816": "🇦🇹",
  "818": "🇨🇴", "825": "🇪🇬", "828": "🇨🇦", "836": "🇭🇹", "840": "🇮🇷",
  "1060": "🇧🇦", "1836": "🇵🇦", "1930": "🇨🇻", "1934": "🇨🇩", "1935": "🇨🇮",
  "8030": "🇶🇦", "8049": "🇯🇴", "8062": "🇮🇶", "8070": "🇺🇿", "8601": "🇳🇱",
  "8872": "🇳🇴", "8873": "🏴󠁧󠁢󠁳󠁣󠁴󠁿", "9460": "🇨🇼",
};

function resolveFlag(teamId: string, rawFlag: string): string {
  if (TEAM_EMOJI_FLAGS[teamId]) return TEAM_EMOJI_FLAGS[teamId];
  if (rawFlag && !rawFlag.startsWith("http")) return rawFlag;
  return "🏳️";
}

async function buildTeamContext(teamId: string): Promise<string> {
  const [team] = await db.select().from(teamsTable).where(eq(teamsTable.id, teamId));
  if (!team) return `Team ${teamId}: No data available.`;

  const memories = await db
    .select()
    .from(memoryRecordsTable)
    .where(eq(memoryRecordsTable.entityId, teamId))
    .orderBy(desc(memoryRecordsTable.createdAt))
    .limit(5);

  const memSummary = memories.map(m => JSON.stringify(m.data)).join("\n");

  return `
=== ${team.name} (${team.shortName}) ===
ELO Rating: ${team.elo}
Form (0-1): ${team.form}
Momentum (0-1): ${team.momentum}
Fatigue (0-1): ${team.fatigue}
Tactical Tags: ${(team.tacticalTags as string[]).join(", ") || "unknown"}
Key Injuries: ${(team.injuries as string[]).join(", ") || "none reported"}
Group: ${team.group ?? "TBD"}
Memory Records:
${memSummary || "No memory records yet."}
`.trim();
}

async function refreshTabContext(tabId: number, homeTeamId: string, awayTeamId: string): Promise<void> {
  try {
    const homeCtx = await buildTeamContext(homeTeamId);
    const awayCtx = await buildTeamContext(awayTeamId);
    const contextA = { homeTeam: homeCtx, awayTeam: awayCtx, refreshedAt: new Date().toISOString() };

    const blobA = await storeInWalrus(contextA, "meta", `tab-${tabId}-context-a`);
    await db.update(tabsTable).set({ contextABlobId: blobA.blobId }).where(eq(tabsTable.id, tabId));
  } catch (err) {
    logger.warn({ err, tabId }, "Context refresh failed — continuing without Walrus");
  }
}

async function compressChatHistory(messages: Array<{ role: string; content: string }>, tabTitle: string): Promise<string> {
  const transcript = messages.map(m => `${m.role === "user" ? "User" : "26pred AI"}: ${m.content}`).join("\n\n");
  const prompt = `You are summarizing a conversation about the football match: ${tabTitle}.
  
Below is the conversation history. Create a concise summary (max 300 words) capturing:
- Key questions asked
- Main predictions and analysis provided
- Important facts established about each team
- Any conclusions reached

Conversation:
${transcript}

Summary:`;

  try {
    return await callGemini(prompt);
  } catch {
    return `Summary of ${messages.length} messages about ${tabTitle}.`;
  }
}

router.get("/tabs", async (req, res): Promise<void> => {
  const tabs = await db.select().from(tabsTable).orderBy(desc(tabsTable.lastMessageAt), desc(tabsTable.createdAt));
  res.json(tabs);
});

router.post("/tabs", async (req, res): Promise<void> => {
  const { homeTeamId, awayTeamId } = req.body as Record<string, unknown>;

  if (typeof homeTeamId !== "string" || typeof awayTeamId !== "string") {
    res.status(400).json({ error: "homeTeamId and awayTeamId are required" });
    return;
  }

  if (homeTeamId === awayTeamId) {
    res.status(400).json({ error: "Teams must be different" });
    return;
  }

  const [homeTeam] = await db.select().from(teamsTable).where(eq(teamsTable.id, homeTeamId));
  const [awayTeam] = await db.select().from(teamsTable).where(eq(teamsTable.id, awayTeamId));

  if (!homeTeam || !awayTeam) {
    res.status(404).json({ error: "One or both teams not found" });
    return;
  }

  const existing = await db
    .select()
    .from(tabsTable)
    .where(and(eq(tabsTable.homeTeamId, homeTeamId), eq(tabsTable.awayTeamId, awayTeamId)))
    .limit(1);

  if (existing.length > 0) {
    res.json(existing[0]);
    return;
  }

  const homeFlag = resolveFlag(homeTeam.id, homeTeam.flag ?? "");
  const awayFlag = resolveFlag(awayTeam.id, awayTeam.flag ?? "");

  const [tab] = await db.insert(tabsTable).values({
    homeTeamId,
    awayTeamId,
    homeTeamName: homeTeam.name,
    awayTeamName: awayTeam.name,
    homeTeamFlag: homeFlag,
    awayTeamFlag: awayFlag,
    title: `${homeTeam.name} vs ${awayTeam.name}`,
  }).returning();

  refreshTabContext(tab.id, homeTeamId, awayTeamId).catch(err =>
    logger.error({ err }, "Background context refresh failed")
  );

  res.status(201).json(tab);
});

router.delete("/tabs/:id", async (req, res): Promise<void> => {
  const id = parseInt(req.params.id as string, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

  await db.delete(tabMessagesTable).where(eq(tabMessagesTable.tabId, id));
  await db.delete(tabsTable).where(eq(tabsTable.id, id));
  res.json({ ok: true });
});

router.get("/tabs/:id/messages", async (req, res): Promise<void> => {
  const id = parseInt(req.params.id as string, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

  const [tab] = await db.select().from(tabsTable).where(eq(tabsTable.id, id));
  if (!tab) { res.status(404).json({ error: "Tab not found" }); return; }

  const messages = await db
    .select()
    .from(tabMessagesTable)
    .where(eq(tabMessagesTable.tabId, id))
    .orderBy(tabMessagesTable.createdAt);

  res.json({ tab, messages });
});

router.post("/tabs/:id/messages", async (req, res): Promise<void> => {
  const id = parseInt(req.params.id as string, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

  const { content } = req.body as Record<string, unknown>;
  if (typeof content !== "string" || !content.trim() || content.length > 2000) {
    res.status(400).json({ error: "content is required (1-2000 chars)" });
    return;
  }

  const [tab] = await db.select().from(tabsTable).where(eq(tabsTable.id, id));
  if (!tab) { res.status(404).json({ error: "Tab not found" }); return; }

  const allMessages = await db
    .select()
    .from(tabMessagesTable)
    .where(eq(tabMessagesTable.tabId, id))
    .orderBy(tabMessagesTable.createdAt);

  await db.insert(tabMessagesTable).values({ tabId: id, role: "user", content: content.trim() });

  const recentMessages = allMessages.slice(-20);
  const contextHistory = recentMessages.map(m =>
    `${m.role === "user" ? "User" : "26pred AI"}: ${m.content}`
  ).join("\n\n");

  const homeCtx = await buildTeamContext(tab.homeTeamId);
  const awayCtx = await buildTeamContext(tab.awayTeamId);

  const systemPrompt = `You are 26pred, an elite AI football analyst specializing in 2026 FIFA World Cup predictions. You provide deeply researched, data-driven insights about football matches.

You are analyzing the match: ${tab.title}

=== TEAM CONTEXT A — CURRENT STATS ===
${homeCtx}

${awayCtx}

=== CHAT SUMMARY (prior context) ===
${tab.contextCSummary || "No prior conversation history."}

=== RECENT CONVERSATION ===
${contextHistory || "This is the start of the conversation."}

Guidelines:
- Be specific and data-driven — reference ELO, form, momentum, fatigue values
- When predicting a winner, give probability estimates
- Reference specific players, tactics, or historical patterns when relevant  
- Keep responses focused on ${tab.homeTeamName} vs ${tab.awayTeamName}
- Be conversational but authoritative
- If asked who will win, always give a clear recommendation with reasoning`;

  let aiResponse: string;
  try {
    aiResponse = await callGemini(content, systemPrompt);
  } catch (err) {
    logger.error({ err }, "Gemini chat failed");
    aiResponse = `Based on the available data for ${tab.title}: ${tab.homeTeamName} (ELO higher) vs ${tab.awayTeamName}. I'm having trouble connecting to my analysis engine right now — please try again.`;
  }

  const [assistantMsg] = await db.insert(tabMessagesTable).values({
    tabId: id,
    role: "assistant",
    content: aiResponse,
  }).returning();

  const newCount = tab.messageCount + 1;

  let newSummary = tab.contextCSummary;
  let newBlobId = tab.contextCBlobId;

  if (newCount % 10 === 0) {
    const allMsgsForSummary = [...allMessages, { role: "user" as const, content, id: 0, tabId: id, createdAt: new Date() }];
    newSummary = await compressChatHistory(allMsgsForSummary, tab.title);

    try {
      const blob = await storeInWalrus({ summary: newSummary, compressedAt: new Date().toISOString(), messageCount: newCount }, "meta", `tab-${id}-context-c`);
      newBlobId = blob.blobId;
    } catch (err) {
      logger.warn({ err }, "Walrus context-c store failed");
    }
  }

  await db.update(tabsTable).set({
    messageCount: newCount,
    lastMessageAt: new Date(),
    contextCSummary: newSummary ?? undefined,
    contextCBlobId: newBlobId ?? undefined,
  }).where(eq(tabsTable.id, id));

  res.json({ message: assistantMsg });
});

router.post("/tabs/:id/context/refresh", async (req, res): Promise<void> => {
  const id = parseInt(req.params.id as string, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

  const [tab] = await db.select().from(tabsTable).where(eq(tabsTable.id, id));
  if (!tab) { res.status(404).json({ error: "Tab not found" }); return; }

  await refreshTabContext(id, tab.homeTeamId, tab.awayTeamId);
  res.json({ ok: true, message: "Context refreshed" });
});

export default router;
