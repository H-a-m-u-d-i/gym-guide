import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import {
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signOut,
  reauthenticateWithPopup,
  reauthenticateWithRedirect,
  type User,
} from 'firebase/auth'
import { getFirebaseAuth, googleProvider, isFirebaseConfigured } from '../lib/firebase'
import { recoverInterruptedAccountSwitch } from '../db/database'

interface AuthContextValue {
  user: User | null
  loading: boolean
  configured: boolean
  authError: string | null
  signInWithGoogle: () => Promise<void>
  signOutUser: () => Promise<void>
  reauthenticate: () => Promise<void>
  clearAuthError: () => void
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState<boolean>(isFirebaseConfigured())
  const [authError, setAuthError] = useState<string | null>(null)
  const configured = isFirebaseConfigured()

  useEffect(() => {
    let unsub: (() => void) | undefined
    let mounted = true

    async function init() {
      // Recover any interrupted two-phase account switch before auth/sync
      await recoverInterruptedAccountSwitch().catch(() => {})

      const auth = getFirebaseAuth()
      if (!auth) {
        if (mounted) setLoading(false)
        return
      }

      getRedirectResult(auth).catch((err) => {
        if (mounted) setAuthError(err instanceof Error ? err.message : 'Google sign-in failed.')
      })

      unsub = onAuthStateChanged(
        auth,
        (nextUser) => {
          if (mounted) {
            setUser(nextUser)
            setLoading(false)
          }
        },
        (err) => {
          if (mounted) {
            setAuthError(err.message)
            setLoading(false)
          }
        }
      )
    }

    init()
    return () => {
      mounted = false
      unsub?.()
    }
  }, [])

  const signInWithGoogle = async () => {
    const auth = getFirebaseAuth()
    if (!auth) {
      setAuthError('Firebase is not configured. Add VITE_FIREBASE_* variables to .env.local.')
      return
    }
    setAuthError(null)
    try {
      await signInWithPopup(auth, googleProvider)
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code
      if (code === 'auth/popup-blocked') {
        await signInWithRedirect(auth, googleProvider)
      } else if (code !== 'auth/popup-closed-by-user') {
        setAuthError(err instanceof Error ? err.message : 'Google sign-in failed.')
      }
    }
  }

  const signOutUser = async () => {
    const auth = getFirebaseAuth()
    if (!auth) return
    setAuthError(null)
    await signOut(auth)
  }

  const reauthenticate = async () => {
    const auth = getFirebaseAuth()
    if (!auth?.currentUser) throw new Error('No signed-in user.')
    try {
      await reauthenticateWithPopup(auth.currentUser, googleProvider)
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code
      if (code === 'auth/popup-blocked') {
        await reauthenticateWithRedirect(auth.currentUser, googleProvider)
      } else {
        throw err
      }
    }
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        configured,
        authError,
        signInWithGoogle,
        signOutUser,
        reauthenticate,
        clearAuthError: () => setAuthError(null),
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider')
  return ctx
}
