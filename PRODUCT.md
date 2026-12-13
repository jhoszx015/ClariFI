# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Primary audience right now: the academic panel (professors) evaluating ClariFI in a live presentation. They judge whether the product is coherent, credible and well made. Secondary, later: people organizing their own finances in the browser.

## Product Purpose

ClariFI is an academic behavioral finance app: income and expense records, goals, spending limits by category, a profile diagnostic, possible-impulse alerts and a coach whose recommendations are computed from the person's own data. Success for this phase: the panel sees a serious, trustworthy financial product, not a template.

## Positioning

Behavioral finance rather than bookkeeping: the app explains *why* a purchase looks impulsive ("Por que este sinal?"), computes coaching from the person's own pattern, and lets the person see and authorize exactly what goes to the AI.

## Operating Context

Runs entirely in the browser (Next.js on Vercel, no backend). Accounts and data live in localStorage per browser. Bank statement import (OFX/CSV) is read locally. Open Finance is not available. The AI assistant and AI month analysis depend on Anthropic API credits and currently show as unavailable.

## Capabilities and Constraints

- Screens: landing, login/cadastro, dashboard, transações, importar, contas, cartão, orçamento, controle, metas, planejamento, simulador, investimentos, coach, diagnóstico, perfil, assistente de IA, conexão bancária, compartilhado.
- Keep: light/dark theme toggle, intro splash, dashboard product tour.
- The custom animated cursor was not kept by the user (2026-12-13).
- Portuguese (pt-BR) UI and currency formatting.

## Brand Commitments

- Name: ClariFI.
- Visual reference the user made binding for this redesign (2026-12-13): adrienquechon.com, more than premotio.com. Wanted: more executive and professional, much less green; restrained color but not colorless; better animations.

## Evidence on Hand

No real customers, testimonials, usage numbers or press. Demo account `maria@email.com` starts empty. Do not invent testimonials, metrics or claims.

## Product Principles

1. Honest numbers: never present estimates or AI text as fact.
2. The person stays in control of their data and of every AI send.
3. Explain the signal, don't just flag it.
4. Calm, serious tone; no gamification hype.
