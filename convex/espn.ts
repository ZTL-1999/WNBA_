import { action } from "./_generated/server";
import type { ActionCtx } from "./_generated/server";
import { v } from "convex/values";
import { api, internal } from "./_generated/api";

const SCOREBOARD_URL =
  "https://site.api.espn.com/apis/site/v2/sports/basketball/wnba/scoreboard";
const STANDINGS_URL =
  "https://site.web.api.espn.com/apis/v2/sports/basketball/wnba/standings?level=3";
const SUMMARY_URL =
  "https://site.api.espn.com/apis/site/v2/sports/basketball/wnba/summary";
const ROSTER_URL =
  "https://site.web.api.espn.com/apis/site/v2/sports/basketball/wnba/teams";

async function syncDateRange(ctx: ActionCtx, dateParam?: string) {
  const url = dateParam ? `${SCOREBOARD_URL}?dates=${dateParam}` : SCOREBOARD_URL;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`ESPN scoreboard ${res.status}`);
  const data = await res.json();
  let count = 0;
  for (const evt of data.events ?? []) {
    const comp = evt.competitions?.[0];
    if (!comp) continue;
    const home = comp.competitors.find((c: any) => c.homeAway === "home");
    const away = comp.competitors.find((c: any) => c.homeAway === "away");
    if (!home || !away) continue;
    const seasonType = Number(evt.season?.type ?? data.season?.type ?? 2);
    await ctx.runMutation(internal.mutations.upsertGame, {
      espnId: String(evt.id),
      date: evt.date,
      status: evt.status?.type?.state ?? "scheduled",
      statusDetail: evt.status?.type?.shortDetail ?? "",
      homeTeam: home.team.displayName,
      homeAbbr: home.team.abbreviation,
      homeLogo: home.team.logo ?? "",
      homeScore: Number(home.score ?? 0),
      awayTeam: away.team.displayName,
      awayAbbr: away.team.abbreviation,
      awayLogo: away.team.logo ?? "",
      awayScore: Number(away.score ?? 0),
      seasonType,
    });
    count++;
  }
  return count;
}

export const syncScoreboard = action({
  args: {},
  handler: async (ctx) => ({ synced: await syncDateRange(ctx) }),
});

export const syncSchedule = action({
  args: { startDate: v.string(), endDate: v.string() },
  handler: async (ctx, { startDate, endDate }) => ({
    synced: await syncDateRange(ctx, `${startDate}-${endDate}`),
  }),
});

export const purgePreseasonGames = action({
  args: {},
  returns: v.object({ deleted: v.number() }),
  handler: async (ctx): Promise<{ deleted: number }> => {
    // Re-sync the WNBA preseason window so games get their seasonType=1 label
    await syncDateRange(ctx, "20260401-20260515");
    // Delete all games now marked as preseason
    const deleted: number = await ctx.runMutation(internal.mutations.deleteGamesBySeasonType, { seasonType: 1 });
    return { deleted };
  },
});

export const syncStandings = action({
  args: {},
  handler: async (ctx) => {
    const res = await fetch(STANDINGS_URL);
    if (!res.ok) throw new Error(`ESPN standings ${res.status}`);
    const data = await res.json();
    let count = 0;
    for (const group of data.children ?? []) {
      const conference = group.name ?? "";
      for (const entry of group.standings?.entries ?? []) {
        const stats = entry.stats ?? [];
        const get = (n: string) => stats.find((s: any) => s.name === n)?.value ?? 0;
        await ctx.runMutation(internal.mutations.upsertStanding, {
          teamId: String(entry.team.id),
          teamAbbr: entry.team.abbreviation,
          teamName: entry.team.displayName,
          logo: entry.team.logos?.[0]?.href ?? "",
          wins: Number(get("wins")),
          losses: Number(get("losses")),
          winPct: Number(get("winPercent")),
          conference,
        });
        count++;
      }
    }
    return { synced: count };
  },
});

export const syncLeaders = action({
  args: {},
  handler: async (ctx) => {
    // Each entry: [sortKey, the stat field it authoritatively provides]
    const SORT_CONFIGS: { sortKey: string; authStat: string }[] = [
      { sortKey: "offensive.avgPoints",                   authStat: "avgPoints" },
      { sortKey: "general.avgRebounds",                   authStat: "avgRebounds" },
      { sortKey: "offensive.avgAssists",                  authStat: "avgAssists" },
      { sortKey: "defensive.avgSteals",                   authStat: "avgSteals" },
      { sortKey: "defensive.avgBlocks",                   authStat: "avgBlocks" },
      { sortKey: "offensive.avgThreePointFieldGoalsMade", authStat: "avgThreePointFieldGoalsMade" },
      { sortKey: "offensive.avgFreeThrowsMade",           authStat: "avgFreeThrowsMade" },
      { sortKey: "offensive.avgTurnovers",                authStat: "avgTurnovers" },
    ];

    const seen = new Map<string, any>();

    for (const { sortKey, authStat } of SORT_CONFIGS) {
      const url = `https://site.web.api.espn.com/apis/common/v3/sports/basketball/wnba/statistics/byathlete?sort=${sortKey}:desc&limit=25`;
      const res = await fetch(url);
      if (!res.ok) continue;
      const data = await res.json();
      const topCats = data.categories ?? [];
      const nameMap: Record<string, string[]> = {};
      for (const tc of topCats) nameMap[tc.name] = tc.names ?? [];

      for (const a of data.athletes ?? []) {
        const ath = a.athlete ?? {};
        const id = String(ath.id);
        const cats = a.categories ?? [];
        const lookup = (catName: string, statName: string) => {
          const cat = cats.find((c: any) => c.name === catName);
          const names = nameMap[catName] ?? [];
          const idx = names.indexOf(statName);
          if (!cat || idx < 0) return undefined;
          const val = (cat.values ?? [])[idx];
          return val != null ? Number(val) : undefined;
        };
        const record: any = {
          espnId: id,
          name: ath.displayName ?? "",
          teamAbbr: ath.teamShortName ?? "",
          headshot: ath.headshot?.href ?? "",
          position: ath.position?.abbreviation ?? "",
          avgPoints: lookup("offensive", "avgPoints") ?? 0,
          avgRebounds: lookup("general", "avgRebounds") ?? 0,
          avgAssists: lookup("offensive", "avgAssists") ?? 0,
          avgSteals: lookup("defensive", "avgSteals") ?? 0,
          avgBlocks: lookup("defensive", "avgBlocks") ?? 0,
          avgThreePointFieldGoalsMade: lookup("offensive", "avgThreePointFieldGoalsMade") ?? 0,
          avgFreeThrowsMade: lookup("offensive", "avgFreeThrowsMade") ?? 0,
          avgTurnovers: lookup("offensive", "avgTurnovers") ?? 0,
        };
        if (seen.has(id)) {
          const prev = seen.get(id);
          // Only overwrite the stat this query is authoritative for;
          // keep identity fields from first encounter
          if (record[authStat] != null) prev[authStat] = record[authStat];
        } else {
          seen.set(id, record);
        }
      }
    }

    let count = 0;
    let recomputed = 0;
    let failed = 0;
    for (const record of seen.values()) {
      // Recompute averages from the regular-season game log so values match the player page.
      const computed = await computeRegularSeasonAverages(ctx, record.espnId);
      if (computed) {
        Object.assign(record, computed);
        recomputed++;
      } else {
        failed++;
      }
      await ctx.runMutation(internal.mutations.upsertLeader, record);
      count++;
    }
    console.log(`syncLeaders: synced=${count} recomputed=${recomputed} failed=${failed}`);
    return { synced: count, recomputed, failed };
  },
});

// Helper: fetch a player's ESPN event log and average stats over games that exist in our DB
// (i.e. regular season only — preseason games are purged). Returns null on failure.
async function computeRegularSeasonAverages(ctx: any, espnId: string) {
  try {
    const season = 2026;
    const url = `https://sports.core.api.espn.com/v2/sports/basketball/leagues/wnba/seasons/${season}/athletes/${espnId}/eventlog?limit=100`;
    const res = await fetch(url);
    if (!res.ok) return null;
    const data = await res.json();
    const items: any[] = (data.events?.items ?? []).filter((it: any) => it.played === true);

    const perGame = await Promise.all(items.map(async (item: any) => {
      const eventIdMatch = (item.event?.$ref ?? "").match(/events\/(\d+)/);
      const eventId = eventIdMatch?.[1];
      const statisticsRef: string | undefined = item.statistics?.$ref;
      if (!eventId || !statisticsRef) return null;
      const statsRes = await fetch(statisticsRef.replace("http://", "https://"));
      if (!statsRes.ok) return null;
      const statsData = await statsRes.json();
      const getStat = (name: string): string => {
        for (const cat of statsData.splits?.categories ?? []) {
          const s = (cat.stats ?? []).find((x: any) => x.name === name);
          if (s) return String(s.displayValue ?? s.value ?? "0");
        }
        return "0";
      };
      const num = (s: string) => Number(s) || 0;
      const made = (s: string) => {
        const m = s.match(/^(\d+)[-\/](\d+)$/);
        return m ? Number(m[1]) : Number(s) || 0;
      };
      const tpm = getStat("threePointFieldGoalsMade");
      return {
        pts: num(getStat("points")),
        reb: num(getStat("rebounds")),
        ast: num(getStat("assists")),
        stl: num(getStat("steals")),
        blk: num(getStat("blocks")),
        threeP: num(tpm),
        ft: made(getStat("freeThrows")),
        to: num(getStat("turnovers")),
      };
    }));

    const rows = perGame.filter((r): r is NonNullable<typeof r> => r !== null);
    if (rows.length === 0) return null;
    const n = rows.length;
    const avg = (key: keyof (typeof rows)[number]) =>
      rows.reduce((a, r) => a + (r[key] as number), 0) / n;
    return {
      avgPoints: avg("pts"),
      avgRebounds: avg("reb"),
      avgAssists: avg("ast"),
      avgSteals: avg("stl"),
      avgBlocks: avg("blk"),
      avgThreePointFieldGoalsMade: avg("threeP"),
      avgFreeThrowsMade: avg("ft"),
      avgTurnovers: avg("to"),
    };
  } catch {
    return null;
  }
}

export const syncRoster = action({
  args: { teamId: v.string(), teamAbbr: v.string() },
  handler: async (ctx, { teamId, teamAbbr }) => {
    const res = await fetch(`${ROSTER_URL}/${teamId}/roster`);
    if (!res.ok) throw new Error(`ESPN roster ${res.status}`);
    const data = await res.json();
    let count = 0;
    for (const ath of data.athletes ?? []) {
      await ctx.runMutation(internal.mutations.upsertRosterPlayer, {
        espnId: String(ath.id),
        teamId,
        teamAbbr,
        name: ath.displayName ?? ath.fullName ?? "",
        headshot: ath.headshot?.href ?? "",
        position: ath.position?.abbreviation ?? "",
        jersey: String(ath.jersey ?? ""),
      });
      count++;
    }
    return { synced: count };
  },
});

export const fetchBoxScore = action({
  args: { espnId: v.string() },
  handler: async (_ctx, { espnId }) => {
    const res = await fetch(`${SUMMARY_URL}?event=${espnId}`);
    if (!res.ok) throw new Error(`ESPN summary ${res.status}`);
    const data = await res.json();
    const teams = data.boxscore?.teams ?? [];
    const linescores =
      data.header?.competitions?.[0]?.competitors?.map((c: any) => ({
        abbr: c.team?.abbreviation ?? "",
        homeAway: c.homeAway,
        score: Number(c.score ?? 0),
        linescores: (c.linescores ?? []).map((l: any) =>
          Number(l.value ?? l.displayValue ?? 0)
        ),
      })) ?? [];
    const teamStats = teams.map((t: any) => ({
      abbr: t.team?.abbreviation ?? "",
      name: t.team?.displayName ?? "",
      stats: (t.statistics ?? []).map((s: any) => ({
        name: s.name,
        label: s.label,
        displayValue: s.displayValue,
      })),
    }));
    const leaders = (data.leaders ?? []).flatMap((teamLeaders: any) =>
      (teamLeaders.leaders ?? []).flatMap((cat: any) =>
        (cat.leaders ?? []).map((l: any) => ({
          team: teamLeaders.team?.abbreviation ?? "",
          category: cat.displayName,
          athlete: l.athlete?.displayName ?? "",
          displayValue: l.displayValue ?? "",
        })),
      ),
    );

    const playersByTeam = (data.boxscore?.players ?? []).map((tp: any) => {
      const grp = (tp.statistics ?? [])[0] ?? {};
      const keys: string[] = grp.keys ?? [];
      const labels: string[] = grp.labels ?? [];
      const players = (grp.athletes ?? []).map((a: any) => ({
        id: String(a.athlete?.id ?? ""),
        name: a.athlete?.displayName ?? "",
        headshot: a.athlete?.headshot?.href ?? "",
        jersey: String(a.athlete?.jersey ?? ""),
        position: a.athlete?.position?.abbreviation ?? "",
        starter: !!a.starter,
        didNotPlay: !!a.didNotPlay,
        stats: (a.stats ?? []) as string[],
      }));
      return {
        abbr: tp.team?.abbreviation ?? "",
        name: tp.team?.displayName ?? "",
        logo: tp.team?.logo ?? "",
        keys,
        labels,
        players,
      };
    });

    return { linescores, teamStats, leaders, playersByTeam };
  },
});

export const fetchPlayerGameLog = action({
  args: { espnId: v.string() },
  handler: async (ctx, { espnId }) => {
    // Look up the player's team abbreviation to determine home/away per game
    const playerInfo = await ctx.runQuery(api.queries.getPlayerByEspnId, { espnId });
    const teamAbbr = playerInfo?.teamAbbr ?? "";

    // Use the sports.core API which works for WNBA (the site API eventlog returns 404)
    const season = 2026;
    const url = `https://sports.core.api.espn.com/v2/sports/basketball/leagues/wnba/seasons/${season}/athletes/${espnId}/eventlog?limit=100`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`ESPN eventlog ${res.status}`);
    const data = await res.json();

    const items: any[] = (data.events?.items ?? []).filter((item: any) => item.played === true);

    // Fetch stats and DB game info for each played game in parallel
    const rows = await Promise.all(
      items.map(async (item: any) => {
        const eventIdMatch = (item.event?.$ref ?? "").match(/events\/(\d+)/);
        const eventId = eventIdMatch?.[1];
        const statisticsRef: string | undefined = item.statistics?.$ref;
        if (!eventId || !statisticsRef) return null;

        const statsUrl = statisticsRef.replace("http://", "https://");
        const [statsRes, game] = await Promise.all([
          fetch(statsUrl),
          ctx.runQuery(api.queries.getGameByEspnId, { espnId: eventId }),
        ]);

        // Parse per-game stats from the statistics endpoint
        let pts = "-", reb = "-", ast = "-", stl = "-", blk = "-", min = "-";
        let fg = "-", threeP = "-", ft = "-", to = "-";

        if (statsRes.ok) {
          const statsData = await statsRes.json();
          const getStat = (name: string): string => {
            for (const cat of statsData.splits?.categories ?? []) {
              const s = (cat.stats ?? []).find((x: any) => x.name === name);
              if (s) return String(s.displayValue ?? s.value ?? "-");
            }
            return "-";
          };
          pts = getStat("points");
          reb = getStat("rebounds");
          ast = getStat("assists");
          stl = getStat("steals");
          blk = getStat("blocks");
          min = getStat("minutes");
          fg = getStat("fieldGoals"); // displayValue is "FGM/FGA" e.g. "10/14"
          ft = getStat("freeThrows"); // displayValue is "FTM/FTA" e.g. "5/5"
          const tpm = getStat("threePointFieldGoalsMade");
          const tpa = getStat("threePointFieldGoalsAttempted");
          threeP = tpm !== "-" && tpa !== "-" ? `${tpm}/${tpa}` : "-";
          to = getStat("turnovers");
        }

        // Build game context from DB game record
        let date = "", oppAbbr = "?", homeAway = "-", result = "-";
        if (game) {
          date = game.date;
          if (teamAbbr && game.homeAbbr === teamAbbr) {
            homeAway = "home";
            oppAbbr = game.awayAbbr;
            result = game.status === "post"
              ? (game.homeScore > game.awayScore ? "W" : "L")
              : "-";
          } else if (teamAbbr && game.awayAbbr === teamAbbr) {
            homeAway = "away";
            oppAbbr = game.homeAbbr;
            result = game.status === "post"
              ? (game.awayScore > game.homeScore ? "W" : "L")
              : "-";
          } else {
            // Fallback when team can't be matched
            oppAbbr = game.awayAbbr;
          }
        }

        return { date, oppAbbr, homeAway, result, gameId: eventId, min, pts, reb, ast, stl, blk, fg, threeP, ft, to };
      })
    );

    return rows
      .filter(Boolean)
      .sort((a: any, b: any) => b.date.localeCompare(a.date));
  },
});
