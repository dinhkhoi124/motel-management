import { MutationCache, QueryCache, QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { ApiError } from './api'
import { CheckPage } from './billing/CheckPage'
import { InvoicePage } from './billing/InvoicePage'
import { ReadingsPage } from './billing/ReadingsPage'
import { ImportPage } from './import/ImportPage'
import { AccountPage } from './money/AccountPage'
import { CollectPage } from './money/CollectPage'
import { MessagePage } from './money/MessagePage'
import { MoneyPage } from './money/MoneyPage'
import { SendPage } from './money/SendPage'
import { TransactionPage } from './money/TransactionPage'
import { OverviewPage } from './overview/OverviewPage'
import { SettingsPage } from './pages/SettingsPage'
import { StatusPage } from './pages/StatusPage'
import { UsersPage } from './pages/UsersPage'
import { PricesPage } from './prices/PricesPage'
import { ResidencePage } from './residence/ResidencePage'
import { LeasePage } from './rooms/LeasePage'
import { MoveOutPage } from './rooms/MoveOutPage'
import { RoomPage } from './rooms/RoomPage'
import { RoomsPage } from './rooms/RoomsPage'
import { Shell } from './Shell'
import { FirstPassword, SignIn } from './session/SignIn'
import { endSession, meQuery } from './session/session'
import { TasksPage } from './tasks/TasksPage'
import { LoadFailed, Loading, NotFound, SupportOnly } from './ui/Page'

function createQueries(): QueryClient {
  const onError = (error: Error) => {
    // The session ended somewhere else. The sign-in form takes the place of the page.
    if (error instanceof ApiError && error.status === 401) endSession(queries, true)
  }
  const queries: QueryClient = new QueryClient({
    queryCache: new QueryCache({ onError }),
    mutationCache: new MutationCache({ onError }),
    defaultOptions: {
      queries: {
        staleTime: 30 * 1000,
        retry: (count, error) =>
          count < 2 && error instanceof ApiError && (error.status === 0 || error.status >= 500),
      },
    },
  })
  return queries
}

export function App() {
  const [queries] = useState(createQueries)
  return (
    <QueryClientProvider client={queries}>
      <BrowserRouter>
        <Routes>
          <Route path="/he-thong" element={<StatusPage />} />
          <Route path="*" element={<SignedIn />} />
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  )
}

function SignedIn() {
  const { data: me, error, refetch } = useQuery(meQuery)
  if (error && !me) return <LoadFailed error={error} onRetry={refetch} />
  if (me === undefined) return <Loading />
  if (me === null) return <SignIn />
  if (me.mustChangePassword) return <FirstPassword />
  return (
    <Routes>
      <Route element={<Shell me={me} />}>
        <Route index element={<Navigate to="/tong-quan" replace />} />
        <Route path="tong-quan" element={<OverviewPage />} />
        <Route path="cai-dat/tam-tru" element={<ResidencePage />} />
        <Route path="thu-chi" element={<MoneyPage />} />
        <Route path="viec" element={<TasksPage />} />
        <Route path="chot-so/:month" element={<ReadingsPage />} />
        <Route path="chot-so/:month/kiem-tra" element={<CheckPage />} />
        <Route path="thu-tien" element={<CollectPage />} />
        <Route path="gui-hoa-don" element={<SendPage />} />
        <Route path="khoan-tien/:id" element={<TransactionPage />} />
        <Route path="hoa-don/:id" element={<InvoicePage />} />
        <Route path="phong" element={<RoomsPage />} />
        <Route path="phong/:id" element={<RoomPage />} />
        <Route path="phong/:id/cho-thue" element={<LeasePage />} />
        <Route path="phong/:id/tra-phong" element={<MoveOutPage />} />
        <Route path="phong/:id/hop-dong" element={<LeasePage edit />} />
        <Route path="cai-dat" element={<SettingsPage me={me} />} />
        <Route path="phong/nhap-file" element={<ImportPage />} />
        <Route path="cai-dat/gia" element={<PricesPage />} />
        <Route path="cai-dat/tai-khoan" element={<AccountPage canChange={me.role === 'support'} />} />
        <Route path="cai-dat/tin-nhan" element={<MessagePage />} />
        <Route path="cai-dat/nguoi-dung" element={me.role === 'support' ? <UsersPage /> : <SupportOnly />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}
