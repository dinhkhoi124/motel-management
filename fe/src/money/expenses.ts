import { queryOptions } from '@tanstack/react-query'
import { api } from '../api'
import { dong } from '../format'

export type Category = 'repair' | 'electricity' | 'water' | 'internet' | 'trash' | 'tax' | 'other'

export const CATEGORY_NAMES: Record<Category, string> = {
  repair: 'Sửa chữa',
  electricity: 'Điện lực',
  water: 'Nước',
  internet: 'Internet',
  trash: 'Rác',
  tax: 'Thuế',
  other: 'Khác',
}

export interface Expense {
  id: string
  category: Category
  amount: number
  kwh: number | null
  spentOn: string
  note: string
}

export const expensesQuery = (month: string) =>
  queryOptions({
    queryKey: ['expenses', month],
    queryFn: () => api<Expense[]>('GET', `/expenses/month/${month}`),
  })

/** The newest bill of the electricity company next to what the tenants were charged in that month. */
export interface Electricity {
  month: string
  amount: number
  kwh: number
  average: number
  price: number | null
  sold: { kwh: number; amount: number }
}

export const electricityQuery = queryOptions({
  queryKey: ['expenses', 'electricity'],
  queryFn: () => api<{ electricity: Electricity | null }>('GET', '/expenses/electricity'),
})

export const isTooHigh = ({ price, average }: Electricity) => price !== null && price > average

export const highPriceText = ({ price, average }: Electricity) =>
  `Đang thu ${dong(price ?? 0)} mỗi kWh, hóa đơn điện lực trung bình ${dong(average)}. Thu cao hơn có thể bị phạt.`
