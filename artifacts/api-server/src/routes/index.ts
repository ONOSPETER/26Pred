import { Router, type IRouter } from "express";
import healthRouter from "./health";
import predictionsRouter from "./predictions";
import teamsRouter from "./teams";
import matchesRouter from "./matches";
import memoryRouter from "./memory";
import agentsRouter from "./agents";
import calibrationRouter from "./calibration";
import adminRouter from "./admin";
import dashboardRouter from "./dashboard";
import tabsRouter from "./tabs";

const router: IRouter = Router();

router.use(healthRouter);
router.use(predictionsRouter);
router.use(teamsRouter);
router.use(matchesRouter);
router.use(memoryRouter);
router.use(agentsRouter);
router.use(calibrationRouter);
router.use(adminRouter);
router.use(dashboardRouter);
router.use(tabsRouter);

export default router;
