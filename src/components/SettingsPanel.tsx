import { useEffect, useRef } from "react";

export const BG_OPTIONS = [
  { id: "default",  label: "Flat Dark",       description: "Current dark grey" },
  { id: "gradient", label: "Deep Gradient",   description: "Dark navy-to-charcoal" },
  { id: "court",    label: "Court Lines",     description: "Faint court geometry" },
  { id: "animated", label: "Animated Glow",   description: "Drifting radial glow" },
  { id: "noise",    label: "Film Grain",      description: "Cinema texture" },
  { id: "dotgrid",  label: "Dot Grid",        description: "Clean repeating dots" },
  { id: "topglow",  label: "Top Glow",        description: "Orange light from above" },
  { id: "logos",    label: "Team Logos",      description: "Floating team silhouettes" },
] as const;

export type BackgroundId = (typeof BG_OPTIONS)[number]["id"];

export default function SettingsPanel({
  background,
  onBackgroundChange,
  onClose,
}: {
  background: BackgroundId;
  onBackgroundChange: (bg: BackgroundId) => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        onClose();
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [onClose]);

  return (
    <div className="settings-panel" ref={ref}>
      <div className="settings-panel-header">Settings</div>
      <div className="settings-section-label">Background</div>
      <div className="settings-bg-grid">
        {BG_OPTIONS.map((opt) => (
          <button
            key={opt.id}
            className={`settings-bg-option ${background === opt.id ? "active" : ""}`}
            onClick={() => onBackgroundChange(opt.id)}
            title={opt.description}
          >
            <div className={`settings-bg-preview sbp-${opt.id}`} />
            <span>{opt.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
