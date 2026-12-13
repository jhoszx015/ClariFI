import type { DiagnosisQuestion } from '@/types'

/**
 * Configuração usada pelo app em produção (perguntas do diagnóstico, bancos do catálogo,
 * ícones e cores de categorias). Separada de `mock-data.ts`, que só tem dados de demonstração.
 */

// Diagnosis Questions
export const diagnosisQuestions: DiagnosisQuestion[] = [
  {
    id: 1,
    question: 'Quando você vê um produto que gosta em promoção, qual é a sua reação mais comum?',
    options: [
      { text: 'Compro imediatamente antes que acabe', scores: { impulsivity: 5, planning: 1 } },
      { text: 'Pesquiso preços em outros lugares primeiro', scores: { impulsivity: 2, planning: 4 } },
      { text: 'Espero alguns dias para decidir se realmente preciso', scores: { impulsivity: 1, planning: 5 } },
      { text: 'Verifico se está no meu orçamento antes de comprar', scores: { impulsivity: 2, planning: 4, organization: 4 } },
    ],
  },
  {
    id: 2,
    question: 'Como você acompanha seus gastos mensais?',
    options: [
      { text: 'Não acompanho, gasto conforme necessário', scores: { organization: 1, discipline: 1 } },
      { text: 'Olho o extrato do banco de vez em quando', scores: { organization: 2, discipline: 2 } },
      { text: 'Uso aplicativo ou planilha para registrar tudo', scores: { organization: 5, discipline: 4 } },
      { text: 'Tenho um orçamento detalhado que sigo rigorosamente', scores: { organization: 5, discipline: 5, planning: 5 } },
    ],
  },
  {
    id: 3,
    question: 'Qual sua atitude em relação a investimentos?',
    options: [
      { text: 'Prefiro deixar o dinheiro na poupança, mais seguro', scores: { riskTolerance: 1, discipline: 3 } },
      { text: 'Invisto em renda fixa e alguns fundos conservadores', scores: { riskTolerance: 2, discipline: 4 } },
      { text: 'Diversifico entre renda fixa e variável', scores: { riskTolerance: 3, discipline: 4, planning: 4 } },
      { text: 'Gosto de ações e investimentos mais arriscados', scores: { riskTolerance: 5, discipline: 3 } },
    ],
  },
  {
    id: 4,
    question: 'No final do mês, geralmente você:',
    options: [
      { text: 'Estou no vermelho ou zerado', scores: { discipline: 1, organization: 1, planning: 1 } },
      { text: 'Sobra um pouco, mas não sei quanto', scores: { discipline: 2, organization: 2 } },
      { text: 'Consigo guardar uma quantia fixa todo mês', scores: { discipline: 4, organization: 4, planning: 4 } },
      { text: 'Guardo mais de 20% da minha renda', scores: { discipline: 5, organization: 5, planning: 5 } },
    ],
  },
  {
    id: 5,
    question: 'Como você lida com dívidas?',
    options: [
      { text: 'Tenho dívidas que não consigo pagar', scores: { discipline: 1, planning: 1 } },
      { text: 'Tenho dívidas, mas estou pagando o mínimo', scores: { discipline: 2, planning: 2 } },
      { text: 'Só tenho dívidas planejadas (financiamento, cartão sem juros)', scores: { discipline: 4, planning: 4 } },
      { text: 'Evito qualquer tipo de dívida', scores: { discipline: 5, riskTolerance: 1 } },
    ],
  },
  {
    id: 6,
    question: 'Quando recebe um dinheiro extra (bônus, 13º), você:',
    options: [
      { text: 'Já tenho planos de compra em mente', scores: { impulsivity: 4, planning: 2 } },
      { text: 'Aproveito para me dar um presente', scores: { impulsivity: 3, discipline: 2 } },
      { text: 'Guardo uma parte e uso outra para algo que preciso', scores: { discipline: 4, planning: 3 } },
      { text: 'Invisto ou guardo todo o valor', scores: { discipline: 5, planning: 5, impulsivity: 1 } },
    ],
  },
  {
    id: 7,
    question: 'Você tem uma reserva de emergência?',
    options: [
      { text: 'Não tenho nenhuma reserva', scores: { planning: 1, organization: 1 } },
      { text: 'Tenho algo guardado, mas não sei se é suficiente', scores: { planning: 2, organization: 2 } },
      { text: 'Tenho o equivalente a 3-6 meses de gastos', scores: { planning: 4, organization: 4, discipline: 4 } },
      { text: 'Tenho mais de 6 meses de gastos guardados', scores: { planning: 5, organization: 5, discipline: 5 } },
    ],
  },
  {
    id: 8,
    question: 'Como você toma decisões de compras grandes?',
    options: [
      { text: 'Na emoção do momento', scores: { impulsivity: 5, planning: 1 } },
      { text: 'Pesquiso um pouco, mas se gostar, compro', scores: { impulsivity: 3, planning: 2 } },
      { text: 'Pesquiso bastante e espero promoções', scores: { impulsivity: 2, planning: 4 } },
      { text: 'Planejo com meses de antecedência e comparo opções', scores: { impulsivity: 1, planning: 5, organization: 4 } },
    ],
  },
  {
    id: 9,
    question: 'Qual afirmação mais combina com você?',
    options: [
      { text: 'Dinheiro é para gastar e aproveitar a vida', scores: { impulsivity: 4, discipline: 2, riskTolerance: 3 } },
      { text: 'Prefiro guardar para garantir o futuro', scores: { discipline: 5, riskTolerance: 1, impulsivity: 1 } },
      { text: 'Busco equilíbrio entre aproveitar hoje e planejar o amanhã', scores: { discipline: 4, planning: 4, impulsivity: 2 } },
      { text: 'Quero fazer meu dinheiro render o máximo possível', scores: { discipline: 4, riskTolerance: 4, planning: 4 } },
    ],
  },
  {
    id: 10,
    question: 'Com que frequência você revisa suas finanças?',
    options: [
      { text: 'Raramente ou nunca', scores: { organization: 1, discipline: 1 } },
      { text: 'Quando recebo algum alerta do banco', scores: { organization: 2, discipline: 2 } },
      { text: 'Pelo menos uma vez por mês', scores: { organization: 4, discipline: 4 } },
      { text: 'Semanalmente ou sempre que faço uma transação', scores: { organization: 5, discipline: 5 } },
    ],
  },
]

// Available Banks for Connection
export const availableBanks = [
  { id: 'nubank', name: 'Nubank', color: '#8B5CF6' },
  { id: 'itau', name: 'Itaú', color: '#FF6900' },
  { id: 'bradesco', name: 'Bradesco', color: '#CC092F' },
  { id: 'santander', name: 'Santander', color: '#EC0000' },
  { id: 'bb', name: 'Banco do Brasil', color: '#FDDC00' },
  { id: 'caixa', name: 'Caixa', color: '#005CA9' },
  { id: 'inter', name: 'Banco Inter', color: '#FF7A00' },
  { id: 'c6', name: 'C6 Bank', color: '#1A1A1A' },
  { id: 'xp', name: 'XP Investimentos', color: '#FFCD00' },
  { id: 'btg', name: 'BTG Pactual', color: '#001E62' },
  { id: 'rico', name: 'Rico', color: '#FF5100' },
  { id: 'clear', name: 'Clear', color: '#00D4AA' },
]

// Category icons and colors mapping
export const categoryConfig = {
  alimentacao: { icon: 'UtensilsCrossed', color: 'text-orange-500', bg: 'bg-orange-100' },
  transporte: { icon: 'Car', color: 'text-blue-500', bg: 'bg-blue-100' },
  moradia: { icon: 'Home', color: 'text-emerald-500', bg: 'bg-emerald-100' },
  saude: { icon: 'Heart', color: 'text-red-500', bg: 'bg-red-100' },
  lazer: { icon: 'Gamepad2', color: 'text-purple-500', bg: 'bg-purple-100' },
  educacao: { icon: 'GraduationCap', color: 'text-indigo-500', bg: 'bg-indigo-100' },
  compras: { icon: 'ShoppingBag', color: 'text-pink-500', bg: 'bg-pink-100' },
  assinaturas: { icon: 'CreditCard', color: 'text-slate-500', bg: 'bg-slate-100' },
  salario: { icon: 'Wallet', color: 'text-green-500', bg: 'bg-green-100' },
  investimentos: { icon: 'TrendingUp', color: 'text-cyan-500', bg: 'bg-cyan-100' },
  outros: { icon: 'MoreHorizontal', color: 'text-gray-500', bg: 'bg-gray-100' },
}

// Goal icons mapping
export const goalCategoryConfig = {
  emergencia: { icon: 'Shield', color: 'text-emerald-500' },
  dividas: { icon: 'CreditCard', color: 'text-red-500' },
  veiculo: { icon: 'Car', color: 'text-blue-500' },
  investimento: { icon: 'TrendingUp', color: 'text-cyan-500' },
  viagem: { icon: 'Plane', color: 'text-purple-500' },
  imovel: { icon: 'Home', color: 'text-orange-500' },
  educacao: { icon: 'GraduationCap', color: 'text-indigo-500' },
  outros: { icon: 'Target', color: 'text-gray-500' },
}
