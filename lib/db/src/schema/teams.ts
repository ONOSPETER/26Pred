import { pgTable, text, serial, timestamp, real, jsonb, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const teamsTable = pgTable("teams", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  shortName: text("short_name").notNull(),
  flag: text("flag").notNull().default(""),
  elo: real("elo").notNull().default(1500),
  form: real("form").notNull().default(0.5),
  fatigue: real("fatigue").notNull().default(0),
  momentum: real("momentum").notNull().default(0.5),
  tacticalTags: jsonb("tactical_tags").$type<string[]>().notNull().default([]),
  injuries: jsonb("injuries").$type<string[]>().notNull().default([]),
  memoryCount: integer("memory_count").notNull().default(0),
  group: text("group"),
  lastUpdated: timestamp("last_updated", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertTeamSchema = createInsertSchema(teamsTable).omit({ createdAt: true, updatedAt: true });
export type InsertTeam = z.infer<typeof insertTeamSchema>;
export type Team = typeof teamsTable.$inferSelect;
