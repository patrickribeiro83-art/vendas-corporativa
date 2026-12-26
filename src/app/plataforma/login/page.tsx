
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseCentral } from "@/lib/supabase-central";

export default function PlataformaLoginPage() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleLogin(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    setLoading(true);
    setError("");

    const { data, error: loginError } =
      await supabaseCentral.auth.signInWithPassword({
        email,
        password,
      });

    if (loginError || !data.user) {
      setError("E-mail ou senha inválidos.");
      setLoading(false);
      return;
    }

    const { data: isAdmin, error: adminError } =
      await supabaseCentral.rpc("is_platform_admin");

    if (adminError || !isAdmin) {
      await supabaseCentral.auth.signOut();
      setError("Você não tem permissão de administrador da plataforma.");
      setLoading(false);
      return;
    }

    setLoading(false);
    setPassword("");
    router.replace("/plataforma");
    router.refresh();
  }
  async function handleRecuperarSenha() {
    if (!email) {
      setError("Digite seu e-mail primeiro.");
      return;
    }

    setLoading(true);
    setError("");

    const { error: recoveryError } =
      await supabaseCentral.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/plataforma/redefinir-senha`,
      });

    if (recoveryError) {
      setError("Não foi possível enviar o e-mail de recuperação.");
    } else {
      setError("Se o e-mail estiver cadastrado, você receberá um link de recuperação.");
    }

    setLoading(false);
  }
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-950 px-4 py-10">
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-8 shadow-2xl">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-600 text-2xl font-bold text-white">
            V
          </div>

          <h1 className="text-2xl font-bold text-white">
            VendasCorporativa
          </h1>

          <p className="mt-2 text-sm text-slate-400">
            Administração da plataforma
          </p>
        </div>

        <form onSubmit={handleLogin} className="space-y-5">
          <div>
            <label className="mb-2 block text-sm font-medium text-slate-300">
              E-mail
            </label>

            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Seu e-mail administrativo"
              required
              autoComplete="username"
              className="w-full rounded-lg border border-slate-700 bg-slate-800 px-4 py-3 text-white outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium text-slate-300">
              Senha
            </label>

            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Sua senha"
              required
              autoComplete="current-password"
              className="w-full rounded-lg border border-slate-700 bg-slate-800 px-4 py-3 text-white outline-none focus:border-blue-500"
            />
          </div>
          <div className="text-right">
            <button
              type="button"
              onClick={handleRecuperarSenha}
              disabled={loading}
              className="text-sm text-blue-400 hover:text-blue-300"
            >
              Esqueci minha senha
            </button>
          </div>
          {error && (
            <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-400">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-blue-600 px-4 py-3 font-semibold text-white transition hover:bg-blue-500 disabled:opacity-60"
          >
            {loading ? "Entrando..." : "Entrar na plataforma"}
          </button>
        </form>

        <p className="mt-8 text-center text-xs text-slate-500">
          Acesso exclusivo ao administrador da plataforma.
        </p>
      </div>
    </main>
  );
}
