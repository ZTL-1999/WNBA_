import { useMemo } from "react";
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

export default function StrengthOfSchedule({
  followedTeams,
}: {
  followedTeams: Set<string>;
}) {
  const standings = useQuery(api.queries.listStandings);
  const games = useQuery(api.queries.listGames);

  const rows = useMemo<Row[] | null>(() => {
    if (!standings || !games) return null;

    const winPctMap = new Map(standings.map((s) => [s.teamAbbr, s.winPct]));

    // A game is "remaining" if status is not final (no scores yet works as a proxy,
    // but ESPN status strings like "STATUS_SCHEDULED" / "STATUS_FINAL" are reliable)
    const upcoming = games.filter(
      (g) =>
        g.status !== "STATUS_FINAL" &&
        g.status !== "STATUS_POSTPONED" &&
        g.status !== "STATUS_CANCELED" &&
        g.status !== "STATUS_FORFEIT",
    );

    return standings
      .map((s) => {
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
      })
      // Hardest schedule first (highest opponent win pct)
      .sort((a, b) => b.oppAvgPct - a.oppAvgPct);
  }, [standings, games]);

  if (rows === null) return <p>Loading…</p>;

  return (
    <div>
      <h3 style={{ marginTop: 0 }}>Strength of Remaining Schedule</h3>
      <p className="sos-explainer">
        Hardest remaining schedule first. <strong>Opp Win%</strong> is the average
        win% of remaining opponents. <strong>Exp Wins</strong> uses a log5 model
        with a small home-court adjustment to project remaining wins.
      </p>
      <table className="standings sos-table">
        <thead>
          <tr>
            <th>Team</th>
            <th>Rec</th>
            <th>Rem</th>
            <th>Opp Win%</th>
            <th>Exp Rem W</th>
            <th>Proj Final</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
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
              <td>
                {r.wins}-{r.losses}
              </td>
              <td>{r.remaining}</td>
              <td>{r.oppAvgPct.toFixed(3)}</td>
              <td>{r.expectedWins.toFixed(1)}</td>
              <td>
                {r.projWins.toFixed(1)}-{r.projLosses.toFixed(1)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
