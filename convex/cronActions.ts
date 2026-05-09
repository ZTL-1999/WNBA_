import { internalAction } from "./_generated/server";
import { api } from "./_generated/api";

export const runScoreboardSync = internalAction({
  args: {},
  handler: async (ctx) => {
    await ctx.runAction(api.espn.syncScoreboard, {});
  },
});

export const runStandingsSync = internalAction({
  args: {},
  handler: async (ctx) => {
    await ctx.runAction(api.espn.syncStandings, {});
  },
});

export const runLeadersSync = internalAction({
  args: {},
  handler: async (ctx) => {
    await ctx.runAction(api.espn.syncLeaders, {});
  },
});
