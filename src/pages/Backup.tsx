import { useState, type ChangeEvent } from 'react'
import { db } from '../db/database'

// সব টেবিলের ডেটা একটি ফাইলে নামায়
async function download(prefix: string) {
  const data: Record<string, unknown[]> = {}
  const counts: Record<string, number> = {}
  await db.transaction('r', db.tables, async () => {
    for (const table of db.tables) {
      data[table.name] = await table.toArray()
      counts[table.name] = data[table.name].length
    }
  })
  const content = JSON.stringify({ app: 'my-shop-manager', version: 1, createdAt: new Date().toISOString(), counts, data })
  const url = URL.createObjectURL(new Blob([content], { type: 'application/json' }))
  const stamp = new Date().toLocaleString('sv-SE', { timeZone: 'Asia/Dhaka' }).replace(' ', '-').replace(/:/g, '')
  const a = document.createElement('a')
  a.href = url
  a.download = prefix + '-' + stamp + '.json'
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10000)
}

// ফাইলটি ঠিক আছে কি না যাচাই করে
function check(file: any): boolean {
  if (!file || file.app !== 'my-shop-manager' || file.version !== 1 || !file.data || !file.counts) return false
  if (!['categories', 'units', 'products'].every((name) => name in file.counts)) return false
  return Object.keys(file.counts).every((name) => {
    const rows = file.data[name]
    return (
      db.tables.some((table) => table.name === name) &&
      Array.isArray(rows) &&
      rows.length === file.counts[name] &&
      rows.every((row: any) => row && typeof row.id === 'string')
    )
  })
}

export default function Backup({ lang }: { lang: 'bn' | 'en' }) {
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const t = (bn: string, en: string) => (lang === 'bn' ? bn : en)

  const backup = async () => {
    setBusy(true)
    try {
      await download('shop-backup')
      setMessage(t('Backup ফাইল নামানো হয়েছে। Downloads ফোল্ডারে দেখুন।', 'Backup downloaded. Check your Downloads folder.'))
    } catch (err) {
      setMessage(String(err))
    } finally {
      setBusy(false)
    }
  }

  const restore = async (e: ChangeEvent<HTMLInputElement>) => {
    const input = e.target
    const chosen = input.files?.[0]
    if (!chosen) return
    setBusy(true)
    setMessage('')
    try {
      const file = JSON.parse(await chosen.text())
      if (!check(file)) throw new Error(t('এটি সঠিক Backup ফাইল নয়', 'This is not a valid backup file'))
      const info =
        t('Backup-এর তারিখ: ', 'Backup date: ') + new Date(file.createdAt).toLocaleString('en-GB', { timeZone: 'Asia/Dhaka' }) +
        '\n' + t('পণ্য: ', 'Products: ') + (file.counts.products ?? 0) +
        '\n' + t('বিক্রি: ', 'Sales: ') + (file.counts.sales ?? 0) +
        '\n\n' + t('এখনকার সব ডেটা মুছে এই ফাইলের ডেটা বসবে। রাজি?', 'All current data will be replaced. Continue?')
      if (!confirm(info)) return
      await download('before-restore')
      await db.transaction('rw', db.tables, async () => {
        for (const table of db.tables) {
          await table.clear()
          await table.bulkAdd(file.data[table.name] ?? [])
        }
      })
      alert(t('Restore সফল হয়েছে', 'Restore successful'))
      window.location.reload()
    } catch (err) {
      setMessage(String(err))
    } finally {
      input.value = ''
      setBusy(false)
    }
  }

  const card = { background: '#fff', borderRadius: 12, padding: 16, marginBottom: 12 }
  const button = { width: '100%', background: '#0b5e48', color: '#fff', border: 0, borderRadius: 12, padding: 14, fontSize: 17, fontWeight: 700 }

  return (
    <div>
      {message && <p style={{ fontWeight: 700 }}>{message}</p>}
      <section style={card}>
        <h2 style={{ fontSize: 18, marginTop: 0 }}>Backup</h2>
        <p>{t('সব হিসাব একটি ফাইলে রাখুন, তারপর ফাইলটি Google Drive-এ তুলে রাখুন।', 'Save all data to a file, then keep it in Google Drive.')}</p>
        <button style={button} onClick={backup} disabled={busy}>{t('Backup নামান', 'Download backup')}</button>
      </section>
      <section style={card}>
        <h2 style={{ fontSize: 18, marginTop: 0 }}>Restore</h2>
        <p>{t('আগের Backup ফাইল থেকে হিসাব ফেরত আনুন।', 'Bring data back from a backup file.')}</p>
        <input type="file" accept=".json,application/json" onChange={restore} disabled={busy} />
      </section>
    </div>
  )
}
