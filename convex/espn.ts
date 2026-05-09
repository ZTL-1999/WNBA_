import { action, ActionCtx } from "./_generated/server";
import { v } from "convex/values";
import { internal } from "./_generated/api";

const SCOREBOARD_URL =
  "https://site.api.espn.com/apis/site/v2/sports/basketball/wnba/scoreboard";
const STANDINGS_URL =
  "https://site.web.api.espn.com/apis/v2/sports/basketball/wnba/standings?level=3";
const LEADERS_URL =
  "https://site.web.api.espn.com/apis/common/v3/sports/basketball/wnba/statistics/byathlete?sort=offensive.avgPoints:desc&limit=50";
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
    const res = await fetch(LEADERS_URL);
    if (!res.ok) throw new Error(`ESPN leaders ${res.status}`);
    const data = await res.json();
    const topCats = data.categories ?? [];
    const nameMap: Record<string, string[]> = {};
    for (const tc of topCats) nameMap[tc.name] = tc.names ?? [];
    let count = 0;
    for (const a of data.athletes ?? []) {
      const ath = a.athlete ?? {};
      const cats = a.categories ?? [];
      const lookup = (catName: string, statName: string) => {
        const cat = cats.find((c: any) => c.name === catName);
        const names = nameMap[catName] ?? [];
        const idx = names.indexOf(statName);
        if (!cat || idx < 0) return 0;
        return Number((cat.values ?? [])[idx] ?? 0);
      };
      await ctx.runMutation(internal.mutations.upsertLeader, {
        espnId: String(ath.id),
        name: ath.displayName ?? "",
        teamAbbr: ath.teamShortName ?? "",
        headshot: ath.headshot?.href ?? "",
        position: ath.position?.abbreviation ?? "",
        avgPoints: lookup("offensive", "avgPoints"),
        avgRebounds: lookup("general", "avgRebounds"),
        avgAssists: lookup("offensive", "avgAssists"),
        avgSteals: lookup("defensive", "avgSteals"),
        avgBlocks: lookup("defensive", "avgBlocks"),
      });
      count++;
    }
    return { synced: count };
  },
});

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
