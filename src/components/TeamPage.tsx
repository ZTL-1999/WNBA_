import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";

function formatDate(iso: string) {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
}

export default function TeamPage({
  teamAbbr,
  onBack,
  onOpenGame,
  onTeamLogo,
}: {
  teamAbbr: string;
  onBack: () => void;
  onOpenGame: (espnId: string) => void;
  onTeamLogo?: (logo: string) => void;
}) {
  const data = useQuery(api.queries.getTeamPage, { teamAbbr });

  if (data === undefined) return <p>Loading…</p>;

  const { standing, games } = data;

  if (onTeamLogo && standing?.logo) onTeamLogo(standing.logo);

  const played = games.filter((g) => g.status === "post");
  const upcoming = games.filter((g) => g.status !== "post").reverse(); // ascending

  return (
    <div className="team-page">
      <button className="back-btn" onClick={onBack}>← Back</button>

      {/* Header */}
      <div className="team-page-header">
        {standing?.logo && (
          <img
            src={standing.logo}
            alt=""
            className={`team-page-logo${teamAbbr === "TOR" ? " dark-logo" : ""}`}
          />
        )}
        <div className="team-page-meta">
          <h2>{standing?.teamName ?? teamAbbr}</h2>
          <div className="team-page-record">
            {standing ? (
              <>
                <span className="record-wins">{standing.wins}W</span>
                <span className="record-sep">–</span>
                <span className="record-losses">{standing.losses}L</span>
                <span className="record-pct">({standing.winPct.toFixed(3)})</span>
                <span className="record-conf">{standing.conference}</span>
              </>
            ) : (
              <span>No standing data</span>
            )}
          </div>
        </div>
      </div>

      <div className="team-page-games-grid">
        {/* Past Games */}
        <section className="team-page-section">
          <h3 className="team-page-section-title">Results</h3>
          {played.length === 0 ? (
            <p className="muted">No completed games yet.</p>
          ) : (
            <div className="team-games-list">
              {played.map((g) => {
                const isHome = g.homeAbbr === teamAbbr;
                const myScore = isHome ? g.homeScore : g.awayScore;
                const oppScore = isHome ? g.awayScore : g.homeScore;
                const oppTeam = isHome ? g.awayTeam : g.homeTeam;
                const oppLogo = isHome ? g.awayLogo : g.homeLogo;
                const oppAbbr = isHome ? g.awayAbbr : g.homeAbbr;
                const won = myScore > oppScore;
                return (
                  <div key={g._id} className="team-game-row clickable" onClick={() => onOpenGame(g.espnId)}>
                    <span className="tg-date">{formatDate(g.date)}</span>
                    <span className={`tg-result ${won ? "win" : "loss"}`}>{won ? "W" : "L"}</span>
                    <span className="tg-ha">{isHome ? "vs" : "@"}</span>
                    {oppLogo && <img src={oppLogo} alt="" className={oppAbbr === "TOR" ? "dark-logo" : ""} />}
                    <span className="tg-opp">{oppTeam}</span>
                    <span className="tg-score">{myScore}–{oppScore}</span>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Upcoming Games */}
        {upcoming.length > 0 && (
          <section className="team-page-section">
            <h3 className="team-page-section-title">Upcoming Games</h3>
            <div className="team-games-list">
              {upcoming.map((g) => {
                const isHome = g.homeAbbr === teamAbbr;
                const oppTeam = isHome ? g.awayTeam : g.homeTeam;
                const oppLogo = isHome ? g.awayLogo : g.homeLogo;
                const oppAbbr = isHome ? g.awayAbbr : g.homeAbbr;
                return (
                  <div key={g._id} className="team-game-row" onClick={() => onOpenGame(g.espnId)}>
                    <span className="tg-date">{formatDate(g.date)}</span>
                    <span className="tg-ha">{isHome ? "vs" : "@"}</span>
                    {oppLogo && <img src={oppLogo} alt="" className={oppAbbr === "TOR" ? "dark-logo" : ""} />}
                    <span className="tg-opp">{oppTeam}</span>
                    <span className="tg-status">{g.statusDetail}</span>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
