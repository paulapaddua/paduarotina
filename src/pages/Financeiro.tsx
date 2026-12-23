import { ArrowDownRight, ArrowUpRight, CheckCircle2, Copy, Download, Pencil, Plus, RefreshCw, Trash2, Wallet } from 'lucide-react'
import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { download, toCSV } from '@/lib/backup'
import { YEAR, addMonth, addMonths, dayInMonth, fmtDate, fmtMoney, fmtMonth, monthEnd, monthOf, shortMonth, yearMonths } from '@/lib/date'
import { accountBalance, assetValue, cardInvoice, cardUsed, goalProgress, invoiceMonth, monthSummary, netWorth, splitInstallments, sum } from '@/lib/logic'
import type { Account, Asset, Card as CardT, Insert, Transaction } from '@/lib/schema'
import { act, insert, insertMany, remove, toast, update, useData } from '@/lib/store'
import { Badge, Button, Card, CardTitle, Empty, IconButton, Menu, PageHeader, Progress, Select, Stat, Tabs, Tile, confirmAsk, useToday } from '@/ui/base'
import { ChartCard, HBars } from '@/ui/charts'
import { FormModal, opts, type Field } from '@/ui/form'
import { MonthNav } from '@/ui/shared'
import { GoalForm, goalValue } from './Metas'

const TYPES = { despesa: 'Despesa', receita: 'Receita', transferencia: 'Transferência entre contas', fatura: 'Pagamento de fatura' }
const ACC = { corrente: 'Conta corrente', poupanca: 'Poupança', reserva: 'Reserva de emergência', dinheiro: 'Dinheiro em espécie' }
const ASSET = { investimento: 'Investimento', bem: 'Bem', financiamento: 'Financiamento', divida: 'Dívida' }
const plural = { investimento: 'Investimentos', bem: 'Bens', financiamento: 'Financiamentos', divida: 'Dívidas' }

type TxV = Pick<Transaction, 'type' | 'description' | 'amount' | 'date' | 'category_id' | 'account_id' | 'to_account_id' | 'card_id' | 'nature' | 'paid' | 'notes'> & { origin: string | null; mode: string; times: number; invoice: string }
function TxForm({ tx, preset, onClose }: { tx?: Transaction; preset?: Partial<TxV>; onClose: () => void }) {
  const d = useData(), now = useToday()
  const accs = d.accounts.map((a) => [a.id, a.name] as [string, string]), cards = d.cards.map((c) => [c.id, c.name] as [string, string])
  const is = (...t: string[]) => (v: Record<string, unknown>) => t.includes(v.type as string)
  const onCard = (v: Record<string, unknown>) => v.type === 'despesa' && String(v.origin ?? '').startsWith('card:')
  const types = opts(TYPES).filter(([k]) => (k !== 'transferencia' || accs.length > 1 || tx?.type === k) && (k !== 'fatura' || cards.length > 0))
  const fields: Field[] = [
    { name: 'type', label: 'Tipo', type: 'select', required: true, options: tx ? types.filter(([k]) => k === tx.type || (['receita', 'despesa'].includes(k) && ['receita', 'despesa'].includes(tx.type))) : types },
    { name: 'description', label: 'Descrição', required: true, show: is('receita', 'despesa') },
    { name: 'amount', label: 'Valor', type: 'money', required: true, min: 0.01, half: true }, { name: 'date', label: 'Data', type: 'date', required: true, half: true },
    { name: 'category_id', label: 'Categoria', type: 'category', scope: 'despesa', show: is('despesa') }, { name: 'category_id', label: 'Categoria', type: 'category', scope: 'receita', show: is('receita') },
    { name: 'origin', label: 'Pago com', type: 'select', options: [...accs.map(([k, n]) => ['acc:' + k, n] as [string, string]), ...cards.map(([k, n]) => ['card:' + k, `Cartão ${n}`] as [string, string])], show: is('despesa'), hint: accs.length + cards.length ? undefined : 'Cadastre contas e cartões para acompanhar os saldos.' },
    { name: 'card_id', label: 'Cartão', type: 'select', required: true, options: cards, show: is('fatura'), half: true }, { name: 'invoice', label: 'Fatura com vencimento em', type: 'month', required: true, show: is('fatura'), half: true },
    { name: 'account_id', label: 'Conta', type: 'select', options: accs, show: is('receita', 'fatura') },
    { name: 'account_id', label: 'Sai de', type: 'select', required: true, options: accs, show: is('transferencia'), half: true }, { name: 'to_account_id', label: 'Vai para', type: 'select', required: true, options: accs, show: is('transferencia'), half: true },
    { name: 'nature', label: 'Despesa', type: 'select', required: true, options: [['variavel', 'Variável'], ['fixa', 'Fixa']], show: is('despesa'), half: true },
    ...(tx ? [] : [{ name: 'mode', label: 'Lançar', type: 'select', required: true, options: [['unica', 'Uma vez'], ['parcelada', 'Parcelado (divide o valor)'], ['mensal', 'Todo mês (repete o valor)']], show: is('receita', 'despesa'), half: true },
      { name: 'times', label: 'Quantos meses', type: 'number', integer: true, required: true, min: 2, max: 420, show: (v: Record<string, unknown>) => is('receita', 'despesa')(v) && v.mode !== 'unica' }] as Field[]),
    { name: 'paid', label: 'Já foi pago ou recebido', type: 'checkbox', show: (v) => is('receita', 'despesa')(v) && !onCard(v) }, { name: 'notes', label: 'Observações', type: 'textarea' },
  ]
  const start = { type: 'despesa', date: now, nature: 'variavel', paid: true, mode: 'unica', times: 2, invoice: monthOf(now), origin: d.accounts[0] ? 'acc:' + d.accounts[0].id : null, account_id: d.accounts[0]?.id ?? null, ...preset, ...tx, ...(tx && { origin: tx.card_id ? 'card:' + tx.card_id : tx.account_id ? 'acc:' + tx.account_id : null, invoice: tx.month }) } as Partial<TxV>
  const save = async (v: TxV) => {
    const [kind, oid] = v.type === 'despesa' ? (v.origin ?? '').split(':') : ['acc', v.account_id]
    const card = d.cards.find((c) => c.id === (v.type === 'fatura' ? v.card_id : kind === 'card' ? oid : null)) ?? null
    const cat = d.categories.find((c) => c.id === v.category_id)
    // A categoria recém-criada pode ainda não estar nesta cópia dos dados; só descarta se for de outro tipo.
    const category_id = v.type === 'receita' || v.type === 'despesa' ? (cat && cat.scope !== v.type ? null : v.category_id) : null
    const buy = v.type === 'despesa' && !!card
    const month = v.type === 'fatura' ? v.invoice : buy ? (tx && tx.card_id === card.id && tx.date === v.date ? tx.month : invoiceMonth(v.date, card)) : monthOf(v.date)
    const base = {
      type: v.type, description: v.type === 'fatura' ? `Fatura ${card!.name}` : v.type === 'transferencia' ? 'Transferência' : v.description, amount: v.amount, date: v.date, month, category_id,
      account_id: kind === 'acc' ? oid || null : null, to_account_id: v.type === 'transferencia' ? v.to_account_id : null, card_id: card?.id ?? null,
      nature: v.type === 'despesa' ? v.nature : 'variavel', paid: v.type === 'transferencia' || v.type === 'fatura' || buy ? true : v.paid, notes: v.notes,
    } satisfies Partial<Transaction>
    if (tx) await update('transactions', tx.id, base)
    else {
      const many = (v.type === 'receita' || v.type === 'despesa') && v.mode !== 'unica', n = many ? v.times : 1, split = v.mode === 'parcelada' && many
      const parts = split ? splitInstallments(v.amount, n) : Array(n).fill(v.amount), group_id = many ? crypto.randomUUID() : null
      await insertMany('transactions', parts.map((amount, i): Insert<'transactions'> => { const date = addMonths(v.date, i); return { ...base, amount, date, month: addMonth(month, i), paid: buy || (base.paid && (i === 0 || date <= now)), group_id, installment: split ? i + 1 : null, installments: split ? n : null } }))
    }
    toast('Lançamento salvo')
  }
  return <FormModal<TxV> title={tx ? 'Editar lançamento' : 'Novo lançamento'} onClose={onClose} fields={fields} values={start} onSubmit={save}
    validate={(v) => ({ to_account_id: v.type === 'transferencia' && v.account_id && v.account_id === v.to_account_id && 'Escolha outra conta.', amount: v.mode === 'parcelada' && !!v.times && v.amount * 100 < v.times && 'Valor baixo demais para tantas parcelas.' })} />
}

function Lancamentos({ m, onEdit }: { m: string; onEdit: (t: Transaction) => void }) {
  const d = useData(), [type, setType] = useState(''), [cat, setCat] = useState(''), [src, setSrc] = useState(''), [text, setText] = useState('')
  const name = (id: string | null) => d.accounts.find((a) => a.id === id)?.name ?? d.cards.find((c) => c.id === id)?.name ?? ''
  const catName = (id: string | null) => d.categories.find((c) => c.id === id)?.name ?? ''
  const list = d.transactions.filter((t) => t.month === m && (!type || (type === 'fixa' ? t.type === 'despesa' && t.nature === 'fixa' : type === 'pendente' ? !t.paid : t.type === type)) && (!cat || t.category_id === cat) && (!src || [t.account_id, t.to_account_id, t.card_id].includes(src)) && (!text || t.description.toLowerCase().includes(text.toLowerCase()))).sort((a, b) => b.date.localeCompare(a.date) || b.created_at.localeCompare(a.created_at))
  const del = async (t: Transaction, all: boolean) => {
    const ids = all ? d.transactions.filter((x) => x.group_id === t.group_id && x.date >= t.date).map((x) => x.id) : [t.id]
    if (await confirmAsk(all ? 'Excluir este e os próximos?' : 'Excluir lançamento?', all ? `${ids.length} lançamentos de "${t.description}" serão apagados.` : `"${t.description}" de ${fmtMoney(t.amount)} será apagado.`)) act(() => remove('transactions', ids))
  }
  const csv = () => download(new Blob([toCSV(['Data', 'Tipo', 'Descrição', 'Categoria', 'Conta ou cartão', 'Situação', 'Valor'], list.map((t) => [fmtDate(t.date), TYPES[t.type], t.description, catName(t.category_id), name(t.card_id ?? t.account_id), t.paid ? 'Realizado' : 'Pendente', t.amount]))], { type: 'text/csv' }), `lancamentos-${m}.csv`)
  return (
    <Card>
      <div className="mb-3 flex flex-wrap gap-2"><input className="campo !w-auto flex-1 basis-40" aria-label="Buscar" placeholder="Buscar descrição" value={text} onChange={(e) => setText(e.target.value)} />
        <Select label="Tipo" value={type} onChange={setType} options={[['', 'Todos os tipos'], ['receita', 'Receitas'], ['despesa', 'Despesas'], ['fixa', 'Despesas fixas'], ['pendente', 'Pendentes'], ['transferencia', 'Transferências'], ['fatura', 'Faturas pagas']]} />
        <Select label="Categoria" value={cat} onChange={setCat} options={[['', 'Todas as categorias'], ...d.categories.filter((c) => c.scope === 'receita' || c.scope === 'despesa').map((c) => [c.id, c.name] as [string, string])]} />
        <Select label="Conta ou cartão" value={src} onChange={setSrc} options={[['', 'Todas as contas'], ...[...d.accounts, ...d.cards].map((c) => [c.id, c.name] as [string, string])]} />
        <Button kind="ghost" onClick={csv} disabled={!list.length}><Download size={16} />CSV</Button></div>
      {!list.length ? <p className="py-4 text-suave">Nenhum lançamento encontrado em {fmtMonth(m)}.</p> : <ul className="divide-y divide-linha">{list.map((t) => (
        <li key={t.id} className="flex items-center gap-3 py-3">
          <div className="min-w-0 flex-1"><p className="font-medium break-words text-tinta">{t.description}{t.installment && <span className="font-normal text-suave"> {t.installment}/{t.installments}</span>}</p><p className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-suave"><span className="tabular-nums">{fmtDate(t.date)}</span>{catName(t.category_id) && <span>{catName(t.category_id)}</span>}<span>{t.type === 'transferencia' ? `${name(t.account_id)} para ${name(t.to_account_id)}` : name(t.card_id ?? t.account_id)}</span>{t.nature === 'fixa' && <Badge tone="neutro">Fixa</Badge>}{!t.paid && <Badge tone="amarelo">Pendente</Badge>}</p></div>
          <span className="shrink-0 font-semibold text-tinta tabular-nums">{t.type === 'receita' ? '+ ' : t.type === 'despesa' ? '− ' : ''}{fmtMoney(t.amount)}</span>
          <Menu label={`Opções de ${t.description}`} items={[
            (t.type === 'receita' || t.type === 'despesa') && !t.card_id && { label: t.paid ? 'Marcar como pendente' : t.type === 'receita' ? 'Marcar como recebida' : 'Marcar como paga', icon: <CheckCircle2 size={16} />, onClick: () => act(() => update('transactions', t.id, { paid: !t.paid })) },
            { label: 'Editar', icon: <Pencil size={16} />, onClick: () => onEdit(t) }, { label: 'Excluir', icon: <Trash2 size={16} />, danger: true, onClick: () => del(t, false) },
            !!t.group_id && { label: 'Excluir este e os próximos', icon: <Trash2 size={16} />, danger: true, onClick: () => del(t, true) }]} />
        </li>))}</ul>}
    </Card>
  )
}

function Orcamento({ m }: { m: string }) {
  const d = useData(), [form, setForm] = useState<{ id?: string }>(), list = d.budgets.filter((b) => b.month === m), prev = d.budgets.filter((b) => b.month === addMonth(m, -1) && !list.some((x) => x.category_id === b.category_id))
  const spent = (c: string) => sum(d.transactions.filter((t) => t.type === 'despesa' && t.month === m && t.category_id === c), (t) => t.amount)
  const cur = list.find((b) => b.id === form?.id), free = d.categories.filter((c) => c.scope === 'despesa' && (c.id === cur?.category_id || !list.some((b) => b.category_id === c.id)))
  const copy = () => act(async () => { await insertMany('budgets', prev.map((b) => ({ category_id: b.category_id, month: m, amount: b.amount }))); toast('Orçamento copiado') })
  const tot = sum(list, (b) => b.amount), used = sum(list, (b) => spent(b.category_id))
  const actions = <>{prev.length > 0 && <Button kind="soft" onClick={copy}><Copy size={16} />Copiar mês anterior</Button>}<Button kind="soft" onClick={() => setForm({})}><Plus size={16} />Definir limite</Button></>
  return (
    <Card>
      {!list.length ? <Empty title="Dê um destino ao seu dinheiro" action={actions}>Defina quanto pretende gastar em cada categoria em {fmtMonth(m)}.</Empty> : <>
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3"><div className="flex gap-8"><Stat label="Planejado" value={fmtMoney(tot)} /><Stat label="Usado" value={fmtMoney(used)} /></div><div className="flex flex-wrap gap-2">{actions}</div></div>
        <ul className="space-y-4">{list.map((b) => { const s = spent(b.category_id), p = Math.round((s / b.amount) * 100), name = d.categories.find((c) => c.id === b.category_id)?.name ?? ''; return <li key={b.id} className="flex items-center gap-2"><div className="min-w-0 flex-1"><div className="mb-1.5 flex flex-wrap justify-between gap-x-3"><span className="font-medium text-tinta">{name}</span><span className="tabular-nums">{fmtMoney(s)} de {fmtMoney(b.amount)}</span></div><Progress value={Math.min(100, p)} label={name} />{s > b.amount && <p className="mt-1 text-sm text-erro">Passou {fmtMoney(s - b.amount)} do limite</p>}</div>
          <IconButton label={`Editar limite de ${name}`} onClick={() => setForm({ id: b.id })}><Pencil size={16} /></IconButton><IconButton label={`Excluir limite de ${name}`} onClick={async () => { if (await confirmAsk('Excluir limite?', `O orçamento de ${name} neste mês será apagado.`)) act(() => remove('budgets', b.id)) }}><Trash2 size={16} /></IconButton></li> })}</ul></>}
      {form && <FormModal<{ category_id: string; amount: number }> title={`Orçamento de ${fmtMonth(m)}`} onClose={() => setForm(undefined)} values={cur ?? {}} fields={[{ name: 'category_id', label: 'Categoria de despesa', type: 'select', required: true, options: free.map((c) => [c.id, c.name]) }, { name: 'amount', label: 'Limite', type: 'money', required: true, min: 0.01 }]} onSubmit={(v) => (cur ? update('budgets', cur.id, v) : insert('budgets', { ...v, month: m }))} />}
    </Card>
  )
}

function Contas({ m, onPay }: { m: string; onPay: (p: Partial<TxV>) => void }) {
  const d = useData(), now = useToday(), [acc, setAcc] = useState<{ a?: Account }>(), [card, setCard] = useState<{ c?: CardT }>()
  const del = async (t: 'accounts' | 'cards', x: { id: string; name: string }) => { const n = d.transactions.filter((y) => [y.account_id, y.to_account_id, y.card_id].includes(x.id)).length; if (await confirmAsk(`Excluir ${x.name}?`, n ? `${n} lançamento(s) ligados também serão apagados, o que muda os meses anteriores.` : 'Não há lançamentos ligados.')) act(() => remove(t, x.id)) }
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Card><CardTitle action={<Button kind="soft" onClick={() => setAcc({})}><Plus size={16} />Conta</Button>}>Contas</CardTitle>
        {!d.accounts.length ? <p className="text-suave">Cadastre onde seu dinheiro está: conta, poupança, reserva ou carteira.</p> : <ul className="divide-y divide-linha">{d.accounts.map((a) => <li key={a.id} className="flex items-center gap-2 py-2.5"><div className="min-w-0 flex-1"><p className="font-medium break-words text-tinta">{a.name}</p><p className="text-sm text-suave">{ACC[a.type]}</p></div><span className="font-semibold text-tinta tabular-nums">{fmtMoney(accountBalance(a, d.transactions, now))}</span><Menu label={`Opções de ${a.name}`} items={[{ label: 'Editar', icon: <Pencil size={16} />, onClick: () => setAcc({ a }) }, { label: 'Excluir', icon: <Trash2 size={16} />, danger: true, onClick: () => del('accounts', a) }]} /></li>)}</ul>}
      </Card>
      <Card><CardTitle action={<Button kind="soft" onClick={() => setCard({})}><Plus size={16} />Cartão</Button>}>Cartões de crédito</CardTitle>
        {!d.cards.length ? <p className="text-suave">Com o dia de fechamento e vencimento, cada compra cai na fatura certa.</p> : <ul className="space-y-6">{d.cards.map((c) => { const f = cardInvoice(c, d.transactions, m), u = cardUsed(c, d.transactions); return <li key={c.id}><div className="escuro relative isolate mb-3 flex min-h-40 items-start gap-2 overflow-hidden rounded-2xl bg-marinho p-5 [&_button]:text-white [&_button]:hover:bg-white/15 [&_[role=menuitem]]:text-tinta [&_[role=menuitem]]:hover:bg-ceu"><span aria-hidden className="absolute -right-8 -bottom-14 -z-10 size-44 rounded-full bg-[#3f7fc9] shadow-[0_0_0_26px_rgb(63_127_201/.35)]" /><div className="flex min-h-30 min-w-0 flex-1 flex-col justify-between"><p className="font-display text-2xl break-words">{c.name}</p><p className="text-sm">Fatura de {fmtMonth(m)}, vence em {fmtDate(dayInMonth(m, c.due_day))}</p></div><Menu label={`Opções de ${c.name}`} items={[{ label: 'Editar', icon: <Pencil size={16} />, onClick: () => setCard({ c }) }, { label: 'Excluir', icon: <Trash2 size={16} />, danger: true, onClick: () => del('cards', c) }]} /></div>
          <div className="my-2 flex flex-wrap items-center justify-between gap-2"><span className="text-xl font-semibold text-tinta tabular-nums">{fmtMoney(f.total)}</span>{f.total > 0 && (f.open ? <Button kind="soft" onClick={() => onPay({ type: 'fatura', card_id: c.id, amount: f.open, invoice: m })}>Pagar {fmtMoney(f.open)}</Button> : <Badge tone="ciano">Fatura paga</Badge>)}</div>
          {c.limit_amount > 0 && <><Progress thin value={Math.min(100, Math.round((u / c.limit_amount) * 100))} label="Limite usado" /><p className="mt-1 text-sm text-suave">{fmtMoney(u)} usados de {fmtMoney(c.limit_amount)}, com parcelas futuras</p></>}</li> })}</ul>}
      </Card>
      {acc && <FormModal<Account> title={acc.a ? 'Editar conta' : 'Nova conta'} onClose={() => setAcc(undefined)} values={acc.a ?? { type: 'corrente', opened_on: now }} fields={[{ name: 'name', label: 'Nome', required: true }, { name: 'type', label: 'Tipo', type: 'select', required: true, options: opts(ACC) }, { name: 'initial_balance', label: 'Saldo inicial', type: 'money', required: true, half: true }, { name: 'opened_on', label: 'Saldo na data de', type: 'date', required: true, half: true, hint: 'Lançamentos anteriores não mudam o saldo.' }]} onSubmit={(v) => (acc.a ? update('accounts', acc.a.id, v) : insert('accounts', v))} />}
      {card && <FormModal<CardT> title={card.c ? 'Editar cartão' : 'Novo cartão'} onClose={() => setCard(undefined)} values={card.c ?? {}} fields={[{ name: 'name', label: 'Nome', required: true }, { name: 'limit_amount', label: 'Limite', type: 'money', required: true, min: 0 }, { name: 'closing_day', label: 'Dia do fechamento', type: 'number', integer: true, required: true, min: 1, max: 31, half: true }, { name: 'due_day', label: 'Dia do vencimento', type: 'number', integer: true, required: true, min: 1, max: 31, half: true }]} onSubmit={(v) => (card.c ? update('cards', card.c.id, v) : insert('cards', v))} />}
    </div>
  )
}

function Patrimonio() {
  const d = useData(), now = useToday(), n = netWorth(d, now), [form, setForm] = useState<{ a?: Asset; value?: boolean }>()
  const months = Array.from({ length: 12 }, (_, i) => addMonth(monthOf(now), i - 11))
  const dates = [...d.accounts.map((a) => a.opened_on), ...d.asset_values.map((a) => a.date), ...d.transactions.filter((t) => t.card_id).map((t) => t.date)].sort()
  const data = months.map((x) => ({ label: `${shortMonth(x)}/${x.slice(2, 4)}`, v: dates[0] && monthOf(dates[0]) <= x ? netWorth(d, x === monthOf(now) ? now : monthEnd(x)).total : null }))
  const rows: [string, number][] = [['Dinheiro em conta', n.cash], ['Reserva de emergência', n.reserve], ['Investimentos', n.investments], ['Bens', n.goods], ['Financiamentos', -n.financing], ['Dívidas', -n.debts], ['Cartões em aberto', -n.cards]]
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Tile tone="marinho" className="sm:!p-7"><p>Patrimônio líquido</p><p className="mb-5 text-4xl font-semibold break-words tabular-nums sm:text-5xl">{fmtMoney(n.total)}</p><dl className="space-y-1.5">{rows.map(([l, v]) => <div key={l} className="flex justify-between gap-3 border-t border-white/15 pt-2"><dt>{l}</dt><dd className="font-medium text-tinta tabular-nums">{fmtMoney(v)}</dd></div>)}</dl></Tile>
      <ChartCard title="Evolução do patrimônio" line data={data} series={[{ key: 'v', name: 'Patrimônio líquido' }]} fmt={fmtMoney} empty="Cadastre contas ou itens de patrimônio para ver a evolução." />
      <Card className="lg:col-span-2"><CardTitle action={<Button kind="soft" onClick={() => setForm({})}><Plus size={16} />Adicionar item</Button>}>Investimentos, bens e dívidas</CardTitle>
        {!d.assets.length ? <p className="text-suave">Some investimentos e bens e desconte financiamentos e dívidas. Atualize os valores quando quiser: o histórico fica guardado.</p> : <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2">{(Object.keys(ASSET) as Asset['type'][]).map((t) => { const as = d.assets.filter((a) => a.type === t); return as.length > 0 && <div key={t}><h3 className="font-semibold">{plural[t]}</h3><ul className="divide-y divide-linha">{as.map((a) => { const last = d.asset_values.filter((v) => v.asset_id === a.id).map((v) => v.date).sort().at(-1); return <li key={a.id} className="flex items-center gap-2 py-2"><div className="min-w-0 flex-1"><p className="break-words text-tinta">{a.name}</p><p className="text-sm text-suave">Valor de {fmtDate(last)}</p></div><span className="font-medium text-tinta tabular-nums">{fmtMoney(assetValue(a, d.asset_values, now))}</span><Menu label={`Opções de ${a.name}`} items={[{ label: 'Atualizar valor', icon: <RefreshCw size={16} />, onClick: () => setForm({ a, value: true }) }, { label: 'Editar', icon: <Pencil size={16} />, onClick: () => setForm({ a }) }, { label: 'Excluir', icon: <Trash2 size={16} />, danger: true, onClick: async () => { if (await confirmAsk('Excluir item?', `"${a.name}" e o histórico de valores serão apagados.`)) act(() => remove('assets', a.id)) } }]} /></li> })}</ul></div> })}</div>}
      </Card>
      {form && <FormModal<Asset & { value: number; date: string }> title={form.value ? `Atualizar ${form.a!.name}` : form.a ? 'Editar item' : 'Novo item'} onClose={() => setForm(undefined)} values={{ type: 'investimento', date: now, ...form.a }}
        fields={[...(form.value ? [] : [{ name: 'name', label: 'Nome', required: true }, { name: 'type', label: 'Tipo', type: 'select', required: true, options: opts(ASSET) }, { name: 'notes', label: 'Observações', type: 'textarea' }] as Field[]), ...(form.a && !form.value ? [] : [{ name: 'value', label: 'Valor atual', type: 'money', required: true, min: 0, half: true, hint: 'Em dívidas, o saldo devedor.' }, { name: 'date', label: 'Valor na data de', type: 'date', required: true, half: true }] as Field[])]}
        onSubmit={async ({ value, date, ...v }) => { if (form.value) await insert('asset_values', { asset_id: form.a!.id, value, date }); else if (form.a) await update('assets', form.a.id, v); else { const a = await insert('assets', v); await insert('asset_values', { asset_id: a.id, value, date }) } }} />}
    </div>
  )
}

type Tab = 'resumo' | 'lancamentos' | 'orcamento' | 'contas' | 'patrimonio' | 'metas'
export default function Financeiro() {
  const d = useData(), now = useToday(), nav = useNavigate(), [q, setQ] = useSearchParams(), [m, setM] = useState(monthOf(now)), [tx, setTx] = useState<{ tx?: Transaction; preset?: Partial<TxV> }>(), [goal, setGoal] = useState(false)
  const tabs: [Tab, string][] = [['resumo', 'Resumo'], ['lancamentos', 'Lançamentos'], ['orcamento', 'Orçamento'], ['contas', 'Contas e cartões'], ['patrimonio', 'Patrimônio'], ['metas', 'Metas']]
  const tab = tabs.find((t) => t[0] === q.get('aba'))?.[0] ?? 'resumo'
  const s = monthSummary(d.transactions, m), p = monthSummary(d.transactions, addMonth(m, -1))
  const year = Math.max(YEAR - 1, +m.slice(0, 4))
  const by = Map.groupBy(d.transactions.filter((t) => t.month === m && t.type === 'despesa'), (t) => t.category_id)
  const cats = [...by].map(([id, ts]) => ({ label: d.categories.find((c) => c.id === id)?.name ?? 'Sem categoria', value: sum(ts, (t) => t.amount) })).sort((a, b) => b.value - a.value)
  const cmp = (a: number, b: number) => (!p.count ? undefined : a === b ? 'Igual ao mês anterior' : `${fmtMoney(Math.abs(a - b))} ${a > b ? 'a mais' : 'a menos'} que no mês anterior`)
  const goals = d.goals.filter((g) => g.measure === 'valor' && /^r\$$/i.test(g.unit?.trim() ?? ''))
  return (
    <>
      <PageHeader title="Financeiro" sub="Saiba para onde o dinheiro vai e veja seu patrimônio crescer."><Button onClick={() => setTx({})}><Plus size={18} />Novo lançamento</Button></PageHeader>
      <Tabs label="Seções do financeiro" value={tab} onChange={(t) => setQ({ aba: t }, { replace: true })} options={tabs} />
      {tab !== 'patrimonio' && tab !== 'metas' && <div className="mb-4 flex"><MonthNav month={m} onChange={setM} /></div>}
      {tab === 'resumo' && <div className="grid gap-5 lg:grid-cols-2">
        <div className="lg:col-span-2">{s.count ? <div className="grid gap-3 sm:grid-cols-3 sm:gap-5"><Tile tone="azul" icon={<ArrowUpRight size={20} />}><Stat label="Receitas" value={fmtMoney(s.income)} hint={cmp(s.income, p.income)} /></Tile><Tile tone="sol" icon={<ArrowDownRight size={20} />}><Stat label="Despesas" value={fmtMoney(s.expense)} hint={cmp(s.expense, p.expense)} /></Tile><Tile tone="marinho" icon={<Wallet size={20} />}><Stat label="Saldo do mês" value={fmtMoney(s.balance)} hint={s.pending ? `Inclui ${fmtMoney(s.pending)} ainda a pagar` : undefined} /></Tile></div>
          : <Empty title={`Sem lançamentos em ${fmtMonth(m)}`} action={<><Button onClick={() => setTx({})}>Registrar lançamento</Button>{!d.accounts.length && <Button kind="soft" onClick={() => setQ({ aba: 'contas' })}>Cadastrar conta</Button>}</>}>Comece pelas contas que você usa e registre a primeira receita ou despesa.</Empty>}</div>
        <ChartCard title={`Receitas e despesas em ${year}`} data={yearMonths(year).map((x) => { const y = monthSummary(d.transactions, x); return { label: shortMonth(x), r: y.income, d: y.expense } })} series={[{ key: 'r', name: 'Receitas' }, { key: 'd', name: 'Despesas' }]} fmt={fmtMoney} empty="O comparativo entre meses aparece com o primeiro lançamento." />
        <Card><CardTitle>Despesas por categoria</CardTitle>{cats.length ? <><HBars rows={cats} fmt={fmtMoney} /><p className="mt-4 text-suave">Fixas {fmtMoney(s.fixed)}, variáveis {fmtMoney(Math.round((s.expense - s.fixed) * 100) / 100)}</p></> : <p className="text-suave">Nenhuma despesa neste mês.</p>}</Card>
      </div>}
      {tab === 'lancamentos' && <Lancamentos m={m} onEdit={(t) => setTx({ tx: t })} />}
      {tab === 'orcamento' && <Orcamento m={m} />}
      {tab === 'contas' && <Contas m={m} onPay={(preset) => setTx({ preset })} />}
      {tab === 'patrimonio' && <Patrimonio />}
      {tab === 'metas' && <Card><CardTitle action={<Button kind="soft" onClick={() => setGoal(true)}><Plus size={16} />Meta financeira</Button>}>Metas financeiras</CardTitle>{!goals.length ? <p className="text-suave">Crie uma meta com valor desejado, como a reserva de emergência. Ela também aparece na Central de metas.</p> : <ul className="space-y-5">{goals.map((g) => { const pr = goalProgress(g, d.goal_steps); return <li key={g.id}><button type="button" onClick={() => nav(`/metas?meta=${g.id}`)} className="w-full text-left"><span className="mb-1.5 flex flex-wrap justify-between gap-x-4"><span className="font-medium break-words text-tinta">{g.name}</span><span className="tabular-nums">{goalValue(g, g.current_value ?? 0)} de {goalValue(g, g.target_value)} ({pr}%)</span></span><Progress value={pr} label={g.name} /></button></li> })}</ul>}</Card>}
      {tx && <TxForm {...tx} onClose={() => setTx(undefined)} />}
      {goal && <GoalForm preset={{ measure: 'valor', unit: 'R$', category_id: d.categories.find((c) => c.scope === 'meta' && c.name.startsWith('Financeiro'))?.id ?? null }} onClose={() => setGoal(false)} />}
    </>
  )
}
