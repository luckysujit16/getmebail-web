/** Deterministic twinkling dots (no randomness, so server and client render the same). */
export default function Particles({ count = 40 }: { count?: number }) {
  const dots = Array.from({ length: count }, (_, i) => {
    const x = (i * 37.7) % 100;
    const y = (i * 61.3 + (i % 7) * 9) % 100;
    const s = 1 + (i % 3);
    const d = (i % 9) * 0.45;
    return { x, y, s, d };
  });
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0">
      {dots.map((p, i) => (
        <span
          key={i}
          className="twinkle absolute rounded-full bg-white"
          style={{ left: `${p.x}%`, top: `${p.y}%`, width: p.s, height: p.s, animationDelay: `${p.d}s`, boxShadow: "0 0 6px #fff" }}
        />
      ))}
    </div>
  );
}
