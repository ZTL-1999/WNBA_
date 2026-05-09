import { useState } from "react";
import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";

const SORTS = [
  { key: "avgPoints", label: "Points" },
  { key: "avgRebounds", label: "Rebounds" },
  { key: "avgAssists", label: "Assists" },
  { key: "avgSteals", label: "Steals" },
  { key: "avgBlocks", label: "Blocks" },
] as const;

export default function Leaders() {
  const [sortBy, setSortBy] = useState<(typeof SORTS)[number]["key"]>("avgPoints");
  const leaders = useQuery(api.queries.listLeaders, { sortBy });

  if (leaders === undefined) return <p>Loading…</p>;
  if (leaders.length === 0) return <p>No leaders yet. Click "Refresh All".</p>;

  return (
    <div>
      <div className="filters">
        {SORTS.map((s) => (
          <button
            key={s.key}
            className={`tab ${sortBy === s.key ? "active" : ""}`}
            onClick={() => setSortBy(s.key)}
          >
            {s.label}
          </button>
        ))}
      </div>
      <table className="leaders">
        <thead>
          <tr>
            <th>#</th>
            <th>Player</th>
            <th>Team</th>
            <th>Pos</th>
            <th>{SORTS.find((s) => s.key === sortBy)?.label}</th>
          </tr>
        </thead>
        <tbody>
          {leaders.map((l, i) => (
            <tr key={l._id}>
              <td>{i + 1}</td>
              <td className="team-cell">
                {l.headshot && <img src={l.headshot} alt="" className="headshot" />}
                {l.name}
              </td>
              <td>{l.teamAbbr}</td>
              <td>{l.position}</td>
              <td>{(l[sortBy] as number).toFixed(1)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
