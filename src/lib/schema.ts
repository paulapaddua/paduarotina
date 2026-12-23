// Tipos das tabelas. Os nomes das colunas são os mesmos do SQL em supabase/migrations.
export type ISODate = string // AAAA-MM-DD
export type Month = string // AAAA-MM
export type Priority = 'alta' | 'media' | 'baixa'
type N<T> = T | null
interface Base { id: string; created_at: string }

export interface Settings extends Base { display_name: string; reading_goal: number; study_goal_hours: number }
export type Scope = 'meta' | 'tarefa' | 'receita' | 'despesa' | 'estudo'
export interface Category extends Base { scope: Scope; name: string }
export type GoalStatus = 'nao_iniciada' | 'em_andamento' | 'concluida' | 'pausada'
export interface Goal extends Base {
  name: string; description: N<string>; category_id: N<string>; deadline: N<ISODate>; priority: Priority
  status: GoalStatus; measure: 'manual' | 'etapas' | 'valor'; unit: N<string>
  start_value: N<number>; current_value: N<number>; target_value: N<number>
  manual_progress: number; completed_on: N<ISODate>
}
export interface GoalStep extends Base { goal_id: string; title: string; done_on: N<ISODate> }
export interface GoalHistory extends Base { goal_id: string; date: ISODate; progress: number; value: N<number>; note: N<string> }
export interface Course extends Base {
  name: string; institution: N<string>; category_id: N<string>; workload_hours: N<number>
  start_date: N<ISODate>; due_date: N<ISODate>; completed_on: N<ISODate>
  status: 'planejado' | 'cursando' | 'concluido' | 'pausado'; manual_progress: number; link: N<string>; notes: N<string>
}
export interface CourseModule extends Base { course_id: string; title: string; done_on: N<ISODate> }
export interface StudySession extends Base { date: ISODate; minutes: number; course_id: N<string>; category_id: N<string>; notes: N<string> }
export interface Task extends Base {
  title: string; notes: N<string>; date: ISODate; start_time: N<string>; end_time: N<string>
  category_id: N<string>; course_id: N<string>; priority: Priority; is_appointment: boolean; is_study: boolean
  repeat: 'nao' | 'diaria' | 'semanal' | 'mensal'; repeat_days: number[]; repeat_until: N<ISODate>
  reminder_minutes: N<number>; done_on: N<ISODate>
}
export interface TaskOccurrence extends Base {
  task_id: string; original_date: ISODate; date: ISODate; start_time: N<string>; end_time: N<string>
  done_on: N<ISODate>; skipped: boolean
}
export interface Habit extends Base {
  name: string; description: N<string>; frequency: 'dias' | 'vezes'; weekdays: number[]; times_per_week: number
  start_date: ISODate; archived: boolean
}
export interface HabitLog extends Base { habit_id: string; date: ISODate }
export interface Account extends Base { name: string; type: 'corrente' | 'poupanca' | 'reserva' | 'dinheiro'; initial_balance: number; opened_on: ISODate }
export interface Card extends Base { name: string; limit_amount: number; closing_day: number; due_day: number }
export interface Transaction extends Base {
  type: 'receita' | 'despesa' | 'transferencia' | 'fatura'; description: string; amount: number; date: ISODate; month: Month
  category_id: N<string>; account_id: N<string>; to_account_id: N<string>; card_id: N<string>
  nature: 'fixa' | 'variavel'; paid: boolean; group_id: N<string>; installment: N<number>; installments: N<number>; notes: N<string>
}
export interface Budget extends Base { category_id: string; month: Month; amount: number }
export interface Asset extends Base { name: string; type: 'investimento' | 'bem' | 'financiamento' | 'divida'; notes: N<string> }
export interface AssetValue extends Base { asset_id: string; date: ISODate; value: number }
export interface Skill extends Base { name: string; type: 'tecnica' | 'comportamental'; level: number; target_level: number; notes: N<string> }
export interface SkillHistory extends Base { skill_id: string; date: ISODate; level: number }
export type CareerType = 'projeto' | 'experiencia' | 'conquista' | 'curriculo' | 'portfolio' | 'feedback'
export interface CareerItem extends Base {
  type: CareerType; title: string; organization: N<string>; description: N<string>
  start_date: N<ISODate>; end_date: N<ISODate>; status: 'em_andamento' | 'concluido'; link: N<string>
}
export interface JournalEntry extends Base {
  date: ISODate; title: N<string>; content: string; mood: N<number>
  achievements: N<string>; gratitude: N<string>; learnings: N<string>
}
export interface Letter extends Base { title: string; content: string; written_on: ISODate; open_on: ISODate; opened_on: N<ISODate> }
export interface Attachment extends Base { entity_type: 'diario' | 'curso'; entity_id: string; path: string; name: string; mime: string; size: number }
export interface Book extends Base {
  title: string; author: N<string>; genre: N<string>; status: 'quero_ler' | 'lendo' | 'concluido'
  start_date: N<ISODate>; end_date: N<ISODate>; rating: N<number>; notes: N<string>; quotes: string[]
}
export interface MonthlyReview extends Base { month: Month; learned: N<string>; highlights: N<string>; improve: N<string>; priorities: N<string> }

export interface Tables {
  settings: Settings; categories: Category; goals: Goal; goal_steps: GoalStep; goal_history: GoalHistory
  courses: Course; course_modules: CourseModule; study_sessions: StudySession
  tasks: Task; task_occurrences: TaskOccurrence; habits: Habit; habit_logs: HabitLog
  accounts: Account; cards: Card; transactions: Transaction; budgets: Budget; assets: Asset; asset_values: AssetValue
  skills: Skill; skill_history: SkillHistory; career_items: CareerItem
  journal_entries: JournalEntry; letters: Letter; attachments: Attachment; books: Book; monthly_reviews: MonthlyReview
}
export type TableName = keyof Tables
export type Data = { [K in TableName]: Tables[K][] }
export type Insert<K extends TableName> = Omit<Tables[K], 'id' | 'created_at'> & { id?: string }

/** Colunas por tabela, em ordem que respeita as chaves estrangeiras (pais antes de filhos). */
export const COLUMNS: { [K in TableName]: (keyof Tables[K] & string)[] } = {
  settings: ['id', 'created_at', 'display_name', 'reading_goal', 'study_goal_hours'],
  categories: ['id', 'created_at', 'scope', 'name'],
  goals: ['id', 'created_at', 'name', 'description', 'category_id', 'deadline', 'priority', 'status', 'measure', 'unit', 'start_value', 'current_value', 'target_value', 'manual_progress', 'completed_on'],
  goal_steps: ['id', 'created_at', 'goal_id', 'title', 'done_on'],
  goal_history: ['id', 'created_at', 'goal_id', 'date', 'progress', 'value', 'note'],
  courses: ['id', 'created_at', 'name', 'institution', 'category_id', 'workload_hours', 'start_date', 'due_date', 'completed_on', 'status', 'manual_progress', 'link', 'notes'],
  course_modules: ['id', 'created_at', 'course_id', 'title', 'done_on'],
  study_sessions: ['id', 'created_at', 'date', 'minutes', 'course_id', 'category_id', 'notes'],
  tasks: ['id', 'created_at', 'title', 'notes', 'date', 'start_time', 'end_time', 'category_id', 'course_id', 'priority', 'is_appointment', 'is_study', 'repeat', 'repeat_days', 'repeat_until', 'reminder_minutes', 'done_on'],
  task_occurrences: ['id', 'created_at', 'task_id', 'original_date', 'date', 'start_time', 'end_time', 'done_on', 'skipped'],
  habits: ['id', 'created_at', 'name', 'description', 'frequency', 'weekdays', 'times_per_week', 'start_date', 'archived'],
  habit_logs: ['id', 'created_at', 'habit_id', 'date'],
  accounts: ['id', 'created_at', 'name', 'type', 'initial_balance', 'opened_on'],
  cards: ['id', 'created_at', 'name', 'limit_amount', 'closing_day', 'due_day'],
  transactions: ['id', 'created_at', 'type', 'description', 'amount', 'date', 'month', 'category_id', 'account_id', 'to_account_id', 'card_id', 'nature', 'paid', 'group_id', 'installment', 'installments', 'notes'],
  budgets: ['id', 'created_at', 'category_id', 'month', 'amount'],
  assets: ['id', 'created_at', 'name', 'type', 'notes'],
  asset_values: ['id', 'created_at', 'asset_id', 'date', 'value'],
  skills: ['id', 'created_at', 'name', 'type', 'level', 'target_level', 'notes'],
  skill_history: ['id', 'created_at', 'skill_id', 'date', 'level'],
  career_items: ['id', 'created_at', 'type', 'title', 'organization', 'description', 'start_date', 'end_date', 'status', 'link'],
  journal_entries: ['id', 'created_at', 'date', 'title', 'content', 'mood', 'achievements', 'gratitude', 'learnings'],
  letters: ['id', 'created_at', 'title', 'content', 'written_on', 'open_on', 'opened_on'],
  attachments: ['id', 'created_at', 'entity_type', 'entity_id', 'path', 'name', 'mime', 'size'],
  books: ['id', 'created_at', 'title', 'author', 'genre', 'status', 'start_date', 'end_date', 'rating', 'notes', 'quotes'],
  monthly_reviews: ['id', 'created_at', 'month', 'learned', 'highlights', 'improve', 'priorities'],
}
export const TABLES = Object.keys(COLUMNS) as TableName[]
export const emptyData = () => Object.fromEntries(TABLES.map((t) => [t, []])) as unknown as Data

/** Relações entre tabelas, espelhando os `references` do SQL. */
export const RELATIONS: { parent: TableName; child: TableName; column: string; onDelete: 'cascade' | 'null' }[] = [
  { parent: 'categories', child: 'goals', column: 'category_id', onDelete: 'null' },
  { parent: 'categories', child: 'courses', column: 'category_id', onDelete: 'null' },
  { parent: 'categories', child: 'study_sessions', column: 'category_id', onDelete: 'null' },
  { parent: 'categories', child: 'tasks', column: 'category_id', onDelete: 'null' },
  { parent: 'categories', child: 'transactions', column: 'category_id', onDelete: 'null' },
  { parent: 'categories', child: 'budgets', column: 'category_id', onDelete: 'cascade' },
  { parent: 'goals', child: 'goal_steps', column: 'goal_id', onDelete: 'cascade' },
  { parent: 'goals', child: 'goal_history', column: 'goal_id', onDelete: 'cascade' },
  { parent: 'courses', child: 'course_modules', column: 'course_id', onDelete: 'cascade' },
  { parent: 'courses', child: 'study_sessions', column: 'course_id', onDelete: 'null' },
  { parent: 'courses', child: 'tasks', column: 'course_id', onDelete: 'null' },
  { parent: 'tasks', child: 'task_occurrences', column: 'task_id', onDelete: 'cascade' },
  { parent: 'habits', child: 'habit_logs', column: 'habit_id', onDelete: 'cascade' },
  { parent: 'accounts', child: 'transactions', column: 'account_id', onDelete: 'cascade' },
  { parent: 'accounts', child: 'transactions', column: 'to_account_id', onDelete: 'cascade' },
  { parent: 'cards', child: 'transactions', column: 'card_id', onDelete: 'cascade' },
  { parent: 'assets', child: 'asset_values', column: 'asset_id', onDelete: 'cascade' },
  { parent: 'skills', child: 'skill_history', column: 'skill_id', onDelete: 'cascade' },
]
