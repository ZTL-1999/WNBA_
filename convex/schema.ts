import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  games: defineTable({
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
  }).index("by_espnId", ["espnId"]).index("by_date", ["date"]),

  standings: defineTable({
    teamId: v.optional(v.string()),
    teamAbbr: v.string(),
    teamName: v.string(),
    logo: v.string(),
    wins: v.number(),
    losses: v.number(),
    winPct: v.number(),
    conference: v.string(),
  }).index("by_team", ["teamAbbr"]).index("by_teamId", ["teamId"]),

  leaders: defineTable({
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
    avgThreePointFieldGoalsMade: v.optional(v.number()),
    avgFreeThrowsMade: v.optional(v.number()),
    avgTurnovers: v.optional(v.number()),
  }).index("by_espnId", ["espnId"]),

  rosters: defineTable({
    espnId: v.string(),
    teamId: v.string(),
    teamAbbr: v.string(),
    name: v.string(),
    headshot: v.string(),
    position: v.string(),
    jersey: v.string(),
  })
    .index("by_espnId", ["espnId"])
    .index("by_teamId", ["teamId"]),

  follows: defineTable({
    kind: v.union(v.literal("team"), v.literal("player")),
    refId: v.string(),
    label: v.string(),
    logo: v.string(),
  }).index("by_kind_ref", ["kind", "refId"]),
});
