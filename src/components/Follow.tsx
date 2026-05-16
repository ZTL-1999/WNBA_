import { useEffect, useState } from "react";
import { useAction, useMutation, useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";

export default function Follow({ onPlayerClick }: { onPlayerClick: (espnId: string) => void }) {
  const standings = useQuery(api.queries.listStandings);
  const follows = useQuery(api.queries.listFollows);
  const toggle = useMutation(api.mutations.toggleFollow);
  const syncRoster = useAction(api.espn.syncRoster);

  const [selectedTeam, setSelectedTeam] = useState<{
    teamId: string;
    teamAbbr: string;
    teamName: string;
  } | null>(null);
  const [loadingRoster, setLoadingRoster] = useState(false);

  const roster = useQuery(
    api.queries.listRoster,
    selectedTeam?.teamId ? { teamId: selectedTeam.teamId } : "skip",
  );

  // Auto-fetch roster from ESPN if it's empty for the selected team
  useEffect(() => {
    if (!selectedTeam || roster === undefined) return;
    if (roster.length === 0 && !loadingRoster) {
      setLoadingRoster(true);
      syncRoster({ teamId: selectedTeam.teamId, teamAbbr: selectedTeam.teamAbbr })
        .finally(() => setLoadingRoster(false));
    }
  }, [selectedTeam, roster, loadingRoster, syncRoster]);

  if (!standings || !follows) return <p>Loading…</p>;

  const followedTeams = new Set(follows.teams.map((t) => t.refId));
  const followedPlayers = new Set(follows.players.map((p) => p.refId));

  return (
    <div className="follow-grid">
      <section>
        <h2>Teams</h2>
        {standings.length === 0 ? (
          <p className="empty">Click "Refresh All" first.</p>
        ) : (
          <ul className="follow-list">
            {standings.map((s) => {
              const on = followedTeams.has(s.teamAbbr);
              const isSelected = selectedTeam?.teamId === s.teamId;
              return (
                <li key={s._id}>
                  <div className={`follow-row ${isSelected ? "selected" : ""}`}>
                    <button
                      className="follow-pick"
                      onClick={() =>
                        setSelectedTeam({
                          teamId: s.teamId ?? "",
                          teamAbbr: s.teamAbbr,
                          teamName: s.teamName,
                        })
                      }
                    >
                      {s.logo && <img src={s.logo} alt="" className={s.teamAbbr === "TOR" ? "dark-logo" : ""} />}
                      <span className="label">{s.teamName}</span>
                    </button>
                    <button
                      className={`follow-toggle ${on ? "on" : ""}`}
                      onClick={() =>
                        toggle({
                          kind: "team",
                          refId: s.teamAbbr,
                          label: s.teamName,
                          logo: s.logo,
                        })
                      }
                      title={on ? "Unfollow" : "Follow"}
                    >
                      {on ? "✓ Following" : "+ Follow"}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section>
        <h2>
          Players
          {selectedTeam && <span className="subtitle"> · {selectedTeam.teamName}</span>}
        </h2>
        {!selectedTeam ? (
          <p className="empty">Click a team on the left to view its roster.</p>
        ) : roster === undefined || loadingRoster ? (
          <p>Loading roster…</p>
        ) : roster.length === 0 ? (
          <p className="empty">No roster data.</p>
        ) : (
          <ul className="follow-list">
            {roster.map((p) => {
              const on = followedPlayers.has(p.espnId);
              return (
                <li key={p._id}>
                  <div className={`follow-item ${on ? "on" : ""}`}>
                    <button
                      className="follow-pick"
                      onClick={() => onPlayerClick(p.espnId)}
                    >
                      {p.headshot && <img src={p.headshot} alt="" className="headshot" />}
                      <span className="label">
                        {p.name}
                        {p.position && <small> {p.position}</small>}
                        {p.jersey && <small> #{p.jersey}</small>}
                      </span>
                    </button>
                    <button
                      className={`follow-toggle ${on ? "on" : ""}`}
                      onClick={() =>
                        toggle({
                          kind: "player",
                          refId: p.espnId,
                          label: p.name,
                          logo: p.headshot,
                        })
                      }
                      title={on ? "Unfollow" : "Follow"}
                    >
                      {on ? "✓ Following" : "+ Follow"}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
