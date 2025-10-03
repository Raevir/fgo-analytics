import React from 'react';
import { GlobeAltIcon } from '@heroicons/react/24/outline';
import { Link, useLocation } from 'react-router-dom';
import { useLocale } from '../context/LocaleContext';

const Header: React.FC = () => {
  const { locale, toggleLocale } = useLocale();
  const location = useLocation();

  return (
    <header className="bg-gray-800 border-b border-gray-700 shadow-lg">
      <div className="container mx-auto px-4 py-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <div className="w-12 h-12 rounded-full flex items-center justify-center">
              <span className="text-gray-900 text-xl font-bold">⚔️</span>
            </div>
            <div>
              <h1 className="text-3xl font-bold text-shadow">
                Analytics
              </h1>
              <p className="text-gray-400 text-sm">
                Data Analysis
              </p>
            </div>
          </div>

          {/* Navigation */}
          <nav className="hidden md:flex items-center space-x-6">
            <Link
              to="/"
              className={`transition-colors duration-200 ${location.pathname === '/'
                ? 'text-gold font-semibold'
                : 'text-gray-300 hover:text-gold'
                }`}
            >
              Servants
            </Link>
            <Link
              to="/traits"
              className={`transition-colors duration-200 ${location.pathname === '/traits'
                ? 'text-gold font-semibold'
                : 'text-gray-300 hover:text-gold'
                }`}
            >
              Traits
            </Link>
          </nav>

          {/* Language Switch */}
          <div className="flex items-center space-x-6">
            <button
              onClick={toggleLocale}
              className="flex items-center space-x-2 text-gray-300 hover:text-gold transition-colors duration-200"
            >
              <GlobeAltIcon className="w-5 h-5" />
              <span>{locale === 'en' ? 'English' : '日本語'}</span>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};

export default Header;
