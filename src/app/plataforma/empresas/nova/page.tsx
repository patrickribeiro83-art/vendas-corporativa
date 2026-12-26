
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabaseCentral } from "@/lib/supabase-central";

export default function EmpresasPage() {
  const router = useRouter();

  const [name, setName] = useState("");
  const [contactName, setContactName] = useState("");
  const [document, setDocument] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [phone, setPhone] = useState("");

  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
  async function checkAccess() {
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

    setChecking(false);
  }

  checkAccess();
}, [router]);
  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    setLoading(true);
    setError("");
    setSuccess("");

    try {
      const { data } = await supabaseCentral.auth.getSession();

      if (!data.session) {
        router.replace("/plataforma/login");
        return;
      }

      const response = await fetch("/api/central/companies", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${data.session.access_token}`,
        },
        body: JSON.stringify({
  name,
  document: document.replace(/\D/g, ""),
  contact_name: contactName,
  contact_email: contactEmail,
  phone,
}),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Erro ao cadastrar empresa.");
      }

      setSuccess(`Empresa "${result.company.name}" cadastrada com sucesso!`);

      setName("");
      setDocument("");
      setContactName("");
      setContactEmail("");
      setPhone("");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Não foi possível cadastrar a empresa."
      );
    } finally {
      setLoading(false);
    }
  }

  if (checking) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-950 text-white">
        Verificando acesso...
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-950 p-6 text-white">
      <div className="mx-auto max-w-2xl">
        <Link
          href="/plataforma"
          className="text-sm text-blue-400 hover:text-blue-300"
        >
          ← Voltar ao painel
        </Link>

        <h1 className="mt-6 text-2xl font-bold">
          Cadastrar empresa
        </h1>

        <p className="mt-2 text-slate-400">
          Cadastre uma nova empresa na plataforma VendasCorporativa.
        </p>

        <form
          onSubmit={handleSubmit}
          className="mt-8 space-y-5 rounded-xl border border-slate-800 bg-slate-900 p-6"
        >
          <div>
            <label className="mb-2 block text-sm text-slate-300">
              Nome da empresa
            </label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-4 py-3 text-white outline-none focus:border-blue-500"
              placeholder="Ex.: Empresa ABC"
            />
          </div>
<div>
  <label className="mb-2 block text-sm text-slate-300">
    CPF/CNPJ
  </label>
  <input
    required
    value={document}
    onChange={(e) => {
  const numeros = e.target.value.replace(/\D/g, "").slice(0, 14);

  if (numeros.length <= 11) {
    setDocument(
      numeros
        .replace(/(\d{3})(\d)/, "$1.$2")
        .replace(/(\d{3})(\d)/, "$1.$2")
        .replace(/(\d{3})(\d{1,2})$/, "$1-$2")
    );
  } else {
    setDocument(
      numeros
        .replace(/^(\d{2})(\d)/, "$1.$2")
        .replace(/^(\d{2})\.(\d{3})(\d)/, "$1.$2.$3")
        .replace(/\.(\d{3})(\d)/, ".$1/$2")
        .replace(/(\d{4})(\d)/, "$1-$2")
    );
  }
}}
    maxLength={18}
    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-4 py-3 text-white outline-none focus:border-blue-500"
    placeholder="Digite CPF ou CNPJ"
  />
</div>
          <div>
            <label className="mb-2 block text-sm text-slate-300">
              Nome do responsável
            </label>
            <input
              required
              value={contactName}
              onChange={(e) => setContactName(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-4 py-3 text-white outline-none focus:border-blue-500"
              placeholder="Nome completo"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm text-slate-300">
              E-mail de contato
            </label>
            <input
              required
              type="email"
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-4 py-3 text-white outline-none focus:border-blue-500"
              placeholder="contato@empresa.com"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm text-slate-300">
              Telefone
            </label>
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-4 py-3 text-white outline-none focus:border-blue-500"
              placeholder="(00) 00000-0000"
            />
          </div>

          {error && (
            <p className="rounded-lg bg-red-950 p-3 text-sm text-red-300">
              {error}
            </p>
          )}

          {success && (
            <p className="rounded-lg bg-green-950 p-3 text-sm text-green-300">
              {success}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-blue-600 px-4 py-3 font-semibold text-white transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading ? "Cadastrando..." : "Cadastrar empresa"}
          </button>
        </form>
      </div>
    </main>
  );
}
