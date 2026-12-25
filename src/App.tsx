import { useState } from 'react'
import { ThemeProvider } from './context/ThemeContext'
import { AuthProvider } from './context/AuthContext'
import { Layout, type NavTab } from './components/Layout'
import { HomePage } from './pages/HomePage'
import { PlansPage } from './pages/PlansPage'
import { ExercisesPage } from './pages/ExercisesPage'
import { ProgressPage } from './pages/ProgressPage'
import { ProfilePage } from './pages/ProfilePage'
import { WorkoutExecutionView } from './components/WorkoutExecutionView'
import { UpdatePrompt } from './components/UpdatePrompt'
import type { ActiveSessionRecord } from './types/exercise'

export function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('home')
  const [activeWorkout, setActiveWorkout] = useState<ActiveSessionRecord | null>(null)

  return (
    <ThemeProvider>
      <AuthProvider>
        <Layout activeTab={activeTab} onTabChange={setActiveTab}>
        {activeWorkout ? (
          <WorkoutExecutionView
            initialSession={activeWorkout}
            onExit={() => setActiveWorkout(null)}
          />
        ) : (
          <>
            {activeTab === 'home' && (
              <HomePage
                onNavigate={setActiveTab}
                onStartOrResumeWorkout={(session) => setActiveWorkout(session)}
              />
            )}
            {activeTab === 'plans' && <PlansPage />}
            {activeTab === 'exercises' && <ExercisesPage />}
            {activeTab === 'progress' && <ProgressPage />}
            {activeTab === 'profile' && <ProfilePage />}
          </>
        )}
        <UpdatePrompt />
        </Layout>
      </AuthProvider>
    </ThemeProvider>
  )
}

export default App
