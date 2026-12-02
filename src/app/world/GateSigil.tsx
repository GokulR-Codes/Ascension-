// Faint rotating gate sigil high in the scene. Pure SVG, transform-only animation, rank-coloured through currentColor.
export default function GateSigil() {
  const ticks = Array.from({ length: 48 }, (_, i) => i);
  return (
    <svg className="w-gate" viewBox="-200 -200 400 400" focusable="false">
      <g className="g-slow" fill="none" stroke="currentColor" strokeWidth="1">
        <circle r="190" opacity=".35" /><circle r="150" opacity=".5" strokeDasharray="3 9" /><circle r="110" opacity=".4" />
        {ticks.map(i => <line key={i} x1="0" y1="-190" x2="0" y2={i % 4 === 0 ? -176 : -184} transform={`rotate(${i * 7.5})`} opacity=".6" />)}
      </g>
      <g className="g-rev" fill="none" stroke="currentColor" strokeWidth="1" opacity=".55">
        <path d="M0-130 113 65H-113Z" /><path d="M0 130-113-65H113Z" /><circle r="52" />
      </g>
    </svg>
  );
}
