// What the scanner (phone) and our server say to each other.
// The rules behind it are in supabase/migrations/20261229000001_scanner.sql,
// and the birthday gift in 20270101000001_mi_local.sql.

// gift null = a surprise. Days like "2027-01-05".
export type BirthdayGift = { gift: string | null; on: string; until: string; today: boolean };

export type Reward = "middle" | "main" | "birthday";

// A customer's card, as the staff sees it. No full phone, no card id.
export type ScannerCard = {
  customerId: string;
  name: string;
  phoneEnd: string;                          // last 4 numbers
  stamps: number;
  required: number;                          // 8 or 10
  rewardName: string;
  middleAt: number | null;
  middleName: string | null;
  middleRedeemed: boolean;
  maxPerDay: number;
  pending: "middle" | "main" | null;         // reward ready to redeem
  blockedToday: "stamp" | "redeem" | null;   // why no more stamps today
  lastVisit: { at: string; staff: string } | null;
  birthday: BirthdayGift | null;             // a birthday gift to give now
};

// The last thing the employee did (can be undone for 5 minutes).
export type LastEvent = {
  eventId: string;
  type: "stamp" | "redeem";
  at: string;
  name: string;
  stamp: number;
};

export type ScannerContext = {
  shop: { name: string; symbol: string };
  locationId: string | null;
  locations: { id: string; name: string }[];
  staff: { id: string; name: string }[];
  staffId: string | null;
  last: LastEvent | null;
};

// How the card was found: by its QR, or by searching the customer.
export type CardRef = { cardId: string } | { customerId: string };

export type ScannerRequest =
  | { op: "sign_in"; staffId: string; pin: string }
  | { op: "sign_out" }
  | { op: "location"; locationId: string }
  | ({ op: "stamp"; requestId: string } & CardRef)
  | ({ op: "redeem"; reward: Reward; requestId: string } & CardRef)
  | { op: "undo"; eventId: string }
  | { op: "search"; query: string };

export type ScannerResponse =
  | { status: "ok"; last?: LastEvent | null; people?: ScannerCard[] }
  | { status: "wrong_pin"; attemptsLeft: number }
  | { status: "locked" | "no_device" | "no_shift" | "not_found" | "too_late" | "error" }
  | { status: "stamped" | "already" | "full"; card: ScannerCard; eventId: string | null; expired: boolean }
  | { status: "redeemed"; card: ScannerCard; eventId: string }
  | { status: "not_ready"; card: ScannerCard }
  | { status: "undone"; card: ScannerCard; undone: "stamp" | "redeem" };
