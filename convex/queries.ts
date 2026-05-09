import { query } from "./_generated/server";
import { v } from "convex/values";

export const listGames = query({
  args: {},
  handler: async (ctx) => {
    const games = await ctx.db.query("games").collect();
    return games.sort((a, b) => b.date.localeCompare(a.date));
  },
});

export const listSchedule = query({
  args: { startDate: v.optional(v.string()), endDate: v.optional(v.string()) },
  handler: async (ctx, { startDate, endDate }) => {
    const all = await ctx.db.query("games").collect();
    const filtered = all.filter((g) => {
      if (startDate && g.date < startDate) return false;
      if (endDate && g.date > endDate) return false;
      return true;
    });
    return filtered.sort((a, b) => a.date.localeCompare(b.date));
  },
});

export const getGameByEspnId = query({
  args: { espnId: v.string() },
  handler: async (ctx, { espnId }) => {
    return await ctx.db
      .query("games")
      .withIndex("by_espnId", (q) => q.eq("espnId", espnId))
      .unique();
  },
});

export const listStandings = query({
  args: {},
  handler: async (ctx) => {
    const rows = await ctx.db.query("standings").collect();
    return rows.sort((a, b) => b.winPct - a.winPct);
  },
});

export const listLeaders = query({
  args: { sortBy: v.optional(v.string()) },
  handler: async (ctx, { sortBy }) => {
    const rows = await ctx.db.query("leaders").collect();
    const key = (sortBy ?? "avgPoints") as keyof (typeof rows)[number];
    return rows
      .slice()
      .sort((a, b) => (b[key] as number) - (a[key] as number))
      .slice(0, 25);
  },
});

export const listRoster = query({
  args: { teamId: v.string() },
  handler: async (ctx, { teamId }) => {
    const rows = await ctx.db
      .query("rosters")
      .withIndex("by_teamId", (q) => q.eq("teamId", teamId))
      .collect();
    return rows.sort((a, b) => a.name.localeCompare(b.name));
  },
});

export const listFollows = query({
  args: {},
  handler: async (ctx) => {
    const rows = await ctx.db.query("follows").collect();
    return {
      teams: rows.filter((r) => r.kind === "team"),
      players: rows.filter((r) => r.kind === "player"),
    };
  },
});
