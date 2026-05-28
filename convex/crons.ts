import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

// Scoreboard sync is client-driven (see App.tsx) — no cron needed.

// Refresh standings + leaders once nightly
crons.cron("sync-standings", "59 23 * * *", internal.cronActions.runStandingsSync);
crons.cron("sync-leaders", "0 4 * * *", internal.cronActions.runLeadersSync);

export default crons;
