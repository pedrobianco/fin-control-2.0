# ARQUITETURA E DADOS — FinControl 2.0

> **Fase 3** do rebuild. Fecha a **tecnologia de front**, o **modelo de dados** (schema novo do
> zero sobre o Supabase), o **ER**, a estratégia **offline-first** e a **estrutura de pastas**.
> DDL completo em [`schema.sql`](schema.sql). Idioma: PT-BR · Data: 09/08/2026.
>
> **Status:** rascunho para validação do Pedro. Ao fim, PARAR para aprovação (regra de ouro).
> **Infra fixada por Pedro:** Supabase (Postgres + RLS + Auth) + Vercel. Banco **recriado do
> zero**, sem migração de legado.

---

## 1. Decisões desta fase (resumo)

| Tema | Decisão | Justificativa curta |
|------|---------|---------------------|
| **Front** | **Vue 3 + Vite** (SPA estático, PWA) | Escolha do Pedro (10/08/2026). Reativo e leve, ecossistema grande, bom no WebView; Supabase/Chart.js/SheetJS são agnósticos. |
| **Backend** | Supabase (fixo) | Postgres + RLS + Auth já contratados; isolamento por usuário nativo. |
| **Hosting** | Vercel (fixo) | Build estático servido em CDN. |
| **APK** | Capacitor envolve o build estático | Reaproveita 100% do web; plugins p/ notificação local e biometria (pós-MVP). |
| **Offline** | MVP: online + **cache de leitura** (IndexedDB/Dexie); outbox de escrita + sync num milestone seguinte | App pessoal, 1 usuário/conta → conflito raro; faseia a complexidade. |
| **Modelo** | **Ledger único de competência** (`transactions`) + `transfers`, `card_invoices`, `recurrence_rules`, `goals` separados | Implementa caixa×competência estruturalmente; transferência e pagamento de fatura ficam fora dos relatórios de categoria por construção. |

---

## 2. Tecnologia de front (decisão a confirmar)

Restrições que guiaram: **client-side renderizável** (nada de SSR em runtime — precisa rodar
dentro de WebView e offline), **estático no Vercel**, **empacotável no Capacitor**, **PWA**,
bom desempenho em Android fraco (orçamento de vidro/blur da Fase 2).

| Critério | Vanilla JS | **Svelte + Vite** | Vue 3 + Vite | React + Vite |
|----------|-----------|-------------------|--------------|--------------|
| Runtime no bundle | 0, mas tudo manual | **~mínimo (compila embora)** | pequeno | maior |
| Reatividade / estado | manual | **nativa (runes/stores)** | nativa | hooks + libs |
| Perf no WebView fraco | ok, mas cresce mal | **ótima** | boa | boa/média |
| Velocidade p/ dev solo | baixa (boilerplate) | **alta** | alta | média |
| Ecossistema | N/A | menor (irrelevante aqui) | grande | **o maior** |
| PWA/estático/Capacitor | ✅ | ✅ | ✅ | ✅ |

**Escolha do Pedro: Vue 3 + Vite** (SPA). Bibliotecas agnósticas do domínio: `@supabase/
supabase-js` (dados/auth), **Chart.js** (gráficos, já usado no app antigo), **SheetJS/xlsx**
(import XLS/CSV), **Dexie** (IndexedDB p/ cache de leitura), `vite-plugin-pwa` (service worker +
manifest), **Vue Router** (SPA) e **Pinia** (estado).

> ✅ **Decidido (10/08/2026): Vue 3 + Vite.** A tabela acima mantém a comparação como registro;
> o schema e as regras de domínio independem de framework.

---

## 3. Arquitetura de alto nível

```mermaid
flowchart TD
  subgraph Cliente["Cliente (SPA Vue — web/PWA/Capacitor)"]
    UI["UI + Design System (tokens Fase 2)"]
    Store["Stores / estado reativo"]
    Repo["Camada de dados (repositórios)"]
    Local["Espelho local (IndexedDB/Dexie) + Outbox"]
    SW["Service Worker (PWA cache)"]
    UI --> Store --> Repo
    Repo --> Local
    Repo <--> SW
  end
  subgraph Supabase["Supabase"]
    Auth["Auth (email/senha)"]
    PG[("Postgres + RLS")]
    RT["Realtime (opcional pós-MVP)"]
  end
  Repo <-->|"@supabase/supabase-js"| Auth
  Repo <-->|"CRUD (online) / sync"| PG
  Local -.->|"pull-sync ao reconectar"| PG
  Capacitor["Capacitor (APK) — plugins nativos (pós-MVP)"] -.-> UI
  Vercel["Vercel (build estático + CDN)"] --> Cliente
```

**Fluxo de dados:** a UI lê dos *stores*, que são alimentados pela camada de repositórios. O
repositório lê primeiro do **espelho local** (resposta instantânea, funciona offline) e sincroniza
com o Postgres. Mutações vão para o **outbox** e são confirmadas no servidor; ao reconectar,
`pull-sync` reconcilia por `updated_at` (LWW). O **RLS** garante isolamento por usuário em toda
query.

---

## 4. Princípios de modelagem (como o schema honra o domínio)

- **Caixa × competência:** todo lançamento tem `competence_month` (competência) e `cash_date`
  (caixa, nulo enquanto pendente). Relatórios de categoria usam competência; saldo de conta usa caixa.
- **Cartão não mexe no caixa no ato:** compra no cartão = `transactions` com `card_id`/`invoice_id`
  e **sem** `cash_date`. O caixa só se move no **pagamento da fatura** (`card_invoices.paid_*`).
- **Transferência fora dos relatórios:** tabela `transfers` própria (não é `transactions`) →
  nunca entra em receita/despesa por construção.
- **Pagamento de fatura não é despesa de categoria:** registrado em `card_invoices`, não como
  `transactions` categorizado → não dobra o gasto.
- **"Atrasado" é derivado:** não existe coluna; é `due_date < today AND status = 'pending'`.
- **Recorrência por regra:** `recurrence_rules` materializa `transactions` idempotentemente por
  `(recurrence_rule_id, competence_month)`.
- **Parcelamento:** N `transactions` com `installment_group_id` + `installment_current/total`.
- **Previsto × realizado:** `amount` (previsto) + `paid_amount` (realizado, nulo até liquidar).

---

## 5. Modelo de dados

Todas as tabelas têm `id uuid pk`, `user_id uuid` (→ `auth.users`), `created_at`, `updated_at`,
**RLS** `user_id = auth.uid()` (select/insert/update/delete) e trigger de `updated_at`. Tipos
monetários em `numeric(14,2)`. `month_ref`/`competence_month` em `text` `'YYYY-MM'`. DDL exato em
[`schema.sql`](schema.sql).

### 5.1 `profiles`
Perfil do usuário. Criado por trigger `handle_new_user()` no signup.
`name`, `monthly_income numeric null`, `prefs jsonb` (tema, efeitos de vidro, moeda).

### 5.2 `accounts` (contas e carteiras)
`name`, `bank text`, `type account_type` (`checking|savings|cash|investment`), `initial_balance
numeric`, `color`, `icon`, `include_in_consolidated bool default true`, `archived bool`.
Índice `(user_id, archived)`.

### 5.3 `cards` (cartões de crédito)
`name`, `brand`, `bank`, `limit_amount numeric`, `closing_day int (1..31)`, `due_day int (1..31)`,
`color`, `last4 text`, `archived bool`. Checks nos dias.

### 5.4 `categories` (com subcategorias)
`name`, `kind category_kind` (`expense|income`), `color`, `icon`, `parent_id uuid null → categories`
(subcategoria), `archived bool`. Índice `(user_id, kind, archived)`.

### 5.5 `budgets` (orçamento por categoria/mês)
`category_id → categories`, `month_ref text`, `limit_amount numeric`.
**Unique** `(user_id, category_id, month_ref)`.

### 5.6 `transactions` (ledger de competência — coração)
| Coluna | Tipo | Nota |
|--------|------|------|
| `type` | `txn_type` (`expense|income`) | transferências ficam em `transfers` |
| `description` | text | |
| `amount` | numeric(14,2) | **previsto**/valor definido (≥ 0) |
| `paid_amount` | numeric null | **realizado** (nulo até liquidar) |
| `category_id` | uuid null → categories | null p/ receita sem categoria |
| `account_id` | uuid null → accounts | conta de caixa (destino p/ receita; pagadora p/ despesa à vista); **null** p/ despesa no cartão |
| `card_id` | uuid null → cards | preenchido só p/ despesa no cartão |
| `invoice_id` | uuid null → card_invoices | fatura a que a compra pertence |
| `competence_month` | text `'YYYY-MM'` | competência (not null) |
| `cash_date` | date null | caixa; null enquanto pendente |
| `due_date` | date null | vencimento (contas a pagar) |
| `status` | `txn_status` (`pending|cleared`) | `cleared` quando há `cash_date` |
| `installment_group_id` | uuid null | agrupa parcelas |
| `installment_current` / `installment_total` | int null | `current ≤ total` |
| `recurrence_rule_id` | uuid null → recurrence_rules | origem recorrente |
| `notes` | text null | |
| `archived` | bool | |

Índices: `(user_id, competence_month)`, `(user_id, account_id, cash_date)`,
`(user_id, card_id, invoice_id)`, `(user_id, status, due_date)`,
`(recurrence_rule_id, competence_month)` **unique** (idempotência da materialização).

### 5.7 `transfers` (par espelhado)
`from_account_id → accounts`, `to_account_id → accounts`, `amount`, `date`, `description`.
Check `from ≠ to`. Índices por conta. **Nunca** aparece em relatórios de receita/despesa.

### 5.8 `card_invoices` (faturas)
`card_id → cards`, `competence_month text`, `closing_date date`, `due_date date`,
`status invoice_status` (`open|closed|paid`), `paid_amount numeric null`, `paid_date date null`,
`paid_from_account_id uuid null → accounts`. **Unique** `(user_id, card_id, competence_month)`.
Pagar a fatura preenche `paid_*` → evento de caixa na conta pagadora (libera limite; não é
despesa de categoria).

### 5.9 `recurrence_rules` (recorrência personalizada)
`kind` (`expense|income`), `description`, `amount`, `category_id null`, `account_id null`,
`card_id null`, `frequency recur_frequency` (`daily|weekly|biweekly|monthly|yearly|custom`),
`interval_n int default 1`, `anchor_day int null` (dia do mês/semana), `start_date date`,
`end_date date null`, `active bool`. Materializa `transactions` por período (idempotente).

### 5.10 `goals` (metas de poupança) e `goal_contributions` (aportes)
`goals`: `name`, `target_amount`, `target_date date null`, `linked_account_id null`, `archived`.
`goal_contributions`: `goal_id → goals`, `amount`, `date`, `transfer_id uuid null → transfers`
(preenchido quando o aporte move dinheiro real; nulo quando é só marcador). Aporte **não** conta
como despesa de categoria.

### 5.11 Views derivadas (cálculo, não armazenam estado)
- **`account_ledger`** (extrato por conta): UNION de `transactions` liquidadas da conta +
  `transfers` que tocam a conta + `card_invoices` pagas pela conta + `goal_contributions` reais,
  ordenado por data, com **saldo corrente** acumulado a partir de `initial_balance`.
  *(Implementação M3: calculado no **cliente** a partir de `accounts` + `transfers` — mais
  amigável ao offline-first; as demais fontes de evento entram em M4/M5. Views SQL ficam opcionais.)*
- **`account_balance`**: `initial_balance` ± eventos de caixa = saldo atual (e consolidado).
- **`card_available_limit`**: `limit_amount − (faturas abertas + ciclo atual não faturado)`.
- **`budget_usage`**: gasto por competência ÷ `limit_amount` por categoria/mês (>100% = alerta).

---

## 6. Diagrama ER

```mermaid
erDiagram
  profiles ||--o{ accounts : tem
  profiles ||--o{ cards : tem
  profiles ||--o{ categories : tem
  categories ||--o{ categories : "subcategoria (parent_id)"
  accounts ||--o{ transactions : "caixa (account_id)"
  cards ||--o{ transactions : "cartão (card_id)"
  cards ||--o{ card_invoices : gera
  card_invoices ||--o{ transactions : agrupa
  categories ||--o{ transactions : classifica
  categories ||--o{ budgets : orça
  recurrence_rules ||--o{ transactions : materializa
  accounts ||--o{ transfers : origem_destino
  accounts ||--o{ card_invoices : "paga (paid_from_account_id)"
  goals ||--o{ goal_contributions : recebe
  transfers ||--o| goal_contributions : "aporte real"
```

---

## 7. Regras do ESCOPO → onde vivem no schema (rastreabilidade)

| Regra (ESCOPO) | Implementação |
|----------------|---------------|
| Compra no cartão não mexe no saldo | `transactions.card_id` sem `cash_date`; caixa só em `card_invoices.paid_*` |
| Compra após fechamento → fatura seguinte | Cálculo de `competence_month` a partir de `purchase_date` vs `cards.closing_day` (na app) |
| Parcela nas competências certas | N `transactions` com `installment_group_id` |
| Mês duplicado idempotente | Substituído por materialização única `(recurrence_rule_id, competence_month)` |
| Pagamento de fatura ≠ despesa | `card_invoices.paid_*` (não é `transactions` categorizado) |
| Transferência ≠ receita/despesa | Tabela `transfers` separada |
| "Atrasado" derivado | `due_date < today AND status='pending'` (sem coluna) |
| Previsto × realizado | `amount` vs `paid_amount` |
| `month_ref` sem bug de fuso | `text 'YYYY-MM'`, nunca derivar de timestamp com timezone |

---

## 8. Offline-first (estratégia)

- **Leitura:** repositórios servem do espelho local (Dexie/IndexedDB); a UI nunca espera a rede.
- **Escrita:** grava local + enfileira no **outbox**; confirma no Supabase quando online.
- **Sync:** ao abrir/reconectar, `pull` das linhas com `updated_at >` último sync; **LWW** por
  `updated_at`. App pessoal (1 usuário/conta) → conflitos raros; caso a caso o servidor vence.
- **PWA:** `vite-plugin-pwa` (Workbox) para app-shell offline + manifest instalável.
- **Faseamento realista:** M1 online + **cache de leitura**; outbox de escrita e sync completo
  num milestone seguinte (evita complexidade cedo demais). *(Detalhe do roadmap, Fase 4.)*

---

## 9. Estrutura de pastas (proposta, para Svelte + Vite)

```
fincontrol/
├── index.html
├── vite.config.js            # + vite-plugin-pwa
├── capacitor.config.ts       # wrapper APK (pós-MVP)
├── public/                    # manifest, ícones, favicon
├── supabase/
│   └── migrations/            # 0001_init.sql (= docs/schema.sql)
├── src/
│   ├── assets/app.css         # tokens do Design System (:root light/dark)
│   ├── main.js                # bootstrap (createApp + Pinia + Router)
│   ├── App.vue
│   ├── router/                # Vue Router (rotas das telas)
│   ├── stores/                # Pinia (mês atual, sessão, dados)
│   ├── lib/
│   │   ├── supabase.js        # client (env do Vercel)
│   │   ├── db/                # Dexie (cache de leitura) + sync (milestone seguinte)
│   │   ├── repos/             # accounts, cards, transactions, invoices, goals…
│   │   ├── domain/            # regras: competência, fatura, recorrência, parcelas
│   │   └── charts/            # wrappers Chart.js
│   ├── components/            # componentes base do DS (botão, chip, sheet…) .vue
│   ├── views/                 # telas: Dashboard, Contas, Cartões, Extrato… .vue
│   └── icons/                 # sprite SVG
└── api/
    └── env.js                 # serverless Vercel: injeta SUPABASE_URL + ANON_KEY
```

---

## 10. Plano de migrations

- `supabase/migrations/0001_init.sql` — enums, tabelas, constraints, índices, RLS, triggers
  (`updated_at`, `handle_new_user`). É o [`schema.sql`](schema.sql) desta fase.
- `0002_views.sql` — views derivadas (§5.11).
- (sem seed de categorias — decisão 10/08/2026: usuário **começa vazio** e cria as próprias.)
- **Aplicar só após aprovação das Fases 0–4.**

---

## 11. Decisões da Fase 3 — resolvidas (10/08/2026)

- **Front:** Vue 3 + Vite (SPA/PWA).
- **Gráficos:** Chart.js.
- **Offline no MVP:** online + **cache de leitura**; outbox de escrita + sync num milestone seguinte.
- **`transfers`:** tabela **dedicada** (não par espelhado dentro de `transactions`).
- **Categorias:** usuário **começa vazio** e cria as próprias (sem seed no signup).

---

## 12. Definição de pronto da Fase 3

Fecha quando Pedro validar a **stack de front** (§2), o **modelo de dados** (§5) + `schema.sql`,
o **ER** (§6) e a estratégia **offline** (§8), e responder a §11. Em seguida: **Fase 4 — Roadmap**
(`docs/ROADMAP.md`, milestones M1..M8, critérios de aceite, riscos).
```
