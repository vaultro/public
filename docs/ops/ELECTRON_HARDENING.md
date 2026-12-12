# Electron — conteúdo remoto e ponte nativa (F04)

O aplicativo desktop carrega `https://app.vaultro.com.br` (a mesma build web) em
uma `BrowserWindow`. Isso mantém uma única base de código, mas significa que o
conteúdo é remoto e precisa de um limite explícito com o processo principal.

## Decisão

O conteúdo remoto **não** ganha poder nativo além de uma ponte estreita e nomeada e
validada. A origem do app é a única confiável; qualquer outra origem que tente
usar a ponte recebe `IPC_FORBIDDEN`.

| Controle | Onde | Efeito |
| --- | --- | --- |
| `nodeIntegration: false`, `contextIsolation: true`, `sandbox: true`, `webSecurity: true` | `electron/main.cjs` | A página não acessa Node, o preload roda em contexto isolado e o renderer é sandboxed. |
| `isTrustedIpcEvent` / `handleTrusted` | `electron/ipc-origin.cjs` + `main.cjs` | Todo `ipcMain.handle` valida `event.senderFrame.url` contra `https://app.vaultro.com.br` antes de responder. |
| `setPermissionRequestHandler` / `setPermissionCheckHandler` | `main.cjs` | Nenhuma permissão de dispositivo (câmera, microfone, geolocalização, notificações web etc.) é concedida. A única exceção é `clipboard-sanitized-write`, usada para copiar endereços. |
| `will-attach-webview` | `main.cjs` | Páginas incorporadas não podem criar um webview com privilégios próprios. |
| `setWindowOpenHandler` e `will-navigate` | `main.cjs` | Só a origem exata do app navega dentro da janela; todo o resto abre no navegador do sistema. |
| `contextBridge.exposeInMainWorld('electron', {...})` | `electron/preload.cjs` | A página recebe apenas funções nomeadas; `ipcRenderer`, `ipcMain` e `require` nunca são expostos. |

## O que a ponte permite

- ler/consumir deep links `vaultro://` e ack de notificações;
- pedir notificação nativa ao sistema operacional com título/corpo validados;
- sincronizar idioma da bandeja e configuração de auto-lock;
- receber eventos de lock do sistema e de estado da janela.

Nenhum desses canais aceita seed, mnemônico, chave privada ou assinatura. O
vault continua no renderer, cifrado; o processo principal nunca vê segredos.

## Validação

```powershell
corepack pnpm exec vitest run tests/unit/desktop-ipc-origin.test.ts tests/contract/electron-hardening.test.ts
```

Os testes cobrem a política pura (origem exata, porta explícita, subdomínio
lookalike, URL inválida e permissões) e guards estáticos do main/preload.
