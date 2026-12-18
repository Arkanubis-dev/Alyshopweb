"use client";

const SNOWFLAKES = [
  { left: "4%", delay: "0s", duration: "13s", size: 8, color: "#D8C2F4" },
  { left: "11%", delay: "3.2s", duration: "16s", size: 6, color: "#F9B8D4" },
  { left: "18%", delay: "1.4s", duration: "14s", size: 9, color: "#E2D4FA" },
  { left: "26%", delay: "5.1s", duration: "18s", size: 7, color: "#FCE4EF" },
  { left: "34%", delay: "2.2s", duration: "15s", size: 8, color: "#D8C2F4" },
  { left: "43%", delay: "6.4s", duration: "17s", size: 6, color: "#FDE68A" },
  { left: "51%", delay: "0.8s", duration: "14s", size: 9, color: "#F9B8D4" },
  { left: "59%", delay: "4.5s", duration: "16s", size: 7, color: "#D8C2F4" },
  { left: "67%", delay: "1.9s", duration: "13.5s", size: 8, color: "#E2D4FA" },
  { left: "75%", delay: "5.8s", duration: "17.5s", size: 6, color: "#F9B8D4" },
  { left: "83%", delay: "2.7s", duration: "15s", size: 9, color: "#FDE68A" },
  { left: "91%", delay: "0.4s", duration: "14.5s", size: 7, color: "#D8C2F4" },
  { left: "96%", delay: "4.1s", duration: "16.5s", size: 6, color: "#F9B8D4" },
];

const LIGHT_BULBS = [
  "#F472A8",
  "#9F7AEA",
  "#FCD34D",
  "#F9A8D4",
  "#C4B5FD",
  "#F472A8",
  "#FDE68A",
  "#A78BFA",
  "#F472A8",
  "#FCD34D",
  "#C4B5FD",
  "#F9A8D4",
  "#9F7AEA",
  "#FCD34D",
  "#F472A8",
  "#C4B5FD",
];

export function ChristmasDecor() {
  return (
    <>
      {/* Subtle Pastel Fairy Lights Strip at Top */}
      <div
        aria-hidden="true"
        className="print:hidden pointer-events-none fixed top-0 left-0 right-0 z-50 h-3 overflow-hidden flex items-start justify-around px-2"
      >
        {LIGHT_BULBS.map((color, idx) => (
          <span
            key={idx}
            className="animate-aly-twinkle block w-2 h-2 rounded-full shadow-xs"
            style={{
              backgroundColor: color,
              boxShadow: `0 2px 8px ${color}99`,
              animationDelay: `${(idx % 4) * 0.55}s`,
            }}
          />
        ))}
      </div>

      {/* Soft Floating Snowflakes Overlay (Non-intrusive, pointer-events-none) */}
      <div
        aria-hidden="true"
        className="print:hidden pointer-events-none fixed inset-0 z-20 overflow-hidden"
      >
        {SNOWFLAKES.map((flake, idx) => (
          <span
            key={idx}
            className="animate-aly-snow absolute -top-4 rounded-full"
            style={{
              left: flake.left,
              width: `${flake.size}px`,
              height: `${flake.size}px`,
              backgroundColor: flake.color,
              boxShadow: `0 0 6px ${flake.color}`,
              animationDelay: flake.delay,
              animationDuration: flake.duration,
            }}
          />
        ))}
      </div>
    </>
  );
}
