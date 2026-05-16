import { useState, useRef, useEffect } from "react";
import { useAction, useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { formatGameDateTime } from "../utils/time";

type Preset = "week" | "month" | "season" | "custom";

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}
function addDays(iso: string, n: number) {
  const d = new Date(iso);
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
}
function toEspnDate(iso: string) {
  return iso.replaceAll("-", "");
}
function endOfMonth(iso: string) {
  const d = new Date(iso);
  return new Date(d.getFullYear(), d.getMonth() + 1, 0).toISOString().slice(0, 10);
}

const PRESETS: { id: Preset; label: string }[] = [
  { id: "week", label: "This Week" },
  { id: "month", label: "This Month" },
  { id: "season", label: "Full Season" },
  { id: "custom", label: "Custom" },
];

export default function Schedule({
  followedTeams,
  onOpenGame,
}: {
  followedTeams: Set<string>;
  onOpenGame: (espnId: string) => void;
}) {
  const today = todayStr();
  const [preset, setPreset] = useState<Preset>("week");
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [teamPickerOpen, setTeamPickerOpen] = useState(false);
  const [selectedTeams, setSelectedTeams] = useState<Set<string>>(new Set());
  const [customStart, setCustomStart] = useState(today);
  const [customEnd, setCustomEnd] = useState(addDays(today, 7));
  const teamPickerRef = useRef<HTMLDivElement>(null);
  const standings = useQuery(api.queries.listStandings);

  // Close team picker on outside click
  useEffect(() => {
    if (!teamPickerOpen) return;
    const handler = (e: MouseEvent) => {
      if (teamPickerRef.current && !teamPickerRef.current.contains(e.target as Node)) {
        setTeamPickerOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [teamPickerOpen]);

  const toggleTeam = (abbr: string) => {
    setSelectedTeams((prev) => {
      const next = new Set(prev);
      next.has(abbr) ? next.delete(abbr) : next.add(abbr);
      return next;
    });
  };

  const { start, end } = (() => {
    switch (preset) {
      case "week":   return { start: today, end: addDays(today, 7) };
      case "month":  return { start: today, end: endOfMonth(today) };
      case "season": return { start: today, end: "2026-09-30" };
      case "custom": return { start: customStart, end: customEnd };
    }
  })();

  const games = useQuery(api.queries.listSchedule, {
    startDate: start,
    endDate: end + "T23:59:59Z",
  });
  const sync = useAction(api.espn.syncSchedule);

  return (
    <div>
      <div className="sched-filter-bar">
        {/* Row: both pickers side by side */}
        <div className="sched-filter-row">
          {/* Date range picker */}
          <div className="sched-preset-dropdown">
            <button
              className="sched-preset-toggle"
              onClick={() => setDropdownOpen((o) => !o)}
            >
              {PRESETS.find((p) => p.id === preset)?.label ?? "Select"} ▾
            </button>
            {dropdownOpen && (
              <ul className="sched-preset-menu">
                {PRESETS.map((p) => (
                  <li
                    key={p.id}
                    className={preset === p.id ? "active" : ""}
                    onClick={() => { setPreset(p.id); setDropdownOpen(false); }}
                  >
                    {p.label}
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Team filter */}
          <div className="sched-team-filter" ref={teamPickerRef}>
            <button
              className={`sched-preset-toggle ${selectedTeams.size > 0 ? "has-selection" : ""}`}
              onClick={() => setTeamPickerOpen((o) => !o)}
            >
              {selectedTeams.size === 0
                ? "All Teams ▾"
                : `${selectedTeams.size} Team${selectedTeams.size > 1 ? "s" : ""} ▾`}
            </button>
            {selectedTeams.size > 0 && (
              <button className="sched-clear-teams" onClick={() => setSelectedTeams(new Set())}>✕</button>
            )}
            {teamPickerOpen && standings && (
              <div className="sched-team-menu">
                {standings.map((s) => {
                  const active = selectedTeams.has(s.teamAbbr);
                  return (
                    <button
                      key={s.teamAbbr}
                      className={`sched-team-option ${active ? "active" : ""}`}
                      onClick={() => toggleTeam(s.teamAbbr)}
                    >
                      {s.logo && <img src={s.logo} alt="" />}
                      <span>{s.teamAbbr}</span>
                      {active && <span className="sched-team-check">✓</span>}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Custom date range (shown below the row) */}
        {preset === "custom" && (
          <div className="sched-custom-range">
            <label>
              From <input type="date" value={customStart} onChange={(e) => setCustomStart(e.target.value)} />
            </label>
            <label>
              To <input type="date" value={customEnd} onChange={(e) => setCustomEnd(e.target.value)} />
            </label>
            <button
              className="sched-load-btn"
              onClick={() => sync({ startDate: toEspnDate(customStart), endDate: toEspnDate(customEnd) })}
            >
              Load Range
            </button>
          </div>
        )}
      </div>

      {games === undefined ? (
        <p>Loading…</p>
      ) : games.length === 0 ? (
        <p className="muted">No games in this range.</p>
      ) : (
        <ul className="schedule">
          {games
            .filter((g) =>
              selectedTeams.size === 0 ||
              selectedTeams.has(g.homeAbbr) ||
              selectedTeams.has(g.awayAbbr)
            )
            .map((g) => {
              const isFav = followedTeams.has(g.homeAbbr) || followedTeams.has(g.awayAbbr);
              return (
                <li
                  key={g._id}
                  className={`schedule-row ${isFav ? "fav" : ""}`}
                  onClick={() => onOpenGame(g.espnId)}
                >
                  <span className="date">{formatGameDateTime(g.date)}</span>
                  <span className="matchup">{g.awayAbbr} @ {g.homeAbbr}</span>
                </li>
              );
            })}
        </ul>
      )}
    </div>
  );
}
