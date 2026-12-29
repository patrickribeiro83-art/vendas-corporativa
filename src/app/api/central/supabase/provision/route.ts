import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { supabaseCentralAdmin } from "@/lib/supabase-central-admin";
import {
    verificarLimiteProjetosSupabase,
} from "@/lib/supabase-management";
export async function POST(request: NextRequest) {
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

        const body = await request.json();
        const companyId = body.companyId;

        if (!companyId || typeof companyId !== "string") {
            return NextResponse.json(
                { error: "ID da empresa inválido." },
                { status: 400 }
            );
        }

        const { data: empresa, error: empresaError } =
            await supabaseCentralAdmin
                .from("companies")
                .select("id, name, status")
                .eq("id", companyId)
                .maybeSingle();

        if (empresaError || !empresa) {
            return NextResponse.json(
                { error: "Empresa não encontrada." },
                { status: 404 }
            );
        }

        if (["suspended", "cancelled"].includes(empresa.status)) {
            return NextResponse.json(
                { error: "Empresa suspensa ou cancelada." },
                { status: 400 }
            );
        }

        const { data: ambiente, error: ambienteError } =
            await supabaseCentralAdmin
                .from("company_environments")
                .select("id")
                .eq("company_id", companyId)
                .maybeSingle();

        if (ambienteError) {
            throw ambienteError;
        }

        if (ambiente) {
            return NextResponse.json(
                { error: "Esta empresa já possui um ambiente cadastrado." },
                { status: 409 }
            );
        }
        const { data: simulacaoExistente, error: simulacaoError } =
    await supabaseCentralAdmin
        .from("provisioning_requests")
        .select("id")
        .eq("company_id", companyId)
        .eq("status", "simulated")
        .limit(1)
        .maybeSingle();

if (simulacaoError) {
    throw simulacaoError;
}

if (simulacaoExistente) {
    return NextResponse.json(
        {
            error: "Esta empresa já possui uma solicitação simulada de provisionamento.",
        },
        { status: 409 }
    );
}
        const limiteProjetos = await verificarLimiteProjetosSupabase();

        if (!limiteProjetos.disponivel) {
            return NextResponse.json(
                {
                    error: "Limite de projetos Supabase atingido.",
                    quantidade: limiteProjetos.quantidade,
                    limite: limiteProjetos.limite,
                },
                { status: 409 }
            );
        }
        const { data: solicitacao, error: solicitacaoError } =
            await supabaseCentralAdmin
                .from("provisioning_requests")
                .insert({
                    company_id: empresa.id,
                    region: "sa-east-1",
                    status: "simulated",
                    requested_by: userData.user.id,
                })
                .select()
                .single();

        if (solicitacaoError) {
    if (solicitacaoError.code === "23505") {
        return NextResponse.json(
            {
                error: "Já existe uma solicitação de provisionamento em andamento para esta empresa.",
            },
            { status: 409 }
        );
    }

    throw solicitacaoError;
}
        return NextResponse.json({
            success: true,
            message: "Solicitação de provisionamento registrada em modo de teste.",
            company: {
                id: empresa.id,
                name: empresa.name,
            },
            region: solicitacao.region,
            status: solicitacao.status,
        });
    } catch (error) {
        console.error("Erro na validação do provisionamento:", error);

        return NextResponse.json(
            { error: "Não foi possível validar o provisionamento." },
            { status: 500 }
        );
    }
}