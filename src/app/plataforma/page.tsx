
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { supabaseCentral } from "@/lib/supabase-central";

export default function PlataformaPage() {
    const router = useRouter();
    const [authorized, setAuthorized] = useState(false);
    const [loading, setLoading] = useState(true);
    const [consultandoProjetos, setConsultandoProjetos] = useState(false);
    const [projetos, setProjetos] = useState<
        { ref: string; name: string; region: string; status: string }[]
    >([]);
    const [erroProjetos, setErroProjetos] = useState("");
    const [sucessoProjetos, setSucessoProjetos] = useState(false);

    useEffect(() => {
        let mounted = true;

        async function verifyAccess() {
            const {
                data: { session },
            } = await supabaseCentral.auth.getSession();

            if (!session) {
                router.replace("/plataforma/login");
                return;
            }

            const { data: isAdmin, error } =
                await supabaseCentral.rpc("is_platform_admin");

            if (error || !isAdmin) {
                await supabaseCentral.auth.signOut();
                router.replace("/plataforma/login");
                return;
            }

            if (mounted) {
                setAuthorized(true);
                setLoading(false);
            }
        }

        verifyAccess();

        return () => {
            mounted = false;
        };
    }, [router]);

    async function handleLogout() {
        await supabaseCentral.auth.signOut();
        router.replace("/plataforma/login");
    }
    async function consultarProjetos() {
    setConsultandoProjetos(true);
    setErroProjetos("");
    setSucessoProjetos(false);

    try {
        const {
            data: { session },
        } = await supabaseCentral.auth.getSession();

        if (!session) {
            router.replace("/plataforma/login");
            return;
        }

        const response = await fetch(
            "/api/central/supabase/projects",
            {
                method: "GET",
                headers: {
                    Authorization: `Bearer ${session.access_token}`,
                },
                cache: "no-store",
            }
        );

        const resultado = await response.json();
        console.log("Resposta da API Supabase:", resultado);
        if (!response.ok) {
            throw new Error(
                resultado.error || "Falha ao consultar projetos."
            );
        }

        setProjetos(resultado.projects?.projects || []);
        setErroProjetos("");
        setSucessoProjetos(true);

    } catch (error) {
        setErroProjetos(
            error instanceof Error
                ? error.message
                : "Erro inesperado."
        );
    } finally {
        setConsultandoProjetos(false);
    }
}
    if (loading) {
        return (
            <main className="flex min-h-screen items-center justify-center bg-slate-950 text-white">
                Verificando acesso...
            </main>
        );
    }

    if (!authorized) return null;

    return (
        <main className="min-h-screen bg-slate-950 p-6 text-white">
            <div className="mx-auto max-w-6xl">
                <header className="mb-10 flex items-center justify-between">
                    <div>
                        <h1 className="text-3xl font-bold">
                            VendasCorporativa
                        </h1>
                        <p className="mt-2 text-slate-400">
                            Painel administrativo da plataforma
                        </p>
                    </div>

                    <button
                        onClick={handleLogout}
                        className="rounded-lg border border-slate-700 px-4 py-2 hover:bg-slate-800"
                    >
                        Sair
                    </button>
                </header>

                <section>
                    <h2 className="mb-5 text-xl font-semibold">
                        Administração
                    </h2>
                    <div className="mb-6 rounded-xl border border-slate-800 bg-slate-900 p-6">
                        <h3 className="font-semibold">Ambientes Supabase</h3>

                        <p className="mt-2 text-sm text-slate-400">
                            Verifique a conexão com a organização e consulte os projetos existentes.
                        </p>

                        <button
                            onClick={consultarProjetos}
                            disabled={consultandoProjetos}
                            className="mt-4 rounded-lg bg-blue-600 px-4 py-2 font-medium hover:bg-blue-500 disabled:opacity-50"
                        >
                            {consultandoProjetos ? "Consultando..." : "Testar conexão Supabase"}
                        </button>

                        {erroProjetos && (
                            <p className="mt-4 text-sm text-red-400">{erroProjetos}</p>
                        )}

                        {sucessoProjetos && (
                            <p className="mt-4 text-sm text-green-400">
                                Conexão realizada! Projetos encontrados: {projetos.length}
                            </p>
                        )}
                        {sucessoProjetos && projetos.length > 0 && (
                            <div className="mt-5 space-y-3">
                                {projetos.map((projeto) => (
                                    <div
                                        key={projeto.ref}
                                        className="rounded-lg border border-slate-700 bg-slate-800 p-4"
                                    >
                                        <p className="font-semibold text-white">{projeto.name}</p>

                                        <p className="mt-1 text-sm text-slate-400">
                                            Região: {projeto.region}
                                        </p>

                                        <p className="mt-1 text-sm text-slate-400">
                                            Status: {projeto.status}
                                        </p>

                                        <p className="mt-1 text-xs text-slate-500">
                                            ID: {projeto.ref}
                                        </p>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                    <div className="grid gap-5 md:grid-cols-3">
                        <Link
                            href="/plataforma/empresas"
                            className="block rounded-xl border border-slate-800 bg-slate-900 p-6 transition hover:border-blue-500 hover:bg-slate-800"
                        >
                            <h3 className="font-semibold">Empresas</h3>
                            <p className="mt-2 text-sm text-slate-400">
                                Cadastro e gerenciamento de empresas.
                            </p>
                        </Link>

                        <div className="rounded-xl border border-slate-800 bg-slate-900 p-6">
                            <h3 className="font-semibold">Planos</h3>
                            <p className="mt-2 text-sm text-slate-400">
                                Gerenciamento dos planos comerciais.
                            </p>
                        </div>

                        <div className="rounded-xl border border-slate-800 bg-slate-900 p-6">
                            <h3 className="font-semibold">Assinaturas</h3>
                            <p className="mt-2 text-sm text-slate-400">
                                Controle de assinaturas e pagamentos.
                            </p>
                        </div>
                    </div>
                </section>
            </div>
        </main>
    );
}
