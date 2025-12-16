# FGO Analytics

A comprehensive web application for analyzing Fate/Grand Order (FGO) game data, built with React, TypeScript, Node.js, and SQLite.

## 🎮 Features

- **Servant Management**: View and manage your FGO servants in an interactive table
- **Advanced Filtering**: Filter servants by class, level, traits, and more
- **Image Display**: View servant images directly in the table
- **Data Analytics**: Track servant progression and statistics
- **Responsive Design**: Works on desktop and mobile devices

## 🛠️ Technology Stack

- **Frontend**: React 18 + TypeScript + Vite
- **Backend**: Node.js + Express + TypeScript
- **Database**: SQLite3
- **Styling**: Tailwind CSS + Headless UI
- **Build Tool**: Vite
- **Package Manager**: npm

## 📋 Requirements

- Node.js 18+ 
- npm 9+

## 🚀 Getting Started

### 1. Clone the repository
```bash
git clone https://gitlab.com/Reavir/fgo-analytics.git
cd fgo-analytics
```

### Run shell scripts

### 2. Install dependencies
```bash
setup.bat
```

### 3. Run the app
```bash
start.bat
```

### Or manually

### 2. Install dependencies
```bash
# Install backend dependencies
cd backend
npm install

# Install frontend dependencies
cd ../frontend
npm install
```

### 3. Set up the database
```bash
cd ../backend
npm run db:setup
```

### 4. Start the development servers
```bash
# Start backend server (from backend directory)
npm run dev

# Start frontend server (from frontend directory, in new terminal)
npm run dev
```

The application will be available at:

- Frontend: http://localhost:40001
- Backend API: http://localhost:40000

## 📁 Project Structure

```
fgo-analytics/
├── backend/                # Node.js + Express backend
│   ├── public/             # Media files and resources
│   ├── src/
│   │   ├── database/       # Database handling
│   │   ├── controllers/
│   │   ├── routes/
│   │   └── services/
│   ├── database/           # SQLite database files
│
├── frontend/               # React frontend
│   ├── src/
│   │   ├── components/
│   │   ├── context/
│   │   ├── ui/
│   │   └── utils/
│
├── shared/                 # Common types and variables
```

## 🔧 Available Scripts

### Backend
- `npm run dev` - Start development server with hot reload
- `npm run build` - Build for production
- `npm run start` - Start production server
- `npm run db:setup` - Initialize database and create tables
- `npm run db:seed` - Seed database with sample data

### Frontend
- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run preview` - Preview production build
