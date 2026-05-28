import { useAction, useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { useEffect, useState } from "react";

const AVERAGES = [
  { key: "avgPoints", label: "PTS" },
  { key: "avgRebounds", label: "REB" },
  { key: "avgAssists", label: "AST" },
  { key: "avgSteals", label: "STL" },
  { key: "avgBlocks", label: "BLK" },
  { key: "avgThreePointFieldGoalsMade", label: "3PM" },
  { key: "avgFreeThrowsMade", label: "FTM" },
  { key: "avgTurnovers", label: "TO" },
] as const;

type GameLogRow = {
  date: string;
  oppAbbr: string;
  homeAway: string;
  result: string;
  gameId: string;
  min: string;
  pts: string;
  reb: string;
  ast: string;
  stl: string;
  blk: string;
  fg: string;
  threeP: string;
  ft: string;
  to: string;
};

function formatDate(iso: string) {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
}

export default function PlayerPage({
  espnId,
  onBack,
  onTeamLogo,
}: {
  espnId: string;
  onBack: () => void;
  onTeamLogo?: (logo: string) => void;
}) {
  const player = useQuery(api.queries.getPlayerByEspnId, { espnId });
  const fetchGameLog = useAction(api.espn.fetchPlayerGameLog);
  const [gamelog, setGamelog] = useState<GameLogRow[] | null>(null);
  const [logLoading, setLogLoading] = useState(true);
  const [logError, setLogError] = useState("");

  useEffect(() => {
    if (player?.teamLogo && onTeamLogo) onTeamLogo(player.teamLogo);
  }, [player?.teamLogo]);

  useEffect(() => {
    setGamelog(null);
    setLogLoading(true);
    setLogError("");
    fetchGameLog({ espnId })
      .then((rows) => setGamelog(rows as GameLogRow[]))
      .catch(() => setLogError("Could not load game log."))
      .finally(() => setLogLoading(false));
  }, [espnId]);

  if (player === undefined) return <p>Loading…</p>;
  if (player === null) return (
    <div>
      <button className="back-btn" onClick={onBack}>← Back</button>
      <p>Player not found.</p>
    </div>
  );

  // Compute averages from live game log; fall back to leaders table if log not ready.
  const computedAverages = (() => {
    if (!gamelog || gamelog.length === 0) return null;
    const n = gamelog.length;
    const avg = (vals: number[]) => vals.reduce((a, b) => a + b, 0) / n;
    const nums = (key: keyof GameLogRow) => gamelog.map((g) => Number(g[key]) || 0);
    const frac = (key: keyof GameLogRow) => gamelog.map((g) => {
      const m = (g[key] as string).match(/^(\d+)[-\/](\d+)$/);
      return m ? Number(m[1]) : Number(g[key]) || 0;
    });
    return {
      avgPoints: avg(nums("pts")),
      avgRebounds: avg(nums("reb")),
      avgAssists: avg(nums("ast")),
      avgSteals: avg(nums("stl")),
      avgBlocks: avg(nums("blk")),
      avgThreePointFieldGoalsMade: avg(frac("threeP")),
      avgFreeThrowsMade: avg(frac("ft")),
      avgTurnovers: avg(nums("to")),
    };
  })();

  return (
    <div className="player-page">
      <button className="back-btn" onClick={onBack}>← Back</button>

      {/* Header */}
      <div className="player-header">
        {player.headshot && (
          <img src={player.headshot} alt={player.name} className="player-headshot" />
        )}
        <div className="player-meta">
          <h2 className="player-name">{player.name}</h2>
          <div className="player-info">
            <span className="player-team">{player.teamAbbr}</span>
            {player.position && <span className="player-pos">{player.position}</span>}
            {player.jersey && <span className="player-jersey">#{player.jersey}</span>}
          </div>
        </div>
      </div>

      {/* Season Averages */}
      {AVERAGES.some((a) => (computedAverages ?? player)[a.key] !== null) && (
        <div className="player-averages-section">
          <h3 className="player-section-title">2026 Season Averages</h3>
          <div className="player-averages">
            {AVERAGES.map((a) => {
              const source = computedAverages ?? player;
              const val = source[a.key as keyof typeof source];
              if (val === null || val === undefined) return null;
              return (
                <div key={a.key} className="avg-stat">
                  <span className="avg-val">{(val as number).toFixed(1)}</span>
                  <span className="avg-label">{a.label}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Game Log */}
      <div className="player-gamelog-section">
        <h3 className="player-section-title">Game Log</h3>
        {logLoading && <p className="muted">Loading game log…</p>}
        {logError && <p className="muted">{logError}</p>}
        {gamelog && gamelog.length === 0 && <p className="muted">No games played yet.</p>}
        {gamelog && gamelog.length > 0 && (
          <div className="gamelog-scroll">
            <table className="gamelog-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Opp</th>
                  <th>W/L</th>
                  <th>MIN</th>
                  <th>PTS</th>
                  <th>REB</th>
                  <th>AST</th>
                  <th>STL</th>
                  <th>BLK</th>
                  <th>FG</th>
                  <th>3PT</th>
                  <th>FT</th>
                  <th>TO</th>
                </tr>
              </thead>
              <tbody>
                {gamelog.map((g, i) => (
                  <tr key={i} className={g.result === "W" ? "gl-win" : g.result === "L" ? "gl-loss" : ""}>
                    <td>{formatDate(g.date)}</td>
                    <td><span className="gl-ha">{g.homeAway === "home" ? "vs" : "@"}</span> {g.oppAbbr}</td>
                    <td className={`gl-result gl-result-${g.result.toLowerCase()}`}>{g.result}</td>
                    <td>{g.min}</td>
                    <td className="gl-pts">{g.pts}</td>
                    <td>{g.reb}</td>
                    <td>{g.ast}</td>
                    <td>{g.stl}</td>
                    <td>{g.blk}</td>
                    <td>{g.fg}</td>
                    <td>{g.threeP}</td>
                    <td>{g.ft}</td>
                    <td>{g.to}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
