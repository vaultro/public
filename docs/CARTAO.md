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

### Decisão de produto: mesma EOA

Escolhemos vincular o cartão à **mesma EOA** da wallet Vaultro, em vez de gerar uma chave nova dentro do chip no momento do registro.

Gerar a EOA dentro do chip seria **mais forte do ponto de vista criptográfico**: a chave nasceria no hardware e nunca existiria fora dele. A contrapartida é de produto: o usuário teria uma segunda identidade, precisaria migrar saldo, lidar com outro endereço e com um novo fluxo de recuperação. Isso aumentaria a fricção e o risco de erro para quem só quer pagar por aproximação.

Optamos pela **mesma EOA** para que o cartão seja uma extensão da conta que o usuário já conhece, com o mesmo endereço, o mesmo histórico e a mesma recuperação. É uma decisão de usabilidade e simplicidade, não uma afirmação de que essa opção é criptograficamente superior — a opção "chave gerada no chip" continua sendo tecnicamente mais segura e pode ser adotada no futuro se o produto evoluir.

O que não muda: o PIN e o PUK permanecem no chip, o certificado é verificado contra as âncoras da Keycard, e a Vaultro nunca recebe nem armazena a chave.

## Hardware para teste

Para testar com a Vaultro, use um **Keycard consumer** (com applet e certificado de fábrica, funciona por NFC). O "Keycard for Developers" vem sem applet/certificado e exige provisionamento próprio — não é plug-and-play.

Problemas de segurança não vão por Issue público: reporte para `security@vaultro.com.br`.
