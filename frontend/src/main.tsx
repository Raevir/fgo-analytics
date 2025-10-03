import './index.css'
import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import Header from './components/Header';
import ServantTable from './components/servants/Servants';
import Traits from './components/traits/Traits';
import { LocaleProvider } from './context/LocaleContext';
import { ToastProvider } from './components/ToastProvider'


ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <LocaleProvider>
      <ToastProvider>
        <Router>
          <div className="min-h-screen bg-gradient-to-br from-gray-800 to-gray-900">
            <Header />
            <main className="container mx-auto px-4 py-8">
              <Routes>
                <Route path="/" element={<ServantTable />} />
                <Route path="/traits" element={<Traits />} />
              </Routes>
            </main>
          </div>
        </Router>
      </ToastProvider>
    </LocaleProvider>
  </React.StrictMode>
)
