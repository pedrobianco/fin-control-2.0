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
- **Relatórios & dados** — export CSV (com BOM p/ Excel), **backup** export/import (`.finbackup`), import CSV e **busca global**.
- **Conta** — autenticação (login, cadastro, reset de senha), isolamento por usuário via **RLS**, edição de perfil.
- **Extras** — tema claro/escuro + efeitos de vidro, **arquivar/restaurar**, limpar lançamentos do mês (com travas), PWA instalável.

## 🛠️ Stack

**Front:** Vue 3 + Vite · Pinia · Vue Router (SPA/PWA)
**Backend:** Supabase (PostgreSQL + RLS + Auth)
**Hosting:** Vercel · **Mobile:** Capacitor (APK) · **Gráficos:** SVG nativo

## 🚀 Rodando localmente

```bash
npm install
cp .env.example .env   # preencha VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY
npm run dev            # http://localhost:5173
```
Sem `.env` o app abre normalmente; só as chamadas ao Supabase ficam inativas.

### Banco de dados
No **SQL Editor** do Supabase, rode em ordem:
1. [`docs/schema.sql`](docs/schema.sql) — tabelas, RLS, triggers.
2. [`docs/migrations/0002_add_event_date.sql`](docs/migrations/0002_add_event_date.sql)
3. [`docs/migrations/0003_recurrence_auto_confirm.sql`](docs/migrations/0003_recurrence_auto_confirm.sql)

Em **Authentication → URL Configuration**, adicione os Redirect URLs (`http://localhost:5173/**`
e a URL de produção).

## 📦 Scripts

| Comando | O que faz |
|---|---|
| `npm run dev` | Servidor de desenvolvimento (porta 5173) |
| `npm run build` | Build de produção em `dist/` |
| `npm run preview` | Pré-visualiza o build |

## ☁️ Deploy (Vercel)

Framework preset **Vite**; variáveis `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`.
`vercel.json` faz o fallback de rotas do SPA para `index.html`.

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

© 2026 **Pedro Bianco** · FinControl

</div>
