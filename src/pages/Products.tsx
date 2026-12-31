import { useEffect, useState, type FormEvent } from 'react'
import { db, newBase, getDeviceId, type Category, type Unit, type Product } from '../db/database'

const empty = { name: '', categoryId: '', unitId: '', buy: '', sell: '', stock: '', low: '' }

// বাংলা সংখ্যা, কমা ও ফাঁকা জায়গা ঠিক করে নেয়
function toNumber(text: string, places: number): number | null {
  const clean = text
    .replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d)))
    .replace(/[,\s]/g, '')
  const pattern = places ? new RegExp('^\\d+(\\.\\d{1,' + places + '})?$') : /^\d+$/
  return pattern.test(clean) ? Number(clean) : null
}

export default function Products({ lang }: { lang: 'bn' | 'en' }) {
  const [categories, setCategories] = useState<Category[]>([])
  const [units, setUnits] = useState<Unit[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [form, setForm] = useState(empty)
  const [editId, setEditId] = useState('')
  const [open, setOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')

  const t = (bn: string, en: string) => (lang === 'bn' ? bn : en)
  const num = (n: number) =>
    new Intl.NumberFormat(lang === 'bn' ? 'bn-BD' : 'en-IN', { maximumFractionDigits: 3 }).format(n)

  const load = async () => {
    const [c, u, p] = await Promise.all([
      db.categories.toArray(),
      db.units.toArray(),
      db.products.toArray(),
    ])
    setCategories(c.filter((x) => x.active && !x.deletedAt))
    setUnits(u.filter((x) => x.active && !x.deletedAt))
    setProducts(p.filter((x) => x.active && !x.deletedAt))
  }

  useEffect(() => {
    load().catch((e) => setMessage(String(e)))
  }, [])

  const set = (key: keyof typeof empty, value: string) => setForm({ ...form, [key]: value })

  const close = () => {
    setForm(empty)
    setEditId('')
    setOpen(false)
    setMessage('')
  }

  const startEdit = (p: Product) => {
    setForm({
      name: p.name,
      categoryId: p.categoryId,
      unitId: p.unitId,
      buy: String(p.buyPrice / 100),
      sell: p.sellPrice ? String(p.sellPrice / 100) : '',
      stock: String(p.stock / 1000),
      low: String(p.lowStock / 1000),
    })
    setEditId(p.id)
    setOpen(true)
    setMessage('')
    window.scrollTo(0, 0)
  }

  const remove = async (p: Product) => {
    if (!confirm(p.name + ' — ' + t('তালিকা থেকে বাদ দেবেন?', 'Remove from list?'))) return
    try {
      await db.products.update(p.id, {
        active: false,
        updatedAt: new Date().toISOString(),
        deviceId: getDeviceId(),
      })
      close()
      await load()
    } catch (err) {
      setMessage(String(err))
    }
  }

  const save = async (e: FormEvent) => {
    e.preventDefault()
    if (saving) return
    setMessage('')

    const name = form.name.trim()
    const unit = units.find((u) => u.id === form.unitId)
    if (!name || !form.categoryId || !unit) {
      setMessage(t('নাম, ক্যাটাগরি ও একক দিন', 'Enter name, category and unit'))
      return
    }

    const places = unit.decimal ? 3 : 0
    const buy = toNumber(form.buy, 2)
    const sell = toNumber(form.sell.trim() || '0', 2)
    const stock = toNumber(form.stock, places)
    const low = toNumber(form.low.trim() || '0', places)
    if (buy === null || sell === null || stock === null || low === null) {
      setMessage(t('দাম ও পরিমাণ ঠিকভাবে লিখুন', 'Check the prices and quantities'))
      return
    }
    if (products.some((p) => p.id !== editId && p.name.toLowerCase() === name.toLowerCase())) {
      setMessage(t('এই নামের পণ্য আগে থেকেই আছে', 'A product with this name already exists'))
      return
    }
    if (sell > 0 && sell < buy && !confirm(t('বিক্রির দাম কেনা দামের চেয়ে কম। তবুও Save করবেন?', 'Selling price is below buying price. Save anyway?'))) {
      return
    }

    const data = {
      name,
      categoryId: form.categoryId,
      unitId: unit.id,
      buyPrice: Math.round(buy * 100),
      sellPrice: Math.round(sell * 100),
      stock: Math.round(stock * 1000),
      lowStock: Math.round(low * 1000),
    }

    setSaving(true)
    try {
      if (editId) {
        await db.products.update(editId, {
          ...data,
          updatedAt: new Date().toISOString(),
          deviceId: getDeviceId(),
        })
      } else {
        await db.products.add({ ...newBase(), ...data, active: true })
      }
      navigator.storage?.persist?.()
      close()
      await load()
      setMessage(t('পণ্য Save হয়েছে ✅', 'Product saved ✅'))
    } catch (err) {
      setMessage(String(err))
    } finally {
      setSaving(false)
    }
  }

  const card = { background: '#fff', borderRadius: 12, padding: 16, marginTop: 12 }
  const input = { width: '100%', boxSizing: 'border-box' as const, padding: 12, fontSize: 16, border: '1px solid #cbd8d3', borderRadius: 8, marginTop: 4, marginBottom: 10, background: '#fff', color: '#13241f' }
  const button = { width: '100%', background: '#0b5e48', color: '#fff', border: 0, borderRadius: 12, padding: 14, fontSize: 17, fontWeight: 700 }
  const small = { border: '1px solid #cbd8d3', background: '#fff', borderRadius: 8, padding: '8px 16px', fontSize: 15, marginTop: 8, marginRight: 8 }

  const field = (key: 'name' | 'buy' | 'sell' | 'stock' | 'low', label: string) => (
    <label>
      {label}
      <input
        style={input}
        value={form[key]}
        inputMode={key === 'name' ? 'text' : 'decimal'}
        onChange={(e) => set(key, e.target.value)}
      />
    </label>
  )

  return (
    <div>
      <button style={button} onClick={() => (open ? close() : (setOpen(true), setMessage('')))}>
        {open ? t('বন্ধ করুন', 'Close') : t('+ নতুন পণ্য', '+ New Product')}
      </button>

      {!open && message && <p style={{ fontWeight: 700 }}>{message}</p>}

      {open && (
        <form style={card} onSubmit={save}>
          {field('name', t('পণ্যের নাম', 'Product name'))}

          <label>
            {t('ক্যাটাগরি', 'Category')}
            <select style={input} value={form.categoryId} onChange={(e) => set('categoryId', e.target.value)}>
              <option value="">{t('বাছাই করুন', 'Select')}</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{t(c.nameBn, c.nameEn)}</option>
              ))}
            </select>
          </label>

          <label>
            {t('একক', 'Unit')}
            <select style={input} value={form.unitId} onChange={(e) => set('unitId', e.target.value)}>
              <option value="">{t('বাছাই করুন', 'Select')}</option>
              {units.map((u) => (
                <option key={u.id} value={u.id}>{t(u.nameBn, u.nameEn)}</option>
              ))}
            </select>
          </label>

          {field('buy', t('কেনা দাম (প্রতি একক ৳)', 'Buying price (per unit ৳)'))}
          {field('sell', t('বিক্রির দাম (ঐচ্ছিক)', 'Selling price (optional)'))}
          {field('stock', t('এখন স্টকে কত আছে', 'Current stock'))}
          {field('low', t('কতটিতে নামলে সতর্ক করবে (ঐচ্ছিক)', 'Low stock alert at (optional)'))}

          {message && <p style={{ color: '#a4431d', fontWeight: 700 }}>{message}</p>}

          <button type="submit" style={button} disabled={saving}>
            {editId ? t('পরিবর্তন Save', 'Save changes') : 'Save'}
          </button>
        </form>
      )}

      <section style={card}>
        <h2 style={{ fontSize: 18, margin: 0 }}>
          {t('পণ্যের তালিকা', 'Product list')} ({num(products.length)})
        </h2>
        {products.length === 0 && <p>{t('এখনো কোনো পণ্য নেই', 'No products yet')}</p>}
        {products.map((p) => {
          const unit = units.find((u) => u.id === p.unitId)
          return (
            <div key={p.id} style={{ padding: '10px 0', borderBottom: '1px solid #eef2f0' }}>
              <b>{p.name}</b>
              <div style={{ fontSize: 14, color: '#5b6b66' }}>
                {t('কেনা', 'Buy')} ৳{num(p.buyPrice / 100)} · {t('বিক্রি', 'Sell')} {p.sellPrice ? '৳' + num(p.sellPrice / 100) : '—'} · {t('স্টক', 'Stock')} {num(p.stock / 1000)} {unit ? t(unit.nameBn, unit.nameEn) : ''}
              </div>
              <button style={small} onClick={() => startEdit(p)}>{t('বদলান', 'Edit')}</button>
              <button style={{ ...small, color: '#a4431d' }} onClick={() => remove(p)}>{t('বাদ দিন', 'Remove')}</button>
            </div>
          )
        })}
      </section>
    </div>
  )
}
