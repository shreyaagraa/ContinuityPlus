import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { ActivityLogProvider } from './contexts/ActivityLogContext'
import { ThemeProvider } from './contexts/ThemeContext'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ThemeProvider>
      <ActivityLogProvider>
        <App />
      </ActivityLogProvider>
    </ThemeProvider>
  </StrictMode>,
)
