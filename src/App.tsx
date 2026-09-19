import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Suspense, lazy, useState } from 'react'
import { getSession } from './lib/session'
import { Join } from './routes/Join'
import { Gallery } from './routes/Gallery'

// Guests arrive on venue wifi and never open these two, so they stay out of
// the first-load bundle.
const Screen = lazy(() => import('./routes/Screen').then((m) => ({ default: m.Screen })))
const Admin = lazy(() => import('./routes/Admin').then((m) => ({ default: m.Admin })))

export function App() {
  const [session, setSession] = useState(getSession)

  return (
    <BrowserRouter>
      <Suspense fallback={null}>
        <Routes>
          <Route path="/screen" element={<Screen onJoined={setSession} />} />
          <Route path="/admin" element={<Admin onJoined={setSession} />} />
          <Route
            path="/join"
            element={session ? <Navigate to="/" replace /> : <Join onJoined={setSession} />}
          />
          <Route
            path="/"
            element={session ? <Gallery session={session} /> : <Join onJoined={setSession} />}
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  )
}
