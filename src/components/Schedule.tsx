import { useState } from "react";
import { useAction, useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { formatGameDateTime } from "../utils/time";

function todayStr() {
  const d = new Date();
  return d.toISOString().slice(0, 10);
}
function addDays(iso: string, n: number) {
  const d = new Date(iso);
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
}
function toEspnDate(iso: string) {
  return iso.replaceAll("-", "");
}

export default function Schedule({
  followedTeams,
  onOpenGame,
}: {
  followedTeams: Set<string>;
  onOpenGame: (espnId: string) => void;
}) {
  const [start, setStart] = useState(todayStr());
  const [end, setEnd] = useState(addDays(todayStr(), 7));
  const games = useQuery(api.queries.listSchedule, {
    startDate: start,
    endDate: end + "T23:59:59Z",
  });
  const sync = useAction(api.espn.syncSchedule);

  return (
    <div>
      <div className="filters">
        <label>
          From <input type="date" value={start} onChange={(e) => setStart(e.target.value)} />
        </label>
        <label>
          To <input type="date" value={end} onChange={(e) => setEnd(e.target.value)} />
        </label>
        <button onClick={() => sync({ startDate: toEspnDate(start), endDate: toEspnDate(end) })}>
          Load Range
        </button>
      </div>

      {games === undefined ? (
        <p>Loading…</p>
      ) : games.length === 0 ? (
        <p>No games in this range. Click "Load Range" to fetch.</p>
      ) : (
        <ul className="schedule">
          {games.map((g) => {
            const isFav = followedTeams.has(g.homeAbbr) || followedTeams.has(g.awayAbbr);
            return (
              <li
                key={g._id}
                className={`schedule-row ${isFav ? "fav" : ""}`}
                onClick={() => onOpenGame(g.espnId)}
              >
                <span className="date">{formatGameDateTime(g.date)}</span>
                <span className="matchup">{g.awayAbbr} @ {g.homeAbbr}</span>
                <span className="status">{g.statusDetail}</span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
