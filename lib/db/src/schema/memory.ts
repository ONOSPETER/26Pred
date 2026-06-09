import { pgTable, text, serial, timestamp, jsonb, integer, real } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const memoryRecordsTable = pgTable("memory_records", {
  id: serial("id").primaryKey(),
  layer: text("layer").notNull(), // team | match | meta | knowledge
  entityId: text("entity_id").notNull(),
  key: text("key").notNull(),
  data: jsonb("data").notNull().default({}),
  walrusBlobId: text("walrus_blob_id"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const knowledgeBeliefTable = pgTable("knowledge_beliefs", {
  id: serial("id").primaryKey(),
  belief: text("belief").notNull(),
  confidence: real("confidence").notNull().default(0.5),
  entityId: text("entity_id").notNull(),
  evidenceCount: integer("evidence_count").notNull().default(1),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const walrusRecordsTable = pgTable("walrus_records", {
  id: serial("id").primaryKey(),
  blobId: text("blob_id").notNull(),
  layer: text("layer").notNull(),
  entityId: text("entity_id").notNull(),
  size: integer("size").notNull().default(0),
  suiTxDigest: text("sui_tx_digest"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertMemoryRecordSchema = createInsertSchema(memoryRecordsTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertMemoryRecord = z.infer<typeof insertMemoryRecordSchema>;
export type MemoryRecord = typeof memoryRecordsTable.$inferSelect;

export const insertKnowledgeBeliefSchema = createInsertSchema(knowledgeBeliefTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertKnowledgeBelief = z.infer<typeof insertKnowledgeBeliefSchema>;
export type KnowledgeBelief = typeof knowledgeBeliefTable.$inferSelect;
