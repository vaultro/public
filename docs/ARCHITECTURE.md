# Arquitetura deste espelho público

Este repositório é uma seleção mantida manualmente do código Vaultro. Ele ajuda
a revisar e contribuir com os componentes publicados; não contém o aplicativo
completo nem a infraestrutura operacional de produção.

## Conteúdo publicado

- `contracts/`: cópia somente leitura de fontes Solidity e configuração para
  compilação local. O documento de contratos é gerado a partir de registros de
  testnet; verifique a rede no explorador antes de usar qualquer endereço.
- `packages/crypto/`, `packages/i18n/`, `packages/quantum-security/` e
  `packages/ui/`: subconjuntos selecionados de primitivas criptográficas,
  traduções, constantes e componentes visuais.
- `packages/sdk/src/`: declarações de tipos selecionadas. O SDK permanece alpha
  privado e este espelho não fornece um pacote instalável nem sua API completa.
- `src/lib/`: subconjunto selecionado de utilitários de segurança e cliente.
  Alguns arquivos dependem de módulos que não fazem parte deste espelho.
- `docs/`: guias gerais e documentos de segurança destinados à revisão pública.

## Limites

Os arquivos aqui não formam uma build do aplicativo Vaultro e não incluem
serviços de produção, credenciais, ferramentas de administração ou configuração
operacional privada. Não use este espelho como fonte de release ou deployment.

`CODEOWNERS` protege contratos e documentação gerada. A equipe Vaultro revisa e
aplica contribuições aceitas no repositório de origem. Relate vulnerabilidades
pelos canais privados indicados em `SECURITY.md`.
