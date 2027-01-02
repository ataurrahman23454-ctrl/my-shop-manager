import { useEffect, useState } from 'react'
import { db, type Product, type Unit, type Sale, type SaleItem, type Customer, type Payment, type Expense, type Adjustment } from '../db/database'

const day = (iso: string) => new Date(iso).toLocaleDateString('en-CA', { timeZone: 'Asia/Dhaka' })

export default function Home({ lang, onSale }: { lang: 'bn' | 'en'; onSale: () => void }) {
  const [products, setProducts] = useState<Product[]>([])
  const [units, setUnits] = useState<Unit[]>([])
  const [sales, setSales] = useState<Sale[]>([])
  const [items, setItems] = useState<SaleItem[]>([])
  const [error, setError] = useState('')
  const [customers, setCustomers] = useState<Customer[]>([])
  const [payments, setPayments] = useState<Payment[]>([])
  const [expenses, setExpenses] = useState<Expense[]>([])
  const [adjustments, setAdjustments] = useState<Adjustment[]>([])

  useEffect(() => {
    Promise.all([db.products.toArray(), db.units.toArray(), db.sales.toArray(), db.saleItems.toArray()])
      .then(([p, u, s, i]) => {
        setProducts(p.filter((x) => x.active && !x.deletedAt))
        setUnits(u)
        setSales(s.filter((x) => x.status === 'active'))
        setItems(i)
      })
      .catch((e) => setError(String(e)))
    Promise.all([db.customers.toArray(), db.payments.toArray(), db.expenses.toArray()])
      .then(([c, p, x]) => {
        setCustomers(c.filter((y) => y.active && !y.deletedAt))
        setPayments(p.filter((y) => y.status === 'active'))
        setExpenses(x.filter((y) => y.status === 'active'))
      })
      .catch((e) => setError(String(e)))
    db.adjustments.toArray()
      .then((a) => setAdjustments(a.filter((y) => y.status === 'active' && y.reason !== 'count')))
      .catch((e) => setError(String(e)))
  }, [])

  const t = (bn: string, en: string) => (lang === 'bn' ? bn : en)
  const num = (n: number) =>
    new Intl.NumberFormat(lang === 'bn' ? 'bn-BD' : 'en-IN', { maximumFractionDigits: 3 }).format(n)
  const money = (paisa: number) => (paisa < 0 ? '-' : '') + '৳' + num(Math.abs(paisa) / 100)
  const sum = (list: Sale[], key: 'total' | 'profit') => list.reduce((a, s) => a + s[key], 0)

  const now = day(new Date().toISOString())
  const today = sales.filter((s) => day(s.createdAt) === now)
  const month = sales.filter((s) => day(s.createdAt).slice(0, 7) === now.slice(0, 7))

  const todayExpense = expenses.filter((x) => day(x.createdAt) === now).reduce((a, x) => a + x.amount, 0)
  // আজ নষ্ট বা হারানো মালের লোকসান
  const todayLoss = -adjustments.filter((a) => day(a.createdAt) === now).reduce((sum, a) => sum + a.value, 0)
  // মোট বাকি = আগের বাকি + বাকিতে বিক্রি - টাকা জমা (বাকি পেজের একই হিসাব)
  const totalDue = customers.reduce((all, c) => {
    const balance =
      c.openingDue +
      sales.filter((s) => s.paymentType === 'due' && s.customerId === c.id).reduce((a, s) => a + s.total - (s.paid ?? 0), 0) -
      payments.filter((p) => p.customerId === c.id).reduce((a, p) => a + p.amount, 0)
    return all + Math.max(balance, 0)
  }, 0)

  const cards = [
    [t('আজকের বিক্রি', "Today's Sales"), money(sum(today, 'total'))],
    [t('আজকের বিক্রির লাভ', "Today's Sales Profit"), money(sum(today, 'profit'))],
    [t('আজকের খরচ', "Today's Expense"), money(todayExpense)],
    [t('আজকের নিট লাভ', "Today's Net Profit"), money(sum(today, 'profit') - todayExpense - todayLoss)],
    [t('মোট বাকি (পাওনা)', 'Total Due'), money(totalDue)],
    [t('মাসিক বিক্রি', 'Monthly Sales'), money(sum(month, 'total'))],
    [t('মাসিক বিক্রির লাভ', 'Monthly Sales Profit'), money(sum(month, 'profit'))],
    [t('মোট পণ্য', 'Total Products'), num(products.length)],
  ]

  const unitName = (p: Product) => {
    const u = units.find((x) => x.id === p.unitId)
    return u ? t(u.nameBn, u.nameEn) : ''
  }
  const low = products.filter((p) => p.stock <= p.lowStock)

  // বাতিল বিক্রি বাদ দিয়ে কোন পণ্য কতটি বিক্রি হয়েছে
  const activeIds = new Set(sales.map((s) => s.id))
  const sold = new Map<string, { name: string; unit: string; qty: number }>()
  for (const i of items) {
    if (!activeIds.has(i.saleId)) continue
    const row = sold.get(i.productId) ?? { name: i.productName, unit: t(i.unitBn, i.unitEn), qty: 0 }
    row.qty += i.qty
    sold.set(i.productId, row)
  }
  const top = [...sold.values()].sort((a, b) => b.qty - a.qty).slice(0, 5)

  const card = { background: '#fff', borderRadius: 12, padding: 16, marginTop: 12 }
  const line = { display: 'flex', justifyContent: 'space-between', padding: '8px 0' }

  return (
    <div>
      <button onClick={onSale} style={{ width: '100%', background: '#0b5e48', color: '#fff', border: 0, borderRadius: 12, padding: 16, fontSize: 18, fontWeight: 700 }}>
        {t('+ নতুন বিক্রি', '+ New Sale')}
      </button>
      {error && <p style={{ color: '#a4431d' }}>{error}</p>}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10, marginTop: 12 }}>
        {cards.map(([label, value]) => (
          <div key={label} style={{ background: '#fff', borderRadius: 12, padding: 14 }}>
            <div style={{ fontSize: 14, color: '#5b6b66' }}>{label}</div>
            <div style={{ fontSize: 22, fontWeight: 700 }}>{value}</div>
          </div>
        ))}
      </div>

      <section style={card}>
        <h2 style={{ fontSize: 18, margin: '0 0 8px' }}>{t('স্টক কমে গেছে', 'Low Stock')}</h2>
        {low.length === 0 && <div>{t('সব পণ্যের স্টক ঠিক আছে', 'Stock is fine')}</div>}
        {low.map((p) => (
          <div key={p.id} style={line}>
            <span>{p.name}</span>
            <b>{num(p.stock / 1000)} {unitName(p)}</b>
          </div>
        ))}
      </section>

      <section style={card}>
        <h2 style={{ fontSize: 18, margin: '0 0 8px' }}>{t('সর্বাধিক বিক্রিত', 'Top Selling')}</h2>
        {top.length === 0 && <div>{t('এখনো কোনো বিক্রি নেই', 'No sales yet')}</div>}
        {top.map((r, index) => (
          <div key={index} style={line}>
            <span>{r.name}</span>
            <b>{num(r.qty / 1000)} {r.unit}</b>
          </div>
        ))}
      </section>
    </div>
  )
}
