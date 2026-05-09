import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

// Refresh live scoreboard every 2 minutes
crons.interval("sync-scoreboard", { minutes: 2 }, internal.cronActions.runScoreboardSync);

// Refresh standings + leaders hourly
crons.interval("sync-standings", { hours: 1 }, internal.cronActions.runStandingsSync);
crons.interval("sync-leaders", { hours: 6 }, internal.cronActions.runLeadersSync);

export default crons;
