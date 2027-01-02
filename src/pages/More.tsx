import { useState } from 'react'
import Purchases from './Purchases'
import Stock from './Stock'
import Expenses from './Expenses'
import Reports from './Reports'
import Backup from './Backup'
import Settings from './Settings'

type Tab = 'purchase' | 'stock' | 'expense' | 'report' | 'backup' | 'settings'

export default function More({ lang }: { lang: 'bn' | 'en' }) {
  const [tab, setTab] = useState<Tab>('purchase')

  const tabs: [Tab, string, string][] = [
    ['purchase', 'ক্রয়', 'Purchase'],
    ['stock', 'স্টক', 'Stock'],
    ['expense', 'খরচ', 'Expense'],
    ['report', 'রিপোর্ট', 'Report'],
    ['backup', 'ব্যাকআপ', 'Backup'],
    ['settings', 'সেটিং', 'Settings'],
  ]

  return (
    <div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 12 }}>
        {tabs.map(([key, bn, en]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            style={{
              flex: '1 0 30%',
              padding: '12px 2px',
              fontSize: 15,
              fontWeight: 700,
              borderRadius: 10,
              border: '1px solid #0b5e48',
              background: tab === key ? '#0b5e48' : '#fff',
              color: tab === key ? '#fff' : '#0b5e48',
            }}
          >
            {lang === 'bn' ? bn : en}
          </button>
        ))}
      </div>
      {tab === 'purchase' && <Purchases lang={lang} />}
      {tab === 'stock' && <Stock lang={lang} />}
      {tab === 'expense' && <Expenses lang={lang} />}
      {tab === 'report' && <Reports lang={lang} />}
      {tab === 'backup' && <Backup lang={lang} />}
      {tab === 'settings' && <Settings lang={lang} />}
    </div>
  )
}
