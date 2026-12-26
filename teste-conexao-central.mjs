import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.CENTRAL_SUPABASE_URL,
  process.env.CENTRAL_SUPABASE_SECRET_KEY
);

const { data, error } = await supabase
  .from("companies")
  .select("id")
  .limit(1);

if (error) {
  console.error("Erro na conexão:", error.message);
  process.exit(1);
}

console.log("Conexão com o banco central realizada com sucesso!");