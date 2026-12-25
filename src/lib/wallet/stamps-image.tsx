// Draws the stamps picture that goes on the wallet card: the full-width
// "hero" image below the QR. (Above the QR, Google shows it tiny and
// twice, so we don't use that spot.)
// One picture per (shop design, number of stamps): no customer data.

import { cardShades } from "./colors";
import { SYMBOLS, type SymbolName } from "./symbols";

// Size of the PNG: Google's recommended hero image size (wide strip).
export const STAMPS_IMAGE_SIZE = { width: 1032, height: 336 };

// The image's edge is exactly the card color, so it blends in. Inside,
// a rounded panel (like the boxes on the back of the card) holds the
// 2 rows of stamps. The side margin lines the panel up with the texts
// of the card.
const MARGIN_X = 48;
const MARGIN_Y = 10;
const PANEL_RADIUS = 36;

// 10 stamps: 5 × 140 + 4 × 48 = 892 of the panel's 936 wide;
// 2 × 140 + 12 = 292 of its 316 tall.
const STAMP = 140; // size of each stamp, in pixels
const GAP_X = 48;
const GAP_Y = 12;

// The scalloped stamp edge (24 points), on a 48x48 grid. Same as the brand.
const SCALLOP =
  "24.0,2.0 29.0,5.2 35.0,4.9 37.8,10.2 43.1,13.0 42.8,19.0 46.0,24.0 42.8,29.0 43.1,35.0 37.8,37.8 35.0,43.1 29.0,42.8 24.0,46.0 19.0,42.8 13.0,43.1 10.2,37.8 4.9,35.0 5.2,29.0 2.0,24.0 5.2,19.0 4.9,13.0 10.2,10.2 13.0,4.9 19.0,5.2";

export type StampsImageInput = {
  stamps: number;            // stamps the customer has now
  stampsRequired: number;    // 8 or 10
  middleRewardAt: number | null;
  background: string;        // shop's card color (brand_color)
  stampColor: string;
  symbol: SymbolName;
};

export function StampsImage(input: StampsImageInput) {
  const shades = cardShades(input.background, input.stampColor);
  const perRow = input.stampsRequired / 2; // 10 → 5 per row, 8 → 4 per row

  const positions = Array.from({ length: input.stampsRequired }, (_, i) => i + 1);
  const rows = [positions.slice(0, perRow), positions.slice(perRow)];

  const stamp = (n: number) => {
    if (n <= input.stamps) {
      return <EarnedStamp key={n} input={input} />;
    }
    const isMiddle = n === input.middleRewardAt;
    const isFinal = n === input.stampsRequired;
    return (
      <EmptyStamp
        key={n}
        fill={shades.emptyFill}
        ring={isMiddle ? input.stampColor : isFinal ? shades.text : shades.emptyRing}
        ringWidth={isMiddle || isFinal ? 3 : 2.5}
        label={isMiddle || isFinal ? String(n) : null}
        labelColor={shades.text}
      />
    );
  };

  return (
    // Outer edge: the card color.
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        padding: `${MARGIN_Y}px ${MARGIN_X}px`,
        backgroundColor: input.background,
      }}
    >
      {/* Rounded panel with the stamps. */}
      <div
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: GAP_Y,
          borderRadius: PANEL_RADIUS,
          backgroundColor: shades.panel,
        }}
      >
        {rows.map((row, r) => (
          <div key={r} style={{ display: "flex", gap: GAP_X }}>
            {row.map(stamp)}
          </div>
        ))}
      </div>
    </div>
  );
}

function EarnedStamp({ input }: { input: StampsImageInput }) {
  return (
    <svg width={STAMP} height={STAMP} viewBox="0 0 48 48">
      <polygon points={SCALLOP} fill={input.stampColor} />
      <g
        transform="translate(13,13.5) scale(0.92)"
        fill="none"
        stroke={input.background}
        strokeWidth={2.6}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {SYMBOLS[input.symbol]}
      </g>
    </svg>
  );
}

function EmptyStamp(props: {
  fill: string;
  ring: string;
  ringWidth: number;
  label: string | null;
  labelColor: string;
}) {
  return (
    <div style={{ display: "flex", position: "relative", width: STAMP, height: STAMP }}>
      <svg width={STAMP} height={STAMP} viewBox="0 0 48 48">
        <circle cx="24" cy="24" r="19" fill={props.fill} stroke={props.ring} strokeWidth={props.ringWidth} />
      </svg>
      {props.label && (
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            width: STAMP,
            height: STAMP,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: 50,
            color: props.labelColor,
          }}
        >
          {props.label}
        </div>
      )}
    </div>
  );
}
