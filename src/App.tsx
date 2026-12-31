import { useState } from 'react'
import Products from './pages/Products'
import Sales from './pages/Sales'
import Backup from './pages/Backup'

type Lang = 'bn' | 'en'

const cards: [string, string, number, boolean, string][] = [
  ['আজকের বিক্রি', "Today's Sales", 8450, true, '#13241f'],
  ['আজকের লাভ', "Today's Profit", 1550, true, '#0b6b45'],
  ['আজকের খরচ', "Today's Expense", 350, true, '#a4431d'],
  ['মোট বাকি', 'Total Due', 12300, true, '#13241f'],
  ['মাসিক বিক্রি', 'Monthly Sales', 186500, true, '#13241f'],
  ['মোট পণ্য', 'Total Products', 148, false, '#13241f'],
]

type Row = [string, string, number, string, string]

const lowStock: Row[] = [
  ['বডি লোশন', 'Body Lotion', 4, 'বোতল', 'bottle'],
  ['শেভিং ফোম', 'Shaving Foam', 6, 'পিস', 'pcs'],
  ['খেলনা গাড়ি', 'Toy Car', 2, 'পিস', 'pcs'],
]

const topSold: Row[] = [
  ['বলপেন', 'Ball Pen', 320, 'পিস', 'pcs'],
  ['খাতা', 'Notebook', 185, 'পিস', 'pcs'],
  ['হেয়ার ক্লিপ', 'Hair Clip', 140, 'সেট', 'set'],
]

const menu = [
  ['হোম', 'Home'],
  ['বিক্রি', 'Sales'],
  ['পণ্য', 'Products'],
  ['বাকি', 'Due'],
  ['আরও', 'More'],
]

function readLang(): Lang {
  try {
    return localStorage.getItem('lang') === 'en' ? 'en' : 'bn'
  } catch {
    return 'bn'
  }
}

export default function App() {
  const [lang, setLang] = useState<Lang>(readLang)
  const [page, setPage] = useState(0)
  const t = (bn: string, en: string) => (lang === 'bn' ? bn : en)
  const num = (n: number) =>
    new Intl.NumberFormat(lang === 'bn' ? 'bn-BD' : 'en-IN').format(n)

  const changeLang = () => {
    const next: Lang = lang === 'bn' ? 'en' : 'bn'
    setLang(next)
    try {
      localStorage.setItem('lang', next)
    } catch {}
  }

  const soon = () =>
    alert(t('এই অংশটি পরের ধাপে তৈরি হবে', 'Coming in a later step'))

  const list = (title: string, rows: Row[]) => (
    <section style={{ background: '#fff', borderRadius: 12, padding: 16, marginTop: 12 }}>
      <h2 style={{ fontSize: 18, margin: '0 0 8px' }}>{title}</h2>
      {rows.map(([bn, en, qty, unitBn, unitEn]) => (
        <div key={en} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0' }}>
          <span>{t(bn, en)}</span>
          <b>{num(qty)} {t(unitBn, unitEn)}</b>
        </div>
      ))}
    </section>
  )

  const home = (
    <>
      <button onClick={() => setPage(1)} style={{ width: '100%', background: '#0b5e48', color: '#fff', border: 0, borderRadius: 12, padding: 16, fontSize: 18, fontWeight: 700 }}>
        {t('+ নতুন বিক্রি', '+ New Sale')}
      </button>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10, marginTop: 12 }}>
        {cards.map(([bn, en, value, money, color]) => (
          <div key={en} style={{ background: '#fff', borderRadius: 12, padding: 14 }}>
            <div style={{ fontSize: 14, color: '#5b6b66' }}>{t(bn, en)}</div>
            <div style={{ fontSize: 22, fontWeight: 700, color }}>{money ? '৳' : ''}{num(value)}</div>
          </div>
        ))}
      </div>

      {list(t('স্টক কমে গেছে', 'Low Stock'), lowStock)}
      {list(t('সর্বাধিক বিক্রিত', 'Top Selling'), topSold)}
    </>
  )

  return (
    <div style={{ background: '#f1f5f3', color: '#13241f', minHeight: '100vh', fontFamily: 'sans-serif', paddingBottom: 72 }}>
      <header style={{ background: '#0c3b32', color: '#fff', padding: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <div style={{ fontSize: 22, fontWeight: 700 }}>My Shop Manager</div>
          <div style={{ fontSize: 13 }}>{page === 0 ? t('নমুনা ডেটা (আসল হিসাব নয়)', 'Sample data (not real)') : t('পরীক্ষামূলক', 'Testing')}</div>
        </div>
        <button onClick={changeLang} style={{ background: '#fff', color: '#0c3b32', border: 0, borderRadius: 8, padding: '10px 14px', fontWeight: 700 }}>
          {t('English', 'বাংলা')}
        </button>
      </header>

      <main style={{ maxWidth: 900, margin: '0 auto', padding: 12 }}>
        {page === 1 ? <Sales lang={lang} /> : page === 2 ? <Products lang={lang} /> : page === 4 ? <Backup lang={lang} /> : home}
      </main>

      <nav style={{ position: 'fixed', bottom: 0, left: 0, right: 0, background: '#fff', borderTop: '1px solid #dde5e2', display: 'flex' }}>
        {menu.map(([bn, en], i) => (
          <button key={en} onClick={i !== 3 ? () => setPage(i) : soon} style={{ flex: 1, background: 'none', border: 0, padding: '16px 0', fontSize: 15, color: page === i ? '#0b5e48' : '#13241f', fontWeight: page === i ? 700 : 400 }}>
            {t(bn, en)}
          </button>
        ))}
      </nav>
    </div>
  )
}
