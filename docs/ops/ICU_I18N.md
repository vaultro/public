# ICU MessageFormat (I01)

`src/lib/i18n/icu.ts` implementa o subconjunto ICU necessário para plural,
gênero/select e interpolação segura, usando `Intl.PluralRules` nativo (sem
dependência externa e sem runtime adicional no bundle).

## Sintaxe suportada

```
{count, plural, one {# item} other {# items}}
{role, select, admin {Admin} other {User}}
Olá {name}
```

- `#` é substituído pelo valor numérico dentro do ramo escolhido.
- Todas as variáveis simples são HTML-escapeadas (`& < > " '`), evitando
  injeção quando o texto passa por `SafeHtml`.
- Categorias `zero/one/two/few/many/other` são escolhidas pelo locale; russo,
  por exemplo, usa quatro formas.
- Variável ausente vira string vazia — nunca `undefined` na tela.

## Uso atual

A única string concatenada por plural na UI era o log de limpeza de cache do
Jackpot (`entr${n === 1 ? 'y' : 'ies'}`). Agora usa
`formatPrunedTickets(count, getLocale())`, com 12 traduções em
`ICU_PRUNED_TICKETS`.

## Gates

- `tests/unit/icu-format.test.ts`: 5 testes cobrindo plural en/ru, select,
  escaping, ausência de variável e presença das 12 línguas.
- `i18n:hardcoded` proíbe texto literal em componentes.
- `locales:coverage` exige as mesmas chaves em `src/locales/*.ts`.

## Regra para código novo

Nunca concatene fragmentos traduzidos (`n === 1 ? a : b`). Adicione uma chave
com `{count, plural, ...}` em `src/locales/<lang>.ts` (ou em
`ICU_PRUNED_TICKETS` quando for mensagem de log) e chame `formatIcu`.
