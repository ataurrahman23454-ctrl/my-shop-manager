import { useEffect, useState, type FormEvent } from 'react'
import { db, newBase, getDeviceId, type Product, type Unit, type Purchase, type PurchaseItem } from '../db/database'

function toNumber(text: string, places: number): number | null {
  const clean = text
    .replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d)))
    .replace(/[,\s]/g, '')
  const pattern = places ? new RegExp('^\\d+(\\.\\d{1,' + places + '})?$') : /^\d+$/
  return pattern.test(clean) ? Number(clean) : null
}

export default function Purchases({ lang }: { lang: 'bn' | 'en' }) {
  const [products, setProducts] = useState<Product[]>([])
  const [units, setUnits] = useState<Unit[]>([])
  const [purchases, setPurchases] = useState<Purchase[]>([])
  const [items, setItems] = useState<PurchaseItem[]>([])
  const [productId, setProductId] = useState('')
  const [qty, setQty] = useState('')
  const [price, setPrice] = useState('')
  const [perUnit, setPerUnit] = useState(false)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')

  const t = (bn: string, en: string) => (lang === 'bn' ? bn : en)
  const locale = lang === 'bn' ? 'bn-BD' : 'en-IN'
  const num = (n: number) => new Intl.NumberFormat(locale, { maximumFractionDigits: 3 }).format(n)
  const money = (paisa: number) => '৳' + num(paisa / 100)

  const load = async () => {
    const [p, u, list, i] = await Promise.all([
      db.products.toArray(),
      db.units.toArray(),
      db.purchases.orderBy('createdAt').reverse().toArray(),
      db.purchaseItems.toArray(),
    ])
    setProducts(p.filter((x) => x.active && !x.deletedAt))
    setUnits(u)
    setPurchases(list)
    setItems(i)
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
    const taka = toNumber(price, 2)
    if (!amount || !taka) {
      setMessage(t('পরিমাণ ও টাকা ঠিকভাবে লিখুন', 'Check quantity and price'))
      return
    }
    const q = Math.round(amount * 1000)
    const total = perUnit ? Math.round((taka * 100 * q) / 1000) : Math.round(taka * 100)
    if (!confirm(product.name + '\n' + num(amount) + ' ' + t(unit.nameBn, unit.nameEn) + '\n' + t('মোট ', 'Total ') + money(total) + '\n\n' + t('Save করবেন?', 'Save?'))) return

    setSaving(true)
    try {
      await db.transaction('rw', [db.products, db.purchases, db.purchaseItems, db.stockMovements], async () => {
        const fresh = await db.products.get(product.id)
        if (!fresh) throw new Error('Product not found')
        const stock = fresh.stock + q
        const buyPrice = Math.round((fresh.stock * fresh.buyPrice + total * 1000) / stock)
        const purchase: Purchase = { ...newBase(), total, status: 'active', cancelledAt: null }
        await db.purchases.add(purchase)
        await db.purchaseItems.add({
          ...newBase(),
          purchaseId: purchase.id,
          productId: fresh.id,
          productName: fresh.name,
          unitBn: unit.nameBn,
          unitEn: unit.nameEn,
          qty: q,
          total,
        })
        await db.stockMovements.add({ ...newBase(), productId: fresh.id, type: 'purchase', qty: q, refId: purchase.id })
        await db.products.update(fresh.id, { stock, buyPrice, updatedAt: new Date().toISOString(), deviceId: getDeviceId() })
      })
      setProductId('')
      setQty('')
      setPrice('')
      await load()
      setMessage(t('ক্রয় Save হয়েছে ✅', 'Purchase saved ✅'))
    } catch (err) {
      setMessage(String(err))
    } finally {
      setSaving(false)
    }
  }

  const cancel = async (purchase: Purchase) => {
    if (!confirm(t('এই ক্রয় বাতিল করবেন? স্টক কমে যাবে।', 'Cancel this purchase? Stock will decrease.'))) return
    try {
      await db.transaction('rw', [db.products, db.purchases, db.purchaseItems, db.stockMovements], async () => {
        const current = await db.purchases.get(purchase.id)
        if (!current || current.status !== 'active') return
        const now = new Date().toISOString()
        const list = await db.purchaseItems.where('purchaseId').equals(purchase.id).toArray()
        for (const item of list) {
          const p = await db.products.get(item.productId)
          if (!p || p.stock < item.qty) {
            throw new Error(t('এই মাল আগেই বিক্রি হয়ে গেছে, বাতিল করা যাবে না', 'Stock already sold, cannot cancel'))
          }
          const stock = p.stock - item.qty
          const average = stock > 0 ? Math.round((p.stock * p.buyPrice - item.total * 1000) / stock) : 0
          const buyPrice = average > 0 ? average : p.buyPrice
          await db.products.update(p.id, { stock, buyPrice, updatedAt: now, deviceId: getDeviceId() })
          await db.stockMovements.add({ ...newBase(), productId: p.id, type: 'purchase_cancel', qty: -item.qty, refId: purchase.id })
        }
        await db.purchases.update(purchase.id, { status: 'cancelled', cancelledAt: now, updatedAt: now, deviceId: getDeviceId() })
      })
      await load()
      setMessage(t('ক্রয় বাতিল হয়েছে', 'Purchase cancelled'))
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
            {t('স্টক', 'Stock')} {num(product.stock / 1000)} {t(unit.nameBn, unit.nameEn)} · {t('কেনা', 'Buy')} {money(product.buyPrice)}
          </p>
        )}
        <input style={input} inputMode="decimal" placeholder={t('কতটি কিনলেন', 'Quantity bought')} value={qty} onChange={(e) => setQty(e.target.value)} />
        <input style={input} inputMode="decimal" placeholder={perUnit ? t('প্রতি এককের কেনা দাম ৳', 'Cost per unit ৳') : t('মোট কত টাকায় কিনলেন ৳', 'Total cost ৳')} value={price} onChange={(e) => setPrice(e.target.value)} />
        <label style={{ display: 'block', marginBottom: 12 }}>
          <input type="checkbox" checked={perUnit} onChange={(e) => setPerUnit(e.target.checked)} /> {t('প্রতি এককের দাম লিখব', 'Enter price per unit')}
        </label>
        {message && <p style={{ fontWeight: 700 }}>{message}</p>}
        <button type="submit" style={button} disabled={saving}>{t('ক্রয় Save', 'Save purchase')}</button>
      </form>

      <section style={card}>
        <h2 style={{ fontSize: 18, margin: 0 }}>{t('ক্রয়ের তালিকা', 'Purchase history')}</h2>
        {purchases.length === 0 && <p>{t('এখনো কোনো ক্রয় নেই', 'No purchases yet')}</p>}
        {purchases.slice(0, 50).map((x) => (
          <div key={x.id} style={{ padding: '10px 0', borderBottom: '1px solid #eef2f0', opacity: x.status === 'active' ? 1 : 0.5 }}>
            {items.filter((i) => i.purchaseId === x.id).map((i) => (
              <div key={i.id}><b>{i.productName}</b> × {num(i.qty / 1000)} {t(i.unitBn, i.unitEn)}</div>
            ))}
            <div style={{ fontSize: 14 }}>{money(x.total)}</div>
            <div style={{ fontSize: 13, color: '#5b6b66' }}>
              {new Date(x.createdAt).toLocaleString(locale, { timeZone: 'Asia/Dhaka', dateStyle: 'medium', timeStyle: 'short' })}
            </div>
            {x.status === 'active' ? (
              <button onClick={() => cancel(x)} style={{ border: '1px solid #cbd8d3', background: '#fff', color: '#a4431d', borderRadius: 8, padding: '8px 16px', marginTop: 6 }}>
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
