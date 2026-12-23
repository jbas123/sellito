// If anyone imports this file from code that runs in the browser,
// the build fails with an error instead of leaking the secret key.
import "server-only";
import { createClient } from "@supabase/supabase-js";

// Supabase client with the SECRET key: it skips Row Level Security.
// Use it ONLY in server code that doesn't belong to a logged-in shop user
// (wallet images, Google/Apple callbacks, customer signup).
export function createAdminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SECRET_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}
