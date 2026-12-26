
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabaseCentral } from "@/lib/supabase-central";

type Company = {
  id: string;
  name: string;
  document: string | null;
  contact_name: string;
  contact_email: string;
  phone: string | null;
  status: string;
  created_at: string;
};

export default function EmpresasPage() {
  const router = useRouter();

  const [companies, setCompanies] = useState<Company[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadCompanies() {
      const { data } = await supabaseCentral.auth.getSession();

      if (!data.session) {
        router.replace("/plataforma/login");
        return;
      }

      const { data: isAdmin, error: adminError } =
        await supabaseCentral.rpc("is_platform_admin");

      if (adminError || !isAdmin) {
        await supabaseCentral.auth.signOut();
        router.replace("/plataforma/login");
        return;
      }

      const response = await fetch("/api/central/companies", {
        headers: {
          Authorization: `Bearer ${data.session.access_token}`,
        },
      });

      const result = await response.json();

      if (!response.ok) {
        setError(result.error || "Erro ao carregar empresas.");
      } else {
        setCompanies(result.companies || []);
      }

      setLoading(false);
    }

    loadCompanies();
  }, [router]);

  const filteredCompanies = companies.filter((company) => {
    const term = search.toLowerCase();

    return (
      company.name.toLowerCase().includes(term) ||
      (company.document || "").includes(search.replace(/\D/g, "")) ||
      company.contact_name.toLowerCase().includes(term) ||
      company.contact_email.toLowerCase().includes(term)
    );
  });

  function formatDocument(document: string | null) {
    if (!document) return "-";

    if (document.length === 11) {
      return document.replace(
        /^(\d{3})(\d{3})(\d{3})(\d{2})$/,
        "$1.$2.$3-$4"
      );
    }

    if (document.length === 14) {
      return document.replace(
        /^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/,
        "$1.$2.$3/$4-$5"
      );
    }

    return document;
  }

  function statusLabel(status: string) {
    const labels: Record<string, string> = {
      pending: "Pendente",
      active: "Ativa",
      suspended: "Suspensa",
      cancelled: "Cancelada",
    };

    return labels[status] || status;
  }

  return (
    <main className="min-h-screen bg-slate-950 p-6 text-white">
      <div className="mx-auto max-w-7xl">
        <Link
          href="/plataforma"
          className="text-sm text-blue-400 hover:text-blue-300"
        >
          ← Voltar ao painel
        </Link>

        <div className="mt-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold">Empresas</h1>
            <p className="mt-2 text-slate-400">
              Gerenciamento das empresas cadastradas na plataforma.
            </p>
          </div>

          <Link
            href="/plataforma/empresas/nova"
            className="rounded-lg bg-blue-600 px-5 py-3 text-center font-semibold hover:bg-blue-500"
          >
            + Nova empresa
          </Link>
        </div>

        <div className="mt-8 rounded-xl border border-slate-800 bg-slate-900 p-5">
          <div className="mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-lg font-semibold">
                Empresas cadastradas
              </h2>
              <p className="text-sm text-slate-400">
                Total: {companies.length} empresa(s)
              </p>
            </div>

            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Pesquisar empresa ou CPF/CNPJ..."
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-4 py-3 text-white outline-none focus:border-blue-500 sm:max-w-sm"
            />
          </div>

          {loading ? (
            <p className="py-8 text-center text-slate-400">
              Carregando empresas...
            </p>
          ) : error ? (
            <p className="py-8 text-center text-red-400">
              {error}
            </p>
          ) : filteredCompanies.length === 0 ? (
            <p className="py-8 text-center text-slate-400">
              Nenhuma empresa encontrada.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400">
                    <th className="px-4 py-3">Empresa</th>
                    <th className="px-4 py-3">CPF/CNPJ</th>
                    <th className="px-4 py-3">Responsável</th>
                    <th className="px-4 py-3">E-mail</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Ações</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredCompanies.map((company) => (
                    <tr
                      key={company.id}
                      className="border-b border-slate-800 last:border-0 hover:bg-slate-800/50"
                    >
                      <td className="px-4 py-4 font-medium">
                        {company.name}
                      </td>
                      <td className="px-4 py-4 text-slate-300">
                        {formatDocument(company.document)}
                      </td>
                      <td className="px-4 py-4 text-slate-300">
                        {company.contact_name}
                      </td>
                      <td className="px-4 py-4 text-slate-300">
                        {company.contact_email}
                      </td>
                      <td className="px-4 py-4">
                        <span className="rounded-full bg-slate-800 px-3 py-1 text-xs text-slate-300">
                          {statusLabel(company.status)}
                        </span>
                      </td>
                      <td className="px-4 py-4">
                    <Link
                       href={`/plataforma/empresas/${company.id}`}
                     className="font-medium text-blue-400 hover:text-blue-300"
                    >
                    Visualizar / Editar
                </Link>
                </td>
                                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
