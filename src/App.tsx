import { useState } from 'react'
import Home from './pages/Home'
import Products from './pages/Products'
import Sales from './pages/Sales'
import Backup from './pages/Backup'

type Lang = 'bn' | 'en'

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

  const changeLang = () => {
    const next: Lang = lang === 'bn' ? 'en' : 'bn'
    setLang(next)
    try {
      localStorage.setItem('lang', next)
    } catch {}
  }

  const soon = () =>
    alert(t('এই অংশটি পরের ধাপে তৈরি হবে', 'Coming in a later step'))

  return (
    <div style={{ background: '#f1f5f3', color: '#13241f', minHeight: '100vh', fontFamily: 'sans-serif', paddingBottom: 72 }}>
      <header style={{ background: '#0c3b32', color: '#fff', padding: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <div style={{ fontSize: 22, fontWeight: 700 }}>My Shop Manager</div>
          <div style={{ fontSize: 13 }}>{t('পরীক্ষামূলক', 'Testing')}</div>
        </div>
        <button onClick={changeLang} style={{ background: '#fff', color: '#0c3b32', border: 0, borderRadius: 8, padding: '10px 14px', fontWeight: 700 }}>
          {t('English', 'বাংলা')}
        </button>
      </header>

      <main style={{ maxWidth: 900, margin: '0 auto', padding: 12 }}>
        {page === 1 ? <Sales lang={lang} /> : page === 2 ? <Products lang={lang} /> : page === 4 ? <Backup lang={lang} /> : <Home lang={lang} onSale={() => setPage(1)} />}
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
