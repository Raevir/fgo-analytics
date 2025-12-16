import React from 'react';
import ReactDOM from 'react-dom/client';
import { Route, BrowserRouter as Router, Routes } from 'react-router-dom';
import Header from './components/Header';
import ServantTable from './components/servants/Servants';
import { ToastProvider } from './components/ToastProvider';
import Traits from './components/traits/Traits';
import { LocaleProvider } from './context/LocaleContext';
import './index.css';


ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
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
