
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { supabaseCentralAdmin } from "@/lib/supabase-central-admin";
import { listarProjetosOrganizacaoSupabase } from "@/lib/supabase-management";

export async function GET(request: NextRequest) {
  const authorization = request.headers.get("authorization");

  try {
    if (!authorization?.startsWith("Bearer ")) {
      return NextResponse.json(
        { error: "Acesso não autorizado." },
        { status: 401 }
      );
    }

    const token = authorization.substring(7);

    const supabaseAuth = createClient(
      process.env.NEXT_PUBLIC_CENTRAL_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_CENTRAL_SUPABASE_PUBLISHABLE_KEY!
    );

    const { data: userData, error: userError } =
      await supabaseAuth.auth.getUser(token);

    if (userError || !userData.user) {
      return NextResponse.json(
        { error: "Sessão inválida." },
        { status: 401 }
      );
    }

    const { data: admin, error: adminError } =
      await supabaseCentralAdmin
        .from("platform_admins")
        .select("user_id")
        .eq("user_id", userData.user.id)
        .maybeSingle();

    if (adminError || !admin) {
      return NextResponse.json(
        { error: "Acesso não autorizado." },
        { status: 403 }
      );
    }

    const projects = await listarProjetosOrganizacaoSupabase();

    return NextResponse.json({ projects });
  } catch (error) {
    console.error("Erro ao consultar projetos Supabase:", error);

    return NextResponse.json(
      { error: "Não foi possível consultar os projetos Supabase." },
      { status: 500 }
    );
  }
}
