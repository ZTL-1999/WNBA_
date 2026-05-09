import { useEffect, useState } from "react";
import { useAction, useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import PlayerBattle, { type TeamPlayers } from "./PlayerBattle";

type BoxScore = {
  linescores: { abbr: string; homeAway: string; score: number; linescores: number[] }[];
  teamStats: { abbr: string; name: string; stats: { name: string; label: string; displayValue: string }[] }[];
  leaders: { team: string; category: string; athlete: string; displayValue: string }[];
  playersByTeam: TeamPlayers[];
};

const PCT_KEYS = new Set([
  "fieldGoalPct",
  "threePointFieldGoalPct",
  "freeThrowPct",
]);

function computeTotal(team: TeamPlayers, idx: number, key: string): string {
  const playing = team.players.filter((p) => !p.didNotPlay);
  const values = playing.map((p) => p.stats[idx] ?? "");

  // Made-Attempted format e.g. "4-9"
  const fracs = values
    .map((v) => v.match(/^(\d+)-(\d+)$/))
    .filter((m): m is RegExpMatchArray => !!m);
  if (fracs.length && fracs.length === values.filter(Boolean).length) {
    const made = fracs.reduce((s, m) => s + Number(m[1]), 0);
    const att = fracs.reduce((s, m) => s + Number(m[2]), 0);
    return `${made}-${att}`;
  }

  // Percentage column — recompute from corresponding made/att if possible
  if (PCT_KEYS.has(key) || /pct$/i.test(key) || /%/.test(key)) {
    // try preceding "X-Y" style column
    for (let j = idx - 1; j >= 0; j--) {
      const sample = playing[0]?.stats[j] ?? "";
      if (/^\d+-\d+$/.test(sample)) {
        let made = 0;
        let att = 0;
        playing.forEach((p) => {
          const m = (p.stats[j] ?? "").match(/^(\d+)-(\d+)$/);
          if (m) {
            made += Number(m[1]);
            att += Number(m[2]);
          }
        });
        if (att === 0) return "0.0";
        return ((made / att) * 100).toFixed(1);
      }
    }
  }

  // Time format MM:SS for minutes
  if (key === "minutes") {
    let total = 0;
    values.forEach((v) => {
      const m = v.match(/^(\d+):(\d+)$/);
      if (m) total += Number(m[1]) * 60 + Number(m[2]);
      else {
        const n = Number(v);
        if (Number.isFinite(n)) total += n * 60;
      }
    });
    const mins = Math.floor(total / 60);
    const secs = total % 60;
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  }

  // Plain numeric sum (handles "+5" / "-3")
  let sum = 0;
  let any = false;
  values.forEach((v) => {
    if (!v) return;
    const n = Number(v.replace("+", ""));
    if (Number.isFinite(n)) {
      sum += n;
      any = true;
    }
  });
  return any ? String(sum) : "—";
}

export default function GameDetail({ espnId, onBack }: { espnId: string; onBack: () => void }) {
  const game = useQuery(api.queries.getGameByEspnId, { espnId });
  const fetchBox = useAction(api.espn.fetchBoxScore);
  const [box, setBox] = useState<BoxScore | null>(null);
  const [loading, setLoading] = useState(true);
  const [statsTab, setStatsTab] = useState<"team" | "players">("team");

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetchBox({ espnId })
      .then((res) => {
        if (!cancelled) setBox(res as BoxScore);
      })
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [espnId, fetchBox]);

  return (
    <div>
      <button onClick={onBack} className="back">
        ← Back
      </button>

      <div className="game-detail-layout">
        <div className="game-detail-main">

      {game && (
        <div className="game-header">
          <div className="team big">
            {game.awayLogo && <img src={game.awayLogo} alt="" />}
            <div>
              <div className="team-name">{game.awayTeam}</div>
              <div className="big-score">{game.awayScore}</div>
            </div>
          </div>
          <div className="status">{game.statusDetail}</div>
          <div className="team big">
            {game.homeLogo && <img src={game.homeLogo} alt="" />}
            <div>
              <div className="team-name">{game.homeTeam}</div>
              <div className="big-score">{game.homeScore}</div>
            </div>
          </div>
        </div>
      )}

      {loading && <p>Loading box score…</p>}

      {box && box.linescores.length > 0 && (
        <>
          <h3>By Quarter</h3>
          <table className="linescore">
            <thead>
              <tr>
                <th></th>
                {box.linescores[0].linescores.map((_, i) => (
                  <th key={i}>Q{i + 1}</th>
                ))}
                <th>Total</th>
              </tr>
            </thead>
            <tbody>
              {box.linescores.map((row) => (
                <tr key={row.abbr}>
                  <td>{row.abbr}</td>
                  {row.linescores.map((v, i) => (
                    <td key={i}>{v}</td>
                  ))}
                  <td>
                    <strong>{row.score}</strong>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}

      {box && box.teamStats.length === 2 && (
        <>
          <div className="stats-tabs">
            <button
              className={statsTab === "team" ? "tab on" : "tab"}
              onClick={() => setStatsTab("team")}
            >
              Team
            </button>
            <button
              className={statsTab === "players" ? "tab on" : "tab"}
              onClick={() => setStatsTab("players")}
            >
              Players
            </button>
          </div>

          {statsTab === "team" && (
            <table className="team-stats">
              <thead>
                <tr>
                  <th>{box.teamStats[0].abbr}</th>
                  <th></th>
                  <th>{box.teamStats[1].abbr}</th>
                </tr>
              </thead>
              <tbody>
                {box.teamStats[0].stats.map((s, i) => (
                  <tr key={s.name}>
                    <td>{s.displayValue}</td>
                    <td className="stat-label">{s.label}</td>
                    <td>{box.teamStats[1].stats[i]?.displayValue ?? ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}          {statsTab === "players" && box.playersByTeam && (
            <div className="player-stats">
              {box.playersByTeam.map((team) => (
                <div key={team.abbr} className="player-stats-team">
                  <div className="player-stats-header">
                    {team.logo && <img src={team.logo} alt="" />}
                    <h4>{team.name}</h4>
                  </div>
                  <div className="player-stats-scroll">
                    <table className="player-stats-table">
                      <thead>
                        <tr>
                          <th className="player-col">Player</th>
                          {team.labels.map((l) => (
                            <th key={l}>{l}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {team.players
                          .filter((p) => !p.didNotPlay)
                          .map((p) => (
                            <tr key={p.id}>
                              <td className="player-col">
                                {p.headshot && (
                                  <img src={p.headshot} alt="" className="player-mini" />
                                )}
                                <span className="player-name">{p.name}</span>
                                {p.position && (
                                  <span className="player-pos">{p.position}</span>
                                )}
                              </td>
                              {p.stats.map((s, i) => (
                                <td key={i}>{s || "—"}</td>
                              ))}
                            </tr>
                          ))}
                        {team.players.filter((p) => p.didNotPlay).map((p) => (
                          <tr key={p.id} className="dnp">
                            <td className="player-col">
                              <span className="player-name">{p.name}</span>
                              <span className="player-dnp">DNP</span>
                            </td>
                            {team.labels.map((_, i) => (
                              <td key={i}></td>
                            ))}
                          </tr>
                        ))}
                        <tr className="totals">
                          <td className="player-col">
                            <span className="player-name">Team</span>
                          </td>
                          {team.keys.map((k, i) => (
                            <td key={i}>
                              {k === "minutes" ? "" : computeTotal(team, i, k)}
                            </td>
                          ))}
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {box && box.leaders.length > 0 && (
        <>
          <h3>Game Leaders</h3>
          <ul className="game-leaders">
            {box.leaders.map((l, i) => (
              <li key={i}>
                <strong>{l.team}</strong> · {l.category}: {l.athlete} ({l.displayValue})
              </li>
            ))}
          </ul>
        </>
      )}

        </div>{/* end game-detail-main */}

        {statsTab !== "players" && box && box.playersByTeam && box.playersByTeam.length === 2 && (
          <aside className="game-detail-sidebar">
            <PlayerBattle teams={box.playersByTeam} />
          </aside>
        )}
      </div>{/* end game-detail-layout */}
    </div>
  );
}
