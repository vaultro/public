# Exceções documentadas de auditoria de dependências

Este arquivo registra **toda** exceção presente em `package.json` → `pnpm.auditConfig.ignoreGhsas`.
Nenhuma exceção remove o código vulnerável: ela apenas evita que o `pnpm audit` falhe o gate
`security:audit:prod`. Toda entrada precisa de justificativa, responsável e data de revisão.

| Advisory | Pacote afetado | Estado upstream | Justificativa | Revisão |
| --- | --- | --- | --- | --- |
| [GHSA-fc5q-39xc-vjpf](https://github.com/advisories/GHSA-fc5q-39xc-vjpf) | `picomatch <= 4.0.7` (transitivo de build/teste) | **Withdrawn** em 19/10/2026; não há versão corrigida publicada | Advisory retirado pelo próprio mantenedor e sem `first_patched_version`. `picomatch` não é dependência de runtime do app nem dos workers; `brace-expansion`/`picomatch` ficam pinados via `pnpm.overrides`. Manter o ignore evita que um advisory retirado, sem correção disponível, bloqueie o deploy; a exceção é removida assim que houver versão corrigida ou nova emissão do advisory. | 29/11/2026 — próxima revisão em 28/02/2027 ou antes, se o advisory for reemitido |

## Regras de manutenção

1. Incluir aqui o `GHSA`, o pacote, a data da decisão e o critério de saída antes de adicionar
   qualquer entrada em `ignoreGhsas`.
2. Revisar esta tabela a cada `corepack pnpm install`, no mínimo a cada 90 dias.
3. Se uma correção passar a existir, remover o ignore **e** atualizar o override/lockfile no mesmo PR.
4. Nunca usar exceção para dependência de runtime, código executado em produção ou segredo.
5. O responsável por esta tabela é o Release Owner (RACI em `PROD_READINESS_CHECKLIST.md`);
   enquanto o cargo estiver sem nome, a revisão é feita pelo coordenador da release.
