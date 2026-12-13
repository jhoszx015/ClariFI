---
version: 1
slug: "components-landing-landing-page-view-tsx"
primary_target: "components/landing/landing-page-view.tsx"
related_targets: ["app/page.tsx"]
---

# Landing (Persuade) — ClariFI

Scope: public landing `/` (components/landing). Mode: Persuade. Audience: academic panel in a live presentation; later, people managing their own money. Action: "Começar agora" (cadastro) and "Entrar". Proof: the real mechanism (impulse signal with its reason, coach from own data, consent before AI). Constraints: keep intro splash, theme toggle; no invented testimonials or metrics; pt-BR.

## Direction contract

THESIS: ClariFI is an instrument that records financial behaviour on a continuous chart and annotates each signal; it refuses the fintech hero (headline left, phone mock right, row of feature cards).

OWN-WORLD: neutral graphite-grey ground with millimetre chart ruling (major 120px / minor 24px), graphite ink text, one cobalt pen ink for the trace and primary actions, red ink rationed to impulse signals and alerts only. Didone display serif (Bodoni Moda) for headlines, Geist Mono for measurements, labels and figures, Geist for body. Facts in solid line, estimates dashed and thin. Hairline borders, square corners, no cards-as-structure.

STORY: the visitor sees money as a recorded line, sees one spike flagged as "possível impulso" with its reason, understands ClariFI explains behaviour, then starts (cadastro) or takes the diagnostic.

FIRST VIEWPORT: full-width ruled ground; serif headline at upper left across ~70% width; one-line mono subline under it; the cobalt trace draws left-to-right across the lower third with one red spike annotated "Possível impulso · Por que este sinal?"; top bar with wordmark, section links, Entrar and a filled graphite "Começar agora"; bottom margin rule listing the four recorder stages.

FORM: chosen direction "Registrador de comportamento", position 5 of the ordered grounded list; seed:d44f5765a06ea075. Raises: red rationed (agit-train); certainty as line weight (detector); numbered steps in a strict margin column (crane); layout snaps to chart grid (azulejo); page ends on one verdict, the diagnostic (quiz).

Signature interaction: the trace draws on scroll/load with a pen head; hovering the spike opens its reason. Motion grammar: pen draw-on (stroke-dashoffset), exponential ease-out, nothing else bounces.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
