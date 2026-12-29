// The shop symbols (drawn on a 24x24 grid, as lines).
// They go inside each earned stamp. The list matches the
// card_symbol check in the database: add both together.
// (Plain lists instead of <>...</> because the image generator
// handles lists of shapes better than fragments.)

export const SYMBOLS = {
  cup: [
    <path key="1" d="M4 9h12v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z" />,
    <path key="2" d="M16 11h2a2 2 0 0 1 0 4h-2" />,
    <path key="3" d="M8 4v2.5M12 4v2.5" />,
  ],
  scissors: [
    <circle key="1" cx="6" cy="6" r="3" />,
    <circle key="2" cx="6" cy="18" r="3" />,
    <path key="3" d="M8.5 7.5L20 18M8.5 16.5L20 6" />,
  ],
};

export type SymbolName = keyof typeof SYMBOLS;

// The scalloped stamp edge (24 points), on a 48x48 grid. Same as the brand.
// Used by the card's stamps image and by the signup page.
export const SCALLOP =
  "24.0,2.0 29.0,5.2 35.0,4.9 37.8,10.2 43.1,13.0 42.8,19.0 46.0,24.0 42.8,29.0 43.1,35.0 37.8,37.8 35.0,43.1 29.0,42.8 24.0,46.0 19.0,42.8 13.0,43.1 10.2,37.8 4.9,35.0 5.2,29.0 2.0,24.0 5.2,19.0 4.9,13.0 10.2,10.2 13.0,4.9 19.0,5.2";

export function isSymbolName(value: string): value is SymbolName {
  return value in SYMBOLS;
}
