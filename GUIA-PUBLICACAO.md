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

## Parte H — Versão 1.4 (financeiro, insumos e notas fiscais)

1. Suba os arquivos da versão no GitHub (como sempre) e espere o deploy da Netlify.
2. **Regras do Firestore**: publique o `firestore.rules` novo (coleções `fechamentosMes` e `notas`, e insumos na configuração).
3. **Mercado Pago → parcelamento** (já configurado em 10/12/2026): maquininha/Tap com "parcelado vendedor" ligado (a cada cobrança o sistema diz se é parcelado vendedor ou cliente); Checkout online em "parcelado cliente". O sistema calcula em quantas vezes a loja assume os juros em cada venda.
4. **Notas fiscais (quando a conta no provedor existir)** — Netlify → Environment variables:
   - `FOCUS_TOKEN` = token da API (painel da Focus NFe → Empresa → Tokens). Comece com o token de **homologação**.
   - `FOCUS_AMBIENTE` = `homologacao` (testes) e depois `producao`.
   - Trigger deploy. Em Notas fiscais o selo muda para "Emissor em teste".
5. O certificado A1 e o CSC da NFC-e são enviados **direto no painel do provedor** — nunca no sistema nem no chat.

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

## Versão 1.4.5 / 1.4.6 — e-mail de senha
- Corrige o "Esqueci minha senha" quando o e-mail não tem conta: o servidor responde normalmente (sem erro 500) e não revela se a conta existe.
- E-mail com a marca enviado pelo Resend (variável secreta `RESEND_API_KEY` na Netlify, só envio, só domínio luxvora.com.br).
- 1.4.6: com a proteção contra enumeração de e-mails ligada, o Firebase responde "Unable to create the email action link" para e-mail sem conta; agora isso também é tratado como "sem conta" (resposta normal).
- 1.4.7: e-mail de senha com "responder para" luxvorapratasesemijoias@gmail.com (trocável pela variável opcional `EMAIL_RESPOSTA` na Netlify) e rodapé "Dúvidas? É só responder este e-mail.". O remetente continua nao-responda@luxvora.com.br (variável opcional `EMAIL_REMETENTE`, só aceita endereço @luxvora.com.br).

## Versão 1.5.0 — vitrine objetiva
- A vitrine abre direto nos produtos: saiu a abertura grande com frase e as seções "Experiência" e "Presente" (as funções continuam no menu e no chat da Vora).
- Barra de categorias no topo, fixa ao rolar (Todas, categorias com peças, Novidades, Promoções, Presentes): clicou, já aparecem as peças.
- Catálogo com título da categoria e contagem de peças, botões "Filtrar" (gaveta com ocasião, estilo e preço) e "Ordenar por", e chips dos filtros ativos.
- Botão "Comprar" visível em todo card (no celular também); peça com aro abre a escolha do aro.
- Busca pela lupa do topo; grade de 2 colunas no celular; garantia exibida em meses.
- Gestão (backoffice) sem alterações.

## Versão 1.5.1 — digitação padronizada
- Telefone/WhatsApp sempre com DDD e já formatado: (66) 99999-9999. Sem DDD o sistema não deixa salvar (gestão) nem finalizar pedido (vitrine).
- Valores em reais formatados enquanto digita (R$ 1.234,56): preços, custos, frete, descontos, caixa, metas, custos fiscais etc. As contas continuam iguais.
- CPF/CNPJ (000.000.000-00 / 00.000.000/0000-00) e CEP (00000-000) com máscara.
- Campos de porcentagem e o valor do cupom (que pode ser % ou R$) ficam sem máscara de reais.
- Novo arquivo: public/assets/mascaras.js (carregado na vitrine e na gestão).
