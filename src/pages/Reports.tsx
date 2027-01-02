import { useEffect, useState } from 'react'
import { db, type Sale, type SaleItem, type Expense, type Purchase, type Payment, type Adjustment } from '../db/database'

// বাংলাদেশ সময় অনুযায়ী তারিখ
const day = (iso: string) => new Date(iso).toLocaleDateString('en-CA', { timeZone: 'Asia/Dhaka' })

type Mode = 'day' | 'month' | 'year'
type Data = { sales: Sale[]; items: SaleItem[]; expenses: Expense[]; purchases: Purchase[]; payments: Payment[]; adjustments: Adjustment[] }

export default function Reports({ lang }: { lang: 'bn' | 'en' }) {
  const today = day(new Date().toISOString())
  const [mode, setMode] = useState<Mode>('day')
  const [date, setDate] = useState(today)
  const [month, setMonth] = useState(today.slice(0, 7))
  const [year, setYear] = useState(today.slice(0, 4))
  const [data, setData] = useState<Data>({ sales: [], items: [], expenses: [], purchases: [], payments: [], adjustments: [] })
  const [error, setError] = useState('')

  useEffect(() => {
    Promise.all([db.sales.toArray(), db.saleItems.toArray(), db.expenses.toArray(), db.purchases.toArray(), db.payments.toArray(), db.adjustments.toArray()])
      .then(([sales, items, expenses, purchases, payments, adjustments]) => setData({ sales, items, expenses, purchases, payments, adjustments }))
      .catch((e) => setError(String(e)))
  }, [])

  const t = (bn: string, en: string) => (lang === 'bn' ? bn : en)
  const num = (n: number) =>
    new Intl.NumberFormat(lang === 'bn' ? 'bn-BD' : 'en-IN', { maximumFractionDigits: 3 }).format(n)
  const money = (paisa: number) => (paisa < 0 ? '-' : '') + '৳' + num(Math.abs(paisa) / 100)

  const key = mode === 'day' ? date : mode === 'month' ? month : year
  // বাতিল হওয়া হিসাব রিপোর্টে আসে না
  const pick = <T extends { createdAt: string; status: string }>(rows: T[]) =>
    rows.filter((r) => r.status === 'active' && key !== '' && day(r.createdAt).startsWith(key))

  const sales = pick(data.sales)
  const salesTotal = sales.reduce((a, s) => a + s.total, 0)
  const profit = sales.reduce((a, s) => a + s.profit, 0)
  const dueTotal = sales.filter((s) => s.paymentType === 'due').reduce((a, s) => a + s.total - (s.paid ?? 0), 0)
  const expense = pick(data.expenses).reduce((a, x) => a + x.amount, 0)
  const bought = pick(data.purchases).reduce((a, x) => a + x.total, 0)
  const received = pick(data.payments).reduce((a, x) => a + x.amount, 0)
  // নষ্ট বা হারানো মালের লোকসান (কেনা দামে)
  const loss = -pick(data.adjustments).filter((a) => a.reason !== 'count').reduce((a, x) => a + x.value, 0)
  const net = profit - expense - loss

  const ids = new Set(sales.map((s) => s.id))
  const byProduct = new Map<string, { name: string; unit: string; qty: number; total: number; profit: number }>()
  for (const i of data.items) {
    if (!ids.has(i.saleId)) continue
    const row = byProduct.get(i.productId) ?? { name: i.productName, unit: t(i.unitBn, i.unitEn), qty: 0, total: 0, profit: 0 }
    row.qty += i.qty
    row.total += i.total
    row.profit += i.profit
    byProduct.set(i.productId, row)
  }
  const rows = [...byProduct.values()].sort((a, b) => b.profit - a.profit)
  const years = [...new Set([today.slice(0, 4), ...data.sales.map((s) => day(s.createdAt).slice(0, 4)), ...data.expenses.map((x) => day(x.createdAt).slice(0, 4))])].sort().reverse()

  const card = { background: '#fff', borderRadius: 12, padding: 16, marginBottom: 12 }
  const input = { width: '100%', boxSizing: 'border-box' as const, padding: 12, fontSize: 16, border: '1px solid #cbd8d3', borderRadius: 8, background: '#fff', color: '#13241f' }
  const line = { display: 'flex', justifyContent: 'space-between', gap: 8, padding: '8px 0' }
  const tab = (active: boolean) => ({ flex: 1, padding: 10, borderRadius: 8, border: '1px solid #0b5e48', background: active ? '#0b5e48' : '#fff', color: active ? '#fff' : '#0b5e48', fontWeight: 700, fontSize: 15 })

  return (
    <div>
      <section style={card}>
        <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
          <button style={tab(mode === 'day')} onClick={() => setMode('day')}>{t('দৈনিক', 'Daily')}</button>
          <button style={tab(mode === 'month')} onClick={() => setMode('month')}>{t('মাসিক', 'Monthly')}</button>
          <button style={tab(mode === 'year')} onClick={() => setMode('year')}>{t('বার্ষিক', 'Yearly')}</button>
        </div>
        {mode === 'day' && <input style={input} type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} />}
        {mode === 'month' && <input style={input} type="month" value={month} max={today.slice(0, 7)} onChange={(e) => setMonth(e.target.value)} />}
        {mode === 'year' && (
          <select style={input} value={year} onChange={(e) => setYear(e.target.value)}>
            {years.map((y) => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
        )}
      </section>
      {error && <p style={{ color: '#a4431d' }}>{error}</p>}

      <section style={card}>
        <div style={line}><span>{t('মোট বিক্রি', 'Total sales')}</span><b>{money(salesTotal)}</b></div>
        <div style={line}><span>{t('বিক্রির লাভ', 'Sales profit')}</span><b>{money(profit)}</b></div>
        <div style={line}><span>{t('খরচ', 'Expenses')}</span><b>{money(expense)}</b></div>
        <div style={line}><span>{t('নষ্ট/হারানো মাল', 'Damaged/lost stock')}</span><b>{money(loss)}</b></div>
        <div style={{ ...line, borderTop: '2px solid #0b5e48', fontSize: 20, color: net < 0 ? '#a4431d' : '#0b6b45' }}>
          <b>{net < 0 ? t('নিট লোকসান', 'Net loss') : t('নিট লাভ', 'Net profit')}</b>
          <b>{money(Math.abs(net))}</b>
        </div>
      </section>

      <section style={card}>
        <div style={line}><span>{t('বাকিতে গেছে', 'Sold on due')}</span><b>{money(dueTotal)}</b></div>
        <div style={line}><span>{t('বাকি টাকা জমা', 'Due collected')}</span><b>{money(received)}</b></div>
        <div style={line}><span>{t('মাল ক্রয়', 'Purchases')}</span><b>{money(bought)}</b></div>
      </section>

      <section style={card}>
        <h2 style={{ fontSize: 18, margin: '0 0 8px' }}>{t('পণ্যভিত্তিক লাভ', 'Profit by product')}</h2>
        {rows.length === 0 && <div>{t('এই সময়ে কোনো বিক্রি নেই', 'No sales in this period')}</div>}
        {rows.map((r, index) => (
          <div key={index} style={{ ...line, borderBottom: '1px solid #eef2f0' }}>
            <span>
              <b>{r.name}</b>
              <br />
              {num(r.qty / 1000)} {r.unit} · {money(r.total)}
            </span>
            <b style={{ color: r.profit < 0 ? '#a4431d' : '#0b6b45' }}>{money(r.profit)}</b>
          </div>
        ))}
      </section>
    </div>
  )
}
