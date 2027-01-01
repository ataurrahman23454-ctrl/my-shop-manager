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
  type: 'sale' | 'sale_cancel' | 'purchase' | 'purchase_cancel'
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
  payments!: Table
