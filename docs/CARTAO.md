# Vaultro Card — camada auditável

O cartão é uma **credencial de pagamento vinculada a uma EOA já existente** na Vaultro. Ele não cria nem move saldo: autoriza intents a partir da mesma conta.

## O que está aberto aqui

Em `packages/crypto/src/keycard/` publicamos apenas as **primitivas** de leitura e verificação:

- `apdu.ts` — comandos ISO7816;
- `tlv.ts` — parsing BER-TLV;
- `aes-ccm.ts` — AES-CCM e comparação em tempo constante;
- `certificate.ts` — validação do certificado do chip contra as âncoras públicas da Keycard;
- `application-info.ts` — leitura de capacidades do applet.

Elas são código genérico/protocolo, em grande parte adaptado de SDKs de código aberto. Servem para auditoria e para entender como a Vaultro lê um cartão.

## O que permanece privado

- cliente de provisionamento/registro (`client.ts`);
- canal seguro (`secure-channel.ts`);
- mensagem canônica assinada entre app e relayer e a política `active|lost`;
- integração com D1, relayer e bridges nativos.

Essas partes são o diferencial operacional e **não** são alteráveis por contribuição externa neste repositório.

## Modelo de confiança

- O **PIN e o PUK ficam dentro do chip**. A Vaultro não recebe, não armazena e não registra nem um dos dois.
- O certificado de fábrica é verificado contra âncoras públicas da Keycard antes de qualquer vínculo.
- A chave da EOA é importada para o chip no registro; a garantia de que "a chave nunca sai do cartão" vale **após** o provisionamento.
- Revogar o cartão retira a autorização operacional para **novos** pagamentos; intents já admitidos não são cancelados retroativamente.

## Hardware para teste

Para testar com a Vaultro, use um **Keycard consumer** (com applet e certificado de fábrica, funciona por NFC). O "Keycard for Developers" vem sem applet/certificado e exige provisionamento próprio — não é plug-and-play.

Problemas de segurança não vão por Issue público: reporte para `security@vaultro.com.br`.
