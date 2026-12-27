<div align="center">

# 💜 FinControl 2.0

**App de finanças pessoais** — contas, cartões, faturas, lançamentos, recorrência, orçamento e metas.
Mobile-first, PWA instalável e pronto para virar APK.

![Vue](https://img.shields.io/badge/Vue-3-42b883)
![Vite](https://img.shields.io/badge/Vite-6-646CFF)
![Supabase](https://img.shields.io/badge/Supabase-Postgres%20%2B%20RLS-3ECF8E)
![PWA](https://img.shields.io/badge/PWA-instal%C3%A1vel-6E56F0)

</div>

---

## ✨ O que é

FinControl é um app de finanças pessoais em **português do Brasil**, focado em UI/UX moderno
(referências: Nubank, Organizze, Linear). Modela corretamente **caixa × competência** — o ponto
onde a maioria dos apps erra com cartão de crédito.

## 🧩 Funcionalidades

- **Contas e carteiras** — corrente, poupança e carteira; saldo consolidado; **extrato por conta** com saldo corrente; transferências entre contas.
- **Cartões de crédito** — **fatura por competência** (compra após o fechamento cai na fatura seguinte), limite disponível e **pagar fatura** (debita a conta, libera limite, não vira despesa de categoria).
- **Lançamentos** — despesa (à vista ou no cartão), receita e transferência; **parcelamento** (N parcelas em competências consecutivas).
- **Contas a pagar** — status derivado (**"atrasado"** calculado pela data), marcar pago (previsto × realizado).
- **Receitas** — fixas e extras, com **previsto × realizado**.
- **Recorrência** — regras mensais / a cada N meses que **materializam adiantado** (antes de vencer), com **débito automático**, **auto-receber** ou lançamento **no cartão**; idempotente (não duplica).
- **Dashboard** — KPIs reais, gráfico de despesas por categoria, receita × despesa (6 meses), próximos vencimentos, **orçamento por categoria** e **metas de poupança**.
- **Relatórios & dados** — export CSV (com BOM p/ Excel), **backup** export/import (`.finbackup`), import CSV, **importar planilha privada do Google** (mapeamento de colunas + prévia + anti-duplicação) e **busca global**.
- **Conta** — login por e-mail/senha e **login com Google** (OAuth), cadastro, reset de senha, isolamento por usuário via **RLS**, edição de perfil.
- **Extras** — tema claro/escuro + efeitos de vidro, **arquivar/restaurar**, limpar lançamentos do mês (com travas), PWA instalável.

## 🛠️ Stack

**Front:** Vue 3 + Vite · Pinia · Vue Router (SPA/PWA)
**Backend:** Supabase (PostgreSQL + RLS + Auth)
**Hosting:** Vercel · **Mobile:** Capacitor (APK) · **Gráficos:** SVG nativo

## 🚀 Rodando localmente

```bash
npm install
cp .env.example .env   # preencha as variáveis (Supabase + Google, ver abaixo)
npm run dev            # http://localhost:5173
```
Sem `.env` o app abre normalmente; só as chamadas ao Supabase/Google ficam inativas.

### Banco de dados
No **SQL Editor** do Supabase, rode em ordem:
1. [`docs/schema.sql`](docs/schema.sql) — tabelas, RLS, triggers.
2. [`docs/migrations/0002_add_event_date.sql`](docs/migrations/0002_add_event_date.sql)
3. [`docs/migrations/0003_recurrence_auto_confirm.sql`](docs/migrations/0003_recurrence_auto_confirm.sql)
4. [`docs/migrations/0004_google_profile.sql`](docs/migrations/0004_google_profile.sql)
5. [`docs/migrations/0005_import_hash.sql`](docs/migrations/0005_import_hash.sql)

Em **Authentication → URL Configuration**, adicione os Redirect URLs (`http://localhost:5173/**`
e a URL de produção).

### Login com Google e importar planilha
Ambos usam o **mesmo OAuth Client ID** do Google Cloud (ver `docs/SDD_INTEGRACOES_GOOGLE.md`):
1. Google Cloud Console → **Google Auth Platform** → configure a tela de consentimento e crie um
   **Client ID** (Web application) com os *Redirect URIs* apontando para o callback do Supabase
   e as *Authorized JavaScript origins* incluindo `localhost:5173` e a URL de produção.
2. Cole o **Client ID + Secret** em Supabase → **Authentication → Providers → Google**.
3. Adicione o mesmo **Client ID** em `.env` como `VITE_GOOGLE_CLIENT_ID` (e também no Vercel).
4. Para importar planilhas: ative a **Google Sheets API** (API Library) e adicione o escopo
   `.../auth/spreadsheets.readonly` na tela de consentimento.

## 📦 Scripts

| Comando | O que faz |
|---|---|
| `npm run dev` | Servidor de desenvolvimento (porta 5173) |
| `npm run build` | Build de produção em `dist/` |
| `npm run preview` | Pré-visualiza o build |

## ☁️ Deploy (Vercel)

Framework preset **Vite**; variáveis `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` e
`VITE_GOOGLE_CLIENT_ID`. `vercel.json` faz o fallback de rotas do SPA para `index.html`.

## 📱 APK (Capacitor)

```bash
npm run build
npm i -D @capacitor/cli && npm i @capacitor/core @capacitor/android
npx cap add android && npx cap sync && npx cap open android
```
`capacitor.config.json` já define `appId`, `appName` e `webDir`. Notificações locais e biometria
entram via plugins (pós-MVP).

## 🗂️ Estrutura

```
src/
├── assets/          # tokens do Design System + base
├── router/          # Vue Router
├── stores/          # Pinia por domínio (accounts, cards, transactions, recurrence, …)
├── lib/
│   ├── repos/       # acesso ao Supabase por tabela
│   └── domain/      # regras: competência, dinheiro, relatórios, CSV
├── components/      # ui/ (botão, chip, sheet, …) + layout/ (sidebar, appbar, …)
└── views/           # telas
docs/                # ESTUDO, ESCOPO, DESIGN_SYSTEM, ARQUITETURA, ROADMAP, schema.sql
```

## 📄 Documentação

O projeto foi construído em fases documentadas em [`docs/`](docs/): estudo, escopo funcional,
design system, arquitetura/modelo de dados e roadmap.

---

<div align="center">

© 2026 **Pedro Bianco** · FinControl · [Licença MIT](LICENSE)

</div>
