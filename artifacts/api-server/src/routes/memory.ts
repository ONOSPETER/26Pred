import { Router, type IRouter } from "express";
import { eq, desc, count, and } from "drizzle-orm";
import { db, memoryRecordsTable, knowledgeBeliefTable, walrusRecordsTable, teamsTable } from "@workspace/db";
import { ListMemoryLayersQueryParams } from "@workspace/api-zod";
import { storeMemory } from "../lib/memory-service";
import { logger } from "../lib/logger";

const router: IRouter = Router();

router.get("/memory/layers", async (req, res): Promise<void> => {
  const parsed = ListMemoryLayersQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { layer, limit } = parsed.data;

  const records = await db
    .select()
    .from(memoryRecordsTable)
    .orderBy(desc(memoryRecordsTable.createdAt))
    .limit(limit ?? 100);

  const filtered = records.filter(r => !layer || r.layer === layer);
  res.json(filtered);
});

router.get("/memory/stats", async (req, res): Promise<void> => {
  const [{ total }] = await db.select({ total: count() }).from(memoryRecordsTable);
  const [{ teamCount }] = await db.select({ teamCount: count() }).from(memoryRecordsTable).where(eq(memoryRecordsTable.layer, "team"));
  const [{ matchCount }] = await db.select({ matchCount: count() }).from(memoryRecordsTable).where(eq(memoryRecordsTable.layer, "match"));
  const [{ metaCount }] = await db.select({ metaCount: count() }).from(memoryRecordsTable).where(eq(memoryRecordsTable.layer, "meta"));
  const [{ knowledgeCount }] = await db.select({ knowledgeCount: count() }).from(memoryRecordsTable).where(eq(memoryRecordsTable.layer, "knowledge"));
  const [{ walrusCount }] = await db.select({ walrusCount: count() }).from(walrusRecordsTable);

  // Build growth timeline (simulate growth over tournament days)
  const allRecords = await db.select({ createdAt: memoryRecordsTable.createdAt }).from(memoryRecordsTable).orderBy(memoryRecordsTable.createdAt);
  const growth: Array<{ day: number; count: number }> = [];
  let cumCount = 0;
  for (let day = 1; day <= 15; day++) {
    const dayEnd = new Date("2026-06-11");
    dayEnd.setDate(dayEnd.getDate() + day);
    cumCount = allRecords.filter(r => r.createdAt <= dayEnd).length;
    growth.push({ day, count: cumCount });
  }

  res.json({
    total: Number(total),
    byLayer: {
      team: Number(teamCount),
      match: Number(matchCount),
      meta: Number(metaCount),
      knowledge: Number(knowledgeCount),
    },
    growth,
    walrusAnchored: Number(walrusCount),
  });
});

router.get("/memory/knowledge", async (req, res): Promise<void> => {
  const beliefs = await db
    .select()
    .from(knowledgeBeliefTable)
    .orderBy(desc(knowledgeBeliefTable.confidence))
    .limit(50);
  res.json(beliefs);
});

router.post("/memory/rebuild", async (req, res): Promise<void> => {
  try {
    // Re-anchor all memory records to Walrus
    const records = await db.select().from(memoryRecordsTable);
    let count = 0;

    for (const record of records) {
      if (!record.walrusBlobId) {
        const blob = await storeMemory(
          record.layer as "team" | "match" | "meta" | "knowledge",
          record.entityId,
          record.key,
          record.data as Record<string, unknown>
        );
        count++;
      }
    }

    req.log.info({ count }, "Memory rebuild complete");
    res.json({ success: true, message: `Rebuilt ${count} memory records`, count });
  } catch (err) {
    req.log.error({ err }, "Memory rebuild failed");
    res.status(500).json({ error: "Memory rebuild failed" });
  }
});

export default router;
