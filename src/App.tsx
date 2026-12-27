const cards = [
  ['আজকের বিক্রি', '৳৮,৪৫০', '#14231f'],
  ['আজকের লাভ', '৳১,৫৫০', '#0b6b45'],
  ['আজকের খরচ', '৳৩৫০', '#a4431d'],
  ['মোট বাকি', '৳১২,৩০০', '#14231f'],
  ['মাসিক বিক্রি', '৳১,৮৬,৫০০', '#14231f'],
  ['মোট পণ্য', '১৪৮', '#14231f'],
]

const lowStock = [
  ['বডি লোশন', '৪ বোতল'],
  ['শেভিং ফোম', '৬ পিস'],
  ['খেলনা গাড়ি', '২ পিস'],
]

const topSold = [
  ['বলপেন', '৩২০ পিস'],
  ['খাতা', '১৮৫ পিস'],
  ['হেয়ার ক্লিপ', '১৪০ সেট'],
]

const soon = () => alert('এই অংশটি পরের ধাপে তৈরি হবে')

function List({ title, rows }: { title: string; rows: string[][] }) {
  return (
    <section style={{ background: '#fff', borderRadius: 12, padding: 16, marginTop: 12 }}>
      <h2 style={{ margin: '0 0 8px', fontSize: 18 }}>{title}</h2>
      {rows.map(([name, qty]) => (
        <div key={name} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0' }}>
          <span>{name}</span>
          <strong>{qty}</strong>
        </div>
      ))}
    </section>
  )
}

export default function App() {
  return (
    <div style={{ fontFamily: 'sans-serif', minHeight: '100vh', background: '#f3f5f4', color: '#14231f', paddingBottom: 80 }}>
      <header style={{ background: '#0c3b32', color: '#fff', padding: 16 }}>
        <div style={{ fontSize: 21, fontWeight: 700 }}>My Shop Manager</div>
        <div style={{ fontSize: 13 }}>নমুনা ডেটা (আসল হিসাব নয়)</div>
      </header>

      <main style={{ maxWidth: 900, margin: '0 auto', padding: 14 }}>
        <button onClick={soon} style={{ width: '100%', minHeight: 52, fontSize: 18, fontWeight: 700, background: '#0b5d4b', color: '#fff', border: 0, borderRadius: 12 }}>
          + নতুন বিক্রি
        </button>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10, marginTop: 12 }}>
          {cards.map(([label, value, color]) => (
            <div key={label} style={{ background: '#fff', borderRadius: 12, padding: 14 }}>
              <div style={{ fontSize: 14, color: '#51635e' }}>{label}</div>
              <div style={{ fontSize: 23, fontWeight: 700, color }}>{value}</div>
            </div>
          ))}
        </div>

        <List title="স্টক কমে গেছে" rows={lowStock} />
        <List title="সর্বাধিক বিক্রিত" rows={topSold} />
      </main>

      <nav style={{ position: 'fixed', bottom: 0, left: 0, right: 0, display: 'flex', background: '#fff', borderTop: '1px solid #d9e1de' }}>
        {['হোম', 'বিক্রি', 'পণ্য', 'বাকি', 'আরও'].map((item, i) => (
          <button key={item} onClick={i === 0 ? undefined : soon} style={{ flex: 1, padding: '18px 0', fontSize: 15, border: 0, background: 'none', color: i === 0 ? '#0b5d4b' : '#14231f', fontWeight: i === 0 ? 700 : 400 }}>
            {item}
          </button>
        ))}
      </nav>
    </div>
  )
}
