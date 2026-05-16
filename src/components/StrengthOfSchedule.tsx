import { useMemo, useState } from "react";
import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";

// Log5: probability that a team with win% pA beats a team with win% pB.
function log5(pA: number, pB: number): number {
  if (pA === 0 && pB === 0) return 0.5;
  const num = pA - pA * pB;
  const den = pA + pB - 2 * pA * pB;
  return den === 0 ? 0.5 : num / den;
}

const HOME_BUMP = 0.035; // small home-court bonus on win%

type Row = {
  teamAbbr: string;
  teamName: string;
  logo: string;
  wins: number;
  losses: number;
  winPct: number;
  remaining: number;
  oppAvgPct: number;
  expectedWins: number;
  projWins: number;
  projLosses: number;
};

type SortKey = "oppAvgPct" | "wins" | "remaining" | "expectedWins" | "projWins" | "teamName";

export default function StrengthOfSchedule({
  followedTeams,
}: {
  followedTeams: Set<string>;
}) {
  const standings = useQuery(api.queries.listStandings);
  const games = useQuery(api.queries.listGames);
  const [sortKey, setSortKey] = useState<SortKey>("oppAvgPct");
  const [sortAsc, setSortAsc] = useState(false);

  const rows = useMemo<Row[] | null>(() => {
    if (!standings || !games) return null;

    const winPctMap = new Map(standings.map((s) => [s.teamAbbr, s.winPct]));

    const upcoming = games.filter(
      (g) =>
        g.status !== "post" &&
        g.status !== "STATUS_FINAL" &&
        g.status !== "STATUS_POSTPONED" &&
        g.status !== "STATUS_CANCELED" &&
        g.status !== "STATUS_FORFEIT",
    );

    return standings.map((s) => {
      const myPct = s.winPct;
      const teamGames = upcoming.filter(
        (g) => g.homeAbbr === s.teamAbbr || g.awayAbbr === s.teamAbbr,
      );

      let oppSum = 0;
      let expWins = 0;
      for (const g of teamGames) {
        const isHome = g.homeAbbr === s.teamAbbr;
        const oppAbbr = isHome ? g.awayAbbr : g.homeAbbr;
        const oppPct = winPctMap.get(oppAbbr) ?? 0.5;
        oppSum += oppPct;
        const myAdj = Math.min(1, Math.max(0, myPct + (isHome ? HOME_BUMP : -HOME_BUMP)));
        const oppAdj = Math.min(1, Math.max(0, oppPct + (isHome ? -HOME_BUMP : HOME_BUMP)));
        expWins += log5(myAdj, oppAdj);
      }

      const remaining = teamGames.length;
      const oppAvgPct = remaining ? oppSum / remaining : 0;
      return {
        teamAbbr: s.teamAbbr,
        teamName: s.teamName,
        logo: s.logo,
        wins: s.wins,
        losses: s.losses,
        winPct: myPct,
        remaining,
        oppAvgPct,
        expectedWins: expWins,
        projWins: s.wins + expWins,
        projLosses: s.losses + (remaining - expWins),
      };
    });
  }, [standings, games]);

  const sorted = useMemo(() => {
    if (!rows) return null;
    return [...rows].sort((a, b) => {
      const va = sortKey === "teamName" ? a.teamName : (a[sortKey] as number);
      const vb = sortKey === "teamName" ? b.teamName : (b[sortKey] as number);
      if (typeof va === "string") return sortAsc ? va.localeCompare(vb as string) : (vb as string).localeCompare(va);
      return sortAsc ? (va as number) - (vb as number) : (vb as number) - (va as number);
    });
  }, [rows, sortKey, sortAsc]);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) setSortAsc((a) => !a);
    else { setSortKey(key); setSortAsc(false); }
  };

  const arrow = (key: SortKey) => sortKey === key ? (sortAsc ? " ▲" : " ▼") : "";

  if (sorted === null) return <p>Loading…</p>;

  return (
    <div>
      <h3 style={{ marginTop: 0 }}>Strength of Remaining Schedule</h3>
      <p className="sos-explainer">
        Click any column header to sort. <strong>Opp Win%</strong> is the average
        win% of remaining opponents. <strong>Exp Rem W</strong> uses a log5 model
        with a small home-court adjustment to project remaining wins.
      </p>
      <table className="standings sos-table">
        <thead>
          <tr>
            <th className="sos-tip sortable" data-tip="Sort by team name" onClick={() => handleSort("teamName")}>Team{arrow("teamName")}</th>
            <th className="sos-tip sortable" data-tip="Average win% of remaining opponents — higher means tougher schedule" onClick={() => handleSort("oppAvgPct")}>Opp Win%{arrow("oppAvgPct")}</th>
            <th className="sos-tip sortable" data-tip="Current record (wins-losses)" onClick={() => handleSort("wins")}>Rec{arrow("wins")}</th>
            <th className="sos-tip sortable" data-tip="Remaining games left on the schedule" onClick={() => handleSort("remaining")}>Rem{arrow("remaining")}</th>
            <th className="sos-tip sortable" data-tip="Expected wins in remaining games using the Log5 formula with a home-court adjustment" onClick={() => handleSort("expectedWins")}>Exp Rem W{arrow("expectedWins")}</th>
            <th className="sos-tip sortable" data-tip="Projected final record by adding expected remaining wins/losses to current record" onClick={() => handleSort("projWins")}>Proj Final{arrow("projWins")}</th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((r) => (
            <tr key={r.teamAbbr} className={followedTeams.has(r.teamAbbr) ? "fav" : ""}>
              <td className="team-cell">
                {r.logo && (
                  <img
                    src={r.logo}
                    alt=""
                    className={r.teamAbbr === "TOR" ? "dark-logo" : ""}
                  />
                )}
                {r.teamName}
              </td>
              <td>{r.oppAvgPct.toFixed(3)}</td>
              <td>
                {r.wins}-{r.losses}
              </td>
              <td>{r.remaining}</td>
              <td>{r.expectedWins.toFixed(1)}</td>
              <td>
                {Math.round(r.projWins)}-{Math.round(r.projLosses)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
