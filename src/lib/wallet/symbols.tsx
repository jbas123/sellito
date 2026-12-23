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

export function isSymbolName(value: string): value is SymbolName {
  return value in SYMBOLS;
}
