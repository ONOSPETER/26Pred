import { db, memoryRecordsTable, knowledgeBeliefTable, teamsTable } from "@workspace/db";
import { eq, and, desc, count } from "drizzle-orm";
import { storeInWalrus } from "./walrus";
import { logger } from "./logger";

export type MemoryLayer = "team" | "match" | "meta" | "knowledge";

/**
 * Store a memory record in the DB and anchor it to Walrus.
 */
export async function storeMemory(
  layer: MemoryLayer,
  entityId: string,
  key: string,
  data: Record<string, unknown>
): Promise<{ id: number; walrusBlobId: string }> {
  // Store in Walrus first for decentralized anchoring
  const blob = await storeInWalrus(data, layer, entityId);

  // Upsert into local DB (update if key exists for entity)
  const existing = await db
    .select()
    .from(memoryRecordsTable)
    .where(and(eq(memoryRecordsTable.layer, layer), eq(memoryRecordsTable.entityId, entityId), eq(memoryRecordsTable.key, key)))
    .limit(1);

  if (existing.length > 0) {
    const [updated] = await db
      .update(memoryRecordsTable)
      .set({ data, walrusBlobId: blob.blobId, updatedAt: new Date() })
      .where(eq(memoryRecordsTable.id, existing[0].id))
      .returning();
    return { id: updated.id, walrusBlobId: blob.blobId };
  }

  const [record] = await db
    .insert(memoryRecordsTable)
    .values({ layer, entityId, key, data, walrusBlobId: blob.blobId })
    .returning();

  // Update team memory count if team layer
  if (layer === "team") {
    const [{ value: cnt }] = await db
      .select({ value: count() })
      .from(memoryRecordsTable)
      .where(and(eq(memoryRecordsTable.layer, "team"), eq(memoryRecordsTable.entityId, entityId)));
    await db
      .update(teamsTable)
      .set({ memoryCount: Number(cnt), updatedAt: new Date() })
      .where(eq(teamsTable.id, entityId));
  }

  logger.info({ layer, entityId, key, blobId: blob.blobId }, "Memory stored");
  return { id: record.id, walrusBlobId: blob.blobId };
}

/**
 * Retrieve all memory records for an entity across all layers.
 */
export async function retrieveTeamMemory(teamId: string): Promise<Record<string, unknown>[]> {
  const records = await db
    .select()
    .from(memoryRecordsTable)
    .where(eq(memoryRecordsTable.entityId, teamId))
    .orderBy(desc(memoryRecordsTable.createdAt));
  return records.map((r) => ({ ...r.data as Record<string, unknown>, _key: r.key, _layer: r.layer }));
}

/**
 * Retrieve knowledge beliefs for an entity.
 */
export async function retrieveKnowledgeBeliefs(entityId: string): Promise<Array<{ belief: string; confidence: number }>> {
  const beliefs = await db
    .select()
    .from(knowledgeBeliefTable)
    .where(eq(knowledgeBeliefTable.entityId, entityId))
    .orderBy(desc(knowledgeBeliefTable.confidence))
    .limit(10);
  return beliefs.map((b) => ({ belief: b.belief, confidence: b.confidence }));
}

/**
 * Store a knowledge belief and update confidence if it exists.
 */
export async function storeKnowledgeBelief(
  belief: string,
  confidence: number,
  entityId: string
): Promise<void> {
  // Check if similar belief exists (simple string match)
  const existing = await db
    .select()
    .from(knowledgeBeliefTable)
    .where(and(eq(knowledgeBeliefTable.belief, belief), eq(knowledgeBeliefTable.entityId, entityId)))
    .limit(1);

  if (existing.length > 0) {
    // Bayesian update: average new and existing confidence
    const updated = (existing[0].confidence + confidence) / 2;
    await db
      .update(knowledgeBeliefTable)
      .set({ confidence: updated, evidenceCount: existing[0].evidenceCount + 1, updatedAt: new Date() })
      .where(eq(knowledgeBeliefTable.id, existing[0].id));
  } else {
    await db.insert(knowledgeBeliefTable).values({ belief, confidence, entityId });
  }

  // Also store in Walrus memory layer
  await storeMemory("knowledge", entityId, `belief:${belief.slice(0, 50)}`, { belief, confidence, entityId });
}

/**
 * Count total memories across all layers.
 */
export async function countTotalMemories(): Promise<number> {
  const [{ value }] = await db.select({ value: count() }).from(memoryRecordsTable);
  return Number(value);
}
