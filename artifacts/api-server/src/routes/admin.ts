import { Router, type IRouter } from "express";
import { desc } from "drizzle-orm";
import { db, walrusRecordsTable } from "@workspace/db";
import { logger } from "../lib/logger";

const router: IRouter = Router();

router.get("/admin/walrus-records", async (req, res): Promise<void> => {
  const records = await db
    .select()
    .from(walrusRecordsTable)
    .orderBy(desc(walrusRecordsTable.createdAt))
    .limit(100);
  res.json(records);
});

export default router;
