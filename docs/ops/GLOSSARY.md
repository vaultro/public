# Glossário cripto (I07)

Termos usados na UI, docs e códigos de erro. A tradução das 12 línguas também
existe em `src/locales/<lang>.ts`; este arquivo é a referência para revisão
humana e consistência entre domínios.

| Termo (EN) | PT | ES | FR | RU | HI | ID | JA | KO | TR | VI | ZH | Uso na Vaultro |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| wallet | carteira | billetera | portefeuille | кошелёк | वॉलेट | dompet | ウォレット | 지갑 | cüzdan | ví | 钱包 | `wallet.*` |
| seed / recovery phrase | frase de recuperação | frase de recuperación | phrase de récupération | фраза восстановления | पुनर्प्राप्ति वाक्यांश | frasa pemulihan | リカバリーフレーズ | 복구 문구 | kurtarma ifadesi | cụm khôi phục | 助记词 | `mnemonic.*` |
| private key | chave privada | clave privada | clé privée | закрытый ключ | निजी कुंजी | kunci privat | 秘密鍵 | 개인 키 | özel anahtar | khóa riêng | 私钥 | `wallet.privateKey` |
| gas | gas | gas | gaz | газ | गैस | gas | ガス | 가스 | gas | gas | 燃料费 | `fees.*` |
| gasless | sem gas | sin gas | sans gaz | без газа | बिना गैस | tanpa gas | ガスレス | 가스 없음 | gas'siz | không gas | 免 gas | `fees.gasless*` |
| allowance | permissão de gasto | permiso de gasto | autorisation de dépense | разрешение на расход | खर्च की अनुमति | izin pengeluaran | 支出承認 | 지출 승인 | harcama izni | cho phép chi tiêu | 授权额度 | `approval.*` |
| permit (EIP-2612) | permit | permitir | permettre | разрешение | अनुमति | izin | 許可 | 허가 | izin | cho phép | 许可 | `permit.*` |
| nonce | nonce | nonce | nonce | нонс | नॉन्स | nonce | ナンス | 논스 | nonce | số nonce | 随机数 | `nonce.*` |
| guardian | guardião | guardián | gardien | хранитель | संरक्षक | penjaga | ガーディアン | 보호자 | koruyucu | người bảo vệ | 守护人 | `recovery.guardian*` |
| recovery | recuperação | recuperación | récupération | восстановление | पुनर्प्राप्ति | pemulihan | リカバリー | 복구 | kurtarma | khôi phục | 恢复 | `recovery.*` |
| timelock | bloqueio temporal | bloqueo temporal | verrouillage temporel | временная блокировка | समय लॉक | kunci waktu | タイムロック | 타임락 | zaman kilidi | khóa thời gian | 时间锁 | `recovery.timelock*` |
| intent | intento | intención | intention | намерение | इरादा | niat | インテント | 인텐트 | niyet | ý định | 意图 | `intent.*` |
| slippage | slippage | deslizamiento | glissement | проскальзывание | स्लिपेज | slippage | スリッページ | 슬리피지 | kayma | trượt giá | 滑点 | `swap.slippage*` |
| broadcast | transmissão | transmisión | diffusion | трансляция | प्रसारण | siaran | ブロードキャスト | 브로드캐스트 | yayın | phát sóng | 广播 | `tx.*` |

## Regras de consistência

1. Termos de contrato (`intent`, `permit`, `nonce`, `timelock`) mantêm o inglês
   quando não houver tradução estabelecida na comunidade; a chave de locale
   carrega a explicação, não o termo cru.
2. Nunca concatenar strings traduzidas para plural/gênero (I01 pendente): use
   uma chave por forma.
3. `pnpm locales:coverage` falha se uma chave faltar em qualquer um dos 12
   idiomas; `pnpm i18n:hardcoded` falha se texto de UI aparecer fora de
   `src/locales/`.
4. `pnpm text:validate` verifica acentos e codificação UTF-8 dos arquivos de
   texto.

## Revisão e créditos

- Revisão: donos de domínio definidos em `.github/CODEOWNERS`; mudanças em
  termos de contrato passam pelo dono de `DEPLOYAR/`.
- Créditos: Vaultro Labs. Traduções adicionais via comunidade entram quando o
  fluxo I10 for adotado; até lá, todas as 12 línguas são revisadas internamente.
