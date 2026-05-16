import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import type { Doc } from "../../convex/_generated/dataModel";
import { formatGameDayHeading, formatGameTime, gameDayKey } from "../utils/time";

export default function Scoreboard({
  followedTeams,
  onOpenGame,
}: {
  followedTeams: Set<string>;
  onOpenGame: (espnId: string) => void;
}) {
  const games = useQuery(api.queries.listGames);

  if (games === undefined) return <p>Loading…</p>;
  if (games.length === 0) return <p>No games yet. Click "Refresh All".</p>;

  const upcoming = games
    .filter((g) => g.status !== "post")
    .sort((a, b) => a.date.localeCompare(b.date));
  const past = games
    .filter((g) => g.status === "post" && g.seasonType !== 1)
    .sort((a, b) => b.date.localeCompare(a.date));

  return (
    <div className="scoreboard-cols">
      <Column title="Upcoming & Live" games={upcoming} followedTeams={followedTeams} onOpenGame={onOpenGame} groupByDay />
      <Column title="Final" games={past} followedTeams={followedTeams} onOpenGame={onOpenGame} />
    </div>
  );
}

function Column({
  title,
  games,
  followedTeams,
  onOpenGame,
  groupByDay,
}: {
  title: string;
  games: Doc<"games">[];
  followedTeams: Set<string>;
  onOpenGame: (espnId: string) => void;
  groupByDay?: boolean;
}) {
  return (
    <section className="scoreboard-col">
      <h2>{title}</h2>
      {games.length === 0 ? (
        <p className="empty">None</p>
      ) : groupByDay ? (
        <GroupedGames games={games} followedTeams={followedTeams} onOpenGame={onOpenGame} />
      ) : (
        <GameList games={games} followedTeams={followedTeams} onOpenGame={onOpenGame} />
      )}
    </section>
  );
}

function GroupedGames({
  games,
  followedTeams,
  onOpenGame,
}: {
  games: Doc<"games">[];
  followedTeams: Set<string>;
  onOpenGame: (espnId: string) => void;
}) {
  const groups: { key: string; heading: string; games: Doc<"games">[] }[] = [];
  for (const g of games) {
    const key = gameDayKey(g.date);
    let group = groups.find((x) => x.key === key);
    if (!group) {
      group = { key, heading: formatGameDayHeading(g.date), games: [] };
      groups.push(group);
    }
    group.games.push(g);
  }
  return (
    <div className="day-groups">
      {groups.map((grp) => (
        <div key={grp.key} className="day-group">
          <h3 className="day-heading">{grp.heading}</h3>
          <GameList games={grp.games} followedTeams={followedTeams} onOpenGame={onOpenGame} />
        </div>
      ))}
    </div>
  );
}

function GameList({
  games,
  followedTeams,
  onOpenGame,
}: {
  games: Doc<"games">[];
  followedTeams: Set<string>;
  onOpenGame: (espnId: string) => void;
}) {
  return (
    <ul className="games">
      {games.map((g) => {
        const isFav = followedTeams.has(g.homeAbbr) || followedTeams.has(g.awayAbbr);
        const isLive = g.status === "in";
        const isFinal = g.status === "post";
        const awayWon = isFinal && g.awayScore > g.homeScore;
        const homeWon = isFinal && g.homeScore > g.awayScore;
        const display = g.status === "pre" ? formatGameTime(g.date) : g.statusDetail;
        return (
          <li
            key={g._id}
            className={`game ${isFav ? "fav" : ""} ${isLive ? "live" : ""}`}
            onClick={() => onOpenGame(g.espnId)}
          >
            <Team logo={g.awayLogo} abbr={g.awayAbbr} score={g.awayScore} live={isLive} won={awayWon} lost={homeWon} />
            <div className="status">
              {isLive && <span className="live-badge">LIVE</span>}
              {display}
            </div>
            <Team logo={g.homeLogo} abbr={g.homeAbbr} score={g.homeScore} live={isLive} won={homeWon} lost={awayWon} />
          </li>
        );
      })}
    </ul>
  );
}

function Team({ logo, abbr, score, live, won, lost }: { logo: string; abbr: string; score: number; live?: boolean; won?: boolean; lost?: boolean }) {
  return (
    <div className={`team ${won ? "winner" : ""} ${lost ? "loser" : ""}`}>
      {logo && <img src={logo} alt="" className={abbr === "TOR" ? "dark-logo" : ""} />}
      <span>{abbr}</span>
      <strong className={live ? "live-score" : ""}>{score}</strong>
      {won && <span className="win-arrow">◀</span>}
    </div>
  );
}
