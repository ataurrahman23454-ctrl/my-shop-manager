import { useEffect, useState, type FormEvent } from 'react'
import { db, newBase, getDeviceId, type Product, type Unit, type Adjustment } from '../db/database'

function toNumber(text: string, places: number): number | null {
  const clean = text
    .replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d)))
    .replace(/[,\s]/g, '')
  const pattern = places ? new RegExp('^\\d+(\\.\\d{1,' + places + '})?$') : /^\d+$/
  return pattern.test(clean) ? Number(clean) : null
}

type Reason = Adjustment['reason']

export default function Stock({ lang }: { lang: 'bn' | 'en' }) {
  const [products, setProducts] = useState<Product[]>([])
  const [units, setUnits] = useState<Unit[]>([])
  const [list, setList] = useState<Adjustment[]>([])
  const [productId, setProductId] = useState('')
  const [reason, setReason] = useState<Reason>('damaged')
  const [qty, setQty] = useState('')
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')

  const t = (bn: string, en: string) => (lang === 'bn' ? bn : en)
  const locale = lang === 'bn' ? 'bn-BD' : 'en-IN'
  const num = (n: number) => new Intl.NumberFormat(locale, { maximumFractionDigits: 3 }).format(n)
  const money = (paisa: number) => '৳' + num(Math.abs(paisa) / 100)

  const reasons: [Reason, string, string][] = [
    ['damaged', 'নষ্ট হয়েছে', 'Damaged'],
    ['lost', 'হারিয়েছে', 'Lost'],
    ['count', 'লেখায় ভুল ছিল', 'Fix a count mistake'],
  ]
  const reasonName = (r: Reason) => {
    const found = reasons.find((x) => x[0] === r)
    return found ? t(found[1], found[2]) : r
  }

  const load = async () => {
    const [p, u, a] = await Promise.all([
      db.products.toArray(),
      db.units.toArray(),
      db.adjustments.orderBy('createdAt').reverse().toArray(),
    ])
    setProducts(p.filter((x) => x.active && !x.deletedAt))
    setUnits(u)
    setList(a)
  }

  useEffect(() => {
    load().catch((e) => setMessage(String(e)))
  }, [])

  const product = products.find((p) => p.id === productId)
  const unit = units.find((u) => u.id === product?.unitId)

  const save = async (e: FormEvent) => {
    e.preventDefault()
    if (saving) return
    setMessage('')
    if (!product || !unit) {
      setMessage(t('পণ্য বাছাই করুন', 'Select a product'))
      return
    }
    const amount = toNumber(qty, unit.decimal ? 3 : 0)
    if (amount === null || (reason !== 'count' && amount === 0)) {
      setMessage(t('পরিমাণ ঠিকভাবে লিখুন', 'Check the quantity'))
      return
    }
    // লেখায় ভুল হলে আসল স্টক লেখা হয়, বাকি দুই ক্ষেত্রে কতটি গেল
    const typed = Math.round(amount * 1000)
    const change = reason === 'count' ? typed - product.stock : -typed
    if (change === 0) {
      setMessage(t('স্টক আগে থেকেই ঠিক আছে', 'Stock is already correct'))
      return
    }
    if (product.stock + change < 0) {
      setMessage(t('স্টকে এত পণ্য নেই', 'Not enough stock'))
      return
    }
    const ask =
      product.name + '\n' + reasonName(reason) + '\n' +
      t('স্টক ', 'Stock ') + num(product.stock / 1000) + ' → ' + num((product.stock + change) / 1000) +
      '\n\n' + t('Save করবেন?', 'Save?')
    if (!confirm(ask)) return

    setSaving(true)
    try {
      await db.transaction('rw', [db.products, db.adjustments, db.stockMovements], async () => {
        const fresh = await db.products.get(product.id)
        if (!fresh || fresh.stock !== product.stock) throw new Error(t('স্টক বদলে গেছে, আবার চেষ্টা করুন', 'Stock changed, try again'))
        const row: Adjustment = {
          ...newBase(),
          productId: fresh.id,
          productName: fresh.name,
          unitBn: unit.nameBn,
          unitEn: unit.nameEn,
          reason,
          qty: change,
          value: Math.round((fresh.buyPrice * change) / 1000),
          status: 'active',
          cancelledAt: null,
        }
        await db.adjustments.add(row)
        await db.stockMovements.add({ ...newBase(), productId: fresh.id, type: 'adjust', qty: change, refId: row.id })
        await db.products.update(fresh.id, { stock: fresh.stock + change, updatedAt: new Date().toISOString(), deviceId: getDeviceId() })
      })
      setProductId('')
      setQty('')
      await load()
      setMessage(t('স্টক ঠিক হয়েছে ✅', 'Stock updated ✅'))
    } catch (err) {
      setMessage(String(err))
    } finally {
      setSaving(false)
    }
  }

  const cancel = async (a: Adjustment) => {
    if (!confirm(t('এই হিসাব বাতিল করবেন? স্টক আগের মতো হবে।', 'Cancel this? Stock will be restored.'))) return
    try {
      await db.transaction('rw', [db.products, db.adjustments, db.stockMovements], async () => {
        const current = await db.adjustments.get(a.id)
        if (!current || current.status !== 'active') return
        const p = await db.products.get(a.productId)
        if (!p) throw new Error('Product not found')
        const stock = p.stock - a.qty
        if (stock < 0) throw new Error(t('স্টকে এত পণ্য নেই, বাতিল করা যাবে না', 'Not enough stock to cancel'))
        // কমানো মাল ফেরত এলে আগের কেনা দামসহ গড় হিসাব হয়
        const buyPrice = a.qty < 0 ? Math.round((p.stock * p.buyPrice - a.value * 1000) / stock) : p.buyPrice
        const now = new Date().toISOString()
        await db.products.update(p.id, { stock, buyPrice, updatedAt: now, deviceId: getDeviceId() })
        await db.stockMovements.add({ ...newBase(), productId: p.id, type: 'adjust_cancel', qty: -a.qty, refId: a.id })
        await db.adjustments.update(a.id, { status: 'cancelled', cancelledAt: now, updatedAt: now, deviceId: getDeviceId() })
      })
      await load()
      setMessage(t('বাতিল হয়েছে', 'Cancelled'))
    } catch (err) {
      setMessage(String(err))
    }
  }

  const card = { background: '#fff', borderRadius: 12, padding: 16, marginBottom: 12 }
  const input = { width: '100%', boxSizing: 'border-box' as const, padding: 12, fontSize: 16, border: '1px solid #cbd8d3', borderRadius: 8, marginBottom: 10, background: '#fff', color: '#13241f' }
  const button = { width: '100%', background: '#0b5e48', color: '#fff', border: 0, borderRadius: 12, padding: 14, fontSize: 17, fontWeight: 700 }

  return (
    <div>
      <form style={card} onSubmit={save}>
        <select style={input} value={productId} onChange={(e) => setProductId(e.target.value)}>
          <option value="">{t('পণ্য বাছাই করুন', 'Select product')}</option>
          {products.map((p) => (
            <option key={p.id} value={p.id}>{p.name}</option>
          ))}
        </select>
        {product && unit && (
          <p style={{ marginTop: 0, color: '#5b6b66' }}>
            {t('এখন স্টক', 'Stock now')} {num(product.stock / 1000)} {t(unit.nameBn, unit.nameEn)} · {t('কেনা', 'Buy')} {money(product.buyPrice)}
          </p>
        )}
        <select style={input} value={reason} onChange={(e) => { setReason(e.target.value as Reason); setQty('') }}>
          {reasons.map(([key, bn, en]) => (
            <option key={key} value={key}>{t(bn, en)}</option>
          ))}
        </select>
        <input style={input} inputMode="decimal" placeholder={reason === 'count' ? t('আসলে এখন কতটি আছে', 'Actual quantity now') : t('কতটি', 'How many')} value={qty} onChange={(e) => setQty(e.target.value)} />
        {message && <p style={{ fontWeight: 700 }}>{message}</p>}
        <button type="submit" style={button} disabled={saving}>{t('স্টক Save', 'Save stock')}</button>
      </form>

      <section style={card}>
        <h2 style={{ fontSize: 18, margin: 0 }}>{t('স্টক মেলানোর তালিকা', 'Adjustment history')}</h2>
        {list.length === 0 && <p>{t('এখনো কিছু নেই', 'Nothing yet')}</p>}
        {list.slice(0, 50).map((a) => (
          <div key={a.id} style={{ padding: '10px 0', borderBottom: '1px solid #eef2f0', opacity: a.status === 'active' ? 1 : 0.5 }}>
            <div><b>{a.productName}</b> {a.qty > 0 ? '+' : '−'}{num(Math.abs(a.qty) / 1000)} {t(a.unitBn, a.unitEn)}</div>
            <div style={{ fontSize: 14 }}>
              {reasonName(a.reason)}
              {a.reason !== 'count' && ' · ' + t('লোকসান ', 'Loss ') + money(a.value)}
            </div>
            <div style={{ fontSize: 13, color: '#5b6b66' }}>
              {new Date(a.createdAt).toLocaleString(locale, { timeZone: 'Asia/Dhaka', dateStyle: 'medium', timeStyle: 'short' })}
            </div>
            {a.status === 'active' ? (
              <button onClick={() => cancel(a)} style={{ border: '1px solid #cbd8d3', background: '#fff', color: '#a4431d', borderRadius: 8, padding: '8px 16px', marginTop: 6 }}>
                {t('বাতিল', 'Cancel')}
              </button>
            ) : (
              <b style={{ color: '#a4431d' }}>{t('বাতিল করা হয়েছে', 'Cancelled')}</b>
            )}
          </div>
        ))}
      </section>
    </div>
  )
}
