
"use client";

import { Suspense, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { supabaseCentral } from "@/lib/supabase-central";

type Empresa = {
    id: string;
    name: string;
    document: string | null;
    contact_name: string;
    contact_email: string;
    phone: string | null;
    status: string;
};

function EmpresaDetalheConteudo() {
    const params = useParams<{ id: string }>();
    const router = useRouter();

    const [empresa, setEmpresa] = useState<Empresa | null>(null);
    const [nome, setNome] = useState("");
    const [documento, setDocumento] = useState("");
    const [contato, setContato] = useState("");
    const [email, setEmail] = useState("");
    const [telefone, setTelefone] = useState("");
    const [carregando, setCarregando] = useState(true);
    const [salvando, setSalvando] = useState(false);
    const [mensagem, setMensagem] = useState("");
    const [alterandoStatus, setAlterandoStatus] = useState(false);
    const [validandoAmbiente, setValidandoAmbiente] = useState(false);
    const [resultadoAmbiente, setResultadoAmbiente] = useState("");
    useEffect(() => {
        async function carregarEmpresa() {
            const { data: { session } } = await supabaseCentral.auth.getSession();

            if (!session) {
                router.replace("/plataforma/login");
                return;
            }

            const { data: admin } = await supabaseCentral.rpc("is_platform_admin");

            if (!admin) {
                router.replace("/plataforma/login");
                return;
            }

            const resposta = await fetch(`/api/central/companies/${params.id}`, {
                headers: {
                    Authorization: `Bearer ${session.access_token}`,
                },
            });

            const resultado = await resposta.json();

            if (!resposta.ok) {
                setMensagem(resultado.error || "Não foi possível carregar a empresa.");
                setCarregando(false);
                return;
            }

            const e = resultado.company as Empresa;

            setEmpresa(e);
            setNome(e.name || "");
            setDocumento(e.document || "");
            setContato(e.contact_name || "");
            setEmail(e.contact_email || "");
            setTelefone(e.phone || "");
            setCarregando(false);
        }

        carregarEmpresa();
    }, [params.id, router]);

    function formatarDocumento(valor: string) {
        const numeros = valor.replace(/\D/g, "").slice(0, 14);

        if (numeros.length <= 11) {
            return numeros
                .replace(/(\d{3})(\d)/, "$1.$2")
                .replace(/(\d{3})(\d)/, "$1.$2")
                .replace(/(\d{3})(\d{1,2})$/, "$1-$2");
        }

        return numeros
            .replace(/^(\d{2})(\d)/, "$1.$2")
            .replace(/^(\d{2})\.(\d{3})(\d)/, "$1.$2.$3")
            .replace(/\.(\d{3})(\d)/, ".$1/$2")
            .replace(/(\d{4})(\d)/, "$1-$2");
    }

    async function salvarEmpresa(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();
        setSalvando(true);
        setMensagem("");

        const { data: { session } } = await supabaseCentral.auth.getSession();

        if (!session) {
            router.replace("/plataforma/login");
            return;
        }

        const resposta = await fetch(`/api/central/companies/${params.id}`, {
            method: "PATCH",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${session.access_token}`,
            },
            body: JSON.stringify({
                name: nome,
                document: documento,
                contactName: contato,
                contactEmail: email,
                phone: telefone,
            }),
        });

        const resultado = await resposta.json();

        if (!resposta.ok) {
            setMensagem(resultado.error || "Erro ao salvar os dados.");
            setSalvando(false);
            return;
        }

        setEmpresa(resultado.company);
        setMensagem("Dados da empresa atualizados com sucesso!");
        setSalvando(false);
    }

    async function alterarStatus(novoStatus: string) {
        const confirmacao = window.confirm(
            `Tem certeza que deseja ${novoStatus === "active"
                ? "ativar"
                : novoStatus === "suspended"
                    ? "suspender"
                    : "cancelar"
            } esta empresa?`
        );

        if (!confirmacao) return;

        setAlterandoStatus(true);
        setMensagem("");

        try {
            const { data: { session } } =
                await supabaseCentral.auth.getSession();

            if (!session) {
                router.replace("/plataforma/login");
                return;
            }

            const resposta = await fetch(
                `/api/central/companies/${params.id}/status`,
                {
                    method: "PATCH",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${session.access_token}`,
                    },
                    body: JSON.stringify({ status: novoStatus }),
                }
            );

            const resultado = await resposta.json();

            if (!resposta.ok) {
                setMensagem(resultado.error || "Erro ao alterar o status.");
                return;
            }

            setEmpresa((atual) =>
                atual ? { ...atual, status: resultado.company.status } : atual
            );

            setMensagem("Status da empresa atualizado com sucesso!");
        } catch {
            setMensagem("Não foi possível alterar o status da empresa.");
        } finally {
            setAlterandoStatus(false);
        }
    }

    async function validarAmbiente() {
        setValidandoAmbiente(true);
        setResultadoAmbiente("");

        try {
            const {
                data: { session },
            } = await supabaseCentral.auth.getSession();

            if (!session) {
                router.replace("/plataforma/login");
                return;
            }

            const resposta = await fetch(
                "/api/central/supabase/provision",
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${session.access_token}`,
                    },
                    body: JSON.stringify({
                        companyId: params.id,
                    }),
                }
            );

            const resultado = await resposta.json();

            if (!resposta.ok) {
                throw new Error(
                    resultado.error || "Não foi possível validar a empresa."
                );
            }

            setResultadoAmbiente(
                `Empresa validada: ${resultado.company.name}. Região preparada: ${resultado.region}.`
            );
        } catch (error) {
            setResultadoAmbiente(
                error instanceof Error
                    ? error.message
                    : "Erro inesperado ao validar o ambiente."
            );
        } finally {
            setValidandoAmbiente(false);
        }
    }

    if (carregando) {
        return <main className="p-8">Carregando empresa...</main>;
    }

    if (!empresa) {
        return (
            <main className="p-8">
                <p>{mensagem || "Empresa não encontrada."}</p>
                <Link href="/plataforma/empresas">Voltar para empresas</Link>
            </main>
        );
    }

    return (
        <main className="min-h-screen bg-gray-50 p-6">
            <div className="mx-auto max-w-3xl">
                <Link
                    href="/plataforma/empresas"
                    className="text-sm text-blue-600 hover:underline"
                >
                    ← Voltar para empresas
                </Link>

                <div className="mt-6 rounded-xl border bg-white p-6 shadow-sm">
                    <div className="mb-6">
                        <h1 className="text-2xl font-bold text-gray-900">
                            Dados da empresa
                        </h1>
                        <p className="mt-1 text-sm text-gray-500">
                            Consulte e edite os dados cadastrais.
                        </p>
                        <p className="mt-3 text-sm text-gray-600">
                            Status: <strong>{empresa.status}</strong>
                        </p>

                        <div className="mt-4 flex flex-wrap gap-3">
                            {empresa.status !== "active" &&
                                empresa.status !== "cancelled" && (
                                    <button
                                        type="button"
                                        onClick={() => alterarStatus("active")}
                                        disabled={alterandoStatus}
                                        className="rounded-lg bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700 disabled:opacity-50"
                                    >
                                        Ativar empresa
                                    </button>
                                )}

                            {empresa.status === "active" && (
                                <button
                                    type="button"
                                    onClick={() => alterarStatus("suspended")}
                                    disabled={alterandoStatus}
                                    className="rounded-lg bg-yellow-600 px-4 py-2 text-sm font-medium text-white hover:bg-yellow-700 disabled:opacity-50"
                                >
                                    Suspender empresa
                                </button>
                            )}

                            {empresa.status !== "cancelled" && (
                                <button
                                    type="button"
                                    onClick={() => alterarStatus("cancelled")}
                                    disabled={alterandoStatus}
                                    className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
                                >
                                    Cancelar empresa
                                </button>
                            )}
                        </div>

                    </div>
                    <div className="mt-5 rounded-lg border border-gray-200 p-4">
                        <h2 className="font-semibold text-gray-900">
                            Ambiente Supabase
                        </h2>

                        <p className="mt-1 text-sm text-gray-500">
                            Valide se esta empresa está apta para receber seu ambiente exclusivo.
                        </p>

                        <button
                            type="button"
                            onClick={validarAmbiente}
                            disabled={
                                validandoAmbiente ||
                                empresa.status === "suspended" ||
                                empresa.status === "cancelled"
                            }
                            className="mt-3 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                        >
                            {validandoAmbiente ? "Validando..." : "Validar provisionamento"}
                        </button>

                        {resultadoAmbiente && (
                            <p className="mt-3 text-sm text-gray-700">
                                {resultadoAmbiente}
                            </p>
                        )}
                    </div>
                    <form onSubmit={salvarEmpresa} className="space-y-4">
                        <div>
                            <label className="mb-1 block text-sm font-medium">Nome da empresa</label>
                            <input
                                required
                                value={nome}
                                onChange={(e) => setNome(e.target.value)}
                                className="w-full rounded-lg border p-3"
                            />
                        </div>

                        <div>
                            <label className="mb-1 block text-sm font-medium">CPF ou CNPJ</label>
                            <input
                                value={documento}
                                maxLength={18}
                                onChange={(e) => setDocumento(formatarDocumento(e.target.value))}
                                className="w-full rounded-lg border p-3"
                            />
                        </div>

                        <div>
                            <label className="mb-1 block text-sm font-medium">Nome do responsável</label>
                            <input
                                required
                                value={contato}
                                onChange={(e) => setContato(e.target.value)}
                                className="w-full rounded-lg border p-3"
                            />
                        </div>

                        <div>
                            <label className="mb-1 block text-sm font-medium">E-mail</label>
                            <input
                                required
                                type="email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                className="w-full rounded-lg border p-3"
                            />
                        </div>

                        <div>
                            <label className="mb-1 block text-sm font-medium">Telefone</label>
                            <input
                                value={telefone}
                                onChange={(e) => setTelefone(e.target.value)}
                                className="w-full rounded-lg border p-3"
                            />
                        </div>

                        {mensagem && (
                            <p className="text-sm text-gray-700">{mensagem}</p>
                        )}

                        <button
                            type="submit"
                            disabled={salvando}
                            className="rounded-lg bg-blue-600 px-5 py-3 font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                        >
                            {salvando ? "Salvando..." : "Salvar alterações"}
                        </button>
                    </form>
                </div>
            </div>
        </main>
    );
}
export default function EmpresaDetalhePage() {
    return (
        <Suspense fallback={<main className="p-8">Carregando...</main>}>
            <EmpresaDetalheConteudo />
        </Suspense>
    );
}