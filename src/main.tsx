import './tauri-bridge'
import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import { MotionConfig } from 'framer-motion'
import { motionEase, motionTiming } from './motion'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <MotionConfig reducedMotion="user" transition={{ type: 'tween', duration: motionTiming.enter, ease: motionEase }}>
      <App />
    </MotionConfig>
  </React.StrictMode>
)
