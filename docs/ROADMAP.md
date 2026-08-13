# ROADMAP — FinControl 2.0

> **Fase 4** do rebuild. Sequência de entrega em milestones **M1..M8**, com entregáveis,
> dependências, critérios de aceite, estimativa, definição de pronto e riscos. Idioma: PT-BR ·
> Data: 10/08/2026.
>
> **Status:** rascunho para validação do Pedro. Após aprovação, **a implementação começa no M1**
> (até aqui nenhuma linha de código de aplicação foi escrita — regra de ouro).
> Base: `docs/ESCOPO.md` (o quê), `docs/DESIGN_SYSTEM.md` (visual), `docs/ARQUITETURA.md` +
> `docs/schema.sql` (como/dados).

---

## 0. Como ler

- **MVP = M1→M8.** O que é "depois" está no **Backlog pós-MVP** (§4).
- **Estimativas** são de esforço para **um dev solo**, em faixas de semanas, **relativas** — não
  são prazo de calendário (dependem da sua disponibilidade). Servem para ordenar e dimensionar.
- Cada milestone só começa quando as **dependências** estão prontas e passa pela **Definição de
  Pronto global** (§1) + seus critérios de aceite.

---

## 1. Definição de Pronto (DoD) — vale para TODO milestone

Um milestone só é "pronto" quando, além dos seus critérios específicos:
- ✅ Funciona em **tema claro e escuro**, com contraste **AA** e alvos de toque **≥44px**.
- ✅ Honra `prefers-reduced-transparency`, `prefers-reduced-motion` e o **toggle de vidro**.
- ✅ **Isolamento por usuário (RLS)** validado onde houver dado novo.
- ✅ Sem **regressão** nos critérios de aceite dos milestones anteriores.
- ✅ Passa os itens aplicáveis do **checklist de armadilhas** (ESTUDO §3.7 / ESCOPO §1).
- ✅ Estados **vazio / carregando / erro** tratados nas telas entregues.
- ✅ Deploy no **Vercel** verde; PWA continua instalável.

---

## 2. Milestones

### M1 — Fundação · *~1–1,5 sem*
**Objetivo:** esqueleto do app rodando e publicável.
**Entregáveis:** scaffold Vue 3 + Vite; tokens do Design System em CSS (`:root` light/dark +
`[data-theme]`); componentes base do DS (botão, chip, campo, card, sheet, badge, top bar, bottom
nav); Vue Router + Pinia; client Supabase (env via `api/env.js` no Vercel); PWA base (manifest +
service worker); toggle de tema + toggle de vidro; pipeline de deploy Vercel; **migration 0001
aplicada** no Supabase (schema de `schema.sql`).
**Dependências:** nenhuma.
**Aceite:** app-shell instalável; navegação entre telas (vazias) funciona; tokens aplicados;
deploy no Vercel abre.
**Riscos:** configurar env/CSP do Vercel + WebView; mitigado cedo por ser M1.

### M2 — Autenticação e perfil · *~1 sem*
**Objetivo:** entrar com segurança, isolado por usuário.
**Entregáveis:** login, **cadastro aberto**, reset de senha (Supabase Auth); guarda de rotas;
estado de sessão (Pinia); perfil (nome, `prefs`); trigger `handle_new_user` em uso.
**Dependências:** M1.
**Aceite:** cadastrar → logar → deslogar; **usuário A não vê dados de B** (teste RLS).
**Riscos:** fluxo de reset por e-mail; validar templates do Supabase.

### M3 — Contas, carteiras, extrato, transferências e categorias · *~1,5–2 sem*
**Objetivo:** cadastros base + movimento de caixa entre contas.
**Entregáveis:** CRUD de **contas** (corrente/poupança/carteira, banco, cor); **saldo por conta**
e **saldo consolidado** (view); **extrato por conta** (`account_ledger`, com saldo corrente);
**transferências** (tabela `transfers`); **arquivar**; CRUD de **categorias + subcategorias**
(começando vazio).
**Dependências:** M2.
**Aceite:** criar contas e ver saldos/extrato corretos; **transferência não infla receita/
despesa**; criar categorias/subcategorias.
**Riscos:** correção do saldo corrente na view; cobrir com casos de teste.

### M4 — Cartões e faturas · *~2 sem* · **(subdomínio mais complexo)**
**Objetivo:** modelar fatura por competência, limite e pagamento por caixa.
**Entregáveis:** CRUD de **cartões**; compra no cartão; **cálculo de competência** (compra vs
`closing_day`); **fatura** (`card_invoices`) + lançamentos; **limite disponível** (view);
**pagar fatura** (evento de caixa que libera limite e **não** vira despesa de categoria).
**Dependências:** M3 (contas, categorias).
**Aceite (checklist do cartão):** compra no cartão não mexe no saldo; compra após o fechamento
cai na fatura seguinte; pagamento de fatura não aparece como despesa por categoria; limite
disponível bate.
**Riscos:** regras de borda (fecha 30/31 em fev → último dia do mês); **maior fonte de bug** →
priorizar testes de aceite aqui.

### M5 — Lançamentos, contas a pagar, receitas, recorrência e parcelamento · *~2–2,5 sem*
**Objetivo:** registrar tudo, com previsto×realizado e recorrência.
**Entregáveis:** fluxo **"Novo lançamento"** (despesa/receita/transferência) em ≤3 toques;
despesa à vista (conta) e no cartão; **contas a pagar** (status, **atrasado derivado**, marcar
pago com previsto×realizado); **receitas** (fixa/extra, previsto×realizado); **recorrência
personalizada** (regra + materialização **idempotente**); **parcelamento** (N lançamentos nas
competências certas).
**Dependências:** M3, M4.
**Aceite:** lançar em ≤3 toques; recorrência materializa sem duplicar; parcelas nas competências
certas; "atrasado" reflete a data sem gravar status.
**Riscos:** idempotência da materialização; timezone/`month_ref` → testar virada de mês.

### M6 — Dashboard, orçamento e metas · *~1,5–2 sem*
**Objetivo:** a visão do mês + acompanhamento.
**Entregáveis:** **dashboard** (saldo consolidado herói, receitas/despesas, a pagar, faturas,
próximos vencimentos, **despesas por categoria** doughnut, **receita × despesa** 6 meses);
**orçamento por categoria** (barras, view `budget_usage`, >100% em alerta); **metas de poupança**
+ aportes (marcador **ou** transferência real) + widget de progresso.
**Dependências:** M5 (dados para os gráficos).
**Aceite:** trocar o mês recalcula widgets de competência; consolidado é caixa; nenhum widget
conta transferência; orçamento e metas corretos.
**Riscos:** performance dos gráficos no WebView; usar Chart.js com dados já agregados.

### M7 — Relatórios, import, backup e busca · *~2 sem*
**Objetivo:** analisar e trocar dados.
**Entregáveis:** relatórios **por categoria** + **fluxo de caixa** (depois previsto×realizado e
evolução); **export CSV/PDF**; **import XLS/CSV** com **preview + validação** (sem blocos
hardcoded); **backup/restore** formato 2.0; **busca global** simples.
**Dependências:** M5, M6.
**Aceite:** export/import round-trip sem corromper acento/número; import rejeita linhas inválidas
sem gravar parcial; backup restaura o estado.
**Riscos:** heterogeneidade de planilhas → preview/validação obrigatórios; PDF no WebView.

### M8 — Polimento, PWA e APK · *~1,5–2 sem*
**Objetivo:** acabamento e presença na Play Store.
**Entregáveis:** microinterações (150–250ms, `--tick`); **estados vazio/loading/erro** revisados
em todas as telas; acessibilidade AA final; performance no WebView (orçamento de vidro); PWA
completo (Lighthouse); **empacotar Capacitor → APK** e publicar.
**Dependências:** M1–M7.
**Aceite:** Lighthouse PWA verde; **APK instala e roda** em Android real; estados de borda
cobertos; sem regressões.
**Riscos:** biometria/notificação local variam por plugin (ficam no **backlog pós-MVP**, não
bloqueiam o APK); WebView antigo menos tolerante a blur → toggle de vidro cobre.

---

## 3. Dependências (visão geral)

```mermaid
flowchart LR
  M1 --> M2 --> M3 --> M4 --> M5 --> M6 --> M7 --> M8
  M3 --> M6
  M4 --> M6
```

**Estimativa total (esforço solo, relativo):** ~**13–16 semanas** de trabalho efetivo. É faixa de
esforço, não calendário — ajustável à sua disponibilidade.

---

## 4. Backlog pós-MVP (explicitamente fora do M1–M8)

Do ESCOPO §12/§13 e da Fase 3, entram depois: **import OFX**; **notificações de vencimento**
(local, via Capacitor); **biometria/PIN**; **sync de escrita offline** (outbox); **patrimônio
líquido** (net worth); **tags** (múltiplos rótulos); **pagamento parcial de fatura**; **conta
compartilhada**; **conciliação bancária**; **anexar comprovante**; **estorno/reembolso** de cartão.

---

## 5. Riscos transversais e mitigação

| Risco | Mitigação |
|-------|-----------|
| Cartão/competência é a maior fonte de bug | Testes de aceite do cartão **no M4**, cedo |
| `month_ref`/timezone na virada de mês | `text 'YYYY-MM'`; testes de borda no M5 |
| Vidro/blur em Android fraco | Orçamento de performance (Fase 2) + toggle de vidro |
| Import de planilha heterogênea | Preview + validação obrigatórios (M7) |
| Offline de escrita adiado | Repositórios abstraem a fonte → adicionar sync sem reescrever UI |
| Escopo crescendo (creep) | Backlog pós-MVP explícito (§4); mudanças passam por validação |

---

## 6. Definição de pronto da Fase 4

Fecha quando Pedro validar os milestones, a ordem e as estimativas. **Aprovadas as Fases 0–4, a
implementação começa no M1.** A partir daí, cada milestone é entregue e validado como os documentos
das fases (parar ao fim de cada um).
```
