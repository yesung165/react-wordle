import './index.css'

import React from 'react'
import ReactDOM from 'react-dom'
import { BrowserRouter, Route, Routes } from 'react-router-dom'

import App from './App'
import { NotFound } from './components/NotFound'
import { KoreanMode } from './components/korean/KoreanMode'
import { AlertProvider } from './context/AlertContext'
import { applySavedTheme } from './lib/theme'
import reportWebVitals from './reportWebVitals'

applySavedTheme()

ReactDOM.render(
  <React.StrictMode>
    {/* gives the app access to the URL (React Router) */}
    <BrowserRouter>
      <AlertProvider>
        <Routes>
          {/* App runs the English game modes; it reads the URL to pick one */}
          <Route path="/" element={<App />} />
          <Route path="/original" element={<App />} />
          <Route path="/time-attack" element={<App />} />
          <Route path="/challenge" element={<App />} />
          <Route path="/score" element={<App />} />
          <Route path="/length/:length" element={<App />} />
          <Route path="/korean" element={<KoreanMode />} />
          {/* any other URL */}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </AlertProvider>
    </BrowserRouter>
  </React.StrictMode>,
  document.getElementById('root')
)

// If you want to start measuring performance in your app, pass a function
// to log results (for example: reportWebVitals(console.log))
// or send to an analytics endpoint. Learn more: https://bit.ly/CRA-vitals
reportWebVitals()
