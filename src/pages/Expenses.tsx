import { useEffect, useState, type FormEvent } from 'react'
import { db, newBase, getDeviceId, type Expense } from '../db/database'

function toPaisa(text: string): number | null {
  const clean = text
    .replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d)))
    .replace(/[,\s]/g, '')
  return /^\d+(\.\d{1,2})?$/.test(clean) ? Math.round(Number(clean) * 100) : null
}

// বাংলাদেশ সময় অনুযায়ী তারিখ
const day = (iso: string) => new Date(iso).toLocaleDateString('en-CA', { timeZone: 'Asia/Dhaka' })
const todayText = () => day(new Date().toISOString())

export default function Expenses({ lang }: { lang: 'bn' | 'en' }) {
  const [list, setList] = useState<Expense[]>([])
  const [title, setTitle] = useState('')
  const [amount, setAmount] = useState('')
  const [date, setDate] = useState(todayText)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')

  const t = (bn: string, en: string) => (lang === 'bn' ? bn : en)
  const locale = lang === 'bn' ? 'bn-BD' : 'en-IN'
  const money = (paisa: number) => '৳' + new Intl.NumberFormat(locale).format(paisa / 100)

  const load = async () => {
    setList(await db.expenses.orderBy('createdAt').reverse().toArray())
  }

  useEffect(() => {
    load().catch((e) => setMessage(String(e)))
  }, [])

  const active = list.filter((x) => x.status === 'active')
  const sum = (rows: Expense[]) => rows.reduce((a, x) => a + x.amount, 0)
  const todaySum = sum(active.filter((x) => day(x.createdAt) === todayText()))
  const monthSum = sum(active.filter((x) => day(x.createdAt).slice(0, 7) === todayText().slice(0, 7)))

  const names = [
    ['দোকান ভাড়া', 'Rent'],
    ['বিদ্যুৎ বিল', 'Electricity'],
    ['চা-নাস্তা', 'Snacks'],
    ['যাতায়াত', 'Transport'],
    ['কর্মচারী বেতন', 'Salary'],
  ]

  const save = async (e: FormEvent) => {
    e.preventDefault()
    if (saving) return
    setMessage('')
    const paisa = toPaisa(amount)
    const clean = title.trim()
    if (!clean || !paisa) {
      setMessage(t('খরচের নাম ও টাকা লিখুন', 'Enter name and amount'))
      return
    }
    if (!date || date > todayText()) {
      setMessage(t('তারিখ ঠিক করুন', 'Check the date'))
      return
    }
    if (!confirm(clean + '\n' + money(paisa) + '\n' + date + '\n\n' + t('Save করবেন?', 'Save?'))) return
    setSaving(true)
    try {
      const row: Expense = { ...newBase(), title: clean, amount: paisa, status: 'active', cancelledAt: null }
      if (date !== todayText()) row.createdAt = new Date(date + 'T12:00:00+06:00').toISOString()
      await db.expenses.add(row)
      setTitle('')
      setAmount('')
      setDate(todayText())
      await load()
      setMessage(t('খরচ Save হয়েছে ✅', 'Expense saved ✅'))
    } catch (err) {
      setMessage(String(err))
    } finally {
      setSaving(false)
    }
  }

  const cancel = async (x: Expense) => {
    if (!confirm(t('এই খরচ বাতিল করবেন?', 'Cancel this expense?'))) return
    const now = new Date().toISOString()
    await db.expenses.update(x.id, { status: 'cancelled', cancelledAt: now, updatedAt: now, deviceId: getDeviceId() })
    await load()
  }

  const card = { background: '#fff', borderRadius: 12, padding: 16, marginBottom: 12 }
  const input = { width: '100%', boxSizing: 'border-box' as const, padding: 12, fontSize: 16, border: '1px solid #cbd8d3', borderRadius: 8, marginBottom: 10, background: '#fff', color: '#13241f' }
  const button = { width: '100%', background: '#0b5e48', color: '#fff', border: 0, borderRadius: 12, padding: 14, fontSize: 17, fontWeight: 700 }
  const chip = { border: '1px solid #cbd8d3', background: '#fff', color: '#13241f', borderRadius: 20, padding: '8px 14px', margin: '0 8px 8px 0' }

  return (
    <div>
      <section style={card}>
        {t('আজকের খরচ', "Today's expense")}: <b>{money(todaySum)}</b>
        <br />
        {t('এই মাসের খরচ', "This month's expense")}: <b>{money(monthSum)}</b>
      </section>

      <form style={card} onSubmit={save}>
        <div>
          {names.map(([bn, en]) => (
            <button key={en} type="button" style={chip} onClick={() => setTitle(t(bn, en))}>{t(bn, en)}</button>
          ))}
        </div>
        <input style={input} placeholder={t('কিসের খরচ', 'Expense name')} value={title} onChange={(e) => setTitle(e.target.value)} />
        <input style={input} inputMode="decimal" placeholder={t('কত টাকা ৳', 'Amount ৳')} value={amount} onChange={(e) => setAmount(e.target.value)} />
        <input style={input} type="date" value={date} max={todayText()} onChange={(e) => setDate(e.target.value)} />
        {message && <p style={{ fontWeight: 700 }}>{message}</p>}
        <button type="submit" style={button} disabled={saving}>{t('খরচ Save', 'Save expense')}</button>
      </form>

      <section style={card}>
        <h2 style={{ fontSize: 18, margin: 0 }}>{t('খরচের তালিকা', 'Expense history')}</h2>
        {list.length === 0 && <p>{t('এখনো কোনো খরচ নেই', 'No expenses yet')}</p>}
        {list.slice(0, 50).map((x) => (
          <div key={x.id} style={{ padding: '10px 0', borderBottom: '1px solid #eef2f0', opacity: x.status === 'active' ? 1 : 0.5 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <b>{x.title}</b>
              <b>{money(x.amount)}</b>
            </div>
            <div style={{ fontSize: 13, color: '#5b6b66' }}>
              {new Date(x.createdAt).toLocaleDateString(locale, { timeZone: 'Asia/Dhaka', dateStyle: 'medium' })}
            </div>
            {x.status === 'active' ? (
              <button onClick={() => cancel(x)} style={{ ...chip, borderRadius: 8, color: '#a4431d', marginTop: 6 }}>{t('বাতিল', 'Cancel')}</button>
            ) : (
              <b style={{ color: '#a4431d' }}>{t('বাতিল করা হয়েছে', 'Cancelled')}</b>
            )}
          </div>
        ))}
      </section>
    </div>
  )
}
