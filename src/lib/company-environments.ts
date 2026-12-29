
import "server-only";

import { supabaseCentralAdmin } from "@/lib/supabase-central-admin";
import { criptografar } from "@/lib/crypto";

type DadosAmbienteEmpresa = {
  companyId: string;
  projectRef: string;
  region: string;
  publishableKey: string;
  secretKey: string;
};

export async function salvarAmbienteEmpresa(
  dados: DadosAmbienteEmpresa
) {
  const {
    companyId,
    projectRef,
    region,
    publishableKey,
    secretKey,
  } = dados;

  if (!companyId || !projectRef || !region) {
    throw new Error("Dados do ambiente incompletos.");
  }

  if (!publishableKey || !secretKey) {
    throw new Error("Credenciais Supabase incompletas.");
  }

  if (!/^[a-z0-9]{20}$/.test(projectRef)) {
    throw new Error("Identificador do projeto inválido.");
  }

  const secretCriptografada = criptografar(secretKey);

  const { data, error } = await supabaseCentralAdmin
    .from("company_environments")
    .insert({
      company_id: companyId,
      supabase_url: `https://${projectRef}.supabase.co`,
      supabase_publishable_key: publishableKey,
      supabase_secret_key_encrypted: secretCriptografada,
      supabase_project_ref: projectRef,
      supabase_region: region,
      status: "provisioning",
    })
    .select(
      "id, company_id, supabase_project_ref, supabase_region, status"
    )
    .single();

  if (error) {
    throw new Error(
      `Não foi possível salvar o ambiente da empresa: ${error.message}`
    );
  }

  return data;
}
