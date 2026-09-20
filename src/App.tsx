import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Suspense, lazy, useEffect, useState } from 'react'
import { ensureGuestRow } from './lib/guest'
import { getSession, leave } from './lib/session'
import { Join } from './routes/Join'
import { Guest } from './routes/Guest'

// Guests arrive on venue wifi and never open these two, so they stay out of
// the first-load bundle.
const Screen = lazy(() => import('./routes/Screen').then((m) => ({ default: m.Screen })))
const Admin = lazy(() => import('./routes/Admin').then((m) => ({ default: m.Admin })))

export function App() {
  const [session, setSession] = useState(getSession)

  useEffect(() => {
    if (session) void ensureGuestRow(session)
  }, [session])

  function goodbye() {
    leave()
    setSession(null)
  }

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
            element={
              session ? (
                <Guest session={session} onLeave={goodbye} />
              ) : (
                <Join onJoined={setSession} />
              )
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  )
}
