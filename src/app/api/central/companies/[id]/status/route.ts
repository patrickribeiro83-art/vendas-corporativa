
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { supabaseCentralAdmin } from "@/lib/supabase-central-admin";

type Context = {
  params: Promise<{ id: string }>;
};

async function verificarAdmin(request: NextRequest) {
  const authorization = request.headers.get("authorization");

  if (!authorization?.startsWith("Bearer ")) {
    return null;
  }

  const token = authorization.substring(7);

  const supabaseUrl = process.env.NEXT_PUBLIC_CENTRAL_SUPABASE_URL;
  const supabaseKey =
    process.env.NEXT_PUBLIC_CENTRAL_SUPABASE_PUBLISHABLE_KEY;

  if (!supabaseUrl || !supabaseKey) {
    return null;
  }

  const supabaseAuth = createClient(supabaseUrl, supabaseKey);

  const { data: { user }, error } =
    await supabaseAuth.auth.getUser(token);

  if (error || !user) {
    return null;
  }

  const { data: admin, error: adminError } =
    await supabaseCentralAdmin
      .from("platform_admins")
      .select("user_id")
      .eq("user_id", user.id)
      .maybeSingle();

  if (adminError || !admin) {
    return null;
  }

  return user;
}

export async function PATCH(
  request: NextRequest,
  { params }: Context
) {
  try {
    const user = await verificarAdmin(request);

    if (!user) {
      return NextResponse.json(
        { error: "Acesso não autorizado." },
        { status: 401 }
      );
    }

    const { id } = await params;
    const body = await request.json();
    const status = body.status;

    const statusPermitidos = ["active", "suspended", "cancelled"];

    if (!statusPermitidos.includes(status)) {
      return NextResponse.json(
        { error: "Status informado inválido." },
        { status: 400 }
      );
    }

    if (status === "active") {
      const { data: ambiente, error: ambienteError } =
        await supabaseCentralAdmin
          .from("company_environments")
          .select("id")
          .eq("company_id", id)
          .eq("status", "active")
          .maybeSingle();

      if (ambienteError) {
        return NextResponse.json(
          { error: "Não foi possível verificar o ambiente da empresa." },
          { status: 500 }
        );
      }

      if (!ambiente) {
        return NextResponse.json(
          {
            error:
              "Esta empresa ainda não possui um ambiente individual ativo. Provisione o ambiente antes de ativá-la.",
          },
          { status: 409 }
        );
      }
    }

    const { data: company, error } = await supabaseCentralAdmin
      .from("companies")
      .update({ status })
      .eq("id", id)
      .select("id, name, status")
      .maybeSingle();

    if (error) {
      return NextResponse.json(
        { error: "Erro ao atualizar o status da empresa." },
        { status: 500 }
      );
    }

    if (!company) {
      return NextResponse.json(
        { error: "Empresa não encontrada." },
        { status: 404 }
      );
    }

    return NextResponse.json({ company });
  } catch {
    return NextResponse.json(
      { error: "Erro interno ao alterar o status da empresa." },
      { status: 500 }
    );
  }
}
