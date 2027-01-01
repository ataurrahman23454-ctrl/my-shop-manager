import { useEffect, useState, type FormEvent } from 'react'
import { db, newBase, getDeviceId, type Product, type Unit, type Sale, type SaleItem, type Customer } from '../db/database'

function toNumber(text: string, places: number): number | null {
  const clean = text
    .replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d)))
    .replace(/[,\s]/g, '')
  const pattern = places ? new RegExp('^\\d+(\\.\\d{1,' + places + '})?$') : /^\d+$/
  return pattern.test(clean) ? Number(clean) : null
}

// বাংলাদেশ সময় অনুযায়ী তারিখ
const day = (iso: string) => new Date(iso).toLocaleDateString('en-CA', { timeZone: 'Asia/Dhaka' })

export default function Sales({ lang }: { lang: 'bn' | 'en' }) {
  const [products, setProducts] = useState<Product[]>([])
  const [units, setUnits] = useState<Unit[]>([])
  const [sales, setSales] = useState<Sale[]>([])
  const [items, setItems] = useState<SaleItem[]>([])
  const [search, setSearch] = useState('')
  const [productId, setProductId] = useState('')
  const [qty, setQty] = useState('')
  const [price, setPrice] = useState('')
  const [perUnit, setPerUnit] = useState(false)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [customers, setCustomers] = useState<Customer[]>([])
  const [isDue, setIsDue] = useState(false)
  const [customerId, setCustomerId] = useState('')
  const [paid, setPaid] = useState('')

  const t = (bn: string, en: string) => (lang === 'bn' ? bn : en)
  const locale = lang === 'bn' ? 'bn-BD' : 'en-IN'
  const num = (n: number) => new Intl.NumberFormat(locale, { maximumFractionDigits: 3 }).format(n)
  const money = (paisa: number) => '৳' + num(paisa / 100)

  const load = async () => {
    const [p, u, s, i, c] = await Promise.all([
      db.products.toArray(),
      db.units.toArray(),
      db.sales.orderBy('createdAt').reverse().toArray(),
      db.saleItems.toArray(),
      db.customers.toArray(),
    ])
    setProducts(p.filter((x) => x.active && !x.deletedAt))
    setUnits(u)
    setSales(s)
    setItems(i)
    setCustomers(c)
  }

  useEffect(() => {
    load().catch((e) => setMessage(String(e)))
  }, [])

  const product = products.find((p) => p.id === productId)
  const unit = units.find((u) => u.id === product?.unitId)
  const shown = products.filter((p) => p.id === productId || p.name.toLowerCase().includes(search.trim().toLowerCase()))

  const save = async (e: FormEvent) => {
    e.preventDefault()
    if (saving) return
    setMessage('')
    if (!product || !unit) {
      setMessage(t('পণ্য বাছাই করুন', 'Select a product'))
      return
    }
    const amount = toNumber(qty, unit.decimal ? 3 : 0)
    const taka = toNumber(price, 2)
    if (!amount || !taka) {
      setMessage(t('পরিমাণ ও টাকা ঠিকভাবে লিখুন', 'Check quantity and price'))
      return
    }
    const q = Math.round(amount * 1000)
    const total = perUnit ? Math.round((taka * 100 * q) / 1000) : Math.round(taka * 100)
    if (q > product.stock) {
      setMessage(t('স্টকে এত পণ্য নেই', 'Not enough stock'))
      return
    }
    if (total < Math.round((product.buyPrice * q) / 1000) && !confirm(t('কেনা দামের চেয়ে কমে বিক্রি হচ্ছে। Save করবেন?', 'Selling below cost. Save anyway?'))) {
      return
    }
    let paidPaisa = 0
    if (isDue) {
      if (!customerId) {
        setMessage(t('কাস্টমার বাছাই করুন', 'Select a customer'))
        return
      }
      const now = paid.trim() ? toNumber(paid, 2) : 0
      if (now === null || Math.round(now * 100) >= total) {
        setMessage(t('এখন দেওয়া টাকা মোট দামের চেয়ে কম হতে হবে', 'Paid amount must be less than total'))
        return
      }
      paidPaisa = Math.round(now * 100)
    }

    setSaving(true)
    try {
      await db.transaction('rw', [db.products, db.sales, db.saleItems, db.stockMovements], async () => {
        const fresh = await db.products.get(product.id)
        if (!fresh || fresh.stock < q) throw new Error(t('স্টকে এত পণ্য নেই', 'Not enough stock'))
        const profit = total - Math.round((fresh.buyPrice * q) / 1000)
        const sale: Sale = { ...newBase(), total, profit, paymentType: isDue ? 'due' : 'cash', status: 'active', cancelledAt: null }
        if (isDue) {
          sale.customerId = customerId
          sale.paid = paidPaisa
        }
        await db.sales.add(sale)
        await db.saleItems.add({
          ...newBase(),
          saleId: sale.id,
          productId: fresh.id,
          productName: fresh.name,
          unitBn: unit.nameBn,
          unitEn: unit.nameEn,
          qty: q,
          buyPrice: fresh.buyPrice,
          total,
          profit,
        })
        await db.stockMovements.add({ ...newBase(), productId: fresh.id, type: 'sale', qty: -q, refId: sale.id })
        await db.products.update(fresh.id, { stock: fresh.stock - q, updatedAt: new Date().toISOString(), deviceId: getDeviceId() })
      })
      setProductId('')
      setSearch('')
      setQty('')
      setPrice('')
      setIsDue(false)
      setCustomerId('')
      setPaid('')
      await load()
      setMessage(t('বিক্রি Save হয়েছে ✅', 'Sale saved ✅'))
    } catch (err) {
      setMessage(String(err))
    } finally {
      setSaving(false)
    }
  }

  const cancel = async (sale: Sale) => {
    if (!confirm(t('এই বিক্রি বাতিল করবেন? স্টক ফেরত যাবে।', 'Cancel this sale? Stock will return.'))) return
    try {
      await db.transaction('rw', [db.products, db.sales, db.saleItems, db.stockMovements], async () => {
        const current = await db.sales.get(sale.id)
        if (!current || current.status !== 'active') return
        const now = new Date().toISOString()
        const list = await db.saleItems.where('saleId').equals(sale.id).toArray()
        for (const item of list) {
          const p = await db.products.get(item.productId)
          if (!p) throw new Error('Product not found')
          const stock = p.stock + item.qty
          const buyPrice = Math.round((p.stock * p.buyPrice + item.qty * item.buyPrice) / stock)
          await db.products.update(p.id, { stock, buyPrice, updatedAt: now, deviceId: getDeviceId() })
          await db.stockMovements.add({ ...newBase(), productId: p.id, type: 'sale_cancel', qty: item.qty, refId: sale.id })
        }
        await db.sales.update(sale.id, { status: 'cancelled', cancelledAt: now, updatedAt: now, deviceId: getDeviceId() })
      })
      await load()
      setMessage(t('বিক্রি বাতিল হয়েছে', 'Sale cancelled'))
    } catch (err) {
      setMessage(String(err))
    }
  }

  const today = sales.filter((s) => s.status === 'active' && day(s.createdAt) === day(new Date().toISOString()))
  const card = { background: '#fff', borderRadius: 12, padding: 16, marginTop: 12 }
  const input = { width: '100%', boxSizing: 'border-box' as const, padding: 12, fontSize: 16, border: '1px solid #cbd8d3', borderRadius: 8, marginTop: 4, marginBottom: 10, background: '#fff', color: '#13241f' }
  const button = { width: '100%', background: '#0b5e48', color: '#fff', border: 0, borderRadius: 12, padding: 14, fontSize: 17, fontWeight: 700 }

  return (
    <div>
      <section style={{ ...card, marginTop: 0 }}>
        {t('আজকের বিক্রি', "Today's sales")}: <b>{money(today.reduce((a, s) => a + s.total, 0))}</b>
        <br />
        {t('আজকের বিক্রির লাভ', "Today's sales profit")}: <b>{money(today.reduce((a, s) => a + s.profit, 0))}</b>
      </section>

      <form style={card} onSubmit={save}>
        <input style={input} placeholder={t('পণ্য খুঁজুন', 'Search product')} value={search} onChange={(e) => setSearch(e.target.value)} />
        <select style={input} value={productId} onChange={(e) => setProductId(e.target.value)}>
          <option value="">{t('পণ্য বাছাই করুন', 'Select product')} ({num(shown.length)})</option>
          {shown.map((p) => (
            <option key={p.id} value={p.id}>{p.name}</option>
          ))}
        </select>
        {product && unit && (
          <p style={{ marginTop: 0, color: '#5b6b66' }}>
            {t('স্টক', 'Stock')} {num(product.stock / 1000)} {t(unit.nameBn, unit.nameEn)} · {t('কেনা', 'Buy')} {money(product.buyPrice)}
            {product.sellPrice ? ' · ' + t('বিক্রি', 'Sell') + ' ' + money(product.sellPrice) : ''}
          </p>
        )}
        <input style={input} inputMode="decimal" placeholder={t('পরিমাণ', 'Quantity')} value={qty} onChange={(e) => setQty(e.target.value)} />
        <input style={input} inputMode="decimal" placeholder={perUnit ? t('প্রতি এককের দাম ৳', 'Price per unit ৳') : t('মোট কত টাকায় বিক্রি ৳', 'Total amount ৳')} value={price} onChange={(e) => setPrice(e.target.value)} />
        <label style={{ display: 'block', marginBottom: 12 }}>
          <input type="checkbox" checked={perUnit} onChange={(e) => setPerUnit(e.target.checked)} /> {t('প্রতি এককের দাম লিখব', 'Enter price per unit')}
        </label>
        {product && unit && (() => {
          const amount = toNumber(qty, unit.decimal ? 3 : 0)
          const taka = toNumber(price, 2)
          if (!amount || !taka) return null
          const q = Math.round(amount * 1000)
          const total = perUnit ? Math.round((taka * 100 * q) / 1000) : Math.round(taka * 100)
          const profit = total - Math.round((product.buyPrice * q) / 1000)
          return (
            <p style={{ fontSize: 17, fontWeight: 700, color: profit < 0 ? '#a4431d' : '#0b6b45' }}>
              {t('মোট', 'Total')} {money(total)} · {profit < 0 ? t('লোকসান', 'Loss') : t('লাভ', 'Profit')} {money(Math.abs(profit))}
            </p>
          )
        })()}
        <label style={{ display: 'block', marginBottom: 12, fontWeight: 700 }}>
          <input type="checkbox" checked={isDue} onChange={(e) => setIsDue(e.target.checked)} /> {t('বাকিতে বিক্রি', 'Sell on due')}
        </label>
        {isDue && (
          <>
            <select style={input} value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
              <option value="">{t('কাস্টমার বাছাই করুন', 'Select customer')}</option>
              {customers.filter((c) => c.active && !c.deletedAt).map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            <input style={input} inputMode="decimal" placeholder={t('এখন কত টাকা দিল ৳ (না দিলে খালি)', 'Paid now ৳ (optional)')} value={paid} onChange={(e) => setPaid(e.target.value)} />
          </>
        )}
        {message && <p style={{ fontWeight: 700 }}>{message}</p>}
        <button type="submit" style={button} disabled={saving}>{t('বিক্রি Save', 'Save sale')}</button>
      </form>

      <section style={card}>
        <h2 style={{ fontSize: 18, margin: 0 }}>{t('বিক্রির তালিকা', 'Sales history')}</h2>
        {sales.length === 0 && <p>{t('এখনো কোনো বিক্রি নেই', 'No sales yet')}</p>}
        {sales.slice(0, 50).map((s) => (
          <div key={s.id} style={{ padding: '10px 0', borderBottom: '1px solid #eef2f0', opacity: s.status === 'active' ? 1 : 0.5 }}>
            {items.filter((i) => i.saleId === s.id).map((i) => (
              <div key={i.id}><b>{i.productName}</b> × {num(i.qty / 1000)} {t(i.unitBn, i.unitEn)}</div>
            ))}
            <div style={{ fontSize: 14 }}>
              {money(s.total)} · {t('লাভ', 'Profit')} {money(s.profit)}
            </div>
            {s.paymentType === 'due' && (
              <div style={{ fontSize: 14, color: '#a4431d' }}>
                {t('বাকি', 'Due')}: {customers.find((c) => c.id === s.customerId)?.name} · {money(s.total - (s.paid ?? 0))}
              </div>
            )}
            <div style={{ fontSize: 13, color: '#5b6b66' }}>
              {new Date(s.createdAt).toLocaleString(locale, { timeZone: 'Asia/Dhaka', dateStyle: 'medium', timeStyle: 'short' })}
            </div>
            {s.status === 'active' ? (
              <button onClick={() => cancel(s)} style={{ border: '1px solid #cbd8d3', background: '#fff', color: '#a4431d', borderRadius: 8, padding: '8px 16px', marginTop: 6 }}>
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
