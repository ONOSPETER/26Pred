import { pgTable, text, serial, timestamp, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const tabsTable = pgTable("tabs", {
  id: serial("id").primaryKey(),
  homeTeamId: text("home_team_id").notNull(),
  awayTeamId: text("away_team_id").notNull(),
  homeTeamName: text("home_team_name").notNull(),
  awayTeamName: text("away_team_name").notNull(),
  homeTeamFlag: text("home_team_flag").notNull().default(""),
  awayTeamFlag: text("away_team_flag").notNull().default(""),
  title: text("title").notNull(),
  messageCount: integer("message_count").notNull().default(0),
  contextABlobId: text("context_a_blob_id"),
  contextBBlobId: text("context_b_blob_id"),
  contextCBlobId: text("context_c_blob_id"),
  contextCSummary: text("context_c_summary"),
  lastMessageAt: timestamp("last_message_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const tabMessagesTable = pgTable("tab_messages", {
  id: serial("id").primaryKey(),
  tabId: integer("tab_id").notNull(),
  role: text("role").notNull().$type<"user" | "assistant">(),
  content: text("content").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertTabSchema = createInsertSchema(tabsTable).omit({ id: true, createdAt: true, updatedAt: true });
export type Tab = typeof tabsTable.$inferSelect;
export type TabMessage = typeof tabMessagesTable.$inferSelect;
export type InsertTab = z.infer<typeof insertTabSchema>;
