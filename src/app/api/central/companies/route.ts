
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { supabaseCentralAdmin } from "@/lib/supabase-central-admin";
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

    const primeiro = calcularDigito(documento.slice(0, 9), 10);
    const segundo = calcularDigito(documento.slice(0, 10), 11);

    return (
      primeiro === Number(documento[9]) &&
      segundo === Number(documento[10])
    );
  }

  if (documento.length === 14) {
    if (/^(\d)\1{13}$/.test(documento)) return false;

    const calcularDigito = (base: string, pesos: number[]) => {
      const soma = base
        .split("")
        .reduce((total, numero, i) => total + Number(numero) * pesos[i], 0);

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
export async function GET(request: NextRequest) {
  try {
    const authorization = request.headers.get("authorization");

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

    const { data: companies, error } =
      await supabaseCentralAdmin
        .from("companies")
        .select("*")
        .order("created_at", { ascending: false });

    if (error) {
      throw error;
    }

    return NextResponse.json({ companies });
  } catch (error) {
    console.error("Erro ao consultar empresas:", error);

    return NextResponse.json(
      { error: "Não foi possível carregar as empresas." },
      { status: 500 }
    );
  }
}
export async function POST(request: NextRequest) {
  try {
    // 1. Verifica a sessão enviada pelo navegador.
    const authorization = request.headers.get("authorization");

    if (!authorization?.startsWith("Bearer ")) {
      return NextResponse.json(
        { error: "Acesso não autorizado." },
        { status: 401 }
      );
    }

    const token = authorization.substring(7);

    // 2. Confirma a identidade no Supabase central.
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

    // 3. Confere se o usuário é administrador da plataforma.
    const { data: admin, error: adminError } =
      await supabaseCentralAdmin
        .from("platform_admins")
        .select("user_id")
        .eq("user_id", userData.user.id)
        .maybeSingle();

    if (adminError || !admin) {
      return NextResponse.json(
        { error: "Você não tem permissão para cadastrar empresas." },
        { status: 403 }
      );
    }

    // 4. Recebe e valida os dados.
    const body = await request.json();

    const name = String(body.name || "").trim();
    const contactName = String(body.contact_name || "").trim();
    const contactEmail = String(body.contact_email || "").trim().toLowerCase();
    const phone = String(body.phone || "").trim();
    const document = String(body.document || "").replace(/\D/g, "");

if (!validarDocumento(document)) {
  return NextResponse.json(
    { error: "CPF ou CNPJ inválido. Confira os números digitados." },
    { status: 400 }
  );
}
    if (!name || !contactEmail || !contactName) {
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

    // 5. Gera um identificador exclusivo para a empresa.
    const baseSlug =
      name
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") || "empresa";

    const slug = `${baseSlug}-${crypto.randomUUID().slice(0, 8)}`;

    // 6. Salva no banco central.
    const { data: company, error: insertError } =
      await supabaseCentralAdmin
        .from("companies")
        .insert({
  name,
  slug,
  document,
  contact_name: contactName,
  contact_email: contactEmail,
  phone: phone || null,
  status: "pending",
})
        .select("id, name, slug, contact_name, contact_email, phone, status, created_at")
        .single();

    if (insertError) {
      console.error("Erro ao cadastrar empresa:", insertError.message);

      return NextResponse.json(
        { error: "Não foi possível cadastrar a empresa." },
        { status: 500 }
      );
    }

    return NextResponse.json({ company }, { status: 201 });
  } catch (error) {
    console.error("Erro na rota de empresas:", error);

    return NextResponse.json(
      { error: "Erro interno ao cadastrar empresa." },
      { status: 500 }
    );
  }
}
