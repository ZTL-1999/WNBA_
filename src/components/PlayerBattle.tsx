import { useMemo, useState } from "react";

export type TeamPlayers = {
  abbr: string;
  name: string;
  logo: string;
  keys: string[];
  labels: string[];
  players: {
    id: string;
    name: string;
    headshot: string;
    jersey: string;
    position: string;
    starter: boolean;
    didNotPlay: boolean;
    stats: string[];
  }[];
};

// "higher" = bigger number wins; "lower" = smaller wins; "frac" = made/att percent
type Direction = "higher" | "lower" | "frac";
const DIRECTIONS: Record<string, Direction> = {
  minutes: "higher",
  points: "higher",
  "fieldGoalsMade-fieldGoalsAttempted": "frac",
  "threePointFieldGoalsMade-threePointFieldGoalsAttempted": "frac",
  "freeThrowsMade-freeThrowsAttempted": "frac",
  rebounds: "higher",
  assists: "higher",
  turnovers: "lower",
  steals: "higher",
  blocks: "higher",
  offensiveRebounds: "higher",
  defensiveRebounds: "higher",
  fouls: "lower",
  plusMinus: "higher",
};

function parseStat(key: string, raw: string): number | null {
  if (raw == null || raw === "" || raw === "--") return null;
  const dir = DIRECTIONS[key];
  if (dir === "frac") {
    const m = raw.match(/^(\d+)-(\d+)$/);
    if (!m) return null;
    const made = Number(m[1]);
    const att = Number(m[2]);
    return att === 0 ? 0 : made / att;
  }
  const n = Number(raw.replace("+", ""));
  return Number.isFinite(n) ? n : null;
}

export default function PlayerBattle({
  teams,
}: {
  teams: TeamPlayers[];
}) {
  const [aId, setAId] = useState<string>("");
  const [bId, setBId] = useState<string>("");

  if (teams.length !== 2) return null;
  const [teamA, teamB] = teams;

  const playerA = teamA.players.find((p) => p.id === aId) ?? null;
  const playerB = teamB.players.find((p) => p.id === bId) ?? null;

  // Custom display order — keys not listed will appear after, in original order
  const STAT_ORDER = [
    "points",
    "assists",
    "rebounds",
    "fieldGoalsMade-fieldGoalsAttempted",
    "threePointFieldGoalsMade-threePointFieldGoalsAttempted",
    "freeThrowsMade-freeThrowsAttempted",
    "steals",
    "blocks",
    "turnovers",
  ];

  const orderedIdx = (() => {
    const rawKeys = teamA.keys;
    const seen = new Set<number>();
    const out: number[] = [];
    for (const k of STAT_ORDER) {
      const i = rawKeys.indexOf(k);
      if (i >= 0) {
        out.push(i);
        seen.add(i);
      }
    }
    rawKeys.forEach((_, i) => {
      if (!seen.has(i)) out.push(i);
    });
    return out;
  })();

  const keys = orderedIdx.map((i) => teamA.keys[i]);
  const labels = orderedIdx.map((i) => teamA.labels[i]);
  const aStats = orderedIdx.map((i) => playerA?.stats[i] ?? "");
  const bStats = orderedIdx.map((i) => playerB?.stats[i] ?? "");

  const winners = useMemo(() => {
    const out: ("a" | "b" | null)[] = keys.map(() => null);
    if (!playerA || !playerB) return out;
    keys.forEach((k, i) => {
      const dir = DIRECTIONS[k];
      if (!dir) return;
      const va = parseStat(k, aStats[i] ?? "");
      const vb = parseStat(k, bStats[i] ?? "");
      if (va == null || vb == null) return;
      if (va === vb) return;
      const aWins = dir === "lower" ? va < vb : va > vb;
      out[i] = aWins ? "a" : "b";
    });
    return out;
  }, [keys, playerA, playerB, aStats, bStats]);

  const aWins = winners.filter((w, i) => w === "a" && keys[i] !== "minutes").length;
  const bWins = winners.filter((w, i) => w === "b" && keys[i] !== "minutes").length;

  return (
    <div className="battle">
      <h3>⚔️ Player Battle</h3>

      <div className="battle-team-row">
        <div className="battle-team-head a">
          {teamA.logo && <img src={teamA.logo} alt={teamA.name} className={teamA.abbr === "TOR" ? "dark-logo" : ""} />}
        </div>
        <div className="battle-vs-spacer" aria-hidden="true">VS</div>
        <div className="battle-team-head b">
          {teamB.logo && <img src={teamB.logo} alt={teamB.name} className={teamB.abbr === "TOR" ? "dark-logo" : ""} />}
        </div>
      </div>

      <div className="battle-header">
        <PlayerSlot
          team={teamA}
          player={playerA}
          side="a"
          onPick={setAId}
        />
        {!(playerA && playerB) && <div className="battle-vs">VS</div>}
        <PlayerSlot
          team={teamB}
          player={playerB}
          side="b"
          onPick={setBId}
        />
      </div>

      {playerA && playerB && (
        <>
        <table className="battle-table">
          <thead>
            <tr>
              <th></th>
              <th>Stat</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {keys.map((k, i) => {
              const w = winners[i];
              const isFrac = DIRECTIONS[k] === "frac";
              const fmt = (raw: string) => {
                if (!raw) return "—";
                if (!isFrac) return raw;
                const m = raw.match(/^(\d+)-(\d+)$/);
                if (!m) return raw;
                const made = Number(m[1]);
                const att = Number(m[2]);
                const pct = att === 0 ? 0 : Math.round((made / att) * 100);
                return `${raw} (${pct}%)`;
              };
              return (
                <tr key={k}>
                  <td className={w === "a" ? "win" : ""}>
                    {fmt(aStats[i])}
                  </td>
                  <td className="battle-label">{labels[i]}</td>
                  <td className={w === "b" ? "win" : ""}>
                    {fmt(bStats[i])}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <div className="battle-score">
          <div className="battle-score-num">
            {aWins} <span>–</span> {bWins}
          </div>
          <div className="battle-score-label">categories won</div>
        </div>
        </>
      )}
    </div>
  );
}

function PlayerSlot({
  team,
  player,
  side,
  onPick,
}: {
  team: TeamPlayers;
  player: TeamPlayers["players"][number] | null;
  side: "a" | "b";
  onPick: (id: string) => void;
}) {
  return (
    <details className={`battle-card-wrap ${side}`}>
      <summary className={`battle-card ${side} ${player ? "" : "empty"}`}>
        {player ? (
          <>
            {player.headshot && (
              <img src={player.headshot} alt="" className="battle-headshot" />
            )}
            <div className="battle-card-text">
              <div className="battle-card-name">
                {(() => {
                  const parts = player.name.split(" ");
                  const first = parts.shift() ?? player.name;
                  const last = parts.join(" ");
                  return (
                    <>
                      <span>{first}</span>
                      {last && <span>{last}</span>}
                    </>
                  );
                })()}
              </div>
              <div className="battle-card-meta">
                {team.abbr}
                {player.position ? ` · ${player.position}` : ""}
              </div>
            </div>
          </>
        ) : (
          <>
            <div className="battle-card-text">
              <div className="battle-card-name">+ Add player</div>
            </div>
          </>
        )}
      </summary>
      <ul className="battle-menu">
        <li>
          <button
            type="button"
            className={!player ? "on" : ""}
            onClick={(e) => {
              onPick("");
              const det = (e.currentTarget.closest("details") as HTMLDetailsElement | null);
              if (det) det.open = false;
            }}
          >
            <span className="name">— Clear selection —</span>
          </button>
        </li>
        {team.players
          .filter((p) => !p.didNotPlay)
          .map((p) => (
            <li key={p.id}>
              <button
                type="button"
                className={p.id === player?.id ? "on" : ""}
                onClick={(e) => {
                  onPick(p.id);
                  // close the <details>
                  const det = (e.currentTarget.closest("details") as HTMLDetailsElement | null);
                  if (det) det.open = false;
                }}
              >
                <span className="name">{p.name}</span>
                {p.position && <small>{p.position}</small>}
              </button>
            </li>
          ))}
      </ul>
    </details>
  );
}
