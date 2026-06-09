import { Router, type IRouter } from "express";
import { eq, desc } from "drizzle-orm";
import { db, teamsTable, predictionsTable } from "@workspace/db";
import { GetTeamParams } from "@workspace/api-zod";
import { logger } from "../lib/logger";

const router: IRouter = Router();

const TEAM_EMOJI_FLAGS: Record<string, string> = {
  "758": "🇺🇾", // Uruguay
  "759": "🇩🇪", // Germany
  "760": "🇪🇸", // Spain
  "761": "🇵🇾", // Paraguay
  "762": "🇦🇷", // Argentina
  "763": "🇬🇭", // Ghana
  "764": "🇧🇷", // Brazil
  "765": "🇵🇹", // Portugal
  "766": "🇯🇵", // Japan
  "769": "🇲🇽", // Mexico
  "770": "🏴󠁧󠁢󠁥󠁮󠁧󠁿", // England
  "771": "🇺🇸", // USA
  "772": "🇰🇷", // South Korea
  "773": "🇫🇷", // France
  "774": "🇿🇦", // South Africa
  "778": "🇩🇿", // Algeria
  "779": "🇦🇺", // Australia
  "783": "🇳🇿", // New Zealand
  "788": "🇨🇭", // Switzerland
  "791": "🇪🇨", // Ecuador
  "792": "🇸🇪", // Sweden
  "798": "🇨🇿", // Czechia
  "799": "🇭🇷", // Croatia
  "801": "🇸🇦", // Saudi Arabia
  "802": "🇹🇳", // Tunisia
  "803": "🇹🇷", // Turkey
  "804": "🇸🇳", // Senegal
  "805": "🇧🇪", // Belgium
  "815": "🇲🇦", // Morocco
  "816": "🇦🇹", // Austria
  "818": "🇨🇴", // Colombia
  "825": "🇪🇬", // Egypt
  "828": "🇨🇦", // Canada
  "836": "🇭🇹", // Haiti
  "840": "🇮🇷", // Iran
  "1060": "🇧🇦", // Bosnia-Herzegovina
  "1836": "🇵🇦", // Panama
  "1930": "🇨🇻", // Cape Verde
  "1934": "🇨🇩", // Congo DR
  "1935": "🇨🇮", // Ivory Coast
  "8030": "🇶🇦", // Qatar
  "8049": "🇯🇴", // Jordan
  "8062": "🇮🇶", // Iraq
  "8070": "🇺🇿", // Uzbekistan
  "8601": "🇳🇱", // Netherlands
  "8872": "🇳🇴", // Norway
  "8873": "🏴󠁧󠁢󠁳󠁣󠁴󠁿", // Scotland
  "9460": "🇨🇼", // Curaçao
};

function resolveFlag(teamId: string, rawFlag: string): string {
  if (TEAM_EMOJI_FLAGS[teamId]) return TEAM_EMOJI_FLAGS[teamId];
  if (rawFlag && !rawFlag.startsWith("http")) return rawFlag;
  return "🏳️";
}

router.get("/teams", async (req, res): Promise<void> => {
  const teams = await db.select().from(teamsTable).orderBy(desc(teamsTable.elo));
  res.json(teams.map(t => ({ ...t, flag: resolveFlag(t.id, t.flag ?? "") })));
});

router.get("/teams/momentum-rankings", async (req, res): Promise<void> => {
  const teams = await db.select().from(teamsTable).orderBy(desc(teamsTable.momentum));

  const rankings = teams.map((team, idx) => {
    const trend =
      team.momentum > 0.6 ? "rising" : team.momentum < 0.4 ? "falling" : "stable";

    // Simulate recent form from form score
    const formScore = team.form;
    const recentForm: string[] = [];
    for (let i = 0; i < 5; i++) {
      const r = Math.random();
      if (r < formScore * 0.8) recentForm.push("W");
      else if (r < formScore * 0.8 + 0.15) recentForm.push("D");
      else recentForm.push("L");
    }

    return {
      rank: idx + 1,
      teamId: team.id,
      teamName: team.name,
      flag: resolveFlag(team.id, team.flag ?? ""),
      momentum: team.momentum,
      trend,
      recentForm,
    };
  });

  res.json(rankings);
});

router.get("/teams/:teamId", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.teamId) ? req.params.teamId[0] : req.params.teamId;

  const [team] = await db.select().from(teamsTable).where(eq(teamsTable.id, raw));

  if (!team) {
    res.status(404).json({ error: "Team not found" });
    return;
  }

  res.json(team);
});

export default router;
