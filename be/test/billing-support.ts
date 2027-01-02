import type { DataSource } from 'typeorm'
import { addMonths, lastDay, today } from '../src/dates'
import type { signedIn } from './support'

export type Agent = Awaited<ReturnType<typeof signedIn>>

// The bills of this month and the two before, whatever the day of the test run is.
const now = today().slice(0, 7)
export const [m3, m2, m1] = [-2, -1, 0].map((count) => addMonths(now, count)) as [string, string, string]
export const PRICES = { electricity: 3500, water: 15_000, trash: 30_000, internet: 50_000 }

/** The same prices for everything that these bills hold. */
export async function setPrices(agent: Agent, db: DataSource): Promise<void> {
  await agent
    .put('/api/prices')
    .send({ month: m2, ...PRICES })
    .expect(204)
  // Prices cannot be set for the past, so the older ones are put there directly.
  await db.query('UPDATE price_lists SET starts_on = $1', [`${addMonths(m3, -1)}-01`])
}

let next = 100
/** A tenant who has lived there for long, and whose first bill here is the one of `first`. */
export async function letRoom(agent: Agent, first: string, change = {}) {
  const code = String(++next)
  const room = { code, rent: 2_500_000, electricity: 1000, water: 50 }
  const roomId: string = (await agent.post('/api/rooms').send(room).expect(201)).body.id
  const lease = {
    roomId,
    name: 'Nguyễn Văn Thử',
    phone: '0900000111',
    address: 'em',
    occupants: 2,
    startedOn: '2025-03-01',
    endsOn: '2030-02-28',
    rent: 2_500_000,
    deposit: 0,
    readOn: lastDay(addMonths(first, -2)),
    electricity: 1000,
    water: 50,
    ...change,
  }
  const leaseId: string = (await agent.post('/api/leases').send(lease).expect(201)).body.id
  return { code, roomId, leaseId }
}

export const numbers = (electricity: number | null, water: number | null, change = {}) => ({
  electricity,
  water,
  electricityReplaced: false,
  waterReplaced: false,
  electricityUsed: null,
  waterUsed: null,
  revision: 0,
  ...change,
})

export const row = async (agent: Agent, month: string, leaseId: string) =>
  (await agent.get(`/api/billing/${month}`).expect(200)).body.rows.find(
    (one: { leaseId: string }) => one.leaseId === leaseId,
  )

/** Reads the meters and makes the bill, and gives its ID. 1086 and 57 after 1000 and 50 cost 2.986.000đ. */
export async function makeBill(
  agent: Agent,
  month: string,
  leaseId: string,
  electricity = 1086,
  water = 57,
): Promise<string> {
  const reading = `/api/billing/${month}/readings/${leaseId}`
  const { body } = await agent.put(reading).send(numbers(electricity, water)).expect(200)
  const bills = [{ leaseId, total: body.bill.total }]
  await agent.post(`/api/billing/${month}/invoices`).send({ bills }).expect(201)
  return (await row(agent, month, leaseId)).invoice.id
}

/** Takes the numbers of `values` and agrees to whatever comes out. */
export async function moveOut(agent: Agent, leaseId: string, values: object) {
  const path = `/api/move-outs/${leaseId}`
  const { body } = await agent.post(`${path}/preview`).send(values).expect(200)
  await agent
    .post(path)
    .send({ ...values, balance: body.balance })
    .expect(204)
  return body
}

export const invoice = async (agent: Agent, id: string) =>
  (await agent.get(`/api/invoices/${id}`).expect(200)).body
