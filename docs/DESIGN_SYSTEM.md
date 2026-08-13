# DESIGN SYSTEM — FinControl 2.0

> **Fase 2** do rebuild. Tokens e regras visuais, **extraídos dos protótipos aprovados**
> (`docs/mockup.html`, `docs/mockup-web.html`) — valores reais, não inventados. Idioma: PT-BR ·
> Data: 09/08/2026.
>
> **Status:** rascunho para validação do Pedro. Ao fim, PARAR para aprovação (regra de ouro).
> Este documento vira o `:root` de tokens em código na implementação (pós-Fase 4).

---

## 1. Princípios (herdados da Fase 0)

1. **Hierarquia por peso e espaço, não por cor.** Um único "número herói" por tela.
2. **Cor só semântica** — verde=receita, vermelho=despesa, âmbar=alerta, vermelho-forte=atrasado,
   azul=info. A marca (íris/indigo) é **distinta** das semânticas e usada com parcimônia.
3. **Vidro só como acento**, com orçamento rígido (1–2 superfícies por tela), barrier layer p/
   contraste AA, fallback sólido e honra a `prefers-reduced-transparency`.
4. **Ícones 100% SVG** (proibido emoji como ícone).
5. **Dark + light completos**, ambos cidadãos de 1ª classe.
6. **Acessibilidade não-negociável:** contraste AA (≥4,5:1 texto normal), alvo de toque ≥44px.
7. **Sem webfont:** `system-ui` (cara de app nativo + compatível com CSP do WebView).
   Dinheiro sempre com `tabular-nums`.

---

## 2. Tokens de cor

Fonte da verdade: definidos em `:root` (light) e sobrescritos em `@media (prefers-color-scheme:
dark)` **e** num seletor `[data-theme]` para o toggle manual. Valores exatos dos mockups.

### 2.1 Marca e semânticas

| Token | Light | Dark | Uso |
|-------|-------|------|-----|
| `--brand` | `#6E56F0` | `#8271FF` | Marca, ação primária, links, seleção |
| `--brand-2` | `#8B77FF` | `#9B8BFF` | Gradiente/realce da marca |
| `--brand-ink` | `#FFFFFF` | `#FFFFFF` | Texto sobre a marca |
| `--brand-soft` | `rgba(110,86,240,.12)` | `rgba(130,113,255,.18)` | Fundo suave de destaque da marca |
| `--income` | `#0E9F6E` | `#2FD08A` | Receita (+) |
| `--income-soft` | `rgba(14,159,110,.13)` | `rgba(47,208,138,.16)` | Chip/fundo de receita |
| `--expense` | `#E23150` | `#FF6B85` | Despesa (−) |
| `--expense-soft` | `rgba(226,49,80,.12)` | `rgba(255,107,133,.16)` | Chip/fundo de despesa |
| `--warning` | `#D97706` | `#FBBF24` | Alerta / vence em breve |
| `--warning-soft` | `rgba(217,119,6,.14)` | `rgba(251,191,36,.16)` | Fundo de alerta |
| `--overdue` | `#DC2626` | `#FB7185` | Atrasado (derivado da data) |
| `--overdue-soft` | `rgba(220,38,38,.13)` | `rgba(251,113,133,.16)` | Fundo de atrasado |
| `--info` | `#3B6FE0` | `#7FA6FF` | Em aberto / informação neutra |
| `--info-soft` | `rgba(59,111,224,.13)` | `rgba(127,166,255,.16)` | Fundo de info |

> **Regra dos `-soft`:** fundos de chip/badge usam a versão `-soft`; o **texto/ícone** do chip
> usa a cor sólida correspondente. Nunca texto colorido sobre fundo colorido saturado.

### 2.2 Superfícies, texto e linhas

| Token | Light | Dark | Uso |
|-------|-------|------|-----|
| `--bg` | `#E9EAF2` | `#06070B` | Fundo mais externo (moldura) |
| `--app-bg` | `#F5F5FB` | `#0B0C12` | Fundo do app |
| `--surface` | `#FFFFFF` | `#14151D` | Cartões, superfície base |
| `--surface-2` | `#F2F2F9` | `#1B1D28` | Inputs, superfície recuada |
| `--surface-3` | `#EAEAF4` | `#232636` | Superfície mais recuada / hover |
| `--text` | `#15161D` | `#F3F4FA` | Texto primário |
| `--text-2` | `#585B6B` | `#A4A7B8` | Texto secundário |
| `--text-3` | `#8A8D9E` | `#6E7185` | Texto terciário / eyebrow |
| `--hairline` | `rgba(20,22,46,.09)` | `rgba(255,255,255,.09)` | Divisores e bordas sutis |

### 2.3 Vidro e sombra

| Token | Light | Dark |
|-------|-------|------|
| `--glass` | `rgba(255,255,255,.62)` | `rgba(22,24,34,.55)` |
| `--glass-solid` (fallback) | `rgba(255,255,255,.94)` | `rgba(22,24,34,.94)` |
| `--glass-border` | `rgba(255,255,255,.75)` | `rgba(255,255,255,.10)` |
| `--shadow-sm` | `0 1px 2px rgba(20,22,46,.06),0 1px 3px rgba(20,22,46,.04)` | `0 1px 2px rgba(0,0,0,.4)` |
| `--shadow-md` | `0 6px 20px rgba(20,22,46,.10)` | `0 8px 24px rgba(0,0,0,.45)` |
| `--shadow-lg` | `0 18px 50px rgba(20,22,46,.18)` | `0 22px 60px rgba(0,0,0,.6)` |

### 2.4 Ramp categórico (gráficos)

Usado nos doughnuts/legendas. **Só para categorias**, nunca para status.

| Token | Light | Dark |
|-------|-------|------|
| `--cat-1` | `#6E56F0` | `#8271FF` |
| `--cat-2` | `#2D9CF0` | `#4DA6F5` |
| `--cat-3` | `#12B886` | `#2FD08A` |
| `--cat-4` | `#F59F00` | `#FBBF24` |
| `--cat-5` | `#E64980` | `#F472A6` |
| `--cat-6` | `#20C4C4` | `#2DD4D4` |
| `--cat-7` | `#94A3B8` | `#94A3B8` |

---

## 3. Tipografia

**Stack:** `system-ui, -apple-system, "Segoe UI Variable Text", "Segoe UI", Roboto, sans-serif`.
**Dinheiro:** `font-variant-numeric: tabular-nums` (classes `.num`/`.amt`).

### 3.1 Escala (valores reais dos mockups → escala consolidada)

| Papel | Tamanho | Peso | Tracking | Onde aparece |
|-------|---------|------|----------|--------------|
| **Hero / número herói** | 35–40px | 800 | −0.03em | Saldo consolidado, valor no "Novo lançamento" |
| **Title XL** | 27px | 800 | −0.03em | Título de login |
| **Número grande** | 24px | 750 | −0.02em | Valor de fatura no card |
| **Heading** | 18–19px | 750 | −0.02em | Título de tela, top bar, sheet |
| **Valor de widget** | 21px | 780 | −0.02em | KPIs de widget |
| **Subhead** | 15–16px | 720–770 | −0.01em | Título de seção, valores de strip |
| **Body** | 14px | 650 | 0 | Descrição de linha, inputs |
| **Body sm** | 13px | 600 | 0 | Metadados, texto de apoio |
| **Caption** | 12–12.5px | 600 | 0 | Rótulos, subtítulos secundários |
| **Eyebrow / tiny** | 11px | 700 | +0.06–0.08em, UPPERCASE | Rótulos de seção ("ÚLTIMOS 6 MESES") |
| **Badge** | 10.5px | 700 | +0.02em | Status (aberto/pago/atrasado) |

> **Consolidação recomendada dos pesos:** os mockups usam 600/650/700/720/750/770/780/800.
> Para o DS em código, **snap** para **{600, 700, 750, 800}** (regular-forte, semibold, bold,
> extrabold) — reduz ruído sem mudar a percepção. Hero permanece 800.

### 3.2 Regras
- **Um número herói por tela** (o maior, 800). Nada mais compete em tamanho.
- Negativos de tracking só em textos grandes/bold; eyebrows e números de cartão usam tracking
  **positivo** (`+0.06em` a `+0.16em`).
- `line-height` apertado em títulos (~1.15), confortável em corpo (~1.5).

---

## 4. Espaçamento e layout

Os mockups usam espaçamento ad-hoc (2–26px). Para o DS, **consolidar numa escala base-4**:

| Token | Valor | Uso típico |
|-------|-------|------------|
| `--space-1` | 4px | gaps mínimos (ícone↔texto) |
| `--space-2` | 8px | gap interno de chip, entre linhas curtas |
| `--space-3` | 12px | padding de itens de lista |
| `--space-4` | 16px | gutter padrão, padding de card |
| `--space-5` | 20px | padding de card destacado |
| `--space-6` | 24px | separação de seções |
| `--space-8` | 32px | blocos maiores |
| `--space-12` | 48px | respiro de página |

**Layout mobile:** full-bleed com gutters de 16px; header compacto → herói → atalhos → widgets
→ listas; navegação em **bottom tab bar** (alcance do polegar).
**Layout web:** navegação lateral (sidebar) + conteúdo com `max-width ≈ 1100px`, gutters de 24px,
grid de cards responsivo (1–2–3 colunas conforme largura). *(larguras web = proposta a validar.)*

---

## 5. Raios e elevação

**Raios:** `--r-sm:10px` · `--r-md:14px` · `--r-lg:18px` · `--r-xl:24px` · **pill:** `999px`.

| Elemento | Raio |
|----------|------|
| Botões, inputs | `--r-md` (14) |
| Cards / widgets | `--r-lg` (18) |
| Bottom sheet / card herói / card de cartão | `--r-xl` (24) |
| Chips, badges, segmented | `999px` |

**Elevação:** `--shadow-sm` (chips, itens sutis) · `--shadow-md` (cards) · `--shadow-lg`
(sheets, modais, card de cartão em destaque). Dark mode usa sombras mais fortes (já nos tokens).

---

## 6. Camadas de vidro (receita técnica)

Implementação exata dos mockups (classe `.glass`):

```css
.glass{
  background: var(--glass);
  -webkit-backdrop-filter: blur(20px) saturate(1.5);
  backdrop-filter: blur(20px) saturate(1.5);
  border: 1px solid var(--glass-border);
}
/* Fallback: navegador/WebView sem backdrop-filter → superfície sólida */
@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))){
  .glass{ background: var(--glass-solid); }
}
```

**Regras firmes (orçamento de vidro):**
- **Máx. 1–2 superfícies de vidro por tela.** Blur **20px** + `saturate(1.5)` (não abaixar o
  blur — blur alto ajuda a legibilidade).
- ✅ **Onde:** top bar, bottom navigation, bottom sheet/modal, card de saldo do dashboard.
- ❌ **Onde não:** listas, formulários, tabelas, telas de relatório (texto denso).
- **Barrier layer:** o `--glass` já carrega alpha ≥ .55; sobre texto crítico, garantir piso de
  contraste AA (chip opaco atrás do rótulo se necessário).
- **Scrim de modal:** `rgba(6,7,11,.55)` + `blur(4px)` atrás do sheet.
- **Nunca animar o blur** continuamente (custo de GPU/bateria).

**Pendências do DS (mockups ainda não têm):**
- ❗ Adicionar `@media (prefers-reduced-transparency: reduce){ .glass{ background: var(--glass-solid); backdrop-filter:none } }`.
- ❗ **Toggle global "efeitos de vidro"** em Configurações → Aparência (cai para sólido).

---

## 7. Iconografia

- **100% SVG**, via sprite `<symbol id="i-...">` + `<use href="#i-...">` (padrão dos mockups).
- Traço/preenchimento herdam `currentColor` (`color: var(--text)` ou semântica).
- Tamanhos: `.icon` padrão (~18–20px), `.icon.sm` (~14px). Alinhar ao texto por `gap`.
- Sem emoji como ícone (princípio 4).

---

## 8. Componentes base

Cada componente lista **anatomia**, **tokens** e **estados**. (Marcações de tamanho vêm dos mockups.)

### 8.1 Botões
- **Primário** (`.btn`): altura **50px**, `--r-md`, `background: var(--brand)`, `--brand-ink`,
  `font 15/700`, `--shadow-md`. Estados: hover (leve elevação), pressed (scale 0.98), disabled
  (opacity .5), loading (spinner + texto).
- **Secundário/linha** (`.btn.line`): altura **44px** (piso de toque), transparente, texto
  `--brand`, sem sombra.
- Regra: **uma ação primária por tela/card** (Revolut).

### 8.2 Chips e segmented
- **Chip** (`999px`, `12.5px/650`, padding `7×13`): filtros ("Todos/Em aberto/Pago…"), seleção
  de categoria. Ativo = `--brand` sólido; inativo = `--surface` + `--hairline`.
- **Segmented** (`.seg`): abas Despesa/Receita/Transferência no "Novo lançamento"; `--r-sm`
  interno, indicador ativo sólido.

### 8.3 Campos de formulário
- **Input** (`.field`): label `12/650 var(--text-2)`; controle em `--surface-2`, `--r-md`,
  altura ~44px, `14px`. Foco: anel `--brand` (2px) + `--brand-soft`.
- **Amount input**: `--cur` (R$) em `--text-3`; `--val` grande **40px/800** (número herói do form).

### 8.4 Cards e widgets
- **Card** (`--surface`, `--r-lg`, padding `--space-4`, `--shadow-md`).
- **Widget/KPI**: rótulo `.wl 11.5/600 --text-2` → valor `.wv 21/780` → meta `.wm 11.5 --text-3`.
- **Hero** (dashboard): rótulo `12 --text-2` → **`.big 35/800 −0.03em`** → sub `12.5 --text-2`;
  pode ser superfície de vidro (1 das 2 permitidas).

### 8.5 Linha de lista (transações, vencimentos)
- Anatomia: título `.t 14/650` (ellipsis) + subtítulo `.s 12 --text-2` (categoria · vencimento ·
  chip de recorrência) + **valor à direita** `.amt 14.5/750 tabular-nums` (+ `small` secundário).
- Divisor: `--hairline`. Agrupar por dia/categoria quando fizer sentido.

### 8.6 Badge de status (semântico)
- `10.5/700`, `999px`, fundo `-soft` + texto sólido da semântica:
  **em aberto** → `--info` · **pago** → `--income` · **atrasado** → `--overdue` ·
  **vence em breve** → `--warning`. "Atrasado" é **derivado da data** (§ESCOPO 1.3).

### 8.7 Card de cartão de crédito
- Superfície colorida (gradiente da bandeira/banco), `--r-xl`, `--shadow-lg`. Anatomia:
  banco `14/750` + bandeira `12/800 tracking .14em` → número `•••• 4821` (`tracking .16em`,
  `tabular-nums`) → fatura atual / disponível. **Fatura atual e limite disponível são o herói**
  (ESTUDO §1.1); gráfico é secundário ou ausente.

### 8.8 Navegação
- **Top bar** e **bottom nav**: superfícies de vidro (`.glass`), sticky. Bottom nav com 4–5
  destinos + FAB central "Novo lançamento" (`--brand`). Item ativo = `--brand`; inativo `--text-3`.
- **Web**: sidebar fixa com os mesmos destinos; conteúdo à direita.

### 8.9 Bottom sheet / modal
- Sheet `.glass`, `--r-xl` no topo, handle, `--shadow-lg`; scrim atrás (§6). Título `18/750`.
  Entrada por `transform: translateY` (não animar blur).

### 8.10 Gráficos
- **Doughnut** (despesas por categoria): ramp `--cat-1..7`, total no centro (`800`), legenda com
  valor `tabular-nums`.
- **Barras** (Receita × Despesa, 6 meses): pares receita(`--income`)/despesa(`--expense`), labels
  de mês em `--text-3 9–11px`.
- **Progresso de orçamento**: barra gasto/limite; **>100% em `--overdue`/`--warning`**.
- Estética: gráfico que **conta uma história**, sem decoração gratuita (Copilot).

---

## 9. Microinterações

- **Duração:** 150–250ms. **Easing:** `--tick: cubic-bezier(.22,.61,.36,1)`.
- **Animar só** `transform` e `opacity` (aceleradas por GPU).
- **Nunca animar** `backdrop-filter`/blur, nem `width/height/top/left` em loop.
- Padrões: pressed `scale(.98)`; entrada de sheet `translateY`; troca de aba do segmented com
  indicador deslizante; toast sobe + fade. Feedback tátil (haptics) no APK.

---

## 10. Acessibilidade (AA)

- **Contraste:** ≥4,5:1 texto normal; ≥3:1 texto grande (≥18px/700). Validar cada par
  texto×fundo, inclusive sobre vidro (pior caso = parte clara do fundo).
- **Alvo de toque:** ≥44px (botão linha já é 44; primário 50).
- **Foco visível:** anel `--brand` de 2px em todos os interativos (teclado).
- **Preferências do SO:** honrar `prefers-color-scheme` (tema), `prefers-reduced-transparency`
  (vidro→sólido), `prefers-contrast` (bordas mais fortes), `prefers-reduced-motion` (cortar
  microinterações).
- **Cor nunca sozinha:** status sempre tem **texto + cor** (não só cor).

---

## 11. Como isso vira código (para a Fase 3+)

- Tokens em `:root`; dark via `@media (prefers-color-scheme: dark)` **+** `[data-theme="dark"]`
  para o toggle manual vencer. Toggle de tema e de vidro persistidos (localStorage `fc-theme`).
- `@supports not (backdrop-filter…)` → fallback sólido (já especificado).
- **Sem webfont** (CSP do WebView + cara nativa): `system-ui`.
- Convenção de nomes: `--space-*`, `--r-*`, `--shadow-*`, semânticas `--income/--expense/…`,
  marca `--brand*`, ramp `--cat-*`. Componentes com classes utilitárias enxutas (como nos mockups).

---

## 12. Pendências do Design System

- ✅ **Larguras do layout web**: `max-width ≈ 1100px`, grid 1–2–3 colunas (aceito 09/08/2026).
- ✅ **Snap de pesos** para {600,700,750,800} (aceito 09/08/2026).
- ❗ **Faltando nos mockups, entra no DS:** `prefers-reduced-transparency` + **toggle de vidro**
  em Configurações. (Requisito, não pendência — registrado.)

---

## 13. Definição de pronto da Fase 2

Fecha quando Pedro validar os tokens (§2–§5), as regras de vidro (§6) e os componentes base (§8),
e responder as pendências da §12. Em seguida: **Fase 3 — Arquitetura e dados** (fechar tecnologia
de front; modelar o schema novo sobre o Supabase; `docs/ARQUITETURA.md` + migrations).
```
