import { useState } from "react";
import { useAction, useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";

export default function Standings({ followedTeams, onTeamClick }: { followedTeams: Set<string>; onTeamClick?: (abbr: string) => void }) {
  const standings = useQuery(api.queries.listStandings);
  const syncStandings = useAction(api.espn.syncStandings);
  const [conf, setConf] = useState<"all" | "Eastern Conference" | "Western Conference">("all");
  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = async () => {
    setRefreshing(true);
    try { await syncStandings(); } finally { setRefreshing(false); }
  };

  if (standings === undefined) return <p>Loading…</p>;
  if (standings.length === 0) return <p>No standings yet. Click "Refresh All".</p>;

  const sortStandings = <T extends { winPct: number; wins: number; losses: number }>(arr: T[]) =>
    [...arr].sort(
      (a, b) => b.winPct - a.winPct || b.wins - a.wins || a.losses - b.losses,
    );

  const filtered = sortStandings(
    conf === "all" ? standings : standings.filter((s) => s.conference === conf),
  );

  // Top 8 by winPct (then wins) make the playoffs in the WNBA.
  const overallSorted = sortStandings(standings);
  const playoffIds = new Set(overallSorted.slice(0, 8).map((s) => s._id));
  const lastPlayoffId = overallSorted[7]?._id;

  // Clinched / eliminated math
  // Approximate season length per team using max games played across the league.
  const gamesPlayed = standings.map((s) => s.wins + s.losses);
  const maxGamesPlayed = Math.max(...gamesPlayed);
  const SEASON_GAMES = Math.max(44, maxGamesPlayed); // WNBA 2026 = 44 game season
  const ninthMaxWins = overallSorted[8]
    ? SEASON_GAMES - overallSorted[8].losses
    : 0;
  const eighthWins = overallSorted[7]?.wins ?? 0;

  const clinchedIds = new Set<string>();
  const eliminatedIds = new Set<string>();
  for (const s of overallSorted) {
    const remaining = SEASON_GAMES - s.wins - s.losses;
    if (remaining <= 0) continue; // season over for them
    const maxWins = s.wins + remaining;
    // Clinched: even if 9th-place wins all remaining, this team still has more wins
    if (playoffIds.has(s._id) && s.wins > ninthMaxWins) {
      clinchedIds.add(s._id);
    }
    // Eliminated: even winning out, can't surpass 8th-place team's current wins
    if (!playoffIds.has(s._id) && maxWins < eighthWins) {
      eliminatedIds.add(s._id);
    }
  }

  return (
    <div>
      <div className="filters">
        <label>
          Conference{" "}
          <select value={conf} onChange={(e) => setConf(e.target.value as typeof conf)}>
            <option value="all">All</option>
            <option value="Eastern Conference">Eastern</option>
            <option value="Western Conference">Western</option>
          </select>
        </label>
        <button
          className={`refresh-icon ${refreshing ? "spinning" : ""}`}
          onClick={handleRefresh}
          disabled={refreshing}
          title="Refresh standings"
        >⟳</button>
      </div>
      <table className="standings">
        <thead>
          <tr>
            <th>Team</th>
            <th>W</th>
            <th>L</th>
            <th>Pct</th>
          </tr>
        </thead>
        <tbody>
          {filtered.map((s) => {
            const cls = [
              followedTeams.has(s.teamAbbr) ? "fav" : "",
              playoffIds.has(s._id) ? "playoff" : "",
              s._id === lastPlayoffId ? "playoff-cutoff" : "",
              clinchedIds.has(s._id) ? "clinched" : "",
              eliminatedIds.has(s._id) ? "eliminated" : "",
            ]
              .filter(Boolean)
              .join(" ");
            return (
              <tr key={s._id} className={cls}>
                <td
                  className={`team-cell${onTeamClick ? " team-cell-clickable" : ""}`}
                  onClick={() => onTeamClick?.(s.teamAbbr)}
                >
                  {s.logo && (
                    <img
                      src={s.logo}
                      alt=""
                      className={s.teamAbbr === "TOR" ? "dark-logo" : ""}
                    />
                  )}
                  {s.teamName}
                </td>
                <td>{s.wins}</td>
                <td>{s.losses}</td>
                <td>{s.winPct.toFixed(3)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="playoff-legend">
        <span className="playoff-legend-line" /> Playoff cutoff (top 8)
        <span className="playoff-legend-swatch clinched" /> Clinched
        <span className="playoff-legend-swatch eliminated" /> Eliminated
      </p>
    </div>
  );
}
