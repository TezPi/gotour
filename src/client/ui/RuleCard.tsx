import { type ReactNode, useId } from "react";

// The game's own illustrated card for a Playground rule: a vintage frame, a
// scene for the rule's category, then the rule's title and text.
// ponytail: one scene per category, not per rule; draw per-rule scenes if wanted.

const INK = "#155a45";
const GOLD = "#c9a24f";
const PAPER = "#fbf3df";

const SCENES: readonly ReactNode[] = [
  // Banking: a bank with a bag of coins.
  <g key="bank">
    <path d="M300 300 432 236l132 64Z" fill={INK} />
    <rect x="312" y="300" width="240" height="18" fill={GOLD} />
    {[330, 380, 430, 480, 530].map((x) => (
      <rect key={x} x={x - 9} y="322" width="18" height="104" fill="#e9dcc0" />
    ))}
    <rect x="300" y="426" width="264" height="22" fill={INK} />
    <path d="M520 470c-40 0-58-44-34-66h68c24 22 6 66-34 66Z" fill={GOLD} />
    <path d="M506 396h28l-6 10h-16Z" fill={INK} />
    <text
      x="520"
      y="455"
      fontSize="30"
      fontWeight="800"
      fill={INK}
      textAnchor="middle"
    >
      ₫
    </text>
  </g>,
  // Markets: a chart that climbs, dips and climbs again.
  <g key="market">
    <path d="M300 460h270M300 460V250" stroke={INK} strokeWidth="6" />
    {[
      [330, 400, 40],
      [372, 360, 60],
      [414, 330, 50],
      [456, 380, 46],
      [498, 300, 70],
      [540, 270, 64],
    ].map(([x, y, h], i) => (
      <rect
        key={x}
        x={x - 12}
        y={y}
        width="24"
        height={h}
        fill={i === 3 ? "#b6503c" : INK}
      />
    ))}
    <path
      d="M316 420 372 350l42-22 42 46 42-82 50-26"
      fill="none"
      stroke={GOLD}
      strokeWidth="8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </g>,
  // Investment: a skyline under a crane.
  <g key="build">
    <path d="M300 460h270" stroke={INK} strokeWidth="6" />
    <rect x="318" y="350" width="60" height="110" fill={INK} />
    <rect x="390" y="300" width="70" height="160" fill="#2f7a5f" />
    <rect x="472" y="380" width="56" height="80" fill={INK} />
    {[318, 338, 358].flatMap((x) =>
      [366, 396, 426].map((y) => (
        <rect
          key={`${x}${y}`}
          x={x + 6}
          y={y}
          width="10"
          height="14"
          fill={GOLD}
        />
      )),
    )}
    <path
      d="M545 460V250M545 258H420M545 258l30 0M545 300l-30-42"
      stroke={GOLD}
      strokeWidth="7"
      fill="none"
    />
    <path d="M440 258v40" stroke={INK} strokeWidth="3" />
    <rect x="428" y="298" width="24" height="16" fill="#b6503c" />
  </g>,
  // Tactics: two pawns facing over a contract.
  <g key="deal">
    <path
      d="M330 460c0-50 16-70 36-80a34 34 0 1 1 28 0c20 10 36 30 36 80Z"
      fill={INK}
    />
    <path
      d="M434 460c0-50 16-70 36-80a34 34 0 1 1 28 0c20 10 36 30 36 80Z"
      fill="#b6503c"
    />
    <rect
      x="402"
      y="250"
      width="64"
      height="84"
      rx="4"
      fill="#fff"
      stroke={GOLD}
      strokeWidth="5"
    />
    <path d="M414 272h40M414 290h40M414 308h24" stroke={INK} strokeWidth="4" />
  </g>,
  // Society: neighbours in front of a house.
  <g key="people">
    <path
      d="M370 330 432 280l62 50v40H370Z"
      fill="#e9dcc0"
      stroke={INK}
      strokeWidth="6"
    />
    <rect x="420" y="330" width="24" height="40" fill={GOLD} />
    {[340, 432, 524].map((x, i) => (
      <g key={x} fill={i === 1 ? "#b6503c" : INK}>
        <circle cx={x} cy="392" r="22" />
        <path d={`M${x - 36} 462c0-36 14-48 36-48s36 12 36 48Z`} />
      </g>
    ))}
  </g>,
  // Finance: stacks of coins and a banknote.
  <g key="coins">
    <rect
      x="304"
      y="300"
      width="150"
      height="80"
      rx="6"
      fill="#2f7a5f"
      stroke={INK}
      strokeWidth="5"
    />
    <circle
      cx="379"
      cy="340"
      r="22"
      fill="none"
      stroke={GOLD}
      strokeWidth="5"
    />
    {[0, 1, 2, 3, 4].map((i) => (
      <ellipse
        key={i}
        cx="500"
        cy={448 - i * 18}
        rx="44"
        ry="14"
        fill={GOLD}
        stroke={INK}
        strokeWidth="4"
      />
    ))}
    {[0, 1, 2].map((i) => (
      <ellipse
        key={i}
        cx="390"
        cy={448 - i * 18}
        rx="44"
        ry="14"
        fill={GOLD}
        stroke={INK}
        strokeWidth="4"
      />
    ))}
  </g>,
  // Savings circle: hands of coins passed around a ring.
  <g key="ring">
    <circle
      cx="432"
      cy="355"
      r="86"
      fill="none"
      stroke={INK}
      strokeWidth="6"
      strokeDasharray="14 12"
    />
    {[0, 1, 2, 3, 4, 5].map((i) => {
      const a = (i * Math.PI) / 3;
      return (
        <circle
          key={i}
          cx={432 + 86 * Math.cos(a)}
          cy={355 + 86 * Math.sin(a)}
          r="22"
          fill={GOLD}
          stroke={INK}
          strokeWidth="4"
        />
      );
    })}
    <circle cx="432" cy="355" r="34" fill="#b6503c" />
  </g>,
];

function Flourish({ x, y, flip }: { x: number; y: number; flip: string }) {
  return (
    <path
      transform={`translate(${x} ${y}) scale(${flip})`}
      d="M0 0h58M0 0v58M12 12c22 0 30 8 30 30M12 12c0 22 8 30 30 30"
      fill="none"
      stroke={GOLD}
      strokeWidth="5"
    />
  );
}

export default function RuleCard({
  scene,
  number,
  title,
  text,
  banner,
}: {
  scene: number;
  number: string;
  title: string;
  text: string;
  banner: string;
}) {
  const clip = useId();
  const size = text.length > 260 ? 29 : text.length > 180 ? 32 : 36;
  return (
    <svg
      className="rule-card"
      viewBox="0 0 864 1152"
      role="img"
      aria-label={`${title}. ${text}`}
      lang="vi"
    >
      <rect width="864" height="1152" fill={PAPER} />
      <rect
        x="34"
        y="34"
        width="796"
        height="1084"
        fill="none"
        stroke={INK}
        strokeWidth="14"
      />
      <rect
        x="58"
        y="58"
        width="748"
        height="1036"
        fill="none"
        stroke={GOLD}
        strokeWidth="4"
      />
      <Flourish x={72} y={72} flip="1 1" />
      <Flourish x={792} y={72} flip="-1 1" />
      <Flourish x={72} y={1080} flip="1 -1" />
      <Flourish x={792} y={1080} flip="-1 -1" />
      <path
        d="M150 96h564l30 56-30 56H150l-30-56Z"
        fill={INK}
        stroke={GOLD}
        strokeWidth="6"
      />
      <text
        x="432"
        y="176"
        textAnchor="middle"
        fontSize="78"
        fontWeight="700"
        fill="#fff4d6"
        fontFamily="'Times New Roman', Georgia, serif"
      >
        {banner}
      </text>
      <clipPath id={clip}>
        <circle cx="432" cy="430" r="190" />
      </clipPath>
      <circle cx="432" cy="430" r="190" fill="#f3e6c6" />
      <g clipPath={`url(#${clip})`}>
        <g transform="translate(432 434) scale(1.12) translate(-435 -355)">
          {SCENES[scene] ?? SCENES[0]}
        </g>
      </g>
      <circle
        cx="432"
        cy="430"
        r="190"
        fill="none"
        stroke={INK}
        strokeWidth="10"
      />
      <circle
        cx="432"
        cy="430"
        r="206"
        fill="none"
        stroke={GOLD}
        strokeWidth="4"
        strokeDasharray="4 10"
      />
      <circle
        cx="590"
        cy="286"
        r="38"
        fill={GOLD}
        stroke={INK}
        strokeWidth="5"
      />
      <text
        x="590"
        y="298"
        textAnchor="middle"
        fontSize="34"
        fontWeight="800"
        fill={INK}
      >
        {number}
      </text>
      <foreignObject x="96" y="668" width="672" height="360">
        <div className="rule-card-text" style={{ fontSize: size }}>
          <strong>{title}</strong>
          <p>{text}</p>
        </div>
      </foreignObject>
      <path
        d="M300 1040h264l-16 26 16 26H300l16-26Z"
        fill={PAPER}
        stroke={INK}
        strokeWidth="5"
      />
      <text
        x="432"
        y="1078"
        textAnchor="middle"
        fontSize="30"
        fontWeight="800"
        fill={INK}
        letterSpacing="4"
      >
        GOTOUR
      </text>
    </svg>
  );
}
