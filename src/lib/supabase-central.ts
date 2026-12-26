import { createClient } from "@supabase/supabase-js";

const supabaseUrl =
  process.env.NEXT_PUBLIC_CENTRAL_SUPABASE_URL!;

const supabaseKey =
  process.env.NEXT_PUBLIC_CENTRAL_SUPABASE_PUBLISHABLE_KEY!;

export const supabaseCentral = createClient(
  supabaseUrl,
  supabaseKey
);