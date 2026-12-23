// Shop locations with coordinates, in the shape each wallet expects.
// When the customer is near one of these points, the phone shows the card.
// Both Google and Apple accept at most 10 points, so we send the first 10.

const MAX_WALLET_LOCATIONS = 10;

type LocationRow = {
  latitude: number | null;
  longitude: number | null;
};

function withCoordinates(rows: LocationRow[]) {
  return rows
    .filter((r): r is { latitude: number; longitude: number } =>
      r.latitude !== null && r.longitude !== null,
    )
    .slice(0, MAX_WALLET_LOCATIONS);
}

// Google Wallet: goes in the loyalty class as `merchantLocations`.
export function googleMerchantLocations(rows: LocationRow[]) {
  return withCoordinates(rows).map((r) => ({
    latitude: r.latitude,
    longitude: r.longitude,
  }));
}

// Apple Wallet: goes in pass.json as `locations`.
// Apple can also show a short text on the lock screen. We will check
// Apple's current rules for this when we build the Apple card (step 2).
export function appleLocations(rows: LocationRow[], shopName: string) {
  return withCoordinates(rows).map((r) => ({
    latitude: r.latitude,
    longitude: r.longitude,
    relevantText: `Estás cerca de ${shopName}`,
  }));
}
