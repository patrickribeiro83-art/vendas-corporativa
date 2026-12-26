import "server-only";

import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.CENTRAL_SUPABASE_URL!;
const supabaseSecretKey =
  process.env.CENTRAL_SUPABASE_SECRET_KEY!;

export const supabaseCentralAdmin = createClient(
  supabaseUrl,
  supabaseSecretKey,
  {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  }
);