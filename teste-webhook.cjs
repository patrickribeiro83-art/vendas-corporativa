const crypto = require("crypto");

const segredo = "Chave_Temporaria_Teste_Local_2026_ABC123";

const mensagem = {
  object: "whatsapp_business_account",
  entry: [
    {
      changes: [
        {
          value: {
            contacts: [
              {
                wa_id: "5538997776666",
                profile: {
                 name: "Quinto Cliente Teste"
                }
              }
            ],
            messages: [
              {
                from: "5538997776666",
                id: "wamid.TESTE_VENDASCORPORATIVA016",
                timestamp: "1797770000",
                type: "text",
                text: {
                  body: "NOVA MENSAGEM 3."
                }
              }
            ]
          }
        }
      ]
    }
  ]
};

const corpo = JSON.stringify(mensagem);

const assinatura =
  "sha256=" +
  crypto
    .createHmac("sha256", segredo)
    .update(corpo)
    .digest("hex");

fetch("https://vendas-corporativa.vercel.app/api/whatsapp/webhook", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "x-hub-signature-256": assinatura
  },
  body: corpo
})
  .then(async resposta => {
    console.log("Status:", resposta.status);
    console.log("Resposta:", await resposta.text());
  })
  .catch(console.error);