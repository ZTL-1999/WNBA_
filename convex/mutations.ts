import { internalMutation, mutation } from "./_generated/server";
import { v } from "convex/values";

export const upsertGame = internalMutation({
  args: {
    espnId: v.string(),
    date: v.string(),
    status: v.string(),
    statusDetail: v.string(),
    homeTeam: v.string(),
    homeAbbr: v.string(),
    homeLogo: v.string(),
    homeScore: v.number(),
    awayTeam: v.string(),
    awayAbbr: v.string(),
    awayLogo: v.string(),
    awayScore: v.number(),
    seasonType: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("games")
      .withIndex("by_espnId", (q) => q.eq("espnId", args.espnId))
      .unique();
    if (existing) await ctx.db.patch(existing._id, args);
    else await ctx.db.insert("games", args);
  },
});

export const upsertStanding = internalMutation({
  args: {
    teamId: v.string(),
    teamAbbr: v.string(),
    teamName: v.string(),
    logo: v.string(),
    wins: v.number(),
    losses: v.number(),
    winPct: v.number(),
    conference: v.string(),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("standings")
      .withIndex("by_team", (q) => q.eq("teamAbbr", args.teamAbbr))
      .unique();
    if (existing) await ctx.db.patch(existing._id, args);
    else await ctx.db.insert("standings", args);
  },
});

export const deleteGamesBySeasonType = internalMutation({
  args: { seasonType: v.number() },
  handler: async (ctx, { seasonType }) => {
    const games = await ctx.db
      .query("games")
      .filter((q) => q.eq(q.field("seasonType"), seasonType))
      .collect();
    for (const g of games) await ctx.db.delete(g._id);
    return games.length;
  },
});

export const upsertLeader = internalMutation({
  args: {
    espnId: v.string(),
    name: v.string(),
    teamAbbr: v.string(),
    headshot: v.string(),
    position: v.string(),
    avgPoints: v.number(),
    avgRebounds: v.number(),
    avgAssists: v.number(),
    avgSteals: v.number(),
    avgBlocks: v.number(),
    avgThreePointFieldGoalsMade: v.number(),
    avgFreeThrowsMade: v.number(),
    avgTurnovers: v.number(),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("leaders")
      .withIndex("by_espnId", (q) => q.eq("espnId", args.espnId))
      .unique();
    if (existing) await ctx.db.patch(existing._id, args);
    else await ctx.db.insert("leaders", args);
  },
});

export const upsertRosterPlayer = internalMutation({
  args: {
    espnId: v.string(),
    teamId: v.string(),
    teamAbbr: v.string(),
    name: v.string(),
    headshot: v.string(),
    position: v.string(),
    jersey: v.string(),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("rosters")
      .withIndex("by_espnId", (q) => q.eq("espnId", args.espnId))
      .unique();
    if (existing) await ctx.db.patch(existing._id, args);
    else await ctx.db.insert("rosters", args);
  },
});

export const toggleFollow = mutation({
  args: {
    kind: v.union(v.literal("team"), v.literal("player")),
    refId: v.string(),
    label: v.string(),
    logo: v.string(),
  },
  handler: async (ctx, { kind, refId, label, logo }) => {
    const existing = await ctx.db
      .query("follows")
      .withIndex("by_kind_ref", (q) => q.eq("kind", kind).eq("refId", refId))
      .unique();
    if (existing) {
      await ctx.db.delete(existing._id);
      return { following: false };
    }
    await ctx.db.insert("follows", { kind, refId, label, logo });
    return { following: true };
  },
});
