
"use client";

import { useState } from "react";

const menu = [
  { nome: "Visão geral", icone: "⌂" },
  { nome: "Mural de oportunidades", icone: "▦" },
  { nome: "Atendimentos", icone: "☏" },
  { nome: "Clientes", icone: "♙" },
  { nome: "Funcionários", icone: "♧" },
  { nome: "Relatórios", icone: "▤" },
  { nome: "Configurações", icone: "⚙" },
];

export default function Home() {
  const [pagina, setPagina] = useState("Visão geral");

  return (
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
          {menu.map((item) => (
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
            Ambiente administrativo
          </p>
        </div>
      </aside>

      <main className="min-w-0 flex-1 p-5 md:p-8">
        <header className="mb-8 flex items-center justify-between">
          <div>
            <p className="text-sm text-slate-500">Painel administrativo</p>
            <h2 className="mt-1 text-2xl font-bold">{pagina}</h2>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-sm font-semibold">Administrador</p>
              <p className="text-xs text-slate-500">Acesso completo</p>
            </div>
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-blue-100 font-bold text-blue-700">
              A
            </div>
          </div>
        </header>

        <div className="mb-6">
          <h3 className="text-lg font-semibold">Resumo das vendas</h3>
          <p className="text-sm text-slate-500">
            Acompanhe os indicadores da sua equipe.
          </p>
        </div>

        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[
            { titulo: "Oportunidades", valor: "0", detalhe: "Novas oportunidades" },
            { titulo: "Em atendimento", valor: "0", detalhe: "Vendedores ativos" },
            { titulo: "Vendas concluídas", valor: "0", detalhe: "Neste período" },
            { titulo: "Conversão", valor: "0%", detalhe: "Taxa de conversão" },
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

            <div className="flex min-h-48 flex-col items-center justify-center text-center">
              <div className="mb-3 text-4xl">▦</div>
              <p className="font-medium">Nenhuma oportunidade ainda</p>
              <p className="mt-1 text-sm text-slate-400">
                Quando chegarem novos contatos, eles aparecerão aqui.
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <h3 className="font-semibold">Equipe de vendas</h3>
            <p className="mt-1 text-sm text-slate-500">
              Resumo da equipe
            </p>

            <div className="mt-8 text-center">
              <p className="text-4xl font-bold">0</p>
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

        <footer className="mt-8 text-center text-xs text-slate-400">
          VendasCorporativa · Sistema de gestão de vendas
        </footer>
      </main>
    </div>
  );
}
