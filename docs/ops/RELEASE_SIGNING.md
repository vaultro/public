# Release signing e provenance (H06)

Todo build de produção pode ser assinado com uma chave **Ed25519** e verificado
offline com a chave pública. O processo não altera os bytes do build: o manifesto
e a assinatura são arquivos destacados.

## O que é gerado

| Arquivo | Conteúdo |
| --- | --- |
| `dist/release-manifest.json` | caminho, tamanho e SHA-256 de cada arquivo, ordenado por caminho |
| `dist/release-manifest.sig` | assinatura Ed25519 (base64) do manifesto serializado |

O manifesto exclui a si mesmo e a assinatura. A serialização é estável
(`JSON.stringify` com indentação fixa e newline final), então o mesmo build
produz o mesmo manifesto quando `createdAt` é fixado.

## Assinar

```powershell
$env:VAULTRO_RELEASE_SIGNING_KEY = '<PEM ou caminho do arquivo>'
corepack pnpm security:sign
```

A chave privada nunca é gravada pelo script. Em produção ela deve vir do secret
store do CI (Cloudflare/GitHub Actions), nunca de um arquivo commitado.

## Verificar

```powershell
$env:VAULTRO_RELEASE_PUBLIC_KEY = '<PEM ou caminho do arquivo público>'
corepack pnpm security:sign:verify
```

A verificação falha se qualquer byte do manifesto ou da assinatura mudar. O
hash de cada arquivo do build também é conferido pelo manifesto.

## Rotação de chave

1. Gere um novo par Ed25519 fora do repositório.
2. Publique a nova chave pública no canal de release (site/docs) e mantenha a
   anterior por uma janela de verificação.
3. Assine o próximo release com a chave nova e registre o fingerprint no
   changelog.
4. Remova a chave antiga do secret store após a janela.

## Relação com reprodutibilidade

`docs/ops/BUILD_REPRODUCIBILITY.md` cobre dependências fixadas, compilador e
paridade de bytecode. A assinatura prova **quem** publicou um build; a
reprodutibilidade prova **como** ele foi gerado. Os dois gates são
complementares.

## Testes

`tests/unit/release-signing.test.ts` cobre manifesto determinístico, assinatura
válida, adulteração do manifesto e troca de chave.
