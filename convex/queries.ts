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
      if (g.status === "post") return false;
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
  handler: async (ctx, _args) => {
    return await ctx.db.query("leaders").collect();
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

export const getPlayerByEspnId = query({
  args: { espnId: v.string() },
  handler: async (ctx, { espnId }) => {
    const leader = await ctx.db
      .query("leaders")
      .withIndex("by_espnId", (q) => q.eq("espnId", espnId))
      .unique();
    const roster = await ctx.db
      .query("rosters")
      .withIndex("by_espnId", (q) => q.eq("espnId", espnId))
      .unique();
    if (!leader && !roster) return null;
    const teamAbbr = leader?.teamAbbr ?? roster?.teamAbbr ?? "";
    const standing = teamAbbr
      ? await ctx.db.query("standings").withIndex("by_team", (q) => q.eq("teamAbbr", teamAbbr)).unique()
      : null;
    return {
      espnId,
      name: leader?.name ?? roster?.name ?? "",
      teamAbbr,
      teamLogo: standing?.logo ?? "",
      headshot: leader?.headshot ?? roster?.headshot ?? "",
      position: leader?.position ?? roster?.position ?? "",
      jersey: roster?.jersey ?? "",
      avgPoints: leader?.avgPoints ?? null,
      avgRebounds: leader?.avgRebounds ?? null,
      avgAssists: leader?.avgAssists ?? null,
      avgSteals: leader?.avgSteals ?? null,
      avgBlocks: leader?.avgBlocks ?? null,
      avgThreePointFieldGoalsMade: leader?.avgThreePointFieldGoalsMade ?? null,
      avgFreeThrowsMade: leader?.avgFreeThrowsMade ?? null,
      avgTurnovers: leader?.avgTurnovers ?? null,
    };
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

export const getTeamPage = query({
  args: { teamAbbr: v.string() },
  handler: async (ctx, { teamAbbr }) => {
    const standing = await ctx.db
      .query("standings")
      .withIndex("by_team", (q) => q.eq("teamAbbr", teamAbbr))
      .unique();
    const allGames = await ctx.db.query("games").collect();
    const teamGames = allGames
      .filter(
        (g) =>
          (g.seasonType === undefined || g.seasonType === 2) &&
          (g.homeAbbr === teamAbbr || g.awayAbbr === teamAbbr)
      )
      .sort((a, b) => b.date.localeCompare(a.date));
    return { standing, games: teamGames };
  },
});
