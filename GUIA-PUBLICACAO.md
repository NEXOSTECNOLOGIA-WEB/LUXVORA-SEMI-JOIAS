# YD Semi Joias — guia de publicação (passo a passo)

O projeto tem 3 partes que trabalham juntas:

| Parte | Onde roda | O que faz |
|---|---|---|
| `public/` (index.html + gestao.html) | Netlify (site) | Vitrine das clientes e sistema de gestão |
| `netlify/functions/` | Netlify (servidor) | Checkout, Pix/cartão, webhook do Mercado Pago, usuários, fotos |
| Firebase | Google Cloud | Banco de dados (Firestore) e login da equipe |

> Segredos (chave do Firebase, token do Mercado Pago) ficam **somente** nas variáveis do Netlify. Nunca no código, nunca no chat.

---

## Parte A — Firebase ✅ (já feito)

- Projeto **YD Semi Joias** (ID técnico `painel-biancon` — reaproveitado por causa do limite de projetos; a cliente não vê esse ID).
- Login por **e-mail/senha** ativo.
- Banco **Firestore** criado (modo nativo, edição Standard).
- **Regras de segurança** do arquivo `firestore.rules` publicadas.
- App web `yd-semijoias-web` registrado e configuração já colada em `public/assets/nuvem-config.js`.

## Parte B — Chave do servidor (você faz, é secreta)

1. Abra https://console.firebase.google.com/project/painel-biancon/settings/serviceaccounts/adminsdk → **Gerar nova chave privada → Gerar chave**. Baixa um arquivo `.json`.
2. Abra o arquivo no Bloco de Notas. Você vai usar 3 valores dele na Parte D:
   - `project_id`
   - `client_email`
   - `private_key` (o texto inteiro, de `-----BEGIN PRIVATE KEY-----` até `-----END PRIVATE KEY-----\n`)
3. Depois de colar no Netlify, **apague o arquivo** do computador (ou guarde num lugar seguro).

## Parte C — GitHub

1. https://github.com/NEXOSTECNOLOGIA-WEB → **New repository** → nome `YD-SEMIJOIAS` → **Private** → Create.
2. **uploading an existing file** → extraia o zip e arraste **o conteúdo da pasta `yd-semijoias`** (pastas `public`, `netlify` e os arquivos `netlify.toml`, `package.json`, `firestore.rules`, `GUIA-PUBLICACAO.md`) → **Commit changes**.
   - Se arrastar a pasta inteira `yd-semijoias`, no Netlify informe **Base directory = `yd-semijoias`**.

## Parte D — Netlify

1. https://app.netlify.com → **Add new project → Import an existing project → GitHub** → escolha `YD-SEMIJOIAS`.
2. Configurações de build: o `netlify.toml` já define tudo (publish `public`, funções em `netlify/functions`). Só preencha **Base directory** se tiver subido a pasta inteira. **Deploy**.
3. **Project configuration → Environment variables → Add a variable** (escopo: todos, incluindo **Functions**):

| Variável | Valor |
|---|---|
| `FIREBASE_PROJECT_ID` | o `project_id` do arquivo da Parte B |
| `FIREBASE_CLIENT_EMAIL` | o `client_email` |
| `FIREBASE_PRIVATE_KEY` | o `private_key` inteiro (pode colar com os `\n`) |
| `CHAVE_INSTALACAO` | uma frase secreta sua, 12+ caracteres (ex.: `yd-instala-2026-SUAFRASE`) |
| `MODO_TESTE` | `true` (enquanto estiver testando) |

4. **Deploys → Trigger deploy → Deploy project** (as variáveis só valem depois de um novo deploy).

## Parte E — Primeiro acesso

1. Abra `https://SEU-SITE.netlify.app/gestao`.
2. Clique **Primeira instalação do sistema** → informe a `CHAVE_INSTALACAO`, seu nome, usuário e senha → **Instalar e entrar**.
3. Pronto: crie a equipe em **seu nome (canto superior direito) → Usuários**.

## Parte F — Mercado Pago (quando for vender de verdade)

1. Conta Mercado Pago **da loja** → https://www.mercadopago.com.br/developers/panel → **Suas integrações → Criar aplicação** (Pagamentos online / Checkout Transparente).
2. **Credenciais de produção**:
   - **Public Key** → no sistema: Configurações da loja → Pagamentos → Chave pública.
   - **Access Token** → Netlify: variável `MP_ACCESS_TOKEN`.
3. **Webhooks → Configurar notificações** → URL `https://SEU-SITE/api/webhook-mp` → evento **Pagamentos** → salvar → copie a **assinatura secreta** → Netlify: variável `MP_WEBHOOK_SECRET`.
4. Apague a variável `MODO_TESTE` → **Trigger deploy**.
5. Teste com uma compra pequena real (Pix de R$ 1,00 numa peça de teste) e confira em Vendas.

## Parte G — Domínio (depois)

Registro.br → compra o domínio → Netlify → **Domain management → Add domain** → seguir as instruções de DNS. O HTTPS é automático.

---

### O que já está protegido
- Login da equipe pelo Firebase Auth (bloqueio automático contra tentativas em massa), sessão expira após 30 min parada.
- Cada pessoa só vê as telas liberadas; ninguém altera o próprio cargo/permissão pelo navegador.
- Preço, desconto, cupom, estoque e horário são recalculados no servidor em toda compra.
- Cartão: formulário do próprio Mercado Pago (o número do cartão nunca passa pelo nosso servidor).
- Webhook do Mercado Pago com assinatura verificada; o pagamento é sempre conferido direto na API do Mercado Pago.
- Regras do Firestore: o público só lê o catálogo (sem custo/fornecedor) e confere certificados.
- Registro de auditoria que ninguém consegue apagar pelo sistema.
- Cabeçalhos de segurança (HTTPS obrigatório, proteção contra clickjacking, CSP).
