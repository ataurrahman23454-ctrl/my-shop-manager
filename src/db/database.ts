import Dexie, { type Table } from 'dexie'

export type Base = {
  id: string
  createdAt: string
  updatedAt: string
  deletedAt: string | null
  deviceId: string
}

export type Category = Base & { nameBn: string; nameEn: string; active: boolean }
export type Unit = Base & { nameBn: string; nameEn: string; decimal: boolean; active: boolean }
export type Product = Base & {
  name: string
  categoryId: string
  unitId: string
  buyPrice: number // paisa
  sellPrice: number // paisa
  stock: number // quantity x 1000
  lowStock: number // quantity x 1000
  active: boolean
}
export type Sale = Base & {
  total: number // paisa
  profit: number // paisa
  paymentType: 'cash' | 'due'
  customerId?: string
  paid?: number // paisa, বাকি বিক্রির সময় যত টাকা দিল
  status: 'active' | 'cancelled'
  cancelledAt: string | null
}
export type SaleItem = Base & {
  saleId: string
  productId: string
  productName: string
  unitBn: string
  unitEn: string
  qty: number // quantity x 1000
  buyPrice: number // paisa, per unit at sale time
  total: number // paisa
  profit: number // paisa
}
export type Purchase = Base & {
  total: number // paisa
  supplierId?: string // বাকিতে কেনা হলে
  paid?: number // paisa, কেনার সময় যত টাকা দিলেন
  status: 'active' | 'cancelled'
  cancelledAt: string | null
}
export type PurchaseItem = Base & {
  purchaseId: string
  productId: string
  productName: string
  unitBn: string
  unitEn: string
  qty: number // quantity x 1000
  total: number // paisa
}
export type StockMovement = Base & {
  productId: string
  type: 'sale' | 'sale_cancel' | 'purchase' | 'purchase_cancel' | 'adjust' | 'adjust_cancel'
  qty: number // quantity x 1000, minus means stock out
  refId: string
}
export type Customer = Base & {
  name: string
  phone: string
  openingDue: number // paisa, আগের বাকি
  active: boolean
}
export type Payment = Base & {
  customerId: string
  amount: number // paisa
  status: 'active' | 'cancelled'
  cancelledAt: string | null
}

export type Expense = Base & {
  title: string
  amount: number // paisa
  status: 'active' | 'cancelled'
  cancelledAt: string | null
}

export type Adjustment = Base & {
  productId: string
  productName: string
  unitBn: string
  unitEn: string
  reason: 'damaged' | 'lost' | 'count'
  qty: number // quantity x 1000, minus means stock out
  value: number // paisa at buy price
  status: 'active' | 'cancelled'
  cancelledAt: string | null
}

export type Supplier = Base & {
  name: string
  phone: string
  openingDue: number // paisa, আগের দেনা
  active: boolean
}
export type SupplierPayment = Base & {
  supplierId: string
  amount: number // paisa
  status: 'active' | 'cancelled'
  cancelledAt: string | null
}

export function getDeviceId(): string {
  let id = localStorage.getItem('deviceId')
  if (!id) {
    id = crypto.randomUUID()
    localStorage.setItem('deviceId', id)
  }
  return id
}

export function newBase(id: string = crypto.randomUUID()): Base {
  const now = new Date().toISOString()
  return { id, createdAt: now, updatedAt: now, deletedAt: null, deviceId: getDeviceId() }
}

class ShopDB extends Dexie {
  categories!: Table<Category, string>
  units!: Table<Unit, string>
  products!: Table<Product, string>
  sales!: Table<Sale, string>
  saleItems!: Table<SaleItem, string>
  stockMovements!: Table<StockMovement, string>
  purchases!: Table<Purchase, string>
  purchaseItems!: Table<PurchaseItem, string>
  customers!: Table<Customer, string>
  payments!: Table<Payment, string>
  expenses!: Table<Expense, string>
  adjustments!: Table<Adjustment, string>
  suppliers!: Table<Supplier, string>
  supplierPayments!: Table<SupplierPayment, string>

  constructor() {
    super('my-shop-manager')
    this.version(1).stores({
      categories: 'id',
      units: 'id',
      products: 'id, categoryId, name',
    })
    this.version(2).stores({
      sales: 'id, createdAt',
      saleItems: 'id, saleId, productId',
      stockMovements: 'id, productId, refId',
    })
    this.version(3).stores({
      purchases: 'id, createdAt',
      purchaseItems: 'id, purchaseId, productId',
    })
    this.version(4).stores({
      customers: 'id, name',
      payments: 'id, customerId, createdAt',
    })
    this.version(5).stores({
      expenses: 'id, createdAt',
    })
    this.version(6).stores({
      adjustments: 'id, productId, createdAt',
    })
    this.version(7).stores({
      suppliers: 'id, name',
      supplierPayments: 'id, supplierId, createdAt',
    })
  }
}

export const db = new ShopDB()

const categories = [
  ['cosmetics', 'কসমেটিক্স ও স্কিনকেয়ার', 'Cosmetics & Skincare'],
  ['stationery', 'স্কুল ও কলেজ স্টেশনারি', 'School & College Stationery'],
  ['variety', 'চায়না ও দেশি ভ্যারাইটি', 'Chinese & Local Variety Items'],
  ['gifts', 'গিফট ও খেলনা', 'Gift Items & Toys'],
  ['mens', 'পুরুষদের পণ্য', "Men's Products"],
  ['beauty', 'বিউটি ও ফ্যাশন এক্সেসরিজ', 'Beauty & Fashion Accessories'],
]

const units: [string, string, string, boolean][] = [
  ['piece', 'পিস', 'pcs', false],
  ['packet', 'প্যাকেট', 'packet', false],
  ['bottle', 'বোতল', 'bottle', false],
  ['set', 'সেট', 'set', false],
  ['box', 'বক্স', 'box', false],
  ['kg', 'কেজি', 'kg', true],
  ['liter', 'লিটার', 'liter', true],
]

db.on('populate', (tx) => {
  tx.table('categories').bulkAdd(
    categories.map(([key, nameBn, nameEn]) => ({
      ...newBase('cat-' + key),
      nameBn,
      nameEn,
      active: true,
    })),
  )
  tx.table('units').bulkAdd(
    units.map(([key, nameBn, nameEn, decimal]) => ({
      ...newBase('unit-' + key),
      nameBn,
      nameEn,
      decimal,
      active: true,
    })),
  )
})
