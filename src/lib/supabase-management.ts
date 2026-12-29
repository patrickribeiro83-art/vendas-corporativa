
import "server-only";
import { randomBytes } from "crypto";

const SUPABASE_MANAGEMENT_URL = "https://api.supabase.com/v1";
export function gerarSenhaBancoSupabase() {
  return randomBytes(32).toString("base64url");
}
export async function verificarConfiguracaoSupabase() {
  const token = process.env.SUPABASE_ACCESS_TOKEN;
  const organizationSlug = process.env.SUPABASE_ORGANIZATION_SLUG;

  if (!token) {
    throw new Error("SUPABASE_ACCESS_TOKEN não configurado.");
  }

  if (!organizationSlug) {
    throw new Error("SUPABASE_ORGANIZATION_SLUG não configurado.");
  }

  return {
    configurado: true,
    organizationSlug,
  };
}

export async function listarProjetosOrganizacaoSupabase() {
  const { organizationSlug } = await verificarConfiguracaoSupabase();

  const response = await fetch(
    `${SUPABASE_MANAGEMENT_URL}/organizations/${organizationSlug}/projects`,
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${process.env.SUPABASE_ACCESS_TOKEN}`,
        "Content-Type": "application/json",
      },
      cache: "no-store",
    }
  );

  if (!response.ok) {
    throw new Error(
      `Erro ao consultar projetos Supabase: ${response.status}`
    );
  }

  return response.json();
}
export async function obterStatusProjetoSupabase(
  projectRef: string
) {
  if (!/^[a-z0-9]{20}$/.test(projectRef)) {
    throw new Error("Identificador do projeto inválido.");
  }

  const resposta = await listarProjetosOrganizacaoSupabase();

  const projetos = Array.isArray(resposta)
    ? resposta
    : resposta?.projects;

  if (!Array.isArray(projetos)) {
    throw new Error(
      "Formato inesperado ao consultar projetos Supabase."
    );
  }

  const projeto = projetos.find(
    (item: { ref?: string }) => item.ref === projectRef
  );

  if (!projeto) {
    throw new Error("Projeto não encontrado na organização.");
  }

  return {
    projectRef,
    status: projeto.status,
    pronto: projeto.status === "ACTIVE_HEALTHY",
  };
}
export async function verificarLimiteProjetosSupabase() {
  const resposta = await listarProjetosOrganizacaoSupabase();

  const projetos = Array.isArray(resposta)
    ? resposta
    : resposta?.projects;

  if (!Array.isArray(projetos)) {
    throw new Error(
      "Formato inesperado ao consultar projetos Supabase."
    );
  }

  const limite = Number(
    process.env.SUPABASE_MAX_PROJECTS || 2
  );

  const quantidade = projetos.length;

  return {
    quantidade,
    limite,
    disponivel: quantidade < limite,
  };
}
export async function criarProjetoSupabase(
  nomeProjeto: string,
  regiao: string,
  senhaBanco: string
) {
  const { organizationSlug } = await verificarConfiguracaoSupabase();

  const response = await fetch(
    `${SUPABASE_MANAGEMENT_URL}/projects`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.SUPABASE_ACCESS_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
  organization_slug: organizationSlug,
  name: nomeProjeto,
  db_pass: senhaBanco,
  region_selection: {
    type: "specific",
    code: regiao,
  },
}),
      cache: "no-store",
    }
  );

  if (!response.ok) {
    const erro = await response.text();

    throw new Error(
      `Erro ao criar projeto Supabase: ${response.status} - ${erro}`
    );
  }

  return response.json();
}

export async function obterChavesApiProjetoSupabase(
  projectRef: string
) {
  await verificarConfiguracaoSupabase();

  const response = await fetch(
    `${SUPABASE_MANAGEMENT_URL}/projects/${projectRef}/api-keys?reveal=true`,
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${process.env.SUPABASE_ACCESS_TOKEN}`,
        "Content-Type": "application/json",
      },
      cache: "no-store",
    }
  );

  if (!response.ok) {
    throw new Error(
      `Erro ao consultar chaves do projeto Supabase: ${response.status}`
    );
  }

  return response.json();
}
export async function obterCredenciaisProjetoSupabase(
  projectRef: string
) {
  const resposta = await obterChavesApiProjetoSupabase(projectRef);

  if (!Array.isArray(resposta)) {
    throw new Error("Formato inesperado das chaves Supabase.");
  }

  let publishableKey: string | null = null;
  let secretKey: string | null = null;

  for (const item of resposta) {
    const chave = item as {
      type?: string;
      name?: string;
      api_key?: string;
    };

    const tipo = chave.type ?? chave.name;

    if (
      tipo === "publishable" &&
      typeof chave.api_key === "string"
    ) {
      publishableKey = chave.api_key;
    }

    if (
      tipo === "secret" &&
      typeof chave.api_key === "string"
    ) {
      secretKey = chave.api_key;
    }
  }

  if (!publishableKey || !secretKey) {
    throw new Error(
      "Não foi possível localizar as chaves publishable e secret do projeto."
    );
  }

  return {
    publishableKey,
    secretKey,
  };
}
