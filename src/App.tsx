import { useEffect, useRef, useState } from "react";
import { useAction, useQuery } from "convex/react";
import { api } from "../convex/_generated/api";
import "./App.css";
import Scoreboard from "./components/Scoreboard";
import Schedule from "./components/Schedule";
import Standings from "./components/Standings";
import Leaders from "./components/Leaders";
import GameDetail from "./components/GameDetail";
import Follow from "./components/Follow";
import NextGameCountdown from "./components/NextGameCountdown";
import StrengthOfSchedule from "./components/StrengthOfSchedule";
import PlayerPage from "./components/PlayerPage";
import TeamPage from "./components/TeamPage";

export type View =
  | { name: "scoreboard" }
  | { name: "schedule" }
  | { name: "standings" }
  | { name: "sos" }
  | { name: "leaders" }
  | { name: "follow" }
  | { name: "game"; espnId: string }
  | { name: "player"; espnId: string; from: View }
  | { name: "team"; teamAbbr: string; from: View };

export default function App() {
  const [view, setView] = useState<View>({ name: "scoreboard" });
  const [theme, setTheme] = useState<"dark" | "light">(() => {
    return (localStorage.getItem("theme") as "dark" | "light") ?? "dark";
  });
  const [fontSize, setFontSize] = useState<"small" | "medium" | "large">(() => {
    return (localStorage.getItem("fontSize") as "small" | "medium" | "large") ?? "small";
  });
  const [settingsOpen, setSettingsOpen] = useState(false);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("theme", theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.setAttribute("data-fontsize", fontSize);
    localStorage.setItem("fontSize", fontSize);
  }, [fontSize]);

  const follows = useQuery(api.queries.listFollows);
  const standings = useQuery(api.queries.listStandings);
  const syncScoreboard = useAction(api.espn.syncScoreboard);
  const syncStandings = useAction(api.espn.syncStandings);
  const syncLeaders = useAction(api.espn.syncLeaders);
  const purgePreseason = useAction(api.espn.purgePreseasonGames);
  const [refreshing, setRefreshing] = useState(false);

  // Client-driven scoreboard sync: runs every 4 minutes while the tab is open.
  // This replaces the server-side cron so syncing only happens when you're using the app.
  const syncScoreboardRef = useRef(syncScoreboard);
  useEffect(() => { syncScoreboardRef.current = syncScoreboard; }, [syncScoreboard]);
  useEffect(() => {
    syncScoreboardRef.current();
    const id = setInterval(() => syncScoreboardRef.current(), 4 * 60 * 1000);
    return () => clearInterval(id);
  }, []);
  const [bgLogoLeft, setBgLogoLeft] = useState("");
  const [bgLogoRight, setBgLogoRight] = useState("");
  const logoIndexRef = useRef(0);
  const logosRef = useRef<string[]>([]);

  // Keep logos list up to date, but don't trigger cycling
  useEffect(() => {
    const logos = (standings ?? []).map((s) => s.logo).filter((u) => u && u.startsWith("http"));
    logosRef.current = logos;
  }, [standings]);

  // Only cycle on view change; reset to single same logo on each navigation
  useEffect(() => {
    const logos = logosRef.current;
    if (!logos.length) return;
    logoIndexRef.current = (logoIndexRef.current + 1) % logos.length;
    const logo = logos[logoIndexRef.current];
    setBgLogoLeft(logo);
    setBgLogoRight(logo);
  }, [view]);

  const followedTeams = new Set((follows?.teams ?? []).map((t) => t.refId));
  const followedPlayers = new Set((follows?.players ?? []).map((p) => p.refId));

  const refreshAll = async () => {
    setRefreshing(true);
    try {
      await Promise.all([syncScoreboard(), syncStandings(), syncLeaders(), purgePreseason()]);
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <div className="app">
      {(bgLogoLeft || bgLogoRight) && (
        <div className="bg-logo-layer" aria-hidden="true">
          {bgLogoLeft && <img src={bgLogoLeft} alt="" className={/\/tor[.\-_]/i.test(bgLogoLeft) ? "dark-bg-logo" : ""} />}
          {bgLogoRight && <img src={bgLogoRight} alt="" className={/\/tor[.\-_]/i.test(bgLogoRight) ? "dark-bg-logo" : ""} />}
        </div>
      )}
      <header>
        <div className="header-left">
          <h1>WNBA Tracker</h1>
          <button
            className={`refresh-icon ${refreshing ? "spinning" : ""}`}
            onClick={refreshAll}
            title="Refresh all"
            aria-label="Refresh all"
            disabled={refreshing}
          >
            ↻
          </button>
        </div>
        <NextGameCountdown followedTeams={followedTeams} />
        <div className="header-right">
          <button
            className="settings-btn"
            onClick={() => setSettingsOpen((o) => !o)}
            aria-label="Settings"
            title="Settings"
          >
            ⚙
          </button>
          {settingsOpen && (
            <div className="settings-panel">
              <div className="settings-title">Settings</div>
              <div className="settings-row">
                <span>Theme</span>
                <button
                  className={`theme-toggle ${theme === "light" ? "active" : ""}`}
                  onClick={() => setTheme((t) => t === "dark" ? "light" : "dark")}
                >
                  {theme === "dark" ? "☀ Light" : "🌙 Dark"}
                </button>
              </div>
              <div className="settings-row">
                <span>Text Size</span>
                <div className="font-size-options">
                  {(["small", "medium", "large"] as const).map((s) => (
                    <button
                      key={s}
                      className={`font-size-btn ${fontSize === s ? "active" : ""}`}
                      onClick={() => setFontSize(s)}
                    >
                      {s.charAt(0).toUpperCase() + s.slice(1)}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </header>

      <nav className="tabs">
        <TabButton active={view.name === "scoreboard"} onClick={() => setView({ name: "scoreboard" })}>
          Scoreboard
        </TabButton>
        <TabButton active={view.name === "schedule"} onClick={() => setView({ name: "schedule" })}>
          Schedule
        </TabButton>
        <TabButton active={view.name === "standings"} onClick={() => setView({ name: "standings" })}>
          Standings
        </TabButton>
        <TabButton active={view.name === "sos"} onClick={() => setView({ name: "sos" })}>
          SOS
        </TabButton>
        <TabButton active={view.name === "leaders"} onClick={() => setView({ name: "leaders" })}>
          Leaders
        </TabButton>
        <TabButton active={view.name === "follow"} onClick={() => setView({ name: "follow" })}>
          Follow
        </TabButton>
      </nav>

      <main>
        {view.name === "scoreboard" && (
          <Scoreboard
            followedTeams={followedTeams}
            onOpenGame={(espnId) => setView({ name: "game", espnId })}
          />
        )}
        {view.name === "schedule" && (
          <Schedule
            followedTeams={followedTeams}
            onOpenGame={(espnId) => setView({ name: "game", espnId })}
          />
        )}
        {view.name === "standings" && <Standings followedTeams={followedTeams} onTeamClick={(abbr) => setView({ name: "team", teamAbbr: abbr, from: view })} />}
        {view.name === "sos" && <StrengthOfSchedule followedTeams={followedTeams} />}
        {view.name === "leaders" && <Leaders followedPlayers={followedPlayers} onPlayerClick={(espnId) => setView({ name: "player", espnId, from: view })} />}
        {view.name === "follow" && <Follow onPlayerClick={(espnId) => setView({ name: "player", espnId, from: view })} />}
        {view.name === "game" && (
          <GameDetail espnId={view.espnId} onBack={() => setView({ name: "scoreboard" })} onTeamLogos={(left, right) => { setBgLogoLeft(left); setBgLogoRight(right); }} />
        )}
        {view.name === "player" && (
          <PlayerPage espnId={view.espnId} onBack={() => setView(view.from)} onTeamLogo={(logo) => { setBgLogoLeft(logo); setBgLogoRight(logo); }} />
        )}
        {view.name === "team" && (
          <TeamPage
            teamAbbr={view.teamAbbr}
            onBack={() => setView(view.from)}
            onOpenGame={(espnId) => setView({ name: "game", espnId })}
            onTeamLogo={(logo) => { setBgLogoLeft(logo); setBgLogoRight(logo); }}
          />
        )}
      </main>
    </div>
  );
}

function TabButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button className={`tab ${active ? "active" : ""}`} onClick={onClick}>
      {children}
    </button>
  );
}
