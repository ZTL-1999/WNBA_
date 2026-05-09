import { useState } from "react";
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

export type View =
  | { name: "scoreboard" }
  | { name: "schedule" }
  | { name: "standings" }
  | { name: "sos" }
  | { name: "leaders" }
  | { name: "follow" }
  | { name: "game"; espnId: string };

export default function App() {
  const [view, setView] = useState<View>({ name: "scoreboard" });
  const follows = useQuery(api.queries.listFollows);
  const syncScoreboard = useAction(api.espn.syncScoreboard);
  const syncStandings = useAction(api.espn.syncStandings);
  const syncLeaders = useAction(api.espn.syncLeaders);
  const [refreshing, setRefreshing] = useState(false);

  const followedTeams = new Set((follows?.teams ?? []).map((t) => t.refId));

  const refreshAll = async () => {
    setRefreshing(true);
    try {
      await Promise.all([syncScoreboard(), syncStandings(), syncLeaders()]);
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <div className="app">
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
        {view.name === "standings" && <Standings followedTeams={followedTeams} />}
        {view.name === "sos" && <StrengthOfSchedule followedTeams={followedTeams} />}
        {view.name === "leaders" && <Leaders />}
        {view.name === "follow" && <Follow />}
        {view.name === "game" && (
          <GameDetail espnId={view.espnId} onBack={() => setView({ name: "scoreboard" })} />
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
