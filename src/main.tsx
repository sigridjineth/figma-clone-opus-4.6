import { createRoot } from 'react-dom/client'
import { App } from './ui/components/App.tsx'
import './ui/styles/global.css'

// StrictMode intentionally omitted to avoid double-render issues with CanvasKit
createRoot(document.getElementById('root')!).render(<App />)
