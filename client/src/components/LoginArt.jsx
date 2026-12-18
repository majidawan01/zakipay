// Decorative artwork for the login brand panel: inline SVG + CSS only (no images, no libraries).
// Everything that moves animates only transform and opacity (see LoginPage.css), so it stays light.
//   - a slowly drifting Islamic geometric pattern (8-point stars),
//   - a large rosette turning very slowly,
//   - a "transfer" motif: two glowing nodes joined by three arcs, with small dots travelling along them.
//     Each dot rides on an arm that rotates around its arc's centre, so it follows the arc exactly
//     with a plain rotate() transform.

// Two nodes in a 100 x 100 box.
const A = { x: 15, y: 70 };
const B = { x: 85, y: 70 };

// Three arcs through A and B, from circles centred on x = 50 at different heights.
function lane(cy, reverse, delays) {
  const dx = A.x - 50;
  const dy = A.y - cy;
  const r = Math.hypot(dx, dy);
  const angA = (Math.atan2(dy, dx) * 180) / Math.PI;
  const angB = (Math.atan2(dy, -dx) * 180) / Math.PI;
  return {
    cy, r, delays,
    from: reverse ? angB : angA,
    to: reverse ? angA : angB,
    d: `M${A.x} ${A.y} A ${r.toFixed(2)} ${r.toFixed(2)} 0 0 1 ${B.x} ${B.y}`,
  };
}

const LANES = [
  lane(80, false, [0, 2.4]),
  lane(105, true, [0.8, 3.2]),
  lane(150, false, [1.6, 4.0]),
];

// One 80 x 80 tile: 8-point stars at the centre and the four corners, so tiles join seamlessly.
function star(cx, cy) {
  const h = 13;
  const d = 18.38;
  return `<rect x="${cx - h}" y="${cy - h}" width="${2 * h}" height="${2 * h}"/>`
    + `<path d="M${cx} ${cy - d}L${cx + d} ${cy}L${cx} ${cy + d}L${cx - d} ${cy}Z"/>`
    + `<circle cx="${cx}" cy="${cy}" r="4.5"/>`;
}
function tile(stroke, opacity) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80" viewBox="0 0 80 80">`
    + `<g fill="none" stroke="${stroke}" stroke-opacity="${opacity}" stroke-width="1">`
    + star(40, 40) + star(0, 0) + star(80, 0) + star(0, 80) + star(80, 80)
    + `<path d="M0 40H21.6M58.4 40H80M40 0V21.6M40 58.4V80"/>`
    + `</g></svg>`;
}
const toUrl = (svg) => `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
const PATTERN = toUrl(tile('#ffffff', 0.08));
// The same stars in ZakiPay dark green, for the white form panel on desktop.
const PATTERN_DARK = toUrl(tile('#1a5c40', 0.13));

function Rosette() {
  const rays = Array.from({ length: 16 }, (_, i) => i * 22.5);
  return (
    <svg viewBox="-100 -100 200 200" className="rosette-svg" aria-hidden="true" focusable="false">
      <g fill="none" stroke="#ffffff" strokeWidth="0.6">
        <circle r="96" strokeOpacity="0.065" />
        <circle r="84" strokeOpacity="0.091" strokeDasharray="2 5" />
        <rect x="-60" y="-60" width="120" height="120" strokeOpacity="0.104" />
        <rect x="-60" y="-60" width="120" height="120" strokeOpacity="0.104" transform="rotate(45)" />
        <rect x="-36" y="-36" width="72" height="72" strokeOpacity="0.091" transform="rotate(22.5)" />
        <rect x="-36" y="-36" width="72" height="72" strokeOpacity="0.091" transform="rotate(67.5)" />
        <circle r="48" strokeOpacity="0.078" />
        <circle r="20" strokeOpacity="0.117" />
        {rays.map((a) => (
          <line key={a} x1="0" y1="-50" x2="0" y2="-82" strokeOpacity="0.065" transform={`rotate(${a})`} />
        ))}
      </g>
    </svg>
  );
}

export function PatternLayer() {
  return <div className="login-pattern" style={{ backgroundImage: PATTERN }} aria-hidden="true" />;
}

// Very faint, static star pattern fading out from one corner of the form panel (desktop only).
export function FormCornerPattern() {
  return <div className="login-form-corner" style={{ backgroundImage: PATTERN_DARK }} aria-hidden="true" />;
}

export default function LoginArt() {
  return (
    <div className="login-art" aria-hidden="true">
      <div className="login-rosette"><Rosette /></div>

      <div className="transfer" dir="ltr">
        <svg viewBox="0 0 100 100" className="transfer-svg" focusable="false">
          <defs>
            <radialGradient id="zp-node-glow">
              <stop offset="0" stopColor="#d9f5e6" stopOpacity="0.95" />
              <stop offset="0.35" stopColor="#7fd3a8" stopOpacity="0.45" />
              <stop offset="1" stopColor="#7fd3a8" stopOpacity="0" />
            </radialGradient>
          </defs>
          <g fill="none" stroke="#ffffff" strokeLinecap="round">
            {LANES.map((l, i) => (
              <path key={l.cy} d={l.d} strokeOpacity={0.28 + i * 0.06} strokeWidth="0.55" strokeDasharray={i === 1 ? '1.2 1.8' : undefined} />
            ))}
          </g>
          {[A, B].map((n) => (
            <g key={n.x}>
              <circle cx={n.x} cy={n.y} r="10" fill="url(#zp-node-glow)" />
              <circle cx={n.x} cy={n.y} r="3.2" fill="#ffffff" fillOpacity="0.95" />
              <circle cx={n.x} cy={n.y} r="5.4" fill="none" stroke="#ffffff" strokeOpacity="0.5" strokeWidth="0.5" />
            </g>
          ))}
        </svg>

        {[A, B].map((n, i) => (
          <span key={n.x} className="node-pulse" style={{ left: `${n.x}%`, top: `${n.y}%`, '--delay': `${i * 1.6}s` }} />
        ))}

        {LANES.flatMap((l) => l.delays.map((delay) => (
          <span
            key={`${l.cy}-${delay}`}
            className="transfer-arm"
            style={{
              left: '50%',
              top: `${l.cy}%`,
              width: `${l.r}%`,
              '--from': `${l.from}deg`,
              '--to': `${l.to}deg`,
              '--delay': `${delay}s`,
            }}
          >
            <span className="transfer-dot" />
          </span>
        )))}
      </div>
    </div>
  );
}
