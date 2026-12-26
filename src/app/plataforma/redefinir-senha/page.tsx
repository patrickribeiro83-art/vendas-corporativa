"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseCentral } from "@/lib/supabase-central";

export default function RedefinirSenhaPage() {
  const router = useRouter();

  const [senha, setSenha] = useState("");
  const [confirmarSenha, setConfirmarSenha] = useState("");
  const [loading, setLoading] = useState(false);
  const [mensagem, setMensagem] = useState("");

  async function salvarNovaSenha(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMensagem("");

    if (senha.length < 8) {
      setMensagem("A senha deve ter pelo menos 8 caracteres.");
      return;
    }

    if (senha !== confirmarSenha) {
      setMensagem("As senhas não são iguais.");
      return;
    }

    setLoading(true);

    const { data, error } = await supabaseCentral.auth.getSession();

    if (error || !data.session) {
      setMensagem("Link inválido ou expirado. Solicite outro e-mail.");
      setLoading(false);
      return;
    }

    const { error: updateError } =
      await supabaseCentral.auth.updateUser({
        password: senha,
      });

    if (updateError) {
      setMensagem("Não foi possível atualizar a senha.");
      setLoading(false);
      return;
    }

    await supabaseCentral.auth.signOut();

    setMensagem("Senha atualizada com sucesso! Redirecionando...");

    setTimeout(() => {
      router.replace("/plataforma/login");
    }, 2000);
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-950 px-4 py-10">
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-8 shadow-2xl">
        <h1 className="mb-2 text-2xl font-bold text-white">
          Redefinir senha
        </h1>

        <p className="mb-6 text-sm text-slate-400">
          Cadastre uma nova senha para acessar a administração da plataforma.
        </p>

        <form onSubmit={salvarNovaSenha} className="space-y-5">
          <div>
            <label className="mb-2 block text-sm text-slate-300">
              Nova senha
            </label>

            <input
              type="password"
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              required
              minLength={8}
              className="w-full rounded-lg border border-slate-700 bg-slate-800 px-4 py-3 text-white"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm text-slate-300">
              Confirmar nova senha
            </label>

            <input
              type="password"
              value={confirmarSenha}
              onChange={(e) => setConfirmarSenha(e.target.value)}
              required
              minLength={8}
              className="w-full rounded-lg border border-slate-700 bg-slate-800 px-4 py-3 text-white"
            />
          </div>

          {mensagem && (
            <p className="text-sm text-slate-300">
              {mensagem}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-blue-600 px-4 py-3 font-semibold text-white hover:bg-blue-500 disabled:opacity-50"
          >
            {loading ? "Salvando..." : "Salvar nova senha"}
          </button>
        </form>
      </div>
    </main>
  );
}