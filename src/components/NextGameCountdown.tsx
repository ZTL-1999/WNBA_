import { useEffect, useMemo, useState } from "react";
import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import type { Doc } from "../../convex/_generated/dataModel";

export default function NextGameCountdown({
  followedTeams,
}: {
  followedTeams: Set<string>;
}) {
  const games = useQuery(api.queries.listGames);
  const standings = useQuery(api.queries.listStandings);
  const [now, setNow] = useState(() => Date.now());
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const teamMeta = useMemo(() => {
    const map = new Map<string, { name: string; logo: string }>();
    for (const s of standings ?? []) {
      map.set(s.teamAbbr, { name: s.teamName, logo: s.logo });
    }
    return map;
  }, [standings]);

  const entries = useMemo(() => {
    if (!games) return [];
    const list: { abbr: string; game: Doc<"games"> }[] = [];
    for (const abbr of followedTeams) {
      const next = games
        .filter(
          (g) =>
            (g.homeAbbr === abbr || g.awayAbbr === abbr) &&
            g.status !== "post" &&
            new Date(g.date).getTime() > now - 4 * 60 * 60 * 1000,
        )
        .sort((a, b) => a.date.localeCompare(b.date))[0];
      if (next) list.push({ abbr, game: next });
    }
    list.sort((a, b) => a.game.date.localeCompare(b.game.date));
    return list;
  }, [games, followedTeams, now]);

  if (followedTeams.size === 0) return null;
  if (!games)
    return <div className="cd-corner muted">Loading…</div>;
  if (entries.length === 0)
    return (
      <div className="cd-corner muted">No upcoming games</div>
    );

  const safeIdx = Math.min(idx, entries.length - 1);
  const current = entries[safeIdx];
  const isHome = current.game.homeAbbr === current.abbr;
  const myAbbr = current.abbr;
  const oppAbbr = isHome ? current.game.awayAbbr : current.game.homeAbbr;
  const myLogo = isHome ? current.game.homeLogo : current.game.awayLogo;
  const oppLogo = isHome ? current.game.awayLogo : current.game.homeLogo;
  const myName = teamMeta.get(myAbbr)?.name ?? myAbbr;
  const oppName = teamMeta.get(oppAbbr)?.name ?? oppAbbr;
  const diff = new Date(current.game.date).getTime() - now;
  const live = current.game.status === "in";
  const parts = breakdown(Math.max(0, diff));

  return (
    <div className={`cd-corner ${live ? "live" : ""}`}>
      <div className="cd-corner-label">
        {live ? "🔴 LIVE" : "⏱ NEXT GAME"}
      </div>

      <div className="cd-corner-main">
        {entries.length > 1 && (
          <button
            className="cd-nav"
            onClick={() =>
              setIdx((safeIdx - 1 + entries.length) % entries.length)
            }
            aria-label="Previous"
          >
            ‹
          </button>
        )}

        <div className="cd-corner-matchup" title={`${myName} ${isHome ? "vs" : "@"} ${oppName}`}>
          {myLogo && <img src={myLogo} alt="" />}
          <span className="cd-corner-abbr">{myAbbr}</span>
          <span className="cd-corner-vs">{isHome ? "vs" : "@"}</span>
          {oppLogo && <img src={oppLogo} alt="" />}
          <span className="cd-corner-abbr">{oppAbbr}</span>
        </div>

        <div className="cd-corner-time">
          {live ? (
            <span className="cd-corner-now">NOW</span>
          ) : (
            <>
              {parts.days > 0 && (
                <span><b>{parts.days}</b><i>d</i></span>
              )}
              <span><b>{String(parts.hours).padStart(2, "0")}</b><i>h</i></span>
              <span><b>{String(parts.mins).padStart(2, "0")}</b><i>m</i></span>
              <span><b>{String(parts.secs).padStart(2, "0")}</b><i>s</i></span>
            </>
          )}
        </div>

        {entries.length > 1 && (
          <button
            className="cd-nav"
            onClick={() => setIdx((safeIdx + 1) % entries.length)}
            aria-label="Next"
          >
            ›
          </button>
        )}
      </div>
    </div>
  );
}

function TimeUnit({ value, label }: { value: number; label: string }) {
  return (
    <div className="cd-unit">
      <div className="cd-unit-value">{String(value).padStart(2, "0")}</div>
      <div className="cd-unit-label">{label}</div>
    </div>
  );
}

function breakdown(ms: number) {
  const totalSec = Math.floor(ms / 1000);
  return {
    days: Math.floor(totalSec / 86400),
    hours: Math.floor((totalSec % 86400) / 3600),
    mins: Math.floor((totalSec % 3600) / 60),
    secs: totalSec % 60,
  };
}
