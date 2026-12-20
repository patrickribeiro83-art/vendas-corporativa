import "server-only";

import { NextRequest, NextResponse } from "next/server";

import { createHmac, timingSafeEqual } from "crypto";

import { supabaseAdmin } from "@/lib/supabase-admin";

function validarAssinatura(
  corpo: string,
  assinatura: string | null
): boolean {
  const appSecret = process.env.META_APP_SECRET;

  if (!appSecret || !assinatura) {
    return false;
  }

  const assinaturaEsperada =
    "sha256=" +
    createHmac("sha256", appSecret)
      .update(corpo)
      .digest("hex");

  const recebido = Buffer.from(assinatura);
  const esperado = Buffer.from(assinaturaEsperada);

  if (recebido.length !== esperado.length) {
    return false;
  }

  return timingSafeEqual(recebido, esperado);
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);

  const mode = searchParams.get("hub.mode");
  const token = searchParams.get("hub.verify_token");
  const challenge = searchParams.get("hub.challenge");

  const verifyToken = process.env.META_VERIFY_TOKEN;

  if (
    mode === "subscribe" &&
    token === verifyToken &&
    challenge
  ) {
    return new NextResponse(challenge, { status: 200 });
  }

  return new NextResponse("Verificação recusada", {
    status: 403,
  });
}

export async function POST(request: NextRequest) {
  const corpo = await request.text();

  const assinatura = request.headers.get(
    "x-hub-signature-256"
  );

  if (!validarAssinatura(corpo, assinatura)) {
    return NextResponse.json(
      { error: "Assinatura inválida" },
      { status: 401 }
    );
  }

  let dados;

  try {
    dados = JSON.parse(corpo);
  } catch {
    return NextResponse.json(
      { error: "JSON inválido" },
      { status: 400 }
    );
  }

 for (const entrada of dados.entry ?? []) {
  for (const mudanca of entrada.changes ?? []) {
    const valor = mudanca.value;

    for (const mensagem of valor?.messages ?? []) {
      // Por enquanto, aceitar somente mensagens de texto
      if (mensagem.type !== "text") {
        continue;
      }

      const contato = valor.contacts?.find(
        (c: any) => c.wa_id === mensagem.from
      );

      const { error } = await supabaseAdmin.rpc(
        "receive_whatsapp_message",
        {
          p_whatsapp_id: mensagem.from,
          p_customer_name: contato?.profile?.name ?? "",
          p_whatsapp_message_id: mensagem.id,
          p_message_type: "text",
          p_content: mensagem.text?.body ?? "",
          p_media_url: null,
        }
      );

      if (error) {
        console.error("Erro ao salvar mensagem:", error);

        return NextResponse.json(
          { error: "Erro ao salvar mensagem no Supabase" },
          { status: 500 }
        );
      }
    }
  }
}

return NextResponse.json({ success: true });
}