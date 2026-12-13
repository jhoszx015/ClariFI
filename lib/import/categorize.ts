import type { TransactionCategory, TransactionType } from '@/types'

/**
 * Sugestão de categoria por palavras na descrição. É só um ponto de partida:
 * a pessoa revisa cada linha antes de importar.
 */
const RULES: { category: TransactionCategory; type?: TransactionType; words: string[] }[] = [
  { category: 'salario', type: 'income', words: ['salario', 'salário', 'folha', 'pagto salario', 'proventos'] },
  { category: 'investimentos', words: ['aplicacao', 'aplicação', 'resgate', 'cdb', 'tesouro', 'corretora', 'rendimento', 'poupanca', 'poupança'] },
  { category: 'assinaturas', words: ['netflix', 'spotify', 'prime video', 'amazon prime', 'disney', 'hbo', 'youtube', 'apple.com', 'google one', 'deezer', 'globoplay'] },
  { category: 'compras', words: ['amazon', 'mercado livre', 'mercadolivre', 'shopee', 'magalu', 'magazine', 'americanas', 'shein', 'aliexpress', 'renner', 'riachuelo', 'c&a', 'loja'] },
  { category: 'transporte', words: ['uber', '99 ', '99app', 'posto', 'combustivel', 'combustível', 'shell', 'ipiranga', 'estacionamento', 'metro', 'metrô', 'onibus', 'ônibus', 'pedagio', 'pedágio', 'sem parar', 'veloe'] },
  { category: 'alimentacao', words: ['ifood', 'rappi', 'mercado', 'supermercado', 'supermercados', 'padaria', 'restaurante', 'lanchonete', 'acougue', 'açougue', 'hortifruti', 'assai', 'atacadao', 'atacadão', 'carrefour', 'pao de acucar', 'pão de açúcar'] },
  { category: 'moradia', words: ['aluguel', 'condominio', 'condomínio', 'energia', 'enel', 'cemig', 'light ', 'copel', 'sabesp', 'agua', 'água', 'gas ', 'gás', 'internet', 'vivo fibra', 'claro', 'iptu'] },
  { category: 'saude', words: ['farmacia', 'farmácia', 'drogaria', 'droga raia', 'drogasil', 'pague menos', 'hospital', 'clinica', 'clínica', 'laboratorio', 'laboratório', 'unimed', 'amil', 'plano de saude', 'dentista'] },
  { category: 'educacao', words: ['escola', 'faculdade', 'universidade', 'curso', 'udemy', 'alura', 'livraria', 'mensalidade'] },
  { category: 'lazer', words: ['cinema', 'ingresso', 'teatro', 'show', 'bar ', 'cervejaria', 'steam', 'playstation', 'xbox', 'viagem', 'hotel', 'airbnb'] },
]

function normalize(text: string) {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
}

function escapeRegExp(text: string) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

// Palavra inteira, sem acento: "agua" não casa com "aguardando".
const COMPILED = RULES.map((rule) => ({
  ...rule,
  patterns: rule.words.map(
    (w) => new RegExp(`(^|[^a-z0-9])${escapeRegExp(normalize(w.trim()))}($|[^a-z0-9])`),
  ),
}))

export function suggestCategory(description: string, type: TransactionType): TransactionCategory {
  const text = normalize(description)
  for (const rule of COMPILED) {
    if (rule.type && rule.type !== type) continue
    if (rule.patterns.some((p) => p.test(text))) return rule.category
  }
  return 'outros'
}
