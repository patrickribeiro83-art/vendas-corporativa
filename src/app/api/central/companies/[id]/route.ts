
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { supabaseCentralAdmin } from "@/lib/supabase-central-admin";

async function verificarAdmin(request: NextRequest) {
  const authorization = request.headers.get("authorization");

  if (!authorization?.startsWith("Bearer ")) {
    return false;
  }

  const token = authorization.substring(7);

  const supabaseAuth = createClient(
    process.env.NEXT_PUBLIC_CENTRAL_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_CENTRAL_SUPABASE_PUBLISHABLE_KEY!
  );

  const { data: userData, error: userError } =
    await supabaseAuth.auth.getUser(token);

  if (userError || !userData.user) {
    return false;
  }

  const { data: admin, error: adminError } =
    await supabaseCentralAdmin
      .from("platform_admins")
      .select("user_id")
      .eq("user_id", userData.user.id)
      .maybeSingle();

  return !adminError && !!admin;
}

function validarDocumento(documento: string): boolean {
  if (!/^\d+$/.test(documento)) return false;

  if (documento.length === 11) {
    if (/^(\d)\1{10}$/.test(documento)) return false;

    const calcularDigito = (base: string, pesoInicial: number) => {
      let soma = 0;

      for (let i = 0; i < base.length; i++) {
        soma += Number(base[i]) * (pesoInicial - i);
      }

      const resto = (soma * 10) % 11;
      return resto === 10 ? 0 : resto;
    };

    return (
      calcularDigito(documento.slice(0, 9), 10) === Number(documento[9]) &&
      calcularDigito(documento.slice(0, 10), 11) === Number(documento[10])
    );
  }

  if (documento.length === 14) {
    if (/^(\d)\1{13}$/.test(documento)) return false;

    const calcularDigito = (base: string, pesos: number[]) => {
      const soma = base
        .split("")
        .reduce(
          (total, numero, i) => total + Number(numero) * pesos[i],
          0
        );

      const resto = soma % 11;
      return resto < 2 ? 0 : 11 - resto;
    };

    const primeiro = calcularDigito(
      documento.slice(0, 12),
      [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]
    );

    const segundo = calcularDigito(
      documento.slice(0, 13),
      [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]
    );

    return (
      primeiro === Number(documento[12]) &&
      segundo === Number(documento[13])
    );
  }

  return false;
}

type Context = {
  params: Promise<{ id: string }>;
};

export async function GET(
  request: NextRequest,
  { params }: Context
) {
  try {
    if (!(await verificarAdmin(request))) {
      return NextResponse.json(
        { error: "Acesso não autorizado." },
        { status: 403 }
      );
    }

    const { id } = await params;

    const { data: company, error } = await supabaseCentralAdmin
      .from("companies")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (error) throw error;

    if (!company) {
      return NextResponse.json(
        { error: "Empresa não encontrada." },
        { status: 404 }
      );
    }

    return NextResponse.json({ company });
  } catch (error) {
    console.error("Erro ao consultar empresa:", error);

    return NextResponse.json(
      { error: "Não foi possível consultar a empresa." },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: Context
) {
  try {
    if (!(await verificarAdmin(request))) {
      return NextResponse.json(
        { error: "Acesso não autorizado." },
        { status: 403 }
      );
    }

    const { id } = await params;
    const body = await request.json();

    const name = String(body.name || "").trim();
    const contactName = String(body.contact_name || "").trim();
    const contactEmail = String(body.contact_email || "")
      .trim()
      .toLowerCase();
    const phone = String(body.phone || "").trim();
    const document = String(body.document || "").replace(/\D/g, "");

    if (!name || !contactName || !contactEmail) {
      return NextResponse.json(
        { error: "Preencha nome, responsável e e-mail." },
        { status: 400 }
      );
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail)) {
      return NextResponse.json(
        { error: "Informe um e-mail válido." },
        { status: 400 }
      );
    }

    if (!validarDocumento(document)) {
      return NextResponse.json(
        { error: "CPF ou CNPJ inválido." },
        { status: 400 }
      );
    }

    const { data: company, error } = await supabaseCentralAdmin
      .from("companies")
      .update({
        name,
        document,
        contact_name: contactName,
        contact_email: contactEmail,
        phone: phone || null,
      })
      .eq("id", id)
      .select("*")
      .maybeSingle();

    if (error) {
      if (error.code === "23505") {
        return NextResponse.json(
          { error: "Este CPF/CNPJ já está cadastrado." },
          { status: 409 }
        );
      }

      throw error;
    }

    if (!company) {
      return NextResponse.json(
        { error: "Empresa não encontrada." },
        { status: 404 }
      );
    }

    return NextResponse.json({ company });
  } catch (error) {
    console.error("Erro ao atualizar empresa:", error);

    return NextResponse.json(
      { error: "Não foi possível atualizar a empresa." },
      { status: 500 }
    );
  }
}
