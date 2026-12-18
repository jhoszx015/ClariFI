# ClariFI

App acadêmico de gestão financeira comportamental: registro de receitas e despesas, metas, controle de consumo por categoria, diagnóstico de perfil, alertas de compra por impulso e um coach com recomendações calculadas a partir dos dados do usuário.

Deploy: https://clari-fi-one.vercel.app/

## Stack

- Next.js 16 (App Router) · React 19 · TypeScript (strict)
- Tailwind CSS v4 · shadcn/ui (Radix) · Recharts · framer-motion
- Zustand com persistência em `localStorage`
- `@anthropic-ai/sdk` na rota `/api/assistant` (assistente de IA)
- Vitest para testes unitários

## Como rodar

Requer Node.js 20 ou mais recente.

```bash
npm install
npm run dev        # http://localhost:3000
```

| Script | O que faz |
| --- | --- |
| `npm run dev` | servidor de desenvolvimento |
| `npm run build` / `npm start` | build de produção e servidor |
| `npm run typecheck` | checagem de tipos |
| `npm run lint` | ESLint |
| `npm test` | testes unitários (Vitest) |
| `npm run validate` | typecheck + lint + testes + build |

## Variáveis de ambiente

Copie `.env.example` para `.env.local` (local) ou cadastre na Vercel em **Settings → Environment Variables**.

| Variável | Obrigatória | Descrição |
| --- | --- | --- |
| `ANTHROPIC_API_KEY` | só para o assistente | Chave da API da Anthropic. **Nunca** use o prefixo `NEXT_PUBLIC_`: a chave ficaria visível no navegador. |
| `ANTHROPIC_MODEL` | não | Modelo do assistente. Padrão: `claude-opus-5-5`. |

Sem a chave, o app funciona normalmente e o assistente mostra "em configuração".

## Contas e dados

- **Não há backend.** Contas e dados financeiros ficam no `localStorage` do navegador: cada navegador tem seus próprios dados, e limpar os dados do site apaga tudo.
- As senhas são guardadas como hash SHA-256 no próprio navegador. Isso serve para um protótipo acadêmico, **não** é autenticação segura para produção.
- Os dados financeiros de cada conta ficam separados na chave `clarifi:data:<id do usuário>`.
- Conta de demonstração já cadastrada: `maria@email.com` / `123456` (começa sem dados). Para testar do zero, use **Cadastre-se**.

## Navegação

O menu lateral tem três grupos: **Principal** (Painel, Transações, Orçamento), **Seu dinheiro** (Patrimônio, Cartão de crédito, Metas e, com o modo casal/família ligado, Finanças em conjunto) e **Comportamento** (Diagnóstico, Recomendações, Jornada). O Assistente de IA fica no botão flutuante; Perfil e Preferências, no menu da conta. Rotas antigas (`/dashboard/contas`, `/investimentos`, `/controle`, `/conexao-bancaria`, `/planejamento`) redirecionam para o lugar novo.

Cada grupo abre e fecha pelo título. No computador, o botão no canto do cabeçalho (ou **Ctrl/⌘ + B**) recolhe o menu só nos ícones, com o nome de cada item ao passar o mouse. As duas escolhas ficam salvas neste navegador (`clarifi-sidebar`). No celular o mesmo botão abre o menu, que se fecha ao escolher uma página.

**Editar painel** deixa montar o painel inicial. O bloco inteiro é a área de arrasto (no celular, segure um instante antes de arrastar, ou use as setas ↑↓ do bloco). Com espaço para 6 colunas, as bordas laterais mudam a largura com encaixe em 1/3, 1/2, 2/3 e inteira; o gráfico da "Visão do mês" tem três alturas. "Adicionar bloco" mostra uma prévia real dos blocos fora do painel, incluindo três opcionais (Orçamento do mês, Cartão de crédito e Investimentos), que resumem telas existentes só com dados registrados. Pelo teclado: setas movem, Shift + ←/→ muda a largura, Shift + ↑/↓ a altura e Delete tira o bloco. O layout fica salvo por conta neste navegador (`clarifi-dashboard-layout`, versão 2); layouts salvos no formato anterior são convertidos sem mudar a aparência.

**Tutorial.** Depois do cadastro e da animação de boas-vindas, o painel abre um giro de cinco passos com destaque no elemento de cada um: menu, atalhos, Visão do mês (onde a pessoa troca o gráfico para seguir adiante), Editar painel e Assistente. Dá para avançar, voltar e pular (também com ← →, Esc). Concluído ou pulado, não aparece de novo ao entrar; para rever, **Perfil → Preferências → Rever tutorial**. No celular, o primeiro passo aponta para o botão que abre o menu. A marca de "visto" fica na conta (`dashboardTourCompleted`), separada da de boas-vindas (`onboardingCompleted`).

## Jornada (simulação)

Jogo de decisões em `/dashboard/jornada`. A pessoa escolhe um objetivo (de R$ 2.000 a R$ 15.000) e o prazo acompanha o valor (6 meses para R$ 2.000, 12 para R$ 10.000, 16 para R$ 15.000). Cada rodada é um mês: o salário do personagem entra e os custos fixos saem; duas cartas pedem uma decisão (tentações, imprevistos, oportunidades, compromissos, mercado); a sobra vai para o cartão, a reserva ou os investimentos; no fechamento entram juros e rendimentos. Ganha quem chega ao objetivo (patrimônio líquido, com parcelas futuras descontadas) dentro do prazo; três meses seguidos no cheque especial encerram a jornada. No fim vem um relatório com o que deu certo, onde escorregou e as conquistas.

- **Tudo é fictício e fica separado**: personagem, preços, juros e rendimentos são da simulação. A partida fica na chave `clarifi-jornada`, por conta, e não entra em transações, painel, recomendações nem no Assistente. Encerrar a conta apaga também as partidas.
- **Regras previsíveis** (`lib/jornada/engine.ts`): o sorteio usa uma semente; a mesma semente com as mesmas escolhas dá sempre o mesmo resultado. As cartas ficam em `lib/jornada/cards.ts`, como dados.
- **Equilíbrio testado** (`lib/jornada/engine.test.ts`): estratégias simuladas em centenas de partidas por objetivo. Quem faz as escolhas cuidadosas chega em pelo menos 95% delas; quem acerta 85% das cartas, em 65% a 95%; quem escolhe por impulso, em no máximo 5%. O teste também confere que o patrimônio final é sempre o inicial mais entradas menos saídas.

## Saldo e patrimônio

Painel e Patrimônio usam a mesma regra (`lib/store/net-worth.ts`):

- Contas de **Dinheiro e conta corrente** guardam um **saldo inicial**. O saldo atual é esse valor mais as receitas e menos as despesas vinculadas à conta (campo **Conta** ao lançar ou editar uma transação).
- Investimentos, veículos, imóveis e dívidas valem o valor informado em Patrimônio.
- Transações sem conta vinculada, inclusive as de cartão de crédito, entram num total à parte que também conta no patrimônio. Quem só registra transações vê o mesmo saldo de antes.
- **Lançamentos recorrentes** ("Repetir todo mês" em Nova transação) são criados quando a data chega, no mesmo dia de cada mês. Um lançamento recorrente excluído não volta; pausar não cria os meses parados.
- O **Orçamento** começa vazio: o usuário define os valores, e o realizado vem das transações de cada categoria. O valor orçado de cada despesa é também o limite da categoria usado pelas Recomendações e pela análise com IA.
- Em **Patrimônio**, a seção Investimentos mostra só o que foi registrado: a distribuição entre as aplicações cadastradas e os aportes (despesas na categoria Investimentos). A calculadora de juros compostos é marcada como simulação.

## Inteligência financeira

- **Detector de possível impulso** (`lib/analytics/impulse-detector.ts`): só avalia com pelo menos 10 despesas registradas, compara cada compra com o padrão da própria pessoa (média da categoria, despesa típica, peso nas receitas do mês, horário) e guarda o motivo de cada ponto. A tela fala em "possível impulso" e mostra "Por que este sinal?".
- **Análise do mês com IA** (Recomendações): a pessoa vê exatamente o que será enviado e autoriza cada envio. O resumo (`lib/ai/coach-summary.ts`) leva só totais por categoria, taxa de poupança, limites, progresso das metas e quantidade de sinais. Não leva descrições, nomes de metas ou de contas, nome nem e-mail. O servidor (`/api/coach`) rejeita qualquer campo fora desse formato. Cada envio fica registrado no navegador, com o conteúdo exato, e pode ser apagado.
- A IA é instruída a usar só os números recebidos, falar em hipóteses e não recomendar investimentos. A resposta aparece com aviso de que não é aconselhamento financeiro.

## Importação de extratos

Em **Importar extrato** (`/dashboard/importar`, a partir de Transações ou de um atalho do painel) dá para trazer lançamentos de um arquivo OFX ou CSV exportado pelo banco.

- O arquivo é lido só no navegador (`lib/import`); nada é enviado a servidores.
- OFX 1.x (SGML) e 2.x (XML), inclusive em Windows-1252. Extratos de cartão entram como compras no cartão.
- CSV com `;`, `,` ou tabulação; reconhece colunas como Data, Descrição/Histórico e Valor (ou Crédito/Débito). Se não reconhecer, a pessoa escolhe as colunas. Há opção de inverter sinais.
- Antes de importar há uma prévia: categoria sugerida por palavras da descrição (editável), linhas ignoradas com o motivo e conta de destino.
- Lançamentos já importados (mesmo identificador) não entram de novo; possíveis duplicatas de lançamentos digitados à mão vêm desmarcadas.

## O que é real e o que ainda não é

| Recurso | Situação |
| --- | --- |
| Transações, recorrências, metas, patrimônio, orçamento, cartão, diagnóstico | funcionam com dados digitados pelo usuário |
| Recomendações e alertas | regras calculadas sobre os dados do usuário |
| Jornada | simulação educativa com valores fictícios, separada dos dados do usuário |
| Sinal de possível impulso | detector com histórico mínimo e explicação de cada fator (ver abaixo) |
| Análise do mês com IA (Recomendações) | opcional; envia só um resumo agregado, com consentimento a cada envio |
| Assistente de IA | funciona quando `ANTHROPIC_API_KEY` está configurada; não recebe os dados da conta |
| Histórico de rentabilidade dos investimentos | **não existe**: o ClariFI não mostra evolução nem rentabilidade, só valores cadastrados e aportes |
| Importação de extratos OFX/CSV | **real**, processada no navegador |
| Conexão bancária / Open Finance | **não disponível** ("Em breve", aviso em Importar extrato) |

## Estrutura

```
app/                 rotas (App Router); app/(dashboard)/dashboard/* são as telas logadas
app/api/assistant/   rota do assistente de IA (servidor)
app/api/coach/       rota da análise do coach com IA (servidor)
lib/ai/              resumo enviado à IA, clientes das rotas e peças comuns do servidor
lib/import/          leitores de extrato OFX/CSV, categorias sugeridas e duplicatas
components/          componentes de UI (components/ui = shadcn)
lib/analytics/       cálculos puros: insights, coach, comportamento (com testes *.test.ts)
lib/store/           stores Zustand (auth e finanças) e migrações de dados
lib/data/            configuração do app (app-config.ts), logos de bancos e dados ilustrativos
types/               tipos compartilhados
tests/               utilitários de teste
```

## Testes

```bash
npm test
```

Os testes cobrem as funções puras de `lib/analytics`, `lib/store`, `lib/ai`, `lib/import` e `lib/data/budget-monarch.ts` (patrimônio, resumo do painel, lançamentos recorrentes, orçamento, previsão de saldo, comparação mensal, recomendações do coach, detector de impulso, resumo enviado à IA e leitura de extratos OFX/CSV).
