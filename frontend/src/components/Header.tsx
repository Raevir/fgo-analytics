import React from 'react';
import { GlobeAltIcon } from '@heroicons/react/24/outline';
import { useLocale } from '../context/LocaleContext';

const Header: React.FC = () => {
  const { locale, toggleLocale } = useLocale();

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

          {/* Language Switch */}
          <div className="flex items-center space-x-6">
            <button
              onClick={toggleLocale}
              className="flex items-center space-x-2 text-gray-300 transition-colors duration-200"
            >
              <GlobeAltIcon className="w-5 h-5" />
              <span>{locale === 'en' ? 'English' : '日本語'}</span>
            </button>
          </div>

          {/* <nav className="hidden md:flex items-center space-x-6">
            <a href="#" className="text-gray-300 hover:text-gold transition-colors duration-200">
              Servants
            </a>
            <a href="#" className="text-gray-300 hover:text-gold transition-colors duration-200">
              Analytics
            </a>
            <a href="#" className="text-gray-300 hover:text-gold transition-colors duration-200">
              Settings
            </a>
          </nav> */}
        </div>
      </div>
    </header>
  );
};

export default Header;
