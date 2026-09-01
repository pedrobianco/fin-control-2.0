# SDD — Integrações Google (Login + Importar Planilha)

> **System/Spec Driven Development**: este documento **dirige a implementação**. Idioma: PT-BR ·
> Atualizado: 10/08/2026 · Status: **decisões fechadas, pronto para implementar**.
>
> Base: `docs/ARQUITETURA.md` (stack e modelo), `docs/ESCOPO.md` (regras de domínio).
> Entregas: **G1 — Login com Google** e **G2 — Importar planilha do Google**.

---

## 0. Decisões (fechadas com o Pedro em 10/08/2026)

| # | Decisão | Consequência |
|---|---------|--------------|
| 1 | **Planilha permanece privada** | Exige escopo autenticado do Google Sheets (§3). Cai a opção de link público + proxy. |
| 2 | Google **entra na mesma conta** de um e-mail já cadastrado **e também serve de cadastro** | Botão nas telas de Login **e** Cadastro; vínculo por e-mail verificado (§2.6). |
| 3 | Categoria da planilha que não existe → **criar automaticamente** | Import cria categorias novas no `kind` correto (§3.6). |
| 4 | Planilha real será enviada **após o G1** | Mapeamento fica genérico agora e é ajustado ao formato real no G2.2. |

---

## 1. Objetivo

| # | Integração | Problema que resolve |
|---|-----------|----------------------|
| **G1** | Login com Google | Entrar/cadastrar sem criar e lembrar senha. |
| **G2** | Importar planilha **privada** do Google | Trazer o histórico que já existe na planilha, sem digitar tudo de novo. |

**Fora de escopo:** sincronização automática/agendada, escrever de volta na planilha, Google Drive
genérico, outros provedores de login.

---

## 2. G1 — Login com Google

### 2.1 Decisão de arquitetura
Usar o **provedor OAuth nativo do Supabase Auth** (`signInWithOAuth`). O Supabase já faz a troca do
code por tokens, cria/recupera o usuário e emite a sessão que o `onAuthStateChange` do app **já
consome**. O **Client Secret nunca chega ao front** — vive só no Supabase.

### 2.2 Fluxo

```mermaid
sequenceDiagram
  participant U as Usuário
  participant A as App (Vue)
  participant S as Supabase Auth
  participant G as Google
  U->>A: clica "Continuar com Google"
  A->>S: signInWithOAuth({ provider: 'google', redirectTo })
  S-->>U: redireciona para o Google
  U->>G: escolhe a conta e consente
  G-->>S: callback com authorization code
  S->>S: troca code por tokens; cria OU vincula o usuário
  S-->>A: redireciona de volta com a sessão
  A->>A: onAuthStateChange → sessão + carrega perfil
  A-->>U: entra no Dashboard
```

O **mesmo botão serve para login e cadastro** (decisão 2): se o e-mail não existe, a conta é criada;
se existe, entra na conta existente.

### 2.3 Setup externo (tarefas do Pedro)
1. **Google Cloud Console** → projeto → **OAuth consent screen** (*External*), escopos
   `openid`, `email`, `profile` (**não-sensíveis, sem revisão**).
2. **Credentials → OAuth client ID → Web application**:
   - *Authorized redirect URIs*: `https://<project-ref>.supabase.co/auth/v1/callback`
   - *Authorized JavaScript origins*: `http://localhost:5173` e a URL de produção
     (**necessário já agora** — o G2 vai reutilizar este mesmo client no navegador).
3. **Supabase → Authentication → Providers → Google**: habilitar + colar **Client ID** e **Client Secret**.
4. **Supabase → Authentication → URL Configuration**: já configurado (localhost + produção).

### 2.4 Mudanças no app
| Camada | Mudança |
|--------|---------|
| `stores/session.js` | `signInWithGoogle()` → `signInWithOAuth({ provider:'google', options:{ redirectTo: window.location.origin } })` |
| `views/LoginView.vue` · `views/RegisterView.vue` | Botão **"Continuar com Google"** + separador "ou" |
| `components/ui/FcIcon.vue` | Ícone do Google |
| Guarda de rotas | **Sem mudança** — a sessão chega pelo `onAuthStateChange` existente |

### 2.5 Impacto no modelo de dados
O trigger `handle_new_user()` já cria `profiles` em qualquer signup (inclusive OAuth). Ajustes:
- Nome com fallback: `coalesce(raw_user_meta_data->>'name', raw_user_meta_data->>'full_name', '')`.
- Guardar `avatar_url` do Google (exibir no menu do usuário).

### 2.6 Caso de borda crítico — conta duplicada
E-mail `x@gmail.com` já existe **com senha** e o usuário entra pelo Google:
- **Identidades vinculadas** → mesma conta, **dados preservados** ✅ (é o que a decisão 2 pede).
- **Usuário novo criado** → outro `user_id` → por RLS, contas/cartões/lançamentos **somem da tela**
  (não são apagados, ficam invisíveis) ❌.

> Maior risco do G1 num app financeiro. **Ação obrigatória:** confirmar o vínculo por e-mail
> verificado na configuração do Supabase e **testar exatamente esse caminho** antes de liberar.

### 2.7 Critérios de aceite (G1)
- [ ] "Continuar com Google" na tela de **Login** cria sessão e cai no Dashboard.
- [ ] O mesmo botão na tela de **Cadastro** cria a conta para um e-mail novo.
- [ ] `profiles` criado com **nome** (e foto) vindos do Google.
- [ ] Google com e-mail **já cadastrado com senha** entra na **mesma conta**, dados intactos.
- [ ] Logout volta ao `/login`; login por e-mail/senha continua funcionando (sem regressão).

---

## 3. G2 — Importar planilha **privada** do Google

### 3.1 Consequência da decisão 1
Planilha privada elimina o caminho mais barato (URL de export CSV + proxy). É preciso **acesso
autenticado** à Google Sheets API com o escopo `spreadsheets.readonly` — que o Google classifica
como **sensível**.

**Implicação operacional:** com escopo sensível, publicar o app para o público exigiria a
**revisão do Google**. Para uso pessoal, o app fica em modo **Testing** com você como *test user* —
funciona normalmente, apenas exibindo o aviso de "app não verificado" no consentimento.

### 3.2 Como obter o token — duas opções

| | **C1. Re-OAuth pelo Supabase** | **C2. Google Identity Services (popup)** ✅ |
|---|---|---|
| Como pega o token | Novo `signInWithOAuth` com o escopo → volta com `provider_token` | `initTokenClient` do GIS abre **popup** e devolve o access token |
| Navegação | **Redireciona a página inteira** (sai e volta) | Popup — **não sai da tela** |
| Estado da tela | Precisa salvar flag e **reconstruir** o fluxo no retorno | Preservado |
| Vida do token | Curto e **o Supabase não renova** nem persiste | Curto, mas obtido **na hora da importação** |
| Guardar token | não | não (fica **em memória**) |
| Servidor/proxy | não | não |

**Escolhido: C2.** Separação limpa de responsabilidades — **Supabase cuida da identidade** (quem
você é) e **GIS cuida da autorização** (permissão de ler aquela planilha). Evita o vaivém de
redirect e a fragilidade do `provider_token`, que não é renovado.

**Descartado: B (refresh token guardado).** Exigiria cofre de tokens no servidor e, em modo
*Testing*, o refresh token expira em poucos dias. Complexidade alta cujo único ganho real seria
sincronização automática — que está **fora de escopo**.

### 3.3 Fluxo

```mermaid
sequenceDiagram
  participant U as Usuário
  participant A as App (Vue)
  participant GIS as Google Identity (popup)
  participant API as Google Sheets API
  U->>A: cola o link/ID da planilha e clica "Conectar e ler"
  A->>GIS: requestAccessToken(scope: spreadsheets.readonly)
  GIS-->>U: popup de consentimento
  U-->>GIS: autoriza
  GIS-->>A: access token (em memória)
  A->>API: GET /v4/spreadsheets/{id}?fields=sheets.properties
  API-->>A: lista de abas
  U->>A: escolhe a aba
  A->>API: GET /v4/spreadsheets/{id}/values/{aba}
  API-->>A: linhas
  A->>A: mapeamento de colunas → prévia
  U->>A: revisa e confirma
  A->>A: grava lançamentos (cria categorias, pula duplicados)
```

Chamadas direto do navegador — a API do Google aceita CORS com `Authorization: Bearer`. **Sem
proxy, sem servidor, sem token guardado.**

### 3.4 Setup adicional (Pedro)
- No **mesmo OAuth Client** do G1: garantir *Authorized JavaScript origins* (localhost + produção).
- **OAuth consent screen** → adicionar o escopo `.../auth/spreadsheets.readonly`.
- **Publishing status: Testing** + seu e-mail em *Test users*.

### 3.5 Mapeamento de colunas
O import de CSV atual adivinha pelo cabeçalho — frágil para planilha real. Design: após ler as
linhas, uma tela de **mapeamento explícito**, pré-preenchida quando o cabeçalho for óbvio:

| Campo do app | Origem | Obrigatório |
|---|---|---|
| Data | coluna | ✅ |
| Descrição | coluna | ✅ |
| Valor | coluna | ✅ |
| Tipo (despesa/receita) | coluna **ou** regra pelo sinal do valor (negativo = despesa) | ✅ |
| Categoria | coluna (§3.6) | — |
| Conta de destino | escolhida na tela, uma para todo o lote | ✅ |

- **Parsing tolerante:** datas `dd/mm/aaaa` e `aaaa-mm-dd`; valores `1.234,56`, `1234.56`,
  `(50,00)` e `-50,00`.
- Linhas inválidas **não bloqueiam** o lote — vão para uma lista "ignoradas" com o motivo.
- O mapeamento final será ajustado ao **formato real da sua planilha** (decisão 4).

### 3.6 Categorias — criação automática (decisão 3)
- Casa por **nome, sem diferenciar maiúsculas/acentos**; se existir, reusa.
- Se não existir, **cria** como categoria raiz no `kind` correto (despesa/receita), com cor padrão.
- Categorias criadas pelo import aparecem no relatório final ("3 categorias criadas").

### 3.7 Idempotência — não duplicar em reimportação
- Novo campo `transactions.import_hash`: hash de `origem + data + descrição + valor`.
- **Índice único parcial** em `(user_id, import_hash)` quando não nulo.
- Linhas cujo hash já existe são **puladas** e reportadas como "já importadas".

### 3.8 Segurança
- Escopo **readonly** — o app nunca escreve na planilha.
- Token **só em memória** (nunca em `localStorage`), válido para aquela importação.
- Nenhum dado da planilha trafega por servidor nosso: navegador ↔ Google ↔ navegador.

### 3.9 Critérios de aceite (G2)
- [ ] Conectar abre o popup do Google e devolve acesso **sem sair da tela**.
- [ ] O app lista as **abas** da planilha e permite escolher qual importar.
- [ ] A **prévia** mostra as linhas já mapeadas antes de gravar.
- [ ] Mapeamento de colunas editável, com detecção automática como ponto de partida.
- [ ] Datas e valores em formato brasileiro interpretados corretamente.
- [ ] Confirmar cria os lançamentos na conta escolhida e **atualiza o saldo**.
- [ ] Categorias inexistentes são **criadas** e reportadas.
- [ ] **Reimportar a mesma planilha não duplica** nada.
- [ ] Erros (sem permissão, ID inválido, popup bloqueado) mostram mensagem clara.

---

## 4. Migrations previstas

| # | O quê | Para quê |
|---|------|----------|
| `0004` | `profiles.avatar_url text` + `handle_new_user()` com fallback de nome | G1 — nome e foto do Google |
| `0005` | `transactions.import_hash text` + índice único parcial `(user_id, import_hash)` | G2 — anti-duplicação |

---

## 5. Riscos

| Risco | Mitigação |
|---|---|
| **Conta duplicada** no login Google (dados "somem") | Confirmar vínculo por e-mail no Supabase e testar esse caminho antes de liberar |
| Escopo sensível → app "não verificado" | Modo *Testing* + test user; aviso no consentimento é esperado |
| Token expira no meio da importação | Token pedido **na hora**; se expirar, reconectar em 1 clique |
| Popup bloqueado pelo navegador | Detectar e instruir a liberar o popup |
| Planilha com formato imprevisto | Mapeamento manual + prévia + lista de ignoradas |
| Importação duplicada | `import_hash` com índice único |

---

## 6. Plano de entrega

| Fatia | Conteúdo | Depende de |
|---|---|---|
| **G1** | Login/cadastro com Google, migration 0004, teste de vínculo de conta | Setup §2.3 |
| **G2.1** | GIS + token + ler planilha e listar abas | G1 + setup §3.4 + **planilha do Pedro** |
| **G2.2** | Mapeamento de colunas + parsing tolerante + prévia | G2.1 |
| **G2.3** | Gravação: `import_hash` (0005), criação de categorias, relatório final | G2.2 |

Cada fatia entra, é validada, e só então seguimos — mesmo ritmo dos milestones M1–M8.
