/**
 * Soft scalloped shape used for the background and the status orb.
 * Drawn as stacked rings with a wavy edge: r(θ) = R · (1 + w · cos(petals · θ)).
 */

function ringPath(radius: number, petals: number, wave: number, cx: number, cy: number): string {
  const steps = 240;
  const pts: string[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * Math.PI * 2;
    const r = radius * (1 + wave * Math.cos(petals * t));
    pts.push(`${(cx + r * Math.cos(t)).toFixed(2)},${(cy + r * Math.sin(t)).toFixed(2)}`);
  }
  return `M${pts.join("L")}Z`;
}

interface FlowerProps {
  size: number;
  colors: string[];
  petals?: number;
  wave?: number;
  className?: string;
}

export function Flower({ size, colors, petals = 12, wave = 0.045, className }: FlowerProps) {
  const c = size / 2;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className={className} aria-hidden>
      {colors.map((color, i) => {
        const radius = (size / 2) * (0.92 - i * (0.62 / Math.max(1, colors.length)));
        return <path key={i} d={ringPath(radius, petals, wave, c, c)} fill={color} />;
      })}
    </svg>
  );
}

/** The four corner decorations. Purely visual. */
export function Backdrop() {
  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden>
      <Flower size={360} petals={11} colors={["#cfe8c4", "#b5dba5", "#d9efcf", "#eef8ea"]} className="absolute -left-48 top-16 drift" />
      <Flower size={420} petals={14} colors={["#f6c9de", "#efa9c9", "#f8d6e6", "#fcebf3"]} className="absolute -right-56 top-1/3 drift-slow" />
      <Flower size={380} petals={13} colors={["#fbd9b0", "#f7c286", "#fde3c4", "#fff1e0"]} className="absolute -bottom-56 left-24 drift-slow" />
    </div>
  );
}
