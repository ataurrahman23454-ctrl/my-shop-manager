import { useEffect, useState } from 'react'
import { db, type Category, type Unit } from '../db/database'

export default function Products({ lang }: { lang: 'bn' | 'en' }) {
  const [categories, setCategories] = useState<Category[]>([])
  const [units, setUnits] = useState<Unit[]>([])
  const [error, setError] = useState('')

  useEffect(() => {
    Promise.all([db.categories.toArray(), db.units.toArray()])
      .then(([c, u]) => {
        setCategories(c.filter((x) => x.active && !x.deletedAt))
        setUnits(u.filter((x) => x.active && !x.deletedAt))
      })
      .catch((e) => setError(String(e)))
  }, [])

  const t = (bn: string, en: string) => (lang === 'bn' ? bn : en)
  const card = { background: '#fff', borderRadius: 12, padding: 16, marginTop: 12 }

  return (
    <div>
      {error && <p style={{ color: '#a4431d' }}>{error}</p>}

      <section style={card}>
        <h2 style={{ fontSize: 18, margin: 0 }}>{t('ক্যাটাগরি', 'Categories')}</h2>
        {categories.map((c) => (
          <div key={c.id} style={{ padding: '10px 0' }}>{t(c.nameBn, c.nameEn)}</div>
        ))}
      </section>

      <section style={card}>
        <h2 style={{ fontSize: 18, margin: '0 0 8px' }}>{t('একক', 'Units')}</h2>
        <div>{units.map((u) => t(u.nameBn, u.nameEn)).join(', ')}</div>
      </section>
    </div>
  )
}
