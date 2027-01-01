import { useState } from 'react'
import Purchases from './Purchases'
import Expenses from './Expenses'
import Backup from './Backup'

export default function More({ lang }: { lang: 'bn' | 'en' }) {
  const [tab, setTab] = useState<'purchase' | 'expense' | 'backup'>('purchase')

  const style = (active: boolean) => ({
    flex: 1,
    padding: 12,
    fontSize: 16,
    fontWeight: 700,
    borderRadius: 10,
    border: '1px solid #0b5e48',
    background: active ? '#0b5e48' : '#fff',
    color: active ? '#fff' : '#0b5e48',
  })

  return (
    <div>
      <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
        <button style={style(tab === 'purchase')} onClick={() => setTab('purchase')}>
          {lang === 'bn' ? 'ক্রয়' : 'Purchase'}
        </button>
        <button style={style(tab === 'expense')} onClick={() => setTab('expense')}>
          {lang === 'bn' ? 'খরচ' : 'Expense'}
        </button>
        <button style={style(tab === 'backup')} onClick={() => setTab('backup')}>
          {lang === 'bn' ? 'ব্যাকআপ' : 'Backup'}
        </button>
      </div>
      {tab === 'purchase' ? <Purchases lang={lang} /> : tab === 'expense' ? <Expenses lang={lang} /> : <Backup lang={lang} />}
    </div>
  )
}
