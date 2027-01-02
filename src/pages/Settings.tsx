import { useEffect, useState, type FormEvent } from 'react'
import { db, newBase, getDeviceId, type Category, type Unit, type Product } from '../db/database'

export default function Settings({ lang }: { lang: 'bn' | 'en' }) {
  const [categories, setCategories] = useState<Category[]>([])
  const [units, setUnits] = useState<Unit[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [category, setCategory] = useState('')
  const [unit, setUnit] = useState('')
  const [decimal, setDecimal] = useState(false)
  const [message, setMessage] = useState('')

  const t = (bn: string, en: string) => (lang === 'bn' ? bn : en)

  const load = async () => {
    const [c, u, p] = await Promise.all([db.categories.toArray(), db.units.toArray(), db.products.toArray()])
    setCategories(c.filter((x) => x.active && !x.deletedAt))
    setUnits(u.filter((x) => x.active && !x.deletedAt))
    setProducts(p.filter((x) => x.active && !x.deletedAt))
  }

  useEffect(() => {
    load().catch((e) => setMessage(String(e)))
  }, [])

  const exists = (list: { nameBn: string; nameEn: string }[], name: string) =>
    list.some((x) => x.nameBn.toLowerCase() === name.toLowerCase() || x.nameEn.toLowerCase() === name.toLowerCase())

  const addCategory = async (e: FormEvent) => {
    e.preventDefault()
    const name = category.trim()
    if (!name || exists(categories, name)) {
      setMessage(t('নতুন একটি নাম লিখুন', 'Enter a new name'))
      return
    }
    try {
      await db.categories.add({ ...newBase(), nameBn: name, nameEn: name, active: true })
      setCategory('')
      await load()
      setMessage(t('ক্যাটাগরি যোগ হয়েছে ✅', 'Category added ✅'))
    } catch (err) {
      setMessage(String(err))
    }
  }

  const addUnit = async (e: FormEvent) => {
    e.preventDefault()
    const name = unit.trim()
    if (!name || exists(units, name)) {
      setMessage(t('নতুন একটি নাম লিখুন', 'Enter a new name'))
      return
    }
    try {
      await db.units.add({ ...newBase(), nameBn: name, nameEn: name, decimal, active: true })
      setUnit('')
      setDecimal(false)
      await load()
      setMessage(t('একক যোগ হয়েছে ✅', 'Unit added ✅'))
    } catch (err) {
      setMessage(String(err))
    }
  }

  // কোনো পণ্যে ব্যবহার হলে বাদ দেওয়া যাবে না
  const remove = async (kind: 'category' | 'unit', id: string, name: string) => {
    if (products.some((p) => (kind === 'category' ? p.categoryId : p.unitId) === id)) {
      setMessage(t('পণ্যে ব্যবহার হচ্ছে, বাদ দেওয়া যাবে না', 'In use by a product'))
      return
    }
    if (!confirm(name + ' — ' + t('বাদ দেবেন?', 'Remove?'))) return
    const change = { active: false, updatedAt: new Date().toISOString(), deviceId: getDeviceId() }
    try {
      if (kind === 'category') await db.categories.update(id, change)
      else await db.units.update(id, change)
      await load()
      setMessage(t('বাদ দেওয়া হয়েছে', 'Removed'))
    } catch (err) {
      setMessage(String(err))
    }
  }

  const card = { background: '#fff', borderRadius: 12, padding: 16, marginBottom: 12 }
  const input = { width: '100%', boxSizing: 'border-box' as const, padding: 12, fontSize: 16, border: '1px solid #cbd8d3', borderRadius: 8, marginBottom: 10, background: '#fff', color: '#13241f' }
  const button = { width: '100%', background: '#0b5e48', color: '#fff', border: 0, borderRadius: 12, padding: 14, fontSize: 17, fontWeight: 700 }
  const line = { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 0', borderBottom: '1px solid #eef2f0' }
  const small = { border: '1px solid #cbd8d3', background: '#fff', color: '#a4431d', borderRadius: 8, padding: '6px 12px' }

  // শুরু থেকে থাকা ক্যাটাগরি ও একক বাদ দেওয়ার বাটন থাকে না
  const row = (kind: 'category' | 'unit', x: Category | Unit) => (
    <div key={x.id} style={line}>
      <span>{t(x.nameBn, x.nameEn)}</span>
      {!x.id.startsWith('cat-') && !x.id.startsWith('unit-') && (
        <button style={small} onClick={() => remove(kind, x.id, x.nameBn)}>{t('বাদ দিন', 'Remove')}</button>
      )}
    </div>
  )

  return (
    <div>
      {message && <p style={{ fontWeight: 700 }}>{message}</p>}
      <form style={card} onSubmit={addCategory}>
        <h2 style={{ fontSize: 18, marginTop: 0 }}>{t('ক্যাটাগরি', 'Categories')}</h2>
        <input style={input} placeholder={t('নতুন ক্যাটাগরির নাম', 'New category name')} value={category} onChange={(e) => setCategory(e.target.value)} />
        <button type="submit" style={button}>{t('ক্যাটাগরি যোগ করুন', 'Add category')}</button>
        {categories.map((c) => row('category', c))}
      </form>

      <form style={card} onSubmit={addUnit}>
        <h2 style={{ fontSize: 18, marginTop: 0 }}>{t('একক', 'Units')}</h2>
        <input style={input} placeholder={t('নতুন এককের নাম (যেমন ডজন)', 'New unit name')} value={unit} onChange={(e) => setUnit(e.target.value)} />
        <label style={{ display: 'block', marginBottom: 12 }}>
          <input type="checkbox" checked={decimal} onChange={(e) => setDecimal(e.target.checked)} /> {t('ভাঙা পরিমাণ চলবে (যেমন ১.৫)', 'Allow decimals (e.g. 1.5)')}
        </label>
        <button type="submit" style={button}>{t('একক যোগ করুন', 'Add unit')}</button>
        {units.map((u) => row('unit', u))}
      </form>
    </div>
  )
}
