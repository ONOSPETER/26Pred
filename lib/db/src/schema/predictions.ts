import { pgTable, text, serial, timestamp, real, jsonb, integer, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const predictionsTable = pgTable("predictions", {
  id: serial("id").primaryKey(),
  matchId: text("match_id").notNull(),
  homeTeam: text("home_team").notNull(),
  homeTeamId: text("home_team_id").notNull(),
  awayTeam: text("away_team").notNull(),
  awayTeamId: text("away_team_id").notNull(),
  homeWinProb: real("home_win_prob").notNull(),
  drawProb: real("draw_prob").notNull(),
  awayWinProb: real("away_win_prob").notNull(),
  confidence: real("confidence").notNull(),
  tournamentDay: integer("tournament_day").notNull().default(1),
  predictedOutcome: text("predicted_outcome").notNull(),
  narrative: text("narrative").notNull().default(""),
  memoriesUsed: integer("memories_used").notNull().default(0),
  signals: jsonb("signals").notNull().default({}),
  actualOutcome: text("actual_outcome"),
  wasCorrect: boolean("was_correct"),
  resolvedAt: timestamp("resolved_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertPredictionSchema = createInsertSchema(predictionsTable).omit({ id: true, createdAt: true });
export type InsertPrediction = z.infer<typeof insertPredictionSchema>;
export type Prediction = typeof predictionsTable.$inferSelect;
