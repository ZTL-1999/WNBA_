import { useState } from "react";
import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";

const CATEGORIES = [
  { key: "avgPoints", label: "Points (PG)" },
  { key: "avgRebounds", label: "Rebounds (PG)" },
  { key: "avgAssists", label: "Assists (PG)" },
  { key: "avgBlocks", label: "Blocks (PG)" },
  { key: "avgSteals", label: "Steals (PG)" },
  { key: "avgThreePointFieldGoalsMade", label: "3PM (PG)" },
  { key: "avgFreeThrowsMade", label: "FTM (PG)" },
  { key: "avgTurnovers", label: "Turnovers (PG)" },
] as const;

type CatKey = (typeof CATEGORIES)[number]["key"];
const TOP_N = 5;

function LeaderColumn({ catKey, label, leaders, followedPlayers, onPlayerClick }: { catKey: CatKey; label: string; leaders: any[]; followedPlayers: Set<string>; onPlayerClick: (espnId: string) => void }) {
  const [expanded, setExpanded] = useState(false);
  const sorted = [...leaders]
    .filter((l) => (l[catKey] ?? null) !== null)
    .sort((a, b) => ((b[catKey] as number) ?? 0) - ((a[catKey] as number) ?? 0));
  const shown = expanded ? sorted : sorted.slice(0, TOP_N);
  const expandable = sorted.length > TOP_N;

  return (
    <div className="nightly-col">
      <div
        className={`nightly-col-header${expandable ? " nightly-col-header-clickable" : ""}`}
        onClick={expandable ? () => setExpanded((e) => !e) : undefined}
      >
        {label}
        {expandable && <span className="nightly-col-chevron">{expanded ? "▲" : "▼"}</span>}
      </div>
      <ol className="nightly-list">
        {shown.map((l, i) => (
          <li key={l._id} className={`nightly-row nightly-row-clickable${followedPlayers.has(l.espnId) ? " fav-player" : ""}`} onClick={() => onPlayerClick(l.espnId)}>
            <span className="nightly-rank">{i + 1}.</span>
            <span className="nightly-name">{l.name}{followedPlayers.has(l.espnId) && <span className="fav-star">★</span>}</span>
            <span className="nightly-team">{l.teamAbbr}</span>
            <span className="nightly-stat">{((l[catKey] as number) ?? 0).toFixed(1)}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

export default function Leaders({ followedPlayers, onPlayerClick }: { followedPlayers: Set<string>; onPlayerClick: (espnId: string) => void }) {
  const leaders = useQuery(api.queries.listLeaders, {});

  if (leaders === undefined) return <p>Loading…</p>;
  if (leaders.length === 0) return <p>No leaders yet. Click "Refresh All".</p>;

  return (
    <div>
      <div className="nightly-grid">
        {CATEGORIES.map((c) => (
          <LeaderColumn key={c.key} catKey={c.key} label={c.label} leaders={leaders} followedPlayers={followedPlayers} onPlayerClick={onPlayerClick} />
        ))}
      </div>
    </div>
  );
}
