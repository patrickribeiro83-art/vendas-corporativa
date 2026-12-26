import "server-only";

import {
  createCipheriv,
  createDecipheriv,
  randomBytes,
} from "crypto";

function obterChaveCriptografia(): Buffer {
  const chave = process.env.CENTRAL_ENCRYPTION_KEY;

  if (!chave) {
    throw new Error("CENTRAL_ENCRYPTION_KEY não configurada.");
  }

  const chaveBuffer = Buffer.from(chave, "hex");

  if (chaveBuffer.length !== 32) {
    throw new Error("A chave de criptografia deve ter 32 bytes.");
  }

  return chaveBuffer;
}

export function criptografar(texto: string): string {
  const chave = obterChaveCriptografia();
  const iv = randomBytes(12);

  const cipher = createCipheriv("aes-256-gcm", chave, iv);

  const criptografado = Buffer.concat([
    cipher.update(texto, "utf8"),
    cipher.final(),
  ]);

  const tag = cipher.getAuthTag();

  return [
    iv.toString("hex"),
    tag.toString("hex"),
    criptografado.toString("hex"),
  ].join(":");
}

export function descriptografar(textoCriptografado: string): string {
  const partes = textoCriptografado.split(":");

  if (partes.length !== 3) {
    throw new Error("Formato de credencial criptografada inválido.");
  }

  const [ivHex, tagHex, dadosHex] = partes;

  const chave = obterChaveCriptografia();

  const decipher = createDecipheriv(
    "aes-256-gcm",
    chave,
    Buffer.from(ivHex, "hex")
  );

  decipher.setAuthTag(Buffer.from(tagHex, "hex"));

  const descriptografado = Buffer.concat([
    decipher.update(Buffer.from(dadosHex, "hex")),
    decipher.final(),
  ]);

  return descriptografado.toString("utf8");
}