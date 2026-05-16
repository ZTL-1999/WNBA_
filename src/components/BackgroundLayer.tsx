import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { useMemo } from "react";

const LOGO_COUNT = 18;

function rand(seed: number) {
  const x = Math.sin(seed + 1) * 10000;
  return x - Math.floor(x);
}

export default function BackgroundLayer({ background }: { background: string }) {
  const standings = useQuery(
    api.queries.listStandings,
    background === "logos" ? {} : "skip"
  );

  const logoItems = useMemo(() => {
    if (!standings?.length) return [];
    const urls = standings.map((s) => s.logo).filter(Boolean);
    return Array.from({ length: LOGO_COUNT }, (_, i) => ({
      src: urls[i % urls.length],
      top: rand(i * 7) * 85,
      left: rand(i * 7 + 1) * 90,
      rotation: (rand(i * 7 + 2) - 0.5) * 80,
      size: 80 + rand(i * 7 + 3) * 100,
      duration: 22 + rand(i * 7 + 4) * 30,
      delay: -(rand(i * 7 + 5) * 30),
      opacity: 0.05 + rand(i * 7 + 6) * 0.05,
    }));
  }, [standings]);

  if (background === "default") return null;

  return (
    <div className={`bg-layer bg-${background}`} aria-hidden="true">
      {background === "logos" &&
        logoItems.map((item, i) => (
          <div
            key={i}
            className="bg-logo-wrap"
            style={{
              top: `${item.top}%`,
              left: `${item.left}%`,
              animationDuration: `${item.duration}s`,
              animationDelay: `${item.delay}s`,
            }}
          >
            <img
              src={item.src}
              alt=""
              style={{
                width: `${item.size}px`,
                height: `${item.size}px`,
                transform: `rotate(${item.rotation}deg)`,
                opacity: item.opacity,
                filter: "grayscale(100%) brightness(3)",
                display: "block",
              }}
            />
          </div>
        ))}

      {background === "court" && (
        <svg
          className="bg-court-svg"
          viewBox="0 0 900 600"
          xmlns="http://www.w3.org/2000/svg"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        >
          {/* Outer boundary */}
          <rect x="40" y="40" width="820" height="520" rx="4" />
          {/* Half-court line */}
          <line x1="450" y1="40" x2="450" y2="560" />
          {/* Center circle */}
          <circle cx="450" cy="300" r="60" />
          {/* Left paint */}
          <rect x="40" y="170" width="190" height="260" />
          {/* Left free-throw circle */}
          <circle cx="230" cy="300" r="60" />
          {/* Left basket */}
          <circle cx="80" cy="300" r="15" />
          {/* Left restricted arc */}
          <path d="M 80 270 A 40 40 0 0 1 120 300 A 40 40 0 0 1 80 330" />
          {/* Left three-point arc */}
          <path d="M 40 120 A 290 290 0 0 1 40 480" />
          {/* Right paint */}
          <rect x="670" y="170" width="190" height="260" />
          {/* Right free-throw circle */}
          <circle cx="670" cy="300" r="60" />
          {/* Right basket */}
          <circle cx="820" cy="300" r="15" />
          {/* Right restricted arc */}
          <path d="M 820 270 A 40 40 0 0 0 780 300 A 40 40 0 0 0 820 330" />
          {/* Right three-point arc */}
          <path d="M 860 120 A 290 290 0 0 0 860 480" />
        </svg>
      )}
    </div>
  );
}
