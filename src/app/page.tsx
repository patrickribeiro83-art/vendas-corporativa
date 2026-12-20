
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import AuthGuard from "@/components/AuthGuard";

const menu = [
  { nome: "Visão geral", icone: "⌂" },
  { nome: "Mural de oportunidades", icone: "▦" },
  { nome: "Atendimentos", icone: "☏" },
  { nome: "Clientes", icone: "♙" },
  { nome: "Funcionários", icone: "♧", adminOnly: true },
  { nome: "Relatórios", icone: "▤" },
  { nome: "Configurações", icone: "⚙", adminOnly: true },
];

type Profile = {
  full_name: string;
  role: string;
};

type Opportunity = {
  
  id: string;
  status: string;
  created_at: string;
  closed_at: string | null;
  assigned_to: string | null;
  customers: {
    name: string | null;
    whatsapp_id: string;
  };
  profiles: {
    full_name: string;
  } | null;
};
type Seller = {
  id: string;
  full_name: string;
};

export default function Home() {
  const router = useRouter();

  const [pagina, setPagina] = useState("Visão geral");
  const [perfil, setPerfil] = useState<Profile | null>(null);
  const [periodoRanking, setPeriodoRanking] = useState("all");
  const [agora, setAgora] = useState<Date | null>(null);

useEffect(() => {
  setAgora(new Date());
}, []);
  const [usuarioId, setUsuarioId] = useState<string | null>(null);
  const [oportunidades, setOportunidades] = useState<Opportunity[]>([]);
  const [vendedores, setVendedores] = useState<Seller[]>([]);
  const [conversas, setConversas] = useState<{
  id: string;
  opportunity_id: string;
  channel: string;
  last_message_at: string | null;
  last_message: string | null;
  unread_count: number;
  customer_name: string;
  whatsapp_id: string;
}[]>([]);

const [conversaSelecionada, setConversaSelecionada] = useState<string | null>(null);
async function marcarConversaComoLida(conversaId: string) {
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) return;

  const { error } = await supabase
    .from("conversation_reads")
    .upsert(
      {
        conversation_id: conversaId,
        user_id: user.id,
        last_read_at: new Date().toISOString(),
      },
      {
        onConflict: "conversation_id,user_id",
      }
    );

  if (error) {
    console.error("Erro ao marcar conversa como lida:", error);
  }
}
const [mensagens, setMensagens] = useState<{
  id: string;
  sender_type: string;
  content: string | null;
  created_at: string;
}[]>([]);
const [novaMensagem, setNovaMensagem] = useState("");
  useEffect(() => {
  async function carregarPerfil() {
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) return;

setUsuarioId(user.id);

    const { data } = await supabase
      .from("profiles")
      .select("full_name, role")
      .eq("id", user.id)
      .single();

    if (data) {
      setPerfil(data);
    }
  }

  carregarPerfil();
}, []);
useEffect(() => {
  async function carregarMensagens() {
    if (!conversaSelecionada) {
      setMensagens([]);
      return;
    }

    const { data, error } = await supabase
      .from("messages")
      .select("id, sender_type, content, created_at")
      .eq("conversation_id", conversaSelecionada)
      .order("created_at", { ascending: true });

    if (error) {
      console.error("Erro ao carregar mensagens:", error);
      return;
    }

    setMensagens(data || []);
  }

  carregarMensagens();
}, [conversaSelecionada]);


useEffect(() => {
  if (!conversaSelecionada) return;

  const canalMensagens = supabase
    .channel(`mensagens-${conversaSelecionada}`)
    .on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: "messages",
        filter: `conversation_id=eq.${conversaSelecionada}`,
      },
      async () => {
        const { data, error } = await supabase
          .from("messages")
          .select("id, sender_type, content, created_at")
          .eq("conversation_id", conversaSelecionada)
          .order("created_at", { ascending: true });

        if (error) {
          console.error("Erro ao atualizar mensagens:", error);
          return;
        }

        setMensagens(data || []);
      }
    )
    .subscribe((status) => {
      console.log("Status do Realtime das mensagens:", status);
    });

  return () => {
    supabase.removeChannel(canalMensagens);
  };
}, [conversaSelecionada]);

useEffect(() => {
  async function carregarVendedores() {
    const { data: usuarioAtual } = await supabase.auth.getUser();

console.log("Usuário conectado:", usuarioAtual.user?.id);
    const { data, error } = await supabase
      .from("profiles")
      .select("id, full_name")
      .eq("role", "seller")
      .eq("active", true)
      .order("full_name");

    if (error) {
      console.error("Erro ao carregar vendedores:", error);
      return;
    }

    setVendedores(data || []);
    console.log("Vendedores carregados:", data);
    console.log("Erro na consulta:", error);
console.log("Vendedores encontrados:", data);
  }

  carregarVendedores();
}, []);

useEffect(() => {
  async function carregarConversas() {
    const { data, error } = await supabase
      .from("conversations")
      .select(`
        id,
        opportunity_id,
        channel,
        last_message_at,
messages (
  content,
  created_at,
  sender_type
),
opportunities!inner (
          customers!opportunities_customer_id_fkey (
            name,
            whatsapp_id
          )
        )
      `)
      .order("last_message_at", { ascending: false, nullsFirst: false });

    if (error) {
      console.error("Erro ao carregar conversas:", error);
      return;
    }
const { data: { user } } = await supabase.auth.getUser();

if (!user) return;

const { data: leituras, error: erroLeituras } = await supabase
  .from("conversation_reads")
  .select("conversation_id, last_read_at")
  .eq("user_id", user.id);

if (erroLeituras) {
  console.error("Erro ao carregar leituras:", erroLeituras);
  return;
}
    const registros = (data || []) as unknown as {
  id: string;
  opportunity_id: string;
  channel: string;
  last_message_at: string | null;
  messages: {
  content: string | null;
  created_at: string;
  sender_type: string;
}[];
  opportunities: {
    customers: {
      name: string | null;
      whatsapp_id: string;
    } | null;
  } | null;
}[];

    const lista = registros.map((item) => {
  const ultimaLeitura = leituras?.find(
    (leitura) => leitura.conversation_id === item.id
  );

  const unreadCount = item.messages?.filter((mensagem) => {
    if (mensagem.sender_type !== "customer") return false;

    if (!ultimaLeitura) return true;

    return (
      new Date(mensagem.created_at).getTime() >
      new Date(ultimaLeitura.last_read_at).getTime()
    );
  }).length || 0;

  return {
    id: item.id,
    opportunity_id: item.opportunity_id,
    channel: item.channel,
    last_message_at: item.last_message_at,
    last_message: item.messages?.sort(
      (a, b) =>
        new Date(b.created_at).getTime() -
        new Date(a.created_at).getTime()
    )[0]?.content || null,
    unread_count: unreadCount,
    customer_name: item.opportunities?.customers?.name || "Cliente sem nome",
    whatsapp_id: item.opportunities?.customers?.whatsapp_id || "",
  };
});

    setConversas(lista);
    console.log("Conversas carregadas:", lista);
  }

  
  carregarConversas();

  const canalConversas = supabase
    .channel("atualizacao-conversas")
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "conversations",
      },
            () => {
        console.log("Atualização de conversas recebida!");
        carregarConversas();
      }
    )
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "opportunities",
      },
      () => {
        console.log("Atualização de oportunidade recebida!");
        carregarConversas();
      }
    )
    .subscribe((status) => {
      console.log("Status do Realtime das conversas:", status);
    });

  return () => {
    supabase.removeChannel(canalConversas);
  };
}, []);

useEffect(() => {
  async function carregarOportunidades() {
    const { data, error } = await supabase
      .from("opportunities")
      .select(`
        id,
        status,
        created_at,
        closed_at,
        assigned_to,
        customers!opportunities_customer_id_fkey (
          name,
          whatsapp_id
        ),
        profiles!opportunities_assigned_to_fkey (
          full_name
        )
      `)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Erro ao carregar oportunidades:", error);
      return;
    }

    setOportunidades(data as unknown as Opportunity[]);
  }

  carregarOportunidades();

  const canal = supabase
    .channel("atualizacoes-oportunidades")
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "opportunities",
      },
      () => {
        carregarOportunidades();
      }
    )
    .subscribe((status) => {
  console.log("Status do Realtime:", status);
});

  return () => {
    supabase.removeChannel(canal);
  };
}, []);

async function assumirOportunidade(oportunidadeId: string) {
  const { data, error } = await supabase.rpc("assume_opportunity", {
    p_opportunity_id: oportunidadeId,
  });

  if (error) {
    alert("Erro ao assumir oportunidade: " + error.message);
    return;
  }

  if (!data) {
    alert("Esta oportunidade já foi assumida por outro vendedor.");
    return;
  }

  alert("Oportunidade assumida com sucesso!");
}
async function transferirOportunidade(
  oportunidadeId: string,
  vendedorId: string
) {
  if (!vendedorId) {
    alert("Selecione um vendedor.");
    return;
  }

  const { data, error } = await supabase.rpc("transfer_opportunity", {
    p_opportunity_id: oportunidadeId,
    p_new_assigned_to: vendedorId,
    p_reason: "Transferência pelo painel administrativo",
  });

  if (error) {
    alert("Erro ao transferir oportunidade: " + error.message);
    return;
  }

  if (!data) {
    alert("Não foi possível realizar a transferência.");
    return;
  }

  alert("Oportunidade transferida com sucesso!");
}
async function finalizarOportunidade(
  oportunidadeId: string,
  status: "won" | "lost"
) {
  const confirmacao = window.confirm(
    status === "won"
      ? "Confirmar que esta venda foi concluída?"
      : "Confirmar que esta oportunidade foi perdida?"
  );

  if (!confirmacao) return;

  const { data, error } = await supabase.rpc("close_opportunity", {
    p_opportunity_id: oportunidadeId,
    p_status: status,
  });

  if (error) {
    alert("Erro ao finalizar oportunidade: " + error.message);
    return;
  }

  if (!data) {
    alert("Não foi possível finalizar a oportunidade.");
    return;
  }

  alert(
    status === "won"
      ? "Venda concluída com sucesso!"
      : "Oportunidade marcada como perdida!"
  );
}
async function sair() {
    await supabase.auth.signOut();
    router.replace("/login");
  }

async function enviarMensagem() {
  const texto = novaMensagem.trim();

  if (!texto || !conversaSelecionada || !usuarioId) {
    return;
  }

  const { data, error } = await supabase
    .from("messages")
    .insert({
      conversation_id: conversaSelecionada,
      sender_type: "employee",
      sender_id: usuarioId,
      message_type: "text",
      content: texto,
      delivery_status: "sent",
    })
    .select("id, sender_type, content, created_at")
    .single();

  if (error) {
    console.error("Erro ao enviar mensagem:", error);
    alert("Não foi possível enviar a mensagem.");
    return;
  }

  setMensagens((atuais) => [...atuais, data]);
  setNovaMensagem("");
}

  const nome = perfil?.full_name || "Carregando...";
  const administrador = perfil?.role === "admin";
const totalOportunidades = oportunidades.length;

const emAtendimento = oportunidades.filter(
  (o) => o.status === "in_progress"
).length;

const vendasConcluidas = oportunidades.filter(
  (o) => o.status === "won"
).length;

const vendasPerdidas = oportunidades.filter(
  (o) => o.status === "lost"
).length;

const totalFinalizadas = vendasConcluidas + vendasPerdidas;

const taxaConversao =
  totalFinalizadas > 0
    ? Math.round((vendasConcluidas / totalFinalizadas) * 100)
    : 0;

function estaNoPeriodo(data: string | null) {
  if (!data) return false;

  if (periodoRanking === "all") return true;

  if (!agora) return false;

  const dataConclusao = new Date(data);

  if (periodoRanking === "today") {
    return (
      dataConclusao.getFullYear() === agora.getFullYear() &&
      dataConclusao.getMonth() === agora.getMonth() &&
      dataConclusao.getDate() === agora.getDate()
    );
  }

  if (periodoRanking === "week") {
    const inicioSemana = new Date(
      agora.getFullYear(),
      agora.getMonth(),
      agora.getDate() - ((agora.getDay() + 6) % 7)
    );

    const fimSemana = new Date(inicioSemana);
    fimSemana.setDate(fimSemana.getDate() + 7);

    return dataConclusao >= inicioSemana && dataConclusao < fimSemana;
  }

  if (periodoRanking === "month") {
    return (
      dataConclusao.getFullYear() === agora.getFullYear() &&
      dataConclusao.getMonth() === agora.getMonth()
    );
  }

  if (periodoRanking === "year") {
    return dataConclusao.getFullYear() === agora.getFullYear();
  }

  return false;
}

const [mesesEvolucao, setMesesEvolucao] = useState<
  { ano: number; mes: number; nome: string }[]
>([]);

useEffect(() => {
  const meses = Array.from({ length: 6 }, (_, indice) => {
    const data = new Date();
    data.setDate(1);
    data.setMonth(data.getMonth() - (5 - indice));

    return {
      ano: data.getFullYear(),
      mes: data.getMonth(),
      nome: data.toLocaleDateString("pt-BR", {
        month: "short",
      }),
    };
  });

  setMesesEvolucao(meses);
}, []);

function contarVendasNoMes(
  vendedorId: string,
  ano: number,
  mes: number
) {
  return oportunidades.filter((o) => {
    if (
      o.assigned_to !== vendedorId ||
      o.status !== "won" ||
      !o.closed_at
    ) {
      return false;
    }

    const data = new Date(o.closed_at);

    return (
      data.getFullYear() === ano &&
      data.getMonth() === mes
    );
  }).length;
}

  return (
    <AuthGuard>
      <div className="flex min-h-screen bg-slate-100 text-slate-800">
        <aside className="hidden w-64 flex-col bg-slate-950 p-5 text-white md:flex">
          <div className="mb-10">
            <h1 className="text-2xl font-bold">
              Vendas<span className="text-blue-400">Corporativa</span>
            </h1>
            <p className="mt-1 text-xs text-slate-400">
              Gestão inteligente de vendas
            </p>
          </div>

          <p className="mb-3 text-xs font-semibold uppercase text-slate-500">
            Menu principal
          </p>

          <nav className="space-y-2">
            {menu
              .filter((item) => !item.adminOnly || administrador)
              .map((item) => (
              <button
                key={item.nome}
                onClick={() => setPagina(item.nome)}
                className={`flex w-full items-center gap-3 rounded-lg px-4 py-3 text-left text-sm transition ${
                  pagina === item.nome
                    ? "bg-blue-600 text-white"
                    : "text-slate-300 hover:bg-slate-800"
                }`}
              >
                <span className="text-lg">{item.icone}</span>
                {item.nome}
              </button>
            ))}
          </nav>

          <div className="mt-auto rounded-xl bg-slate-900 p-4">
            <p className="text-sm font-semibold">VendasCorporativa</p>
            <p className="mt-1 text-xs text-slate-400">
              {administrador ? "Ambiente administrativo" : "Ambiente do vendedor"}
            </p>
          </div>
        </aside>

        <main className="min-w-0 flex-1 p-5 md:p-8">
          <header className="mb-8 flex items-center justify-between gap-3">
            <div>
              <p className="text-sm text-slate-500">
                {administrador ? "Painel administrativo" : "Painel do vendedor"}
              </p>
              <h2 className="mt-1 text-2xl font-bold">{pagina}</h2>
            </div>

            <div className="flex items-center gap-3">
              <div className="hidden text-right sm:block">
                <p className="text-sm font-semibold">{nome}</p>
                <p className="text-xs text-slate-500">
                  {administrador ? "Administrador" : "Vendedor"}
                </p>
              </div>

              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-blue-100 font-bold text-blue-700">
                {nome !== "Carregando..." ? nome.charAt(0).toUpperCase() : "..."}
              </div>

              <button
                onClick={sair}
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium transition hover:bg-slate-50"
              >
                Sair
              </button>
            </div>
          </header>

          

{pagina === "Mural de oportunidades" && (
  <section className="grid grid-cols-1 gap-5 xl:grid-cols-3">
    {[
  { titulo: "Novas oportunidades", status: "new" },
  { titulo: "Em atendimento", status: "in_progress" },
  { titulo: "Vendas concluídas", status: "won" },
  { titulo: "Vendas perdidas", status: "lost" },
].map((coluna) => {
      const lista = oportunidades.filter(
        (oportunidade) => oportunidade.status === coluna.status
      );

      return (
        <div
          key={coluna.status}
          className="rounded-xl border border-slate-200 bg-white p-4"
        >
          <div className="mb-4 flex items-center justify-between">
            <h3 className="font-semibold">{coluna.titulo}</h3>
            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold">
              {lista.length}
            </span>
          </div>

          <div className="space-y-3">
            {lista.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-400">
                Nenhuma oportunidade nesta etapa.
              </p>
            ) : (
              lista.map((oportunidade) => (
                <div
                  key={oportunidade.id}
                  className="rounded-lg border border-slate-200 p-4 shadow-sm"
                >
                  <p className="font-semibold">
                    {oportunidade.customers.name || "Cliente sem nome"}
                  </p>

                  <p className="mt-2 text-sm text-slate-500">
                    Responsável:{" "}
                    {oportunidade.profiles?.full_name ||
                      "Aguardando vendedor"}
                  </p>
                  {oportunidade.status === "in_progress" &&
  perfil?.role === "seller" &&
  oportunidade.assigned_to === usuarioId && (
    <div className="mt-4 grid grid-cols-2 gap-2">
      <button
        onClick={() =>
          finalizarOportunidade(oportunidade.id, "won")
        }
        className="rounded-lg bg-green-600 px-3 py-2 text-sm font-semibold text-white hover:bg-green-700"
      >
        Venda concluída
      </button>

      <button
        onClick={() =>
          finalizarOportunidade(oportunidade.id, "lost")
        }
        className="rounded-lg bg-red-600 px-3 py-2 text-sm font-semibold text-white hover:bg-red-700"
      >
        Venda perdida
      </button>
    </div>
  )}
                  {oportunidade.status === "new" &&
  perfil?.role === "seller" && (
    <button
      onClick={() => assumirOportunidade(oportunidade.id)}
      className="mt-4 w-full rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700"
    >
      Assumir oportunidade
    </button>
  )}
  {administrador && oportunidade.status !== "won" && (
  <div className="mt-4 space-y-2">
    <select
      id={`vendedor-${oportunidade.id}`}
      defaultValue=""
      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
    >
      <option value="" disabled>
        Selecione um vendedor
      </option>

      {vendedores.map((vendedor) => (
        <option key={vendedor.id} value={vendedor.id}>
          {vendedor.full_name}
        </option>
      ))}
    </select>

    <button
      onClick={() => {
        const campo = document.getElementById(
          `vendedor-${oportunidade.id}`
        ) as HTMLSelectElement;

       
      transferirOportunidade(oportunidade.id, campo.value);
      }}
      className="w-full rounded-lg bg-slate-800 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-700"
    >
      Transferir oportunidade
    </button>
  </div>
)}
                </div>
              ))
            )}
          </div>
        </div>
      );
    })}
  </section>
)}

{pagina === "Atendimentos" && (
  <section className="grid h-[750px] min-h-0 grid-cols-1 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm lg:grid-cols-3">

    {/* Lista de conversas */}
    <div className="flex min-h-0 flex-col overflow-hidden border-r border-slate-200 lg:col-span-1">
      <div className="border-b border-slate-200 p-5">
        <h3 className="text-lg font-semibold">
          Conversas
        </h3>
        <p className="mt-1 text-sm text-slate-500">
          Atendimentos do WhatsApp
        </p>

        <input
          type="text"
          placeholder="Pesquisar conversa..."
          className="mt-4 w-full rounded-lg border border-slate-200 px-4 py-3 text-sm outline-none focus:border-blue-500"
        />
      </div>

      <div className="min-h-0 flex-1 divide-y divide-slate-100 overflow-y-auto">
  {conversas.length === 0 ? (
    <div className="p-5 text-center">
      <div className="mb-3 text-4xl">☏</div>
      <p className="font-medium text-slate-700">
        Nenhuma conversa disponível
      </p>
      <p className="mt-2 text-sm text-slate-400">
        Quando os clientes enviarem mensagens pelo WhatsApp,
        as conversas aparecerão aqui.
      </p>
    </div>
  ) : (
    conversas.map((conversa) => (
      <div
  key={conversa.id}
  onClick={() => {
  setConversaSelecionada(conversa.id);

  setConversas((anterior) =>
    anterior.map((item) =>
      item.id === conversa.id
        ? { ...item, unread_count: 0 }
        : item
    )
  );

  marcarConversaComoLida(conversa.id);
}}
  className={`cursor-pointer p-4 transition hover:bg-slate-50 ${
    conversaSelecionada === conversa.id ? "bg-green-50" : ""
  }`}
>
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-green-100 font-semibold text-green-700">
            {conversa.customer_name.charAt(0).toUpperCase()}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
  <p className="truncate font-semibold text-slate-800">
    {conversa.customer_name}
  </p>

  <div className="flex shrink-0 flex-col items-end gap-1">
  <span className="text-[10px] text-slate-400">
    {conversa.last_message_at
      ? new Date(conversa.last_message_at).toLocaleTimeString("pt-BR", {
          hour: "2-digit",
          minute: "2-digit",
        })
      : ""}
  </span>

  {conversa.unread_count > 0 && (
    <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-green-600 px-1.5 text-[10px] font-semibold text-white">
      {conversa.unread_count}
    </span>
  )}
</div>
</div>
            <p className="truncate text-xs text-slate-500">
              {conversa.whatsapp_id}
            </p>
            <p
  className={`mt-1 truncate text-xs ${
    conversa.unread_count > 0
      ? "font-semibold text-slate-800"
      : "text-slate-500"
  }`}
>
  {conversa.last_message || "Nenhuma mensagem"}
</p>
          </div>
        </div>
      </div>
    ))
  )}
</div>
    </div>

    {/* Área da conversa */}
    <div className="flex min-h-0 flex-col overflow-hidden bg-slate-50 lg:col-span-2">
      <div className="flex items-center gap-3 border-b border-slate-200 bg-white p-5">
        <div className="flex h-11 w-11 items-center justify-center rounded-full bg-green-100 text-xl">
          ☏
        </div>

        <div>
          <h3 className="font-semibold">
  {conversas.find((c) => c.id === conversaSelecionada)?.customer_name || "Atendimento"}
</h3>

<p className="text-xs text-slate-500">
  {conversaSelecionada
    ? conversas.find((c) => c.id === conversaSelecionada)?.whatsapp_id
    : "Selecione uma conversa para começar"}
</p>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-5">

  {!conversaSelecionada ? (
    <div className="flex flex-1 flex-col items-center justify-center text-center">
      <div className="mb-5 text-6xl">💬</div>

      <h3 className="text-lg font-semibold text-slate-700">
        Seus atendimentos em um só lugar
      </h3>

      <p className="mt-2 max-w-md text-sm text-slate-500">
        Selecione uma conversa para visualizar as mensagens.
      </p>
    </div>
  ) : mensagens.length === 0 ? (
    <div className="flex flex-1 items-center justify-center text-sm text-slate-400">
      Nenhuma mensagem nesta conversa ainda.
    </div>
  ) : (
    mensagens.map((mensagem) => (
      <div
        key={mensagem.id}
        className={`flex ${
          mensagem.sender_type === "employee"
            ? "justify-end"
            : "justify-start"
        }`}
      >
        <div
          className={`max-w-[75%] rounded-2xl px-4 py-3 text-sm shadow-sm ${
            mensagem.sender_type === "employee"
              ? "bg-green-100 text-slate-800"
              : "bg-white text-slate-800"
          }`}
        >
          <p>{mensagem.content || "Mensagem sem texto"}</p>

          <p className="mt-1 text-right text-[10px] text-slate-400">
            {new Date(mensagem.created_at).toLocaleTimeString("pt-BR", {
              hour: "2-digit",
              minute: "2-digit",
            })}
          </p>
        </div>
      </div>
    ))
  )}

</div>

      <div className="shrink-0 border-t border-slate-200 bg-white p-4">
  <div className="flex gap-2">
    <input
      type="text"
      value={novaMensagem}
      onChange={(e) => setNovaMensagem(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          enviarMensagem();
        }
      }}
      disabled={!conversaSelecionada}
      placeholder="Digite uma mensagem..."
      className="min-w-0 flex-1 rounded-lg border border-slate-200 px-4 py-3 text-sm outline-none focus:border-green-500 disabled:bg-slate-100"
    />

    <button
      onClick={enviarMensagem}
      disabled={!conversaSelecionada || !novaMensagem.trim()}
      className="rounded-lg bg-green-600 px-5 py-3 text-sm font-semibold text-white hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-50"
    >
      Enviar
    </button>
  </div>
</div>    </div>

  </section>
)}

{pagina === "Visão geral" && (

  <>
    <div className="mb-6">
            <h3 className="text-lg font-semibold">Resumo das vendas</h3>
            <p className="text-sm text-slate-500">
              Acompanhe os indicadores da sua equipe.
            </p>
          </div>

          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[
  {
    titulo: "Oportunidades",
    valor: String(totalOportunidades),
    detalhe: "Total de oportunidades",
  },
  {
    titulo: "Em atendimento",
    valor: String(emAtendimento),
    detalhe: "Oportunidades em andamento",
  },
  {
    titulo: "Vendas concluídas",
    valor: String(vendasConcluidas),
    detalhe: "Vendas realizadas",
  },
  {
    titulo: "Conversão",
    valor: `${taxaConversao}%`,
    detalhe: "Taxa sobre oportunidades finalizadas",
  },
].map((card) => (
              <div
                key={card.titulo}
                className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <p className="text-sm text-slate-500">{card.titulo}</p>
                <p className="mt-3 text-3xl font-bold">{card.valor}</p>
                <p className="mt-2 text-xs text-slate-400">{card.detalhe}</p>
              </div>
            ))}
          </section>

          <section className="mt-8 grid gap-6 xl:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-white p-6 xl:col-span-2">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-semibold">Últimas oportunidades</h3>
                  <p className="mt-1 text-sm text-slate-500">
                    Novos contatos recebidos pelo WhatsApp.
                  </p>
                </div>
                <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
                  Tempo real
                </span>
              </div>

              <div className="mt-6 space-y-3">
  {oportunidades.length === 0 ? (
    <div className="flex min-h-48 flex-col items-center justify-center text-center">
      <div className="mb-3 text-4xl">▦</div>
      <p className="font-medium">Nenhuma oportunidade ainda</p>
      <p className="mt-1 text-sm text-slate-400">
        Quando chegarem novos contatos, eles aparecerão aqui.
      </p>
    </div>
  ) : (
    oportunidades.map((oportunidade) => (
      <div
        key={oportunidade.id}
        className="rounded-lg border border-slate-200 p-4"
      >
        <p className="font-semibold">
          {oportunidade.customers.name || "Cliente sem nome"}
        </p>

        <p className="mt-1 text-sm text-slate-500">
          Responsável: {oportunidade.profiles?.full_name || "Aguardando vendedor"}
        </p>

        <p className="mt-2 text-xs font-semibold text-blue-600">
          {oportunidade.status === "new"
            ? "Nova oportunidade"
            : oportunidade.status === "in_progress"
            ? "Em atendimento"
            : oportunidade.status === "won"
            ? "Venda concluída"
            : "Perdida"}
        </p>
      </div>
    ))
  )}
</div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-6">
              <h3 className="font-semibold">Equipe de vendas</h3>
              <p className="mt-1 text-sm text-slate-500">
                Resumo da equipe
              </p>

              <div className="mt-8 text-center">
                <p className="text-4xl font-bold">{vendedores.length}</p>
                <p className="mt-1 text-sm text-slate-500">
                  Vendedores cadastrados
                </p>
              </div>

              <div className="mt-6 rounded-lg bg-slate-50 p-4 text-sm text-slate-500">
                Cadastre seus vendedores para acompanhar os atendimentos e
                resultados da equipe.
              </div>
            </div>
          </section>
{administrador && (
  <section className="mt-8 rounded-xl border border-slate-200 bg-white p-6">
    <div className="mb-6">
      <h3 className="font-semibold">Desempenho da equipe</h3>
      <p className="mt-1 text-sm text-slate-500">
        Acompanhamento individual dos vendedores.
      </p>

<div className="mt-4">
  <label
    htmlFor="periodo-ranking"
    className="mb-2 block text-sm font-medium text-slate-700"
  >
    Período do ranking
  </label>

  <select
    id="periodo-ranking"
    value={periodoRanking}
    onChange={(e) => setPeriodoRanking(e.target.value)}
    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm sm:w-64"
  >
    <option value="today">Hoje</option>
    <option value="week">Esta semana</option>
    <option value="month">Este mês</option>
    <option value="year">Este ano</option>
    <option value="all">Todo o período</option>
  </select>
</div>

    </div>

    <div className="space-y-4">
      {[...vendedores]
  .sort((a, b) => {
    const vendasA = oportunidades.filter(
  (o) =>
    o.assigned_to === a.id &&
    o.status === "won" &&
    estaNoPeriodo(o.closed_at)
).length;

const vendasB = oportunidades.filter(
  (o) =>
    o.assigned_to === b.id &&
    o.status === "won" &&
    estaNoPeriodo(o.closed_at)
).length;

    if (vendasB !== vendasA) {
      return vendasB - vendasA;
    }

    const totalA = oportunidades.filter(
      (o) => o.assigned_to === a.id
    ).length;

    const totalB = oportunidades.filter(
      (o) => o.assigned_to === b.id
    ).length;

    return totalB - totalA;
  })
  .map((vendedor, indice) => {
        const oportunidadesVendedor = oportunidades.filter(
          (o) => o.assigned_to === vendedor.id
        );

        
const emAtendimentoVendedor = oportunidadesVendedor.filter(
  (o) => o.status === "in_progress"
).length;

const vendasVendedor = oportunidadesVendedor.filter(
  (o) => o.status === "won" && estaNoPeriodo(o.closed_at)
).length;

const perdidasVendedor = oportunidadesVendedor.filter(
  (o) => o.status === "lost" && estaNoPeriodo(o.closed_at)
).length;

const totalFinalizadasVendedor =
  vendasVendedor + perdidasVendedor;

const conversaoVendedor =
  totalFinalizadasVendedor > 0
    ? Math.round(
        (vendasVendedor / totalFinalizadasVendedor) * 100
      )
    : 0;
        return (
          <div
            key={vendedor.id}
            className="rounded-lg border border-slate-200 p-4"
          >
            <div className="flex items-center gap-3">
  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-lg font-bold">
    {indice === 0 ? "🥇" : indice === 1 ? "🥈" : indice === 2 ? "🥉" : `${indice + 1}º`}
  </span>

  <div>
    <h4 className="font-semibold">{vendedor.full_name}</h4>
    <p className="text-xs text-slate-500">
      {indice === 0 ? "Líder do ranking" : `${indice + 1}º lugar`}
    </p>
  </div>
</div>

            
<div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-5">
  <div>
    <p className="text-2xl font-bold">
      {oportunidadesVendedor.length}
    </p>
    <p className="text-xs text-slate-500">
      Oportunidades
    </p>
  </div>

  <div>
    <p className="text-2xl font-bold text-blue-600">
      {emAtendimentoVendedor}
    </p>
    <p className="text-xs text-slate-500">
      Em atendimento
    </p>
  </div>

  <div>
    <p className="text-2xl font-bold text-green-600">
      {vendasVendedor}
    </p>
    <p className="text-xs text-slate-500">
      Vendas concluídas
    </p>
  </div>

  <div>
    <p className="text-2xl font-bold text-red-600">
      {perdidasVendedor}
    </p>
    <p className="text-xs text-slate-500">
      Vendas perdidas
    </p>
  </div>

  <div>
    <p className="text-2xl font-bold text-purple-600">
      {conversaoVendedor}%
    </p>
    <p className="text-xs text-slate-500">
      Conversão
    </p>
  </div>
</div>
</div>
);
})}
</div>
</section>
)}

{administrador && (
  <section className="mt-8 rounded-xl border border-slate-200 bg-white p-6">
    <div className="mb-6">
      <h3 className="font-semibold">Evolução das vendas</h3>
      <p className="mt-1 text-sm text-slate-500">
        Vendas concluídas por vendedor nos últimos seis meses.
      </p>
    </div>

    <div className="space-y-6">
      {vendedores.map((vendedor) => {
        const valores = mesesEvolucao.map((mes) =>
          contarVendasNoMes(
            vendedor.id,
            mes.ano,
            mes.mes
          )
        );

        const maiorValor = Math.max(1, ...valores);

        return (
          <div key={vendedor.id}>
            <h4 className="mb-3 text-sm font-semibold">
              {vendedor.full_name}
            </h4>

            <div className="flex h-40 items-end gap-2 border-b border-slate-200">
              {mesesEvolucao.map((mes, indice) => (
                <div
                  key={`${mes.ano}-${mes.mes}`}
                  className="flex h-full flex-1 flex-col items-center justify-end gap-2"
                >
                  <span className="text-xs font-semibold text-slate-600">
                    {valores[indice]}
                  </span>

                  <div
                    className="w-full max-w-12 rounded-t-md bg-blue-600"
                    style={{
                      height: `${(valores[indice] / maiorValor) * 100}%`,
                      minHeight: valores[indice] > 0 ? "4px" : "0px",
                    }}
                  />

                  <span className="text-xs text-slate-500">
                    {mes.nome}
                  </span>
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  </section>
)}

<footer className="mt-8 text-center text-xs text-slate-400">
  VendasCorporativa · Sistema de gestão de vendas
</footer>
</>
)}
</main>
</div>
</AuthGuard>
);
}
