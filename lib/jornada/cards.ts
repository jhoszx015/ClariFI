import type { FixedCost, JourneyCard } from './types'

/**
 * Personagem da primeira versão. Valores fictícios, em ordem de grandeza plausível,
 * só para a simulação.
 */
export const CHARACTER = {
  title: 'Analista em início de carreira',
  summary: 'Carteira assinada, salário estável e uma fatura do cartão que ficou para trás.',
  income: 3400,
  fixedCosts: [
    { label: 'Aluguel (dividido)', amount: 950 },
    { label: 'Mercado', amount: 650 },
    { label: 'Transporte', amount: 240 },
    { label: 'Luz, água e gás', amount: 190 },
    { label: 'Celular e internet', amount: 120 },
    { label: 'Assinaturas', amount: 110 },
  ] satisfies FixedCost[],
  cash: 400,
  cardDebt: 1200,
}

/** Taxas fictícias da simulação (ao mês). */
export const RATES = {
  reserve: 0.007,
  investMean: 0.011,
  investSpread: 0.07,
  card: 0.1,
  overdraft: 0.08,
  earlyRedeemFee: 0.02,
}

/**
 * Cartas. A ordem das opções é a de exibição; cada opção tem uma linha curta de
 * "por que isso importa", sem sermão. Valores em reais.
 */
export const JOURNEY_CARDS: JourneyCard[] = [
  // —— Tentações
  {
    id: 'promo-fone',
    kind: 'tentacao',
    title: 'Promoção relâmpago',
    text: 'Um fone com 40% de desconto, só hoje: R$ 450. O seu ainda funciona.',
    once: true,
    options: [
      {
        id: 'comprar',
        label: 'Comprar agora',
        effects: [{ kind: 'cash', amount: -450 }],
        lesson: 'Desconto em algo que você não ia comprar continua sendo gasto.',
      },
      {
        id: 'esperar',
        label: 'Esperar 48 horas',
        effects: [{ kind: 'declined' }],
        lesson: 'Esperar dois dias separa vontade de necessidade. Muita oferta "única" volta depois.',
      },
    ],
  },
  {
    id: 'delivery',
    kind: 'tentacao',
    title: 'Semana puxada',
    text: 'Trabalho até tarde a semana toda. Pedir comida todo dia sai R$ 380.',
    options: [
      {
        id: 'pedir',
        label: 'Pedir todo dia',
        effects: [{ kind: 'cash', amount: -380 }],
        lesson: 'Conveniência tem preço. Às vezes vale; o ponto é saber quanto custa.',
      },
      {
        id: 'cozinhar',
        label: 'Cozinhar no domingo para a semana',
        effects: [{ kind: 'cash', amount: -90 }, { kind: 'declined' }],
        lesson: 'Uma tarde de preparo trocou R$ 380 por R$ 90.',
      },
    ],
  },
  {
    id: 'viagem',
    kind: 'tentacao',
    title: 'Convite para o feriado',
    text: 'Os amigos alugaram uma casa na praia. Sua parte com tudo incluído: R$ 1.300.',
    once: true,
    options: [
      {
        id: 'ir',
        label: 'Ir sem economizar',
        effects: [{ kind: 'cash', amount: -1300 }],
        lesson: 'Lazer faz parte do plano. O que pesa é quando ele não cabe na sobra.',
      },
      {
        id: 'ir-economizando',
        label: 'Ir dividindo comida e carona',
        effects: [{ kind: 'cash', amount: -650 }],
        lesson: 'Mesma viagem, metade do custo: planejar costuma valer mais que cortar.',
      },
      {
        id: 'ficar',
        label: 'Ficar desta vez',
        effects: [{ kind: 'declined' }],
        lesson: 'Dizer não uma vez não é dizer não sempre. A meta anda mais rápido.',
      },
    ],
  },
  {
    id: 'black-friday',
    kind: 'tentacao',
    title: 'Black Friday',
    text: 'TV de 55 polegadas: R$ 2.600 em 10x sem juros, ou R$ 2.390 à vista.',
    once: true,
    options: [
      {
        id: 'parcelar',
        label: 'Parcelar em 10x de R$ 260',
        effects: [{ kind: 'installments', label: 'TV', amount: 260, count: 10 }],
        lesson: '"Sem juros" não é sem custo: à vista sairia R$ 210 mais barato.',
      },
      {
        id: 'a-vista',
        label: 'Pagar à vista com desconto',
        effects: [{ kind: 'cash', amount: -2390 }],
        lesson: 'Desconto à vista mostra o juro embutido no parcelado. Mas saiu tudo de uma vez.',
      },
      {
        id: 'nao',
        label: 'Não comprar',
        effects: [{ kind: 'declined' }],
        lesson: 'A TV atual continua ligando. R$ 2.600 seguem trabalhando pela meta.',
      },
    ],
  },
  {
    id: 'liquidacao',
    kind: 'tentacao',
    title: 'Liquidação',
    text: 'A loja que você gosta está com tudo pela metade. Você precisava de uma calça.',
    options: [
      {
        id: 'aproveitar',
        label: 'Aproveitar: R$ 520 em roupas',
        effects: [{ kind: 'cash', amount: -520 }],
        lesson: 'Metade do preço de várias coisas ainda é mais que o preço de uma.',
      },
      {
        id: 'so-a-calca',
        label: 'Levar só a calça: R$ 140',
        effects: [{ kind: 'cash', amount: -140 }, { kind: 'declined' }],
        lesson: 'Entrou com uma lista e saiu com ela. É disso que a meta precisa.',
      },
    ],
  },
  {
    id: 'happy-hour',
    kind: 'tentacao',
    title: 'Happy hour toda sexta',
    text: 'A equipe nova combinou happy hour todas as sextas do mês.',
    options: [
      {
        id: 'todas',
        label: 'Ir em todas: R$ 320',
        effects: [{ kind: 'cash', amount: -320 }],
        lesson: 'Gasto social pequeno e frequente soma rápido.',
      },
      {
        id: 'uma',
        label: 'Ir em uma: R$ 80',
        effects: [{ kind: 'cash', amount: -80 }, { kind: 'declined' }],
        lesson: 'Dá para participar sem ir a todas. A sobra agradece.',
      },
    ],
  },

  // —— Compromissos
  {
    id: 'celular',
    kind: 'compromisso',
    title: 'Lançamento de celular',
    text: 'O seu funciona, mas saiu o modelo novo: 12x de R$ 400.',
    once: true,
    options: [
      {
        id: 'parcelar',
        label: 'Parcelar em 12x de R$ 400',
        effects: [{ kind: 'installments', label: 'Celular', amount: 400, count: 12 }],
        lesson: 'São R$ 400 por mês durante um ano: um terço da sua sobra já tem dono.',
      },
      {
        id: 'anterior',
        label: 'Modelo anterior à vista: R$ 1.900',
        effects: [{ kind: 'cash', amount: -1900 }],
        lesson: 'O modelo do ano passado faz quase tudo pela metade do preço.',
      },
      {
        id: 'ficar',
        label: 'Ficar com o atual',
        effects: [{ kind: 'declined' }],
        lesson: 'Trocar o que funciona é escolha, não necessidade.',
      },
    ],
  },
  {
    id: 'assinaturas',
    kind: 'compromisso',
    title: 'Assinaturas',
    text: 'Três serviços de streaming somam R$ 110 por mês. Você usa mais um deles.',
    once: true,
    options: [
      {
        id: 'manter',
        label: 'Manter as três',
        effects: [],
        lesson: 'Gasto recorrente passa despercebido: R$ 110 por mês são R$ 1.320 por ano.',
      },
      {
        id: 'cortar',
        label: 'Ficar só com a que mais usa',
        effects: [{ kind: 'fixed', label: 'Assinaturas', amount: -75 }],
        lesson: 'Corte de gasto fixo rende todo mês, sem esforço novo.',
      },
    ],
  },
  {
    id: 'aluguel',
    kind: 'compromisso',
    title: 'Reajuste do aluguel',
    text: 'O proprietário avisou: o aluguel sobe R$ 90 por mês.',
    once: true,
    options: [
      {
        id: 'aceitar',
        label: 'Aceitar o reajuste',
        effects: [{ kind: 'fixed', label: 'Aluguel (dividido)', amount: 90 }],
        lesson: 'Custo fixo maior diminui a sobra de todos os meses seguintes.',
      },
      {
        id: 'negociar',
        label: 'Negociar mostrando outros anúncios',
        effects: [{ kind: 'fixed', label: 'Aluguel (dividido)', amount: 45 }],
        lesson: 'Negociar custou uma conversa e economizou R$ 45 por mês.',
      },
    ],
  },
  {
    id: 'academia',
    kind: 'compromisso',
    title: 'Voltar a treinar',
    text: 'A academia perto de casa: R$ 120 por mês ou R$ 1.080 no plano anual à vista.',
    once: true,
    options: [
      {
        id: 'mensal',
        label: 'Plano mensal',
        effects: [{ kind: 'fixed', label: 'Academia', amount: 120 }],
        lesson: 'Mensal custa mais no ano, mas você pode parar quando quiser.',
      },
      {
        id: 'anual',
        label: 'Plano anual à vista',
        effects: [{ kind: 'cash', amount: -1080 }],
        lesson: 'Pagar adiantado dá desconto, mas tira R$ 1.080 da conta de uma vez.',
      },
      {
        id: 'parque',
        label: 'Treinar no parque por enquanto',
        effects: [],
        lesson: 'Começar sem custo fixo e assinar depois, se o hábito pegar, também vale.',
      },
    ],
  },
  {
    id: 'primo',
    kind: 'compromisso',
    title: 'Pedido de empréstimo',
    text: 'Um primo pede R$ 800 emprestados e promete devolver em três meses.',
    once: true,
    options: [
      {
        id: 'emprestar',
        label: 'Emprestar R$ 800',
        effects: [
          { kind: 'cash', amount: -800 },
          { kind: 'schedule', cardId: 'primo-devolve', inMonths: 3 },
        ],
        lesson: 'Empreste só o que você aceitaria não receber de volta.',
      },
      {
        id: 'recusar',
        label: 'Recusar com jeito',
        effects: [],
        lesson: 'Dizer não a um pedido de dinheiro é difícil, e às vezes é o certo.',
      },
    ],
  },

  // —— Imprevistos
  {
    id: 'dentista',
    kind: 'imprevisto',
    title: 'Dor de dente',
    text: 'O dentista recomenda tratar agora: R$ 650.',
    once: true,
    options: [
      {
        id: 'tratar',
        label: 'Tratar agora',
        effects: [{ kind: 'cash', amount: -650 }],
        lesson: 'Imprevisto é rotina. É para isso que a reserva existe.',
      },
      {
        id: 'adiar',
        label: 'Adiar e tomar analgésico',
        effects: [
          { kind: 'cash', amount: -40 },
          { kind: 'schedule', cardId: 'dentista-volta', inMonths: 2 },
        ],
        lesson: 'Adiar economiza agora. Vamos ver o que acontece daqui a dois meses.',
      },
    ],
  },
  {
    id: 'notebook',
    kind: 'imprevisto',
    title: 'O notebook parou',
    text: 'O computador que você usa para trabalhar não liga mais.',
    once: true,
    options: [
      {
        id: 'consertar',
        label: 'Consertar: R$ 700',
        effects: [{ kind: 'cash', amount: -700 }],
        lesson: 'Consertar quase sempre sai mais barato que trocar.',
      },
      {
        id: 'novo',
        label: 'Comprar um novo em 10x de R$ 330',
        effects: [{ kind: 'installments', label: 'Notebook', amount: 330, count: 10 }],
        lesson: 'Resolveu na hora, mas são R$ 3.300 em parcelas pelos próximos dez meses.',
      },
    ],
  },
  {
    id: 'geladeira',
    kind: 'imprevisto',
    title: 'A geladeira parou de gelar',
    text: 'O técnico cobra R$ 480 pelo conserto.',
    once: true,
    options: [
      {
        id: 'consertar',
        label: 'Consertar',
        effects: [{ kind: 'cash', amount: -480 }],
        lesson: 'Com reserva, imprevisto vira só um gasto. Sem ela, vira dívida.',
      },
      {
        id: 'rotativo',
        label: 'Pagar no cartão e deixar para depois',
        effects: [{ kind: 'card', amount: 480 }],
        lesson: 'O rotativo do cartão cobra juros altos todo mês sobre o que ficou.',
      },
    ],
  },
  {
    id: 'conta-luz',
    kind: 'imprevisto',
    title: 'Conta de luz em dobro',
    text: 'O calor fez a conta de luz vir R$ 230 acima do normal.',
    options: [
      {
        id: 'pagar',
        label: 'Pagar à vista',
        effects: [{ kind: 'cash', amount: -230 }],
        lesson: 'Conta que varia com a estação pede uma folga no orçamento.',
      },
      {
        id: 'rotativo',
        label: 'Pagar no cartão e deixar no rotativo',
        effects: [{ kind: 'card', amount: 230 }],
        lesson: 'Empurrar uma conta pequena para o rotativo é como ela fica grande.',
      },
    ],
  },
  {
    id: 'veterinario',
    kind: 'imprevisto',
    title: 'Consulta no veterinário',
    text: 'O cachorro precisa de consulta e exames: R$ 520.',
    once: true,
    options: [
      {
        id: 'pagar',
        label: 'Pagar à vista',
        effects: [{ kind: 'cash', amount: -520 }],
        lesson: 'Pet também tem imprevistos. Vale contar com eles na reserva.',
      },
      {
        id: 'rotativo',
        label: 'Pagar no cartão e deixar no rotativo',
        effects: [{ kind: 'card', amount: 520 }],
        lesson: 'O rotativo resolve hoje e cobra amanhã, com juros.',
      },
    ],
  },

  // —— Oportunidades
  {
    id: 'freela',
    kind: 'oportunidade',
    title: 'Trabalho extra',
    text: 'Um conhecido oferece um trabalho no fim de semana: R$ 900.',
    options: [
      {
        id: 'aceitar',
        label: 'Aceitar',
        effects: [{ kind: 'cash', amount: 900 }],
        lesson: 'Renda extra acelera a meta mais do que cortar centavos.',
      },
      {
        id: 'descansar',
        label: 'Recusar e descansar',
        effects: [],
        lesson: 'Descanso também conta. Renda extra é opção, não obrigação.',
      },
    ],
  },
  {
    id: 'curso',
    kind: 'oportunidade',
    title: 'Curso de Excel avançado',
    text: 'R$ 600. O seu gestor comentou que ajudaria numa promoção.',
    once: true,
    options: [
      {
        id: 'fazer',
        label: 'Fazer o curso',
        effects: [
          { kind: 'cash', amount: -600 },
          { kind: 'schedule', cardId: 'promocao', inMonths: 3 },
        ],
        lesson: 'Capacitação custa agora e pode aumentar a renda depois.',
      },
      {
        id: 'agora-nao',
        label: 'Agora não',
        effects: [],
        lesson: 'Nem todo curso vale. Este tinha um caminho claro até a promoção.',
      },
    ],
  },
  {
    id: 'desapego',
    kind: 'oportunidade',
    title: 'Coisas paradas em casa',
    text: 'Uma bicicleta e um videogame que ninguém usa há um ano.',
    once: true,
    options: [
      {
        id: 'vender',
        label: 'Vender pela internet: R$ 650',
        effects: [{ kind: 'cash', amount: 650 }],
        lesson: 'O que está parado pode virar dinheiro trabalhando pela meta.',
      },
      {
        id: 'guardar',
        label: 'Deixar para depois',
        effects: [],
        lesson: 'Tudo bem. Só lembre que objeto parado perde valor com o tempo.',
      },
    ],
  },
  {
    id: 'decimo-terceiro',
    kind: 'oportunidade',
    title: 'Primeira parcela do 13º',
    text: 'Entraram R$ 1.700 a mais na conta este mês.',
    once: true,
    when: (s) => s.month >= 5,
    options: [
      {
        id: 'guardar',
        label: 'Guardar tudo',
        effects: [{ kind: 'cash', amount: 1700 }],
        lesson: 'Dinheiro que já não estava no orçamento é o mais fácil de guardar.',
      },
      {
        id: 'presentes',
        label: 'Presentes e um jantar: R$ 700',
        effects: [
          { kind: 'cash', amount: 1700 },
          { kind: 'cash', amount: -700 },
        ],
        lesson: 'Comemorar com uma parte e guardar o resto é um bom equilíbrio.',
      },
      {
        id: 'gastar',
        label: 'Gastar tudo nas compras de fim de ano',
        effects: [
          { kind: 'cash', amount: 1700 },
          { kind: 'cash', amount: -1700 },
        ],
        lesson: 'Dinheiro extra some rápido quando não tem destino antes de chegar.',
      },
    ],
  },
  {
    id: 'restituicao',
    kind: 'oportunidade',
    title: 'Restituição do imposto',
    text: 'Caiu a restituição do Imposto de Renda: R$ 620.',
    once: true,
    options: [
      {
        id: 'guardar',
        label: 'Guardar tudo',
        effects: [{ kind: 'cash', amount: 620 }],
        lesson: 'Restituição é o seu dinheiro voltando. Guardar faz ele render.',
      },
      {
        id: 'comemorar',
        label: 'Comemorar com um jantar: R$ 250',
        effects: [
          { kind: 'cash', amount: 620 },
          { kind: 'cash', amount: -250 },
        ],
        lesson: 'Um agrado com parte do extra e o resto guardado.',
      },
    ],
  },

  // —— Mercado
  {
    id: 'mercado-queda',
    kind: 'mercado',
    title: 'O mercado caiu',
    text: 'Notícias ruins: seus investimentos perderam 8% este mês.',
    once: true,
    when: (s) => s.invested >= 500,
    options: [
      {
        id: 'manter',
        label: 'Manter e esperar',
        effects: [
          { kind: 'investShock', pct: -0.08 },
          { kind: 'marketBoost', pct: 0.06 },
        ],
        lesson: 'Quem segura na queda participa da recuperação. Oscilar faz parte.',
      },
      {
        id: 'resgatar',
        label: 'Resgatar tudo para a reserva',
        effects: [{ kind: 'investShock', pct: -0.08 }, { kind: 'redeemAll' }],
        lesson: 'Vender na queda transforma uma oscilação em perda de verdade.',
      },
    ],
  },
  {
    id: 'influenciador',
    kind: 'mercado',
    title: 'Retorno garantido',
    text: 'Um perfil famoso promete 10% ao mês numa "oportunidade exclusiva".',
    once: true,
    options: [
      {
        id: 'entrar',
        label: 'Colocar R$ 1.000',
        effects: [
          { kind: 'scam', amount: 1000 },
          { kind: 'schedule', cardId: 'golpe', inMonths: 2 },
        ],
        lesson: 'Nenhuma aplicação séria garante retorno alto. Vamos ver no que dá.',
      },
      {
        id: 'ignorar',
        label: 'Ignorar',
        effects: [{ kind: 'avoidedScam' }],
        lesson: 'Retorno alto, garantido e com pressa: os três sinais de golpe juntos.',
      },
    ],
  },

  // —— Consequências (só aparecem depois de certas escolhas)
  {
    id: 'dentista-volta',
    kind: 'imprevisto',
    title: 'O dente piorou',
    text: 'Agora é tratamento de canal: R$ 1.500.',
    scheduledOnly: true,
    options: [
      {
        id: 'pagar',
        label: 'Pagar à vista',
        effects: [{ kind: 'cash', amount: -1500 }],
        lesson: 'Adiar economizou R$ 610 e custou R$ 1.500. Saúde adiada sai mais cara.',
      },
      {
        id: 'rotativo',
        label: 'Pagar no cartão e deixar no rotativo',
        effects: [{ kind: 'card', amount: 1500 }],
        lesson: 'O problema adiado voltou maior, e agora com juros.',
      },
    ],
  },
  {
    id: 'promocao',
    kind: 'oportunidade',
    title: 'Promoção',
    text: 'O curso ajudou: seu salário sobe R$ 350 por mês.',
    scheduledOnly: true,
    options: [
      {
        id: 'guardar-diferenca',
        label: 'Manter o padrão e guardar a diferença',
        effects: [{ kind: 'income', amount: 350 }],
        lesson: 'Renda maior com o mesmo padrão de vida: a sobra cresceu R$ 350.',
      },
      {
        id: 'subir-padrao',
        label: 'Mudar para um apartamento melhor (+R$ 330)',
        effects: [
          { kind: 'income', amount: 350 },
          { kind: 'fixed', label: 'Aluguel (dividido)', amount: 330 },
        ],
        lesson: 'A renda subiu R$ 350 e os gastos R$ 330: a sobra quase não mudou.',
      },
    ],
  },
  {
    id: 'primo-devolve',
    kind: 'compromisso',
    title: 'O primo apareceu',
    text: 'Ele devolveu R$ 400 e pediu mais tempo para o resto.',
    scheduledOnly: true,
    options: [
      {
        id: 'receber',
        label: 'Receber os R$ 400',
        effects: [{ kind: 'cash', amount: 400 }],
        lesson: 'Metade voltou. Emprestar entre família raramente segue o combinado.',
      },
    ],
  },
  {
    id: 'golpe',
    kind: 'mercado',
    title: 'A "oportunidade" sumiu',
    text: 'O perfil saiu do ar, e os R$ 1.000 junto.',
    scheduledOnly: true,
    options: [
      {
        id: 'aceitar-perda',
        label: 'Registrar a perda',
        effects: [{ kind: 'scamLost' }],
        lesson: 'Antes de aplicar, confira se a instituição é autorizada pelo Banco Central ou pela CVM.',
      },
    ],
  },
]

const BY_ID = new Map(JOURNEY_CARDS.map((c) => [c.id, c]))

export function getCard(id: string): JourneyCard {
  const card = BY_ID.get(id)
  if (!card) throw new Error(`Carta desconhecida: ${id}`)
  return card
}

export const CARD_KIND_LABEL: Record<JourneyCard['kind'], string> = {
  tentacao: 'Tentação',
  imprevisto: 'Imprevisto',
  oportunidade: 'Oportunidade',
  compromisso: 'Compromisso',
  mercado: 'Mercado',
}
