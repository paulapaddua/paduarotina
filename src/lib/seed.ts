import type { Scope } from './schema'
import { insert, insertMany, useStore } from './store'

export const SEED_GOALS: Record<string, string[]> = {
  Carreira: ['Evoluir profissionalmente na área de QA', 'Buscar promoção ou oportunidade como Analista de Qualidade', 'Desenvolver conhecimentos em automação de testes', 'Aprimorar conhecimentos em inteligência artificial aplicada à qualidade', 'Construir um portfólio profissional', 'Melhorar o inglês técnico'],
  Educação: ['Acompanhar oportunidades de mestrado', 'Desenvolver conhecimentos em tecnologia e pesquisa', 'Concluir cursos e certificações', 'Manter uma rotina de estudos'],
  'Financeiro e patrimônio': ['Construir uma reserva financeira', 'Organizar receitas e despesas', 'Planejar a aquisição da casa própria', 'Planejar a aquisição de uma motocicleta', 'Planejar a compra de um automóvel', 'Aprender sobre investimentos', 'Acompanhar patrimônio e evolução financeira'],
  'Saúde e bem-estar': ['Manter frequência de exercícios físicos', 'Acompanhar alimentação e hidratação', 'Melhorar a qualidade do sono', 'Desenvolver hábitos saudáveis', 'Acompanhar consultas e compromissos pessoais'],
  'Vida pessoal': ['Reservar tempo para leitura', 'Cultivar hobbies', 'Conhecer lugares novos', 'Organizar viagens', 'Ter momentos de descanso', 'Investir em desenvolvimento pessoal'],
}
export const SEED_CATEGORIES: Record<Exclude<Scope, 'meta'>, string[]> = {
  tarefa: ['Trabalho', 'Estudos', 'Exercícios', 'Pessoal', 'Saúde', 'Casa', 'Tempo livre'],
  estudo: ['QA e Engenharia de Software', 'Automação de testes', 'Inteligência Artificial', 'Desenvolvimento Front-end', 'Inglês', 'Gestão Pública', 'Economia', 'Pesquisa acadêmica'],
  receita: ['Salário', 'Renda extra', 'Rendimentos', 'Outras receitas'],
  despesa: ['Moradia', 'Alimentação', 'Transporte', 'Saúde', 'Educação', 'Lazer', 'Assinaturas', 'Compras', 'Impostos e taxas', 'Outras despesas'],
}
export const SUGGESTED_HABITS = ['Estudar inglês', 'Estudar automação de testes', 'Ler', 'Treinar', 'Beber água', 'Organizar o ambiente', 'Planejar o dia seguinte']
export const SUGGESTED_SKILLS = {
  tecnica: ['Cypress', 'Playwright', 'Selenium', 'Postman', 'SQL', 'Git', 'CI/CD', 'Metodologias ágeis'],
  comportamental: ['Comunicação', 'Trabalho em equipe', 'Organização', 'Pensamento crítico', 'Liderança'],
}

/** Cria categorias e metas iniciais. Pode ser repetido após uma falha sem duplicar nada. */
export async function runOnboarding(name: string, withGoals: boolean) {
  const has = (scope: Scope, n: string) => useStore.getState().data.categories.find((c) => c.scope === scope && c.name === n)
  const wanted = [
    ...Object.keys(SEED_GOALS).map((n) => ({ scope: 'meta' as Scope, name: n })),
    ...Object.entries(SEED_CATEGORIES).flatMap(([s, ns]) => ns.map((n) => ({ scope: s as Scope, name: n }))),
  ]
  await insertMany('categories', wanted.filter((c) => !has(c.scope, c.name)))
  if (withGoals && !useStore.getState().data.goals.length) {
    await insertMany('goals', Object.entries(SEED_GOALS).flatMap(([cat, names]) => names.map((n) => ({
      name: n, description: null, category_id: has('meta', cat)!.id, deadline: null, priority: 'media' as const, status: 'nao_iniciada' as const,
      measure: 'manual' as const, unit: null, start_value: null, current_value: null, target_value: null, manual_progress: 0, completed_on: null,
    }))))
  }
  await insert('settings', { display_name: name, reading_goal: 12, study_goal_hours: 20 })
}
