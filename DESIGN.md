---
name: ClariFI
description: Registrador de comportamento financeiro — papel milimetrado, tinta cobalto, vermelho só para sinais.
colors:
  paper: "oklch(0.935 0.004 95)"
  paper-raised: "oklch(0.972 0.003 95)"
  graphite: "oklch(0.2 0.006 265)"
  graphite-soft: "oklch(0.46 0.01 265)"
  rule: "oklch(0.85 0.005 95)"
  cobalt-ink: "oklch(0.46 0.17 266)"
  signal-red: "oklch(0.53 0.185 28)"
  positive-teal: "oklch(0.5 0.085 175)"
  warning-ochre: "oklch(0.66 0.12 70)"
  night-paper: "oklch(0.175 0.004 265)"
  night-ink: "oklch(0.7 0.13 266)"
  night-signal: "oklch(0.66 0.17 28)"
typography:
  display:
    fontFamily: "Bodoni Moda, Bodoni 72, Didot, serif"
    fontSize: "9.5rem"
    fontWeight: 400
    lineHeight: 0.88
    letterSpacing: "-0.03em"
  heading:
    fontFamily: "Bodoni Moda, Bodoni 72, Didot, serif"
    fontSize: "4.25rem"
    fontWeight: 400
    lineHeight: 0.98
    letterSpacing: "-0.02em"
  page-title:
    fontFamily: "Bodoni Moda, Bodoni 72, Didot, serif"
    fontSize: "2.25rem"
    fontWeight: 400
    lineHeight: 1.1
    letterSpacing: "-0.015em"
  label:
    fontFamily: "Geist Mono, ui-monospace, monospace"
    fontSize: "11px"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "0.14em"
  body:
    fontFamily: "Geist, ui-sans-serif, system-ui, sans-serif"
    fontSize: "17px"
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: "0em"
rounded:
  pen: "3px"
  base: "6px"
spacing:
  minor-rule: "24px"
  major-rule: "120px"
  gutter-sm: "20px"
  gutter-lg: "48px"
components:
  button-primary:
    backgroundColor: "{colors.graphite}"
    textColor: "{colors.paper}"
    typography: "{typography.label}"
    rounded: "{rounded.pen}"
    height: "44px"
    padding: "0 20px"
  button-primary-hover:
    backgroundColor: "{colors.cobalt-ink}"
  signal-tag:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.signal-red}"
    typography: "{typography.label}"
    rounded: "0px"
    padding: "8px 12px"
---

# Design System: ClariFI

## Overview

ClariFI é um **registrador de comportamento**: o dinheiro aparece como um traço contínuo sobre papel milimetrado, e cada desvio do padrão é anotado com o motivo. A estética vem do instrumento de medição (papel cinza-quente, grafite, uma tinta cobalto de pena), não do fintech verde. O tom é executivo e calmo, pensado para a banca e para quem quer entender o próprio hábito.

A landing é o lugar do mundo inteiro: serifa didone grande, régua milimetrada, o traço desenhado da esquerda para a direita e o pico vermelho "Possível impulso · Por que este sinal?". O app (painel) é modo Operar: o mesmo sistema de cor e tipo aplicado com contenção — títulos de página em serifa, números legíveis, o papel milimetrado coberto por fundo liso.

## Colors

Estratégia **Contida com uma tinta**: neutros grafite/papel ocupam quase tudo, o cobalto faz o trabalho de ação e dado, o vermelho aparece raramente e sempre significa sinal.

### Primary
- **Cobalt Ink** (`oklch(0.46 0.17 266)`; noite `oklch(0.7 0.13 266)`): o traço do registrador, ações primárias no app, foco, receita/valor positivo, série 1 dos gráficos.

### Secondary
- **Signal Red** (`oklch(0.53 0.185 28)`; noite `oklch(0.66 0.17 28)`): só para possível impulso, alertas e ações destrutivas. Despesa comum **não** é vermelha.

### Tertiary
- **Positive Teal** (`oklch(0.5 0.085 175)`): economia e metas atingidas, discreto.
- **Warning Ochre** (`oklch(0.66 0.12 70)`): avisos (orçamento perto do limite).

### Neutral
- **Paper** `oklch(0.935 0.004 95)` fundo; **Paper Raised** para cartões; **Graphite** `oklch(0.2 0.006 265)` texto e botão principal da landing; **Graphite Soft** texto secundário; **Rule** linhas finas.
- Noite: **Night Paper** `oklch(0.175 0.004 265)` com o papel como texto.

### Named Rules
- **Regra do vermelho racionado**: se não é um sinal, alerta ou exclusão, não é vermelho.
- **Regra da certeza pela linha**: fato registrado em linha cheia; estimativa/projeção/benchmark em linha tracejada e mais fina.

## Typography

**Bodoni Moda** (display e títulos, peso 400, itálico para uma palavra de ênfase), **Geist Mono** (rótulos de medida em caixa alta e espaçados, legendas, etapas), **Geist** (corpo e UI do app).

### Hierarchy
- Display (landing): clamp(2.4rem, 10.4vw, 9.5rem), entrelinha 0.88.
- Títulos de seção: clamp(2.4rem, 5vw, 4.25rem).
- Título de página do app: 1.875rem → 2.25rem, serifa 400.
- Rótulo: Geist Mono 11px, caixa alta, tracking 0.14em.
- Corpo: Geist 15–17px, medida ≤ 56ch.

### Named Rules
- **Mono é medida**: monoespaçada só para rótulos, horários, etapas e legendas — nunca para parágrafos.
- Sem eyebrow/kicker acima de títulos; o rótulo mono só aparece como coluna de margem ou legenda.

## Layout

A página se alinha à régua: linhas menores de 24px e maiores de 120px. Seções separadas por filete de 1px, sem cartões como estrutura. Colunas assimétricas 5:6 (título : texto). "Como funciona" usa uma coluna de margem estrita com 01–04 e a linha da pena descendo conforme a leitura. A landing termina num único veredito: o diagnóstico.

## Elevation & Depth

Quase plano. Profundidade vem de filetes e do contraste papel/grafite. Única sombra: popover de explicação do sinal, `0 10px 30px -12px oklch(0 0 0 / 0.25)`.

## Shapes

Cantos quase retos: 3px nos botões da landing, 6px (`--radius`) nos componentes do app, 0 nas etiquetas de sinal. Pontos circulares só como marcadores do traço.

## Components

### Buttons
- **Primário da landing**: grafite sólido, texto mono caixa alta, ícone ↗ que desliza no hover; hover vira cobalto.
- **Primário do app**: cobalto (`bg-primary`).
- **Secundário**: link sublinhado com offset 6px, hover muda a cor do sublinhado para cobalto.

### Cards / Containers
App: cartões shadcn sobre Paper Raised com borda Rule. Landing: nenhuma caixa — linhas de tabela (`dl`) com filetes.

### Navigation
Header da landing: marca (símbolo de traço + "Clari*FI*" em serifa), links mono caixa alta, indicador ativo de 1px cobalto. Sidebar do app: mesma marca com legenda "Registro comportamental".

### Signal Tag (componente assinatura)
Ponto vermelho no pico + etiqueta com borda vermelha 45%, "Possível impulso · HH:MM" e o botão "Por que este sinal?" que abre a lista de motivos (exemplo rotulado).

## Do's and Don'ts

### Do:
- Mostrar o motivo de todo sinal.
- Rotular como exemplo qualquer dado ilustrativo.
- Usar linha tracejada para tudo que é estimativa.
- Respeitar `prefers-reduced-motion`: o traço aparece pronto, sem a abertura.

### Don't:
- Usar verde como cor da marca ou pintar toda despesa de vermelho.
- Inventar depoimentos, números de usuários ou métricas.
- Colocar o conteúdo principal invisível esperando animação.
- Usar mono como fantasia "tech" em textos longos.
