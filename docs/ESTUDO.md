# ESTUDO CONSOLIDADO — FinControl 2.0

> **Fase 0** do rebuild. Documento de pesquisa e decisão. **Nenhum código de aplicação foi escrito nesta fase.**
> Data: 09/08/2026 · Autor: pesquisa assistida · Idioma: PT-BR

---

## Sumário executivo (TL;DR)

| Tema | Conclusão principal |
|------|---------------------|
| **Referências visuais** | O padrão vencedor em fintech é **hierarquia por peso e espaço, não por cor**: um "número herói" no topo, cartões de produto com uma única ação primária, listas densas mas escaneáveis e cor usada apenas para semântica (receita/despesa/alerta). Nubank, Wise e Monarch convergem nisso. |
| **Liquid Glass / Glassmorphism** | Usar como **acento pontual** (top bar, bottom sheet, card de saldo), **nunca** em superfícies de texto denso. Exige camada de contraste ("scrim"/barrier layer), blur alto (não baixo) e respeito a `prefers-reduced-transparency`. Blur é caro no mobile — limitar a 1–2 superfícies na tela. |
| **Domínio** | O risco #1 é confundir **regime de caixa × competência**. Lançamento no cartão **não** reduz o saldo bancário no ato; ele entra na **fatura** (competência) e só afeta o caixa quando a fatura é paga. Parcela futura, mês duplicado e transferência espelhada são as demais armadilhas. |
| **Stack híbrida (APK)** | Recomendação: **PWA sólido como base + Capacitor como wrapper** para gerar o APK e publicar na Play Store. Maximiza reaproveitamento do código web (100%), dá acesso a notificações locais e biometria via plugins, e é o caminho de menor esforço para quem já constrói uma web app. |

---

## 1. Pesquisa de referências visuais

### 1.1 Apps financeiros analisados

| App | O que fazem muito bem | Padrão para roubar |
|-----|-----------------------|--------------------|
| **Nubank** | Design system próprio (NuDS) com 100+ componentes, foco em acessibilidade. A home é composta por **Widgets** (janelas para produtos: cartão, conta, poupança) + **Shortcuts** (atalhos de navegação). Atualização recente **deu mais destaque ao valor da fatura atual e ao limite disponível** e **removeu o gráfico de gastos de 30 dias**, padronizando fundo branco para melhor leitura. | Home = widgets de produto + atalhos. Na tela de cartão, **fatura atual e limite disponível são o herói**; gráfico é secundário. |
| **Organizze** (BR) | Fluxo de lançamento rápido, separação clara entre "previsto" e "realizado", visão de contas e cartões unificada. | Distinção visual previsto × realizado; lançamento em ≤ 3 toques. |
| **Mobills** (BR) | Orçamento por categoria com barras de progresso, planejamento mensal. | Barra de progresso de orçamento por categoria (gasto/limite). |
| **Wise** | Densidade alta com respiro; hierarquia tipográfica forte; multi-moeda sem poluição. | Listas densas porém escaneáveis; tipografia carrega a hierarquia. |
| **Revolut** | Microinterações e feedback tátil; cards de produto com ação primária única; dark mode nativo. | Uma ação primária por card; animações curtas com propósito. |
| **YNAB** | Filosofia de orçamento base-zero, controle manual, disciplina. | Cada real "tem um destino"; orçamento como cidadão de 1ª classe. |
| **Monarch Money** | Considerado o dashboard **mais moderno e limpo** do segmento; consolida caixa, crédito e investimentos em **uma visão de patrimônio líquido**; forte em tendências. | Dashboard consolidado (net worth) + tendências e comparativos temporais. |
| **Copilot Money** | Categorização inteligente, estética "data science", gráficos como narrativa. | Gráfico que conta uma história, não só decora. |

O mercado premium de 2025 consolidou-se em torno de três arquétipos: **YNAB (o "personal trainer")**, **Monarch (o "consultor de patrimônio")** e **Copilot (o "cientista de dados")** — três formas válidas de organizar a informação, todas úteis como referência de tom.

### 1.2 Referências de craft / design system

| Fonte | O que extrair |
|-------|---------------|
| **Apple HIG** | Áreas de toque ≥ 44pt, clareza acima de decoração, respeito a preferências de acessibilidade do sistema. |
| **Material Design 3** | Tokens semânticos, elevação/estados, `dynamic color`, tratamento de dark mode e componentes (bottom sheet, chips, FAB). |
| **Linear** | Densidade sofisticada, tipografia precisa, dark mode como cidadão de 1ª classe, microinterações sutis e rápidas. |
| **Vercel / Geist** | Minimalismo funcional, escala tipográfica e de espaçamento disciplinada, contraste alto sem gradiente gratuito. |
| **Mobbin / Dribbble / Behance** | Bancos de referência de fluxos reais (Mobbin) e de exploração visual (Dribbble/Behance) — usar para **fluxos e layout**, não copiar telas isoladas descoladas de contexto. |

> ⚠️ **Nota sobre Dribbble/Behance:** ótimos para inspiração de acabamento, perigosos como fonte de UX — muitas telas priorizam beleza estática sobre uso real (estados vazios, erro, loading e densidade de dados costumam faltar). Priorizar **Mobbin** (fluxos reais capturados de apps em produção).

### 1.3 Padrões extraídos (síntese acionável)

- **Layout mobile-first:** header compacto → "número herói" (saldo/superávit) → linha de atalhos → widgets/cards de produto → listas. Navegação principal em **bottom tab bar** (polegar alcança).
- **Hierarquia visual:** conduzida por **tamanho, peso e espaço** antes de cor. Um único elemento dominante por tela.
- **Uso de cor:** neutra por padrão; cor reservada para **semântica** — verde=receita, vermelho=despesa, âmbar=alerta/próximo do vencimento, cinza-forte=atrasado. Nada de gradiente aleatório.
- **Densidade de informação:** listas densas mas com ritmo (agrupamento por dia/categoria, divisores sutis, valores alinhados à direita e monoespaçados opcionais).
- **Microinterações:** curtas (150–250ms), com easing natural, sempre com propósito (confirmar ação, transição de contexto). Feedback tátil no app nativo.
- **Como exibir fatura de cartão e vencimentos:**
  - Cartão: **valor da fatura atual** + **limite disponível** em destaque; data de fechamento e vencimento como metadados.
  - Vencimentos: lista ordenada por data, com **badge de status** (aberto/pago/atrasado) e cor semântica; "próximos X dias" no dashboard.
  - Evitar excesso de gráficos na tela de cartão (Nubank inclusive removeu o seu).

---

## 2. Liquid Glass / Glassmorphism

### 2.1 O que é e o momento atual

Na WWDC 2025 a Apple lançou o **Liquid Glass**, linguagem de design translúcida e "material" (painéis reagem a luz e ao conteúdo atrás), aplicada a iOS 26/macOS 26/etc. Não é decoração: é tratado como **material** com profundidade. Isso reacendeu o glassmorphism como tendência forte para 2026 — mas com uma diferença crucial em relação à moda de 2020: **legibilidade e acessibilidade viraram requisito, não detalhe.**

### 2.2 Quando funciona × quando vira ruído

**Funciona quando:**
- Usado **com parcimônia**, para criar profundidade/hierarquia (uma barra, um sheet, um card de destaque).
- Sobre fundos **controlados e simples**, ou com **blur alto** (contra-intuitivamente, *mais* blur ajuda a legibilidade — reduz a variação de contraste do fundo).
- Dentro de um design system testado (SwiftUI, Fluent), não improvisado do zero.

**Vira ruído quando:**
- Aplicado em **superfícies de texto denso** (listas, formulários, tabelas de lançamentos).
- Com **blur baixo** tentando "manter o fundo distinguível" — é o erro clássico: destrói o contraste do texto.
- Em **muitos elementos ao mesmo tempo** (custo de GPU + poluição visual).

### 2.3 Legibilidade e contraste (WCAG AA) — regras firmes

- Texto normal precisa de **contraste ≥ 4,5:1**; texto grande (≥ 18pt, ou 14pt bold) **≥ 3:1**.
- Fundo semitransparente **quebra o cálculo de contraste**: o mesmo texto pode passar sobre a parte clara do fundo e falhar sobre a parte escura.
- **Soluções obrigatórias:**
  1. **Barrier layer / scrim:** uma camada sólida de baixa opacidade **por baixo do vidro** garantindo o piso de contraste (alpha ≥ ~0,7 em painéis com texto).
  2. **Blur alto** para homogeneizar o fundo.
  3. **Stroke/sombra de texto** ou "chip" opaco atrás de rótulos críticos.
  4. **Respeitar preferências do usuário:** honrar `prefers-reduced-transparency` e `prefers-contrast` — o próprio iOS oferece *Reduce Transparency* (deixa o vidro fosco) e *Increase Contrast* (bordas de alto contraste). Devemos ter fallback equivalente.

### 2.4 Performance em mobile (blur é caro)

- `backdrop-filter: blur()` é **GPU-intensivo**. Recomendações consolidadas:
  - **Limitar a 1–2 superfícies de vidro visíveis por tela.**
  - Manter blur entre **~8–20px** (baixo demais prejudica leitura; alto demais custa mais).
  - **Não aninhar** múltiplos `backdrop-filter` — drena bateria.
  - Animar apenas propriedades aceleradas (`transform`, `opacity`); **nunca animar o blur** continuamente.
  - Testar em **aparelho real de baixo custo**, não só no emulador/desktop.

### 2.5 Implementação e limites técnicos no web

- Ferramenta base no web: **`backdrop-filter: blur() saturate()`** + fundo `rgba()` + borda luminosa (`border` clara + `box-shadow` interno sutil).
- **Não dá para replicar 100%** o Liquid Glass da Apple no web: o efeito real da Apple usa refração/realce em 3 camadas (highlight, shadow, illumination). Aproximações com SVG filters existem, mas **têm problemas no Safari** e custo de performance.
- **Estratégia de fallback (progressive enhancement):**
  ```
  @supports not (backdrop-filter: blur(1px)) {
    /* superfície sólida opaca — sem vidro */
  }
  @media (prefers-reduced-transparency: reduce) {
    /* desliga blur, usa fundo sólido */
  }
  ```
  Detectar dispositivos fracos (ou simplesmente oferecer toggle "efeitos de vidro" nas configurações) e cair para superfícies sólidas.

### 2.6 Recomendação para o FinControl 2.0

Usar vidro como **acento, com orçamento rígido**:
- ✅ **Sim:** top bar, bottom navigation, bottom sheets/modais, card de saldo do dashboard.
- ❌ **Não:** listas de lançamentos, formulários, tabelas, telas de relatório.
- Sempre com **barrier layer** garantindo AA, e um **toggle global** de efeitos + honra a `prefers-reduced-transparency`.
- Isso entrega o "visual comercial premium" pedido **sem** cair na armadilha de "visualmente pobre" por excesso de efeito.

---

## 3. Análise de domínio

### 3.1 O conceito que resolve 80% das armadilhas: **caixa × competência**

- **Regime de caixa:** quando o dinheiro **entra/sai da conta** de fato.
- **Regime de competência:** quando a despesa/receita **é reconhecida** (foi gerada), independente do pagamento.

O cartão de crédito é o ponto onde os dois divergem e onde a maioria dos apps erra. **Decisão de arquitetura:** o FinControl deve modelar os dois eixos — um lançamento tem uma **data de competência** (`month_ref`) e, quando pago, uma **data de caixa** (data de pagamento). O saldo bancário move-se por **caixa**; os relatórios de gasto por categoria movem-se por **competência**.

### 3.2 Cartão de crédito (o subdomínio mais complexo)

Entidades e regras:
- **Cartão:** limite, **dia de fechamento**, **dia de vencimento**, bandeira, cor, banco.
- **Lançamento no cartão:** valor, categoria, descrição, **data da compra**, parcelamento (`current/total`).
- **Fatura (competência mensal):** conjunto de lançamentos cuja data cai no ciclo `fechamento → fechamento`. Tem valor fechado e status (aberta/fechada/paga).
- **Limite disponível** = limite − (faturas em aberto + lançamentos do ciclo atual ainda não faturados).

Regras de negócio críticas:
1. **Uma compra no cartão NÃO reduz o saldo da conta no ato.** Ela entra na fatura (competência). O saldo só cai quando a **fatura é paga** (caixa).
2. **Data de fechamento define a competência:** uma compra feita **após** o fechamento cai na fatura **do mês seguinte**. Ex.: fecha dia 28, compra dia 29 → fatura do próximo mês. Isso é a fonte #1 de "por que meu lançamento apareceu no mês errado".
3. **Parcelamento (`1/12`, `2/12`…):** cada parcela é uma linha em **competências consecutivas**. Uma compra parcelada em 12x gera 12 lançamentos futuros. Convenção herdada do projeto anterior: descrição sufixada `"Descrição (2/12)"`.
4. **Pagamento da fatura** é um evento de caixa que: (a) baixa o valor do saldo da conta pagadora, (b) libera limite, (c) marca a fatura como paga. **Não** deve ser contado como "nova despesa" nos relatórios de categoria (senão dobra o gasto).

### 3.3 Contas a pagar / boletos

- Campos: vencimento, valor, categoria, **recorrência** (mensal/anual/parcelado), status (**aberto / pago / atrasado**).
- **Atrasado** é **derivado** (`vencimento < hoje && status != pago`), não um status gravado manualmente — evita inconsistência.
- Ao marcar como pago: registrar **data de pagamento** e **valor efetivamente pago** (pode diferir do previsto — juros/multa ou desconto). Guardar previsto × realizado.
- Alertas de vencimento próximo → dependem de **notificação local** (ver Fase de stack).

### 3.4 Recorrências e parcelamento

- **Recorrência fixa** (aluguel, assinatura): melhor modelar como **regra/template** que **materializa** instâncias mês a mês, em vez de gravar 120 linhas de uma vez. Permite editar "a partir de agora" sem reescrever o passado.
- **Parcelamento** (número finito de parcelas): materializar as N parcelas é aceitável (é finito e previsível), mas cada uma deve saber `current_installment/installments`.
- Herança do app anterior: **"Duplicar mês"** copia parcelas e custos fixos e **auto-incrementa** o número da parcela. Funciona, mas é frágil — na v2.0 avaliar substituir por materialização baseada em regra (**decisão pendente → Fase 3**).

### 3.5 Transferências entre contas

- Uma transferência é **um par de lançamentos espelhados** (saída em A, entrada em B) com o **mesmo id de transação**. Regra: **transferência não é receita nem despesa** — não pode aparecer em relatórios de gasto/receita (senão infla ambos os lados). Armadilha clássica.

### 3.6 Receitas

- **Fixas** (salário): previsíveis → modelar como recorrência, com **previsto × realizado**.
- **Extras** (freela, bônus): pontuais, por mês de competência.
- Dashboard: **previsto vs. realizado** é uma métrica de primeira classe.

### 3.7 Checklist de armadilhas clássicas (para os testes de aceite)

- [ ] Compra no cartão **não** mexe no saldo da conta até a fatura ser paga.
- [ ] Compra após o **fechamento** cai na fatura do **mês seguinte**.
- [ ] Parcela futura aparece nas competências corretas e soma certo no limite.
- [ ] **Mês duplicado** não duplica lançamentos já existentes (idempotência).
- [ ] Pagamento de fatura **não** conta como nova despesa por categoria.
- [ ] **Transferência** não aparece como receita nem como despesa.
- [ ] "Atrasado" é derivado da data, não gravado.
- [ ] Valor **previsto × pago** preservados quando divergem.
- [ ] Fuso/virada de mês: `month_ref` sempre `"YYYY-MM"`, sem bug de timezone.

---

## 4. Comparativo de stack híbrida (para gerar o APK depois)

Objetivo declarado: **web app → wrapper nativo**, mobile-first, **reaproveitando o código web**, com notificações locais, biometria e publicação na Play Store.

### 4.1 As quatro opções

- **PWA puro:** o próprio site instalável. Zero custo de wrapper.
- **Capacitor (Ionic):** roda a web app dentro de um **WebView nativo** e expõe APIs nativas (câmera, notificações, biometria, filesystem) via plugins JS. Sucessor do Cordova.
- **Tauri Mobile:** shell nativo baseado em Rust, muito leve/seguro. Mobile ainda **jovem** e com ecossistema mobile pequeno.
- **React Native / Expo:** UI **verdadeiramente nativa** (componentes JS viram widgets nativos). Ecossistema mais amplo, biometria mais madura, **New Architecture (JSI)** sem overhead de serialização.

### 4.2 Tabela comparativa

| Critério | PWA puro | **Capacitor** | Tauri Mobile | React Native/Expo |
|----------|----------|---------------|--------------|-------------------|
| **Reaproveita 100% do código web** | ✅ | ✅ | ⚠️ (foco desktop) | ❌ (reescreve UI) |
| **Esforço p/ APK** | Baixo (TWA) | **Baixo** | Médio-alto | Alto |
| **Publicação Play Store** | Via TWA/Bubblewrap | ✅ Nativa | ✅ (imaturo) | ✅ |
| **Notificações locais** | Limitado (iOS fraco) | ✅ Plugin oficial | ⚠️ Emergente | ✅ Maduro |
| **Push remoto** | Limitado no iOS | ✅ | ⚠️ | ✅ |
| **Biometria** | ❌/limitado (WebAuthn) | ✅ Plugin (qualidade varia) | ⚠️ | ✅ **Mais maduro** |
| **Performance UI** | = web | = web (WebView) | Nativa (leve) | **Nativa** |
| **DX / curva** | A menor | **Baixa** (é web + CLI) | Rust + mobile novo | Média-alta |
| **Ecossistema mobile** | N/A | Adequado | **Pequeno** | **O maior** |
| **Maturidade p/ finanças** | OK | **Alta** | Baixa | Alta |

### 4.3 Recomendação: **PWA sólido + Capacitor como wrapper**

**Justificativa por trade-off (não por preferência):**

1. **Reaproveitamento de código:** o requisito central é "web app → wrapper". Capacitor reaproveita **100%** do front web; React Native exigiria **reescrever toda a UI** — contradiz o objetivo e multiplica o esforço. Tauri Mobile ainda é imaturo para produção mobile de um dev solo.
2. **Menor esforço, maior velocidade:** para quem já constrói uma web app, Capacitor é o caminho reconhecidamente mais rápido para App Store/Play Store — literalmente empacota o que já existe.
3. **Cobre os requisitos nativos que importam aqui:** notificações locais (alertas de vencimento) e biometria têm plugins prontos no Capacitor. A ressalva honesta: a **qualidade dos plugins de biometria varia** — no RN é mais madura. Mas para o escopo (desbloqueio por biometria + notificação local de vencimento), os plugins do Capacitor são suficientes.
4. **Estratégia em duas camadas (o melhor dos mundos):**
   - **Construir como PWA de verdade** (manifest, service worker, offline-first, instalável). Isso já entrega instalação e uso mobile hoje, sem depender de loja.
   - **Empacotar com Capacitor** quando quiser presença na Play Store e APIs nativas (biometria/notificação). O mesmo código serve aos dois.

> Consequência para as fases seguintes: a arquitetura de front (Fase 3) deve ser **WebView-friendly** (tudo client-side renderizável, sem depender de SSR em runtime) e **offline-first**, para funcionar bem tanto no PWA quanto dentro do Capacitor.

### 4.4 Riscos e ressalvas da escolha

- **Biometria via plugin:** validar cedo o plugin escolhido em Android real; ter fallback de PIN.
- **Performance de WebView:** vidro/blur precisam do orçamento de performance da Seção 2 — o WebView de Android antigo é menos tolerante.
- **iOS (se um dia):** PWA no iOS tem push limitado; nesse caso o wrapper Capacitor passa a ser necessário, não opcional. Para Android (foco atual), PWA + TWA/Capacitor cobre bem.

---

## Fontes

**Liquid Glass / Glassmorphism**
- [Getting Clarity on Apple's Liquid Glass — CSS-Tricks](https://css-tricks.com/getting-clarity-on-apples-liquid-glass/)
- [Glassmorphism: Definition and Best Practices — NN/g](https://www.nngroup.com/articles/glassmorphism/)
- [Meet Liquid Glass — WWDC25 (Apple Developer)](https://developer.apple.com/videos/play/wwdc2025/219/)
- [Glassmorphism in 2025: Apple's Liquid Glass — EverydayUX](https://www.everydayux.net/glassmorphism-apple-liquid-glass-interface-design/)
- [Decoding Apple's Liquid Glass: accessibility misstep? — Almax Agency](https://almaxagency.com/web-design/decoding-apples-liquid-glass-a-game-changer-or-accessibility-misstep-in-2025-web-design/)
- [What Is Glassmorphism and How to Implement It in 2026 — SpecificIT](https://specificit.com.au/what-is-glassmorphism-how-to-implement-2026/)

**Referências visuais de apps**
- [How Nubank's design system delivered accessible experiences with Figma](https://www.figma.com/customers/nubank-design-system-accessible-experiences-with-figma/)
- [Nubank atualiza app e muda interface para cartão de crédito — Tecnoblog](https://tecnoblog.net/noticias/nubank-atualiza-app-e-muda-interface-para-cartao-de-credito/)
- [Monarch Money Review 2026 — EnvelopeBudgeting](https://envelopebudgeting.com/articles/monarch-money-review)
- [The State of Personal Finance Apps in 2025 — Bountisphere](https://bountisphere.com/blog/personal-finance-apps-2025-review)

**Stack híbrida**
- [PWA vs Capacitor vs Native: Choosing an App Architecture in 2026 — Our Code World](https://ourcodeworld.com/articles/read/3646/pwa-vs-capacitor-vs-native-2026)
- [Capacitor vs React Native: The 2026 Decision Guide — Bacancy](https://www.bacancytechnology.com/blog/capacitor-vs-react-native)
- [React Native vs Expo vs Capacitor 2026 — PkgPulse](https://www.pkgpulse.com/guides/react-native-vs-expo-vs-capacitor-cross-platform-mobile-2026)
- [Capacitor vs React Native vs Flutter: Hybrid Apps in 2026 — Kanopy](https://kanopylabs.com/blog/capacitor-vs-react-native-vs-flutter)

**Domínio**
- [Accrual — Wikipedia](https://en.wikipedia.org/wiki/Accrual)
- [Personal financial management — Wikipedia](https://en.wikipedia.org/wiki/Personal_financial_management)
