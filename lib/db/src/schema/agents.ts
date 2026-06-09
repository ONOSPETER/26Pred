import { pgTable, text, serial, timestamp, integer, real, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const agentActivityTable = pgTable("agent_activity", {
  id: serial("id").primaryKey(),
  agentType: text("agent_type").notNull(), // stats | narrative | calibration | prediction
  action: text("action").notNull(),
  entityId: text("entity_id").notNull(),
  summary: text("summary").notNull(),
  metadata: jsonb("metadata").default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const agentStateTable = pgTable("agent_state", {
  id: text("id").primaryKey(),
  agentType: text("agent_type").notNull(),
  status: text("status").notNull().default("idle"),
  lastRun: timestamp("last_run", { withTimezone: true }),
  totalRuns: integer("total_runs").notNull().default(0),
  successRate: real("success_rate").notNull().default(1.0),
  lastOutput: text("last_output"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const weightsHistoryTable = pgTable("weights_history", {
  id: serial("id").primaryKey(),
  tournamentDay: integer("tournament_day").notNull(),
  eloWeight: real("elo_weight").notNull(),
  formWeight: real("form_weight").notNull(),
  fatigueWeight: real("fatigue_weight").notNull(),
  momentumWeight: real("momentum_weight").notNull(),
  headToHeadWeight: real("head_to_head_weight").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertAgentActivitySchema = createInsertSchema(agentActivityTable).omit({ id: true, createdAt: true });
export type InsertAgentActivity = z.infer<typeof insertAgentActivitySchema>;
export type AgentActivity = typeof agentActivityTable.$inferSelect;
