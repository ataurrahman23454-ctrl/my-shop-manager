import { useEffect, useState, type FormEvent } from 'react'
import { db, newBase, getDeviceId, type Customer, type Payment, type Sale } from '../db/database'

function toPaisa(text: string): number | null {
  const clean = text
    .replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d)))
    .replace(/[,\s]/g, '')
  if (clean === '') return 0
  return /^\d+(\.\d{1,2})?$/.test(clean) ? Math.round(Number(clean) * 100) : null
}

export default function Due({ lang }: { lang: 'bn' | 'en' }) {
  const [customers, setCustomers] = useState<Customer[]>([])
  const [payments, setPayments] = useState<Payment[]>([])
  const [sales, setSales] = useState<Sale[]>([])
  const [selected, setSelected] = useState('')
  const [editId, setEditId] = useState('')
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [opening, setOpening] = useState('')
  const [amount, setAmount] = useState('')
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')

  const t = (bn: string, en: string) => (lang === 'bn' ? bn : en)
  const locale = lang === 'bn' ? 'bn-BD' : 'en-IN'
  const money = (paisa: number) => '৳' + new Intl.NumberFormat(locale).format(paisa / 100)
  const date = (iso: string) =>
    new Date(iso).toLocaleString(locale, { timeZone: 'Asia/Dhaka', dateStyle: 'medium', timeStyle: 'short' })

  const load = async () => {
    const [c, p, s] = await Promise.all([db.customers.toArray(), db.payments.toArray(), db.sales.toArray()])
    setCustomers(c.filter((x) => x.active && !x.deletedAt))
    setPayments(p)
    setSales(s.filter((x) => x.paymentType === 'due'))
  }

  useEffect(() => {
    load().catch((e) => setMessage(String(e)))
  }, [])

  // মোট বাকি = আগের বাকি + বাকিতে বিক্রি - টাকা জমা
  const balance = (c: Customer) =>
    c.openingDue +
    sales.filter((s) => s.customerId === c.id && s.status === 'active').reduce((a, s) => a + s.total - (s.paid ?? 0), 0) -
    payments.filter((p) => p.customerId === c.id && p.status === 'active').reduce((a, p) => a + p.amount, 0)

  const total = customers.reduce((a, c) => a + Math.max(balance(c), 0), 0)
  const customer = customers.find((c) => c.id === selected)

  const clearForm = () => {
    setEditId('')
    setName('')
    setPhone('')
    setOpening('')
  }

  const saveCustomer = async (e: FormEvent) => {
    e.preventDefault()
    if (saving) return
    setMessage('')
    const due = toPaisa(opening)
    const clean = name.trim()
    if (!clean || due === null) {
      setMessage(t('নাম ও টাকা ঠিকভাবে লিখুন', 'Check name and amount'))
      return
    }
    if (customers.some((c) => c.id !== editId && c.name.toLowerCase() === clean.toLowerCase())) {
      setMessage(t('এই নামে কাস্টমার আছে, একটু আলাদা করে লিখুন', 'This name already exists'))
      return
    }
    setSaving(true)
    try {
      if (editId) {
        await db.customers.update(editId, { name: clean, phone: phone.trim(), openingDue: due, updatedAt: new Date().toISOString(), deviceId: getDeviceId() })
      } else {
        await db.customers.add({ ...newBase(), name: clean, phone: phone.trim(), openingDue: due, active: true })
      }
      clearForm()
      await load()
      setMessage(t('Save হয়েছে ✅', 'Saved ✅'))
    } catch (err) {
      setMessage(String(err))
    } finally {
      setSaving(false)
    }
  }

  const pay = async (e: FormEvent) => {
    e.preventDefault()
    if (saving || !customer) return
    setMessage('')
    const paisa = toPaisa(amount)
    if (!paisa) {
      setMessage(t('টাকার পরিমাণ লিখুন', 'Enter amount'))
      return
    }
    if (paisa > balance(customer)) {
      setMessage(t('বাকির চেয়ে বেশি টাকা লেখা হয়েছে', 'Amount is more than the due'))
      return
    }
    if (!confirm(customer.name + '\n' + t('জমা ', 'Payment ') + money(paisa) + '\n\n' + t('Save করবেন?', 'Save?'))) return
    setSaving(true)
    try {
      await db.payments.add({ ...newBase(), customerId: customer.id, amount: paisa, status: 'active', cancelledAt: null })
      setAmount('')
      await load()
      setMessage(t('টাকা জমা হয়েছে ✅', 'Payment saved ✅'))
    } catch (err) {
      setMessage(String(err))
    } finally {
      setSaving(false)
    }
  }

  const cancelPayment = async (p: Payment) => {
    if (!confirm(t('এই জমা বাতিল করবেন?', 'Cancel this payment?'))) return
    const now = new Date().toISOString()
    await db.payments.update(p.id, { status: 'cancelled', cancelledAt: now, updatedAt: now, deviceId: getDeviceId() })
    await load()
  }

  const startEdit = (c: Customer) => {
    setEditId(c.id)
    setName(c.name)
    setPhone(c.phone)
    setOpening(c.openingDue ? String(c.openingDue / 100) : '')
    setSelected('')
    setMessage('')
    window.scrollTo(0, 0)
  }

  const remove = async (c: Customer) => {
    if (balance(c) !== 0) {
      setMessage(t('হিসাব শূন্য না হলে বাদ দেওয়া যাবে না', 'Balance must be zero to remove'))
      return
    }
    if (!confirm(c.name + ' — ' + t('তালিকা থেকে বাদ দেবেন?', 'Remove from list?'))) return
    await db.customers.update(c.id, { active: false, updatedAt: new Date().toISOString(), deviceId: getDeviceId() })
    setSelected('')
    await load()
  }

  const card = { background: '#fff', borderRadius: 12, padding: 16, marginBottom: 12 }
  const input = { width: '100%', boxSizing: 'border-box' as const, padding: 12, fontSize: 16, border: '1px solid #cbd8d3', borderRadius: 8, marginBottom: 10, background: '#fff', color: '#13241f' }
  const button = { width: '100%', background: '#0b5e48', color: '#fff', border: 0, borderRadius: 12, padding: 14, fontSize: 17, fontWeight: 700 }
  const small = { border: '1px solid #cbd8d3', background: '#fff', color: '#13241f', borderRadius: 8, padding: '8px 16px', marginTop: 8, marginRight: 8 }

  return (
    <div>
      <section style={card}>
        {t('মোট বাকি (পাওনা)', 'Total due')}: <b style={{ fontSize: 22 }}>{money(total)}</b>
      </section>
      {message && <p style={{ fontWeight: 700 }}>{message}</p>}

      <form style={card} onSubmit={saveCustomer}>
        <h2 style={{ fontSize: 18, marginTop: 0 }}>{editId ? t('কাস্টমার ঠিক করুন', 'Edit customer') : t('নতুন কাস্টমার', 'New customer')}</h2>
        <input style={input} placeholder={t('নাম', 'Name')} value={name} onChange={(e) => setName(e.target.value)} />
        <input style={input} inputMode="tel" placeholder={t('মোবাইল (না দিলেও চলবে)', 'Phone (optional)')} value={phone} onChange={(e) => setPhone(e.target.value)} />
        <input style={input} inputMode="decimal" placeholder={t('আগের বাকি ৳ (না থাকলে খালি)', 'Previous due ৳ (optional)')} value={opening} onChange={(e) => setOpening(e.target.value)} />
        <button type="submit" style={button} disabled={saving}>{t('কাস্টমার Save', 'Save customer')}</button>
        {editId && <button type="button" style={small} onClick={clearForm}>{t('থাক', 'Never mind')}</button>}
      </form>

      <section style={card}>
        <h2 style={{ fontSize: 18, margin: 0 }}>{t('কাস্টমার তালিকা', 'Customers')}</h2>
        {customers.length === 0 && <p>{t('এখনো কোনো কাস্টমার নেই', 'No customers yet')}</p>}
        {customers.map((c) => (
          <div key={c.id} style={{ padding: '10px 0', borderBottom: '1px solid #eef2f0' }}>
            <div
              onClick={() => { setSelected(selected === c.id ? '' : c.id); setAmount(''); setMessage('') }}
              style={{ display: 'flex', justifyContent: 'space-between', cursor: 'pointer', padding: '6px 0' }}
            >
              <span><b>{c.name}</b> {selected === c.id ? '▲' : '▼'}</span>
              <b style={{ color: balance(c) > 0 ? '#a4431d' : '#0b6b45' }}>
                {balance(c) < 0 ? t('অগ্রিম ', 'Advance ') : t('বাকি ', 'Due ')}{money(Math.abs(balance(c)))}
              </b>
            </div>
            {selected === c.id && (
              <div>
                {c.phone && <div><a href={'tel:' + c.phone}>{c.phone}</a></div>}
                <form onSubmit={pay} style={{ marginTop: 8 }}>
                  <input style={input} inputMode="decimal" placeholder={t('কত টাকা দিল ৳', 'Amount received ৳')} value={amount} onChange={(e) => setAmount(e.target.value)} />
                  <button type="submit" style={button} disabled={saving}>{t('টাকা জমা নিন', 'Receive payment')}</button>
                </form>
                <button style={small} onClick={() => startEdit(c)}>{t('ঠিক করুন', 'Edit')}</button>
                <button style={small} onClick={() => remove(c)}>{t('বাদ দিন', 'Remove')}</button>

                {c.openingDue > 0 && <p>{t('আগের বাকি', 'Previous due')}: {money(c.openingDue)}</p>}
                {[
                  ...sales.filter((s) => s.customerId === c.id && s.status === 'active').map((s) => ({ at: s.createdAt, sale: s, payment: null as Payment | null })),
                  ...payments.filter((p) => p.customerId === c.id).map((p) => ({ at: p.createdAt, sale: null as Sale | null, payment: p })),
                ]
                  .sort((a, b) => b.at.localeCompare(a.at))
                  .map(({ at, sale, payment }) => (
                    <div key={sale ? sale.id : payment!.id} style={{ padding: '8px 0', fontSize: 14, borderTop: '1px solid #eef2f0', opacity: payment?.status === 'cancelled' ? 0.5 : 1 }}>
                      {sale
                        ? t('বাকিতে বিক্রি ', 'Due sale ') + money(sale.total) + t(' · তখন দিল ', ' · paid ') + money(sale.paid ?? 0)
                        : t('জমা ', 'Payment ') + money(payment!.amount) + (payment!.status === 'cancelled' ? t(' (বাতিল)', ' (cancelled)') : '')}
                      <div style={{ color: '#5b6b66' }}>{date(at)}</div>
                      {payment?.status === 'active' && (
                        <button style={small} onClick={() => cancelPayment(payment)}>{t('বাতিল', 'Cancel')}</button>
                      )}
                    </div>
                  ))}
              </div>
            )}
          </div>
        ))}
      </section>
    </div>
  )
}
