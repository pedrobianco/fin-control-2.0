# ESCOPO FUNCIONAL — FinControl 2.0

> **Fase 1** do rebuild. Detalha *o que* o app faz (requisitos e regras), **não** *como*
> (stack, schema e índices são da Fase 3). Idioma: PT-BR · Data: 09/08/2026.
>
> **Status:** rascunho para validação do Pedro. Ao fim, PARAR para aprovação (regra de ouro).
> Onde há bifurcação real de requisito, está marcado com ❓ e consolidado na seção 12.

---

## 0. Como ler este documento

- Cada módulo tem: **Objetivo**, **Telas/fluxos**, **Informações que guarda** (nível
  funcional, sem tipos de banco), **Regras de negócio**, **Critérios de aceite** e
  **Perguntas em aberto (❓)**.
- **MVP** = entra na primeira versão publicável. **Depois** = fica para um milestone
  posterior (Fase 4 organiza isso). A marcação de MVP aqui é **proposta** — sujeita à sua validação.
- "Informações que guarda" descreve o dado do ponto de vista do usuário; a modelagem
  formal (tabelas, relações, RLS) é da **Fase 3**.

---

## 1. Princípios transversais (valem para todo o app)

Estes conceitos aparecem em vários módulos; ficam definidos aqui uma vez.

### 1.1 Caixa × Competência (a regra que evita 80% dos bugs)
- Todo lançamento tem uma **data de competência** (`month_ref = "YYYY-MM"`): quando a
  receita/despesa é *reconhecida*.
- Quando efetivamente pago/recebido, ganha uma **data de caixa** (data do dinheiro).
- **Saldo das contas** move por **caixa**. **Relatórios de gasto por categoria** movem por
  **competência**. Nunca misturar os dois eixos numa mesma métrica.

### 1.2 Tipos de lançamento
Três tipos, e só três:
1. **Despesa** — saída de valor (à vista, no cartão, ou conta a pagar).
2. **Receita** — entrada de valor (fixa ou extra).
3. **Transferência** — movimento entre duas contas do próprio usuário. **Não é receita nem
   despesa**; é um **par espelhado** (saída em A + entrada em B) com o mesmo id de transação.
   Nunca aparece em relatórios de gasto/receita.

### 1.3 Status derivado, não gravado
- **"Atrasado"** = `vencimento < hoje E status ≠ pago`. Calculado na hora, nunca salvo —
  evita inconsistência quando o dia vira.
- **"Em aberto"**, **"pago"** são estados reais; "atrasado" é uma *leitura* de "em aberto".

### 1.4 Previsto × Realizado
- Contas a pagar e receitas guardam **valor previsto** e, quando liquidadas, **valor
  realizado** + **data de caixa**. Podem divergir (juros/multa, desconto, salário com
  variável). Ambos preservados; relatórios comparam os dois.

### 1.5 Recorrência baseada em regra (decisão aprovada)
- Itens recorrentes (aluguel, assinatura, salário) são uma **regra/template** que
  **materializa uma instância por período** sob demanda, não centenas de linhas de uma vez.
- **Frequência personalizável** (decisão do Pedro): diária, semanal, quinzenal, mensal,
  anual ou **intervalo custom** (a cada N dias/semanas/meses), com data de término opcional.
- Editar a regra afeta **"a partir de agora"**; instâncias passadas ficam intactas.
- Cada instância materializada é um lançamento normal (pode ser editada/paga individualmente).

### 1.6 Parcelamento
- Compra parcelada em N vezes gera **N lançamentos** em competências consecutivas, cada um
  sabendo `parcela_atual/total` (ex.: `"Notebook Dell (2/12)"`).
- Diferente de recorrência: é **finito e previsível** → materializar as N de uma vez é aceitável.

### 1.7 Multiusuário e isolamento
- Cada usuário só enxerga os próprios dados (isolamento por usuário — hoje já garantido por
  RLS no Supabase). Sem compartilhamento entre usuários no MVP (ver ❓ conta compartilhada).

### 1.8 Moeda e formato
- Moeda única **BRL** no MVP. Dinheiro exibido `R$ 1.234,56` com `tabular-nums`;
  `month_ref` sempre `"YYYY-MM"`; datas sem bug de fuso na virada de mês.

---

## 2. Autenticação e conta

**Objetivo:** entrar no app com segurança, isolado por usuário, pronto para biometria no APK.

**Telas/fluxos:** Login · Cadastro · Recuperar senha · (Desbloqueio por biometria/PIN — APK).

**Informações que guarda:** e-mail, credenciais (no provedor de auth), perfil básico (nome),
preferências (tema, moeda).

**Regras de negócio:**
- Login por e-mail + senha (provedor de auth do Supabase).
- Cadastro cria automaticamente o perfil do usuário (trigger já existia no app antigo).
- Recuperação de senha por e-mail.
- Sessão persistente; logout limpa estado local e destrói gráficos.
- Biometria/PIN é **desbloqueio local do app** (Capacitor), não substitui o login do servidor.

**Critérios de aceite:**
- Usuário A nunca vê dado de usuário B (testar via RLS).
- Reset de senha funciona ponta a ponta.
- Ao deslogar, nenhum dado sensível permanece em tela/estado.

**Decisões:** ✅ **Cadastro aberto** — qualquer pessoa cria conta.

**Perguntas em aberto:**
- ❓ **Biometria/PIN** no MVP ou só quando empacotar o APK?
- ❓ Login social (Google) interessa, ou só e-mail/senha?

---

## 3. Contas e carteiras

**Objetivo:** representar onde o dinheiro *está* e mover saldo por regime de caixa.

**Telas/fluxos:** Lista de contas (com saldo) · **Extrato por conta** (seleciona a conta →
entradas/saídas com saldo corrente) · Nova/editar conta (nome, banco, tipo) · Transferir entre contas.

**Informações que guarda (por conta):** nome, **banco/instituição**, tipo (corrente, poupança,
carteira física, investimento), saldo inicial, cor/ícone, se entra no "saldo consolidado".

**Regras de negócio:**
- **Saldo atual** = saldo inicial ± lançamentos de caixa liquidados naquela conta.
- **Saldo consolidado** (dashboard) = soma dos saldos das contas marcadas para consolidar.
- **Transferência** debita A e credita B na data de caixa; par espelhado; fora de relatórios
  de gasto/receita.
- Pagar uma conta/fatura debita a conta pagadora (evento de caixa).
- **Extrato** é **por conta** (seleciona a conta): lista cronológica dos eventos de caixa
  daquela conta (entradas +, saídas −, transferências) com **saldo corrente** após cada linha;
  permite lançar entrada/saída ali mesmo.

**Critérios de aceite:**
- Transferência não infla receita nem despesa (armadilha clássica).
- Saldo consolidado bate com a soma das contas incluídas.
- Excluir conta com lançamentos: bloquear ou arquivar (ver ❓).

**Decisões:** ✅ MVP tem **conta corrente + poupança + carteira física (dinheiro)**, com
**múltiplas contas** e **saldo consolidado** unificando as marcadas. (Investimento: depois.)
✅ **Extrato por conta**: cada conta cadastrada (com **banco**, tipo etc.) tem seu **próprio
extrato** de entradas/saídas com **saldo corrente acumulado** e filtros — controle separado por
conta (pedido do Pedro).

**Perguntas em aberto:**
- ❓ Excluir conta com histórico: **bloquear**, **arquivar** (mantém histórico, some das
  listas) ou permitir excluir em cascata? (Recomendo *arquivar*.)
- ❓ Conciliação bancária (marcar "conferido") entra no MVP ou depois?

---

## 4. Cartões de crédito e faturas (subdomínio mais complexo)

**Objetivo:** modelar corretamente fatura por competência, limite e pagamento por caixa.

**Telas/fluxos:** Lista de cartões (fatura atual + limite disponível como herói) · Novo/editar
cartão · Detalhe do cartão (fatura da competência + lançamentos) · Pagar fatura.

**Informações que guarda (por cartão):** nome, bandeira, banco, **limite total**, **dia de
fechamento**, **dia de vencimento**, cor, 4 últimos dígitos (cosmético).

**Regras de negócio (críticas):**
1. Compra no cartão **não** reduz saldo de conta no ato → entra na **fatura** (competência).
2. **Data de fechamento define a competência:** compra *após* o fechamento cai na fatura do
   **mês seguinte** (fonte nº 1 de "apareceu no mês errado").
3. **Limite disponível** = limite − (faturas em aberto + lançamentos do ciclo atual ainda
   não faturados).
4. **Parcelamento** gera N lançamentos em competências consecutivas.
5. **Pagar fatura** é evento de caixa que: (a) debita a conta pagadora, (b) libera limite,
   (c) marca a fatura como paga. **Não** conta como nova despesa por categoria (senão dobra).

**Critérios de aceite (do checklist do ESTUDO):**
- Compra no cartão não mexe no saldo até a fatura ser paga.
- Compra após o fechamento cai na fatura do mês seguinte.
- Parcela futura aparece na competência certa e soma certo no limite.
- Pagamento de fatura não aparece como despesa por categoria.

**Decisões:** ✅ **Só pagamento total** de fatura no MVP (parcial depois). ✅ Cartão que fecha
30/31: em meses curtos usa o **último dia do mês**.

**Perguntas em aberto:**
- ❓ Tratar **estorno/reembolso** no cartão (lançamento negativo) no MVP? (menor; pode ir depois.)

---

## 5. Contas a pagar / Boletos

**Objetivo:** controlar o que vence, com status e recorrência.

**Telas/fluxos:** Lista com filtros (Todos · Em aberto · Pago · Atrasado · Recorrentes) ·
Nova/editar conta a pagar · Marcar como pago · Ver recorrentes.

**Informações que guarda:** descrição, categoria, **valor previsto**, vencimento, status,
recorrência (regra) ou avulso, e quando pago: **valor realizado** + data de caixa + conta pagadora.

**Regras de negócio:**
- Status: **em aberto / pago**; **atrasado** é derivado (§1.3).
- Recorrência por regra (§1.5): mensal/anual etc. materializa instância do mês.
- Marcar pago registra previsto × realizado (§1.4) e gera o evento de caixa na conta.
- Contas de valor variável (luz, água): previsto é estimativa; realizado é o valor do boleto.

**Critérios de aceite:**
- "Atrasado" reflete a data atual sem gravar status.
- Materialização é **idempotente**: reabrir o mês não duplica a conta recorrente.
- Previsto e realizado preservados quando divergem.

**Decisões:** ✅ Recorrência **personalizada** (§1.5): diária/semanal/quinzenal/mensal/anual
+ intervalo custom, com término opcional.

**Perguntas em aberto:**
- ❓ Anexar **comprovante/boleto** (imagem/PDF) ao item: MVP ou depois? (Recomendo depois.)
- ❓ **Notificação de vencimento** (push/local) faz parte do MVP web (limitado) ou só no APK?

---

## 6. Receitas

**Objetivo:** registrar entradas fixas e extras, com previsto × realizado.

**Telas/fluxos:** Lista de receitas do mês · Nova receita · Previsto × realizado (widget).

**Informações que guarda:** descrição, tipo (**fixa** / **extra**), valor previsto,
data/competência, status (a receber / recebido), valor realizado + data de caixa, conta destino.

**Regras de negócio:**
- **Fixa** (salário): recorrência por regra; previsto × realizado (variável do salário).
- **Extra** (freela, bônus): pontual, por competência.
- Receber credita a conta destino (evento de caixa).

**Critérios de aceite:**
- Dashboard mostra **previsto vs. realizado** do mês corretamente.
- Receita a receber não conta como saldo até ser recebida.

**Perguntas em aberto:**
- ❓ Salário com adiantamento/13º/férias precisa de tratamento especial no MVP, ou entra como
  receitas avulsas?

---

## 6A. Metas de poupança — **MVP** (decisão 09/08/2026)

**Objetivo:** definir objetivos de economia e acompanhar o progresso (herança do gráfico de
savings do app antigo, agora feature de 1ª classe).

**Telas/fluxos:** Lista de metas · Nova/editar meta · Registrar aporte · Widget de progresso
no Dashboard.

**Informações que guarda:** nome (ex.: "Reserva de emergência"), valor-alvo, data-alvo
(opcional), conta vinculada (opcional), aportes (valor + data).

**Regras de negócio:**
- Progresso = soma dos aportes ÷ valor-alvo (barra + %).
- Aporte pode ser só um **marcador** ("quanto já separei") ou uma **transferência real** para
  uma conta/poupança vinculada (ver ❓).
- Meta 100% sinalizada; pode arquivar.

**Critérios de aceite:**
- Progresso reflete os aportes e **não** conta como despesa nos relatórios de categoria.
- Editar valor-alvo recalcula o % sem apagar aportes.

**Decisão:** ✅ Aporte suporta **as duas formas** — marcador por padrão, com opção de
transferência real para a conta/poupança vinculada.

---

## 7. Categorias, tags e orçamento

**Objetivo:** classificar lançamentos e acompanhar orçamento por categoria.

**Telas/fluxos:** Gestão de categorias (criar/editar, cor, ícone) · Definir orçamento mensal
por categoria · (Tags — ver ❓).

**Informações que guarda:** categorias (nome, cor, ícone, tipo despesa/receita), **orçamento
mensal por categoria** (limite), opcionalmente subcategoria/tag.

**Regras de negócio:**
- Conjunto inicial de categorias já vem pronto (Moradia, Alimentação, Transporte, Lazer,
  Compras, Saúde, Outros…) e o usuário pode criar as próprias.
- **Orçamento por categoria**: barra de progresso gasto/limite (o mockup já mostra "Moradia
  92%", "Alimentação 104%"). Estouro (>100%) sinalizado com cor de alerta.
- Cor/ícone da categoria alimentam gráficos (ramp categórico `--cat-1..7`).

**Critérios de aceite:**
- Renomear/excluir categoria não quebra lançamentos históricos (reatribuir ou "sem categoria").
- Orçamento calcula % sobre gasto por **competência** do mês.

**Decisões:** ✅ **Subcategorias no MVP** (ex.: Alimentação → Supermercado / Restaurante).
✅ **Orçamento por categoria** (sem teto global no MVP). **Tags** (múltiplos rótulos): depois.

---

## 8. Lançamento (fluxo de criação — "Novo lançamento")

**Objetivo:** registrar despesa/receita/transferência em ≤ 3 toques (padrão Organizze).

**Telas/fluxos:** Bottom sheet (mobile) / modal (web) com abas **Despesa · Receita ·
Transferência**; campos: valor, descrição, categoria, "pagar com" (conta ou cartão), data,
parcelas.

**Regras de negócio:**
- Aba **Despesa**: se "pagar com" = **conta** → evento de caixa imediato; se = **cartão** →
  entra na fatura da competência conforme fechamento (§4).
- Aba **Receita**: credita conta destino (previsto/realizado).
- Aba **Transferência**: origem + destino → par espelhado (§1.2).
- Parcelas: campo gera N lançamentos (§1.6).
- "Repetir todo mês" transforma o lançamento em **regra de recorrência** (§1.5).

**Critérios de aceite:**
- Criar despesa no cartão não altera saldo de conta.
- Parcelado gera as N competências certas.
- Transferência cria o par e não aparece em relatório de gasto/receita.

**Perguntas em aberto:**
- ❓ "Lançamento rápido" precisa de algum default inteligente (última conta usada, categoria
  sugerida pela descrição)? (Pode ser incremento pós-MVP.)

---

## 9. Dashboard (Início)

**Objetivo:** visão do mês em uma tela — o "número herói" + o que exige ação.

**Telas/fluxos (já desenhadas nos mockups):** seletor de mês · **Saldo consolidado** (herói) ·
Receitas/Despesas do mês · A pagar (com atrasados) · Faturas abertas · Próximos vencimentos ·
Despesas por categoria (doughnut) · Receita × Despesa (6 meses) · Orçamento · atalhos (Pagar,
Transferir, Receita, Relatórios).

**Regras de negócio:**
- Tudo respeita o **mês selecionado** (competência) exceto **saldo consolidado**, que é de
  **caixa** (posição atual).
- "Próximos vencimentos" ordena por data com badge de status semântico.
- Comparativo Receita × Despesa usa realizado por competência dos últimos 6 meses.

**Critérios de aceite:**
- Trocar o mês recalcula todos os widgets de competência; saldo consolidado permanece "agora".
- Nenhum widget conta transferência como receita/despesa.

**Decisões:** ✅ **Widget de metas de poupança** no dashboard (§6A). Patrimônio líquido
(net worth): **depois** — o MVP foca no fluxo mensal.

---

## 10. Relatórios (export/import)

**Objetivo:** analisar tendências e trocar dados com planilhas/banco.

**Telas/fluxos:** Relatórios (por categoria, fluxo de caixa, previsto × realizado, evolução) ·
Exportar (CSV/PDF) · Importar (XLS/CSV/OFX).

**Regras de negócio:**
- Relatórios por **competência**; fluxo de caixa por **caixa**.
- Export CSV = dados tabulares; PDF = relatório formatado.
- Import mapeia colunas → lançamentos, com **pré-visualização e validação** antes de gravar
  (herança do import XLS do app antigo, porém sem blocos hardcoded).

**Critérios de aceite:**
- Export reabre em Excel/Sheets sem corromper acento/número.
- Import mostra preview e rejeita linhas inválidas sem gravar parcial.

**Decisões:** ✅ **Import de XLS (e CSV) entra no MVP**, com preview + validação (sem os blocos
hardcoded do app antigo). **OFX** (extrato bancário) fica para depois. ✅ Relatórios de 1ª
classe: **por categoria + fluxo de caixa** primeiro; depois **previsto × realizado** e **evolução**.

---

## 11. Utilidades

**Objetivo:** suporte: backup, aparência, busca.

**Telas/fluxos:** Configurações (Perfil, Aparência/tema, Efeitos de vidro on/off, Backup) ·
Busca global.

**Regras de negócio:**
- **Backup/Restore**: exportar todos os dados do usuário para um arquivo e reimportar com
  validação (o app antigo usava `.finbackup` com `_magic: "FINCONTROL_BACKUP"`).
- **Tema**: claro/escuro completos + honra `prefers-color-scheme`; **toggle de efeitos de
  vidro** (respeita `prefers-reduced-transparency`) — decisão do ESTUDO §2.6.
- **Busca global**: por descrição, valor, categoria, conta/cartão; resultados agrupados.

**Critérios de aceite:**
- Backup exportado restaura o estado sem perda (round-trip).
- Desligar efeitos de vidro cai para superfícies sólidas com contraste AA.

**Decisões:** ✅ Banco pode ser recriado do zero → **backup em formato novo 2.0** (sem
compromisso de compatibilidade com o `.finbackup` antigo).

**Perguntas em aberto:**
- ❓ Busca global no MVP ou depois? (Recomendo versão simples no MVP.)

---

## 12. Decisões consolidadas e fronteira do MVP

### ✅ Decidido (validação 09/08/2026)
- **Infra**: recriar o banco do zero → schema novo, sem migração de legado. Supabase + Vercel.
- **Cadastro**: aberto. **Login**: e-mail/senha (social fica p/ depois).
- **Recorrência**: personalizada (§1.5).
- **Contas**: corrente + poupança + carteira física, múltiplas, saldo consolidado, **+ aba Extrato**.
- **Excluir com histórico**: **arquivar**.
- **Multiusuário**: **100% individual** (compartilhado depois).
- **Orçamento**: por categoria (sem teto global no MVP).

### Fronteira do MVP

| Entra no MVP | Fica para depois |
|---|---|
| Import **XLS/CSV** (com preview) | Import **OFX** (extrato bancário) |
| **Metas de poupança** (§6A) | Patrimônio líquido (net worth) |
| **Subcategorias** | **Tags** (múltiplos rótulos) |
| Busca global (simples) | Notificações de vencimento (só no APK) |
| Pagamento de fatura (só total) | Biometria/PIN (junto do APK) |
| **Extrato** da conta corrente | Anexar comprovante a boletos |
| | Pagamento parcial de fatura |
| | Conta compartilhada; conciliação bancária |

### ✅ Pendências menores — resolvidas pelo *default* (09/08/2026)
- **Aporte de meta**: suporta **as duas formas** (marcador por padrão + opção de transferência real).
- **Relatórios de 1ª classe** do MVP: **por categoria + fluxo de caixa** primeiro, depois
  **previsto × realizado** e **evolução**.
- **Cartão que fecha 30/31**: em meses curtos usa o **último dia do mês**.

---

## 13. Fora de escopo (explicitamente, para evitar creep)

- Multi-moeda / câmbio (Wise-style).
- Sincronização automática com bancos via Open Finance/agregadores.
- Investimentos com cotação de mercado em tempo real.
- Colaboração multiusuário em tempo real.
- IA de categorização automática (pode ser incremento futuro).

*(Qualquer um destes pode virar escopo depois — mas não no MVP, salvo decisão em contrário.)*

---

## 14. Definição de pronto da Fase 1

A Fase 1 fecha quando Pedro: (a) validar os módulos 2–11, (b) responder as perguntas da
seção 12, e (c) confirmar a fronteira do MVP (seção 13). Aí seguimos para a **Fase 2 —
Design System** (extrair tokens dos mockups).
