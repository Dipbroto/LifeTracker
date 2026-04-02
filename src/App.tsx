import { BrowserRouter, Routes, Route, Link, useLocation, Navigate } from 'react-router-dom';
import { LayoutDashboard, Smile, Moon, Dumbbell, DollarSign, Film, Target, Menu, X, Activity, LogOut, BookOpen, Phone, Pill, User } from 'lucide-react';
import { useState, useEffect } from 'react';

// Pages
import Dashboard from './pages/Dashboard';
import AdminDashboard from './pages/AdminDashboard';
import Moods from './pages/Moods';
import Sleep from './pages/Sleep';
import Workouts from './pages/Workouts';
import Finance from './pages/Finance';
import Movies from './pages/Movies';
import Goals from './pages/Goals';
import Classes from './pages/Classes';
import EmergencyContacts from './pages/EmergencyContacts';
import Medicines from './pages/Medicines';
import Login from './pages/Login';
import Signup from './pages/Signup';
import Profile from './pages/Profile';


function Sidebar({ user, onLogout }: { user: any, onLogout: () => void }) {
  const location = useLocation();
  const [isOpen, setIsOpen] = useState(false);

  const links = [
    { name: 'Dashboard', path: '/', icon: LayoutDashboard },
    ...(user?.role === 'admin' ? [{ name: 'Admin', path: '/admin', icon: Target }] : []),
    { name: 'Moods', path: '/moods', icon: Smile },
    { name: 'Sleep', path: '/sleep', icon: Moon },
    { name: 'Workouts', path: '/workouts', icon: Dumbbell },
    { name: 'Finance', path: '/finance', icon: DollarSign },
    { name: 'Movies', path: '/movies', icon: Film },
    { name: 'Goals', path: '/goals', icon: Target },
    { name: 'Classes', path: '/classes', icon: BookOpen },
    { name: 'Medicines', path: '/medicines', icon: Pill },
    { name: 'Contacts', path: '/contacts', icon: Phone },
  ];

  return (
    <>
      {/* Mobile menu button */}
      <button 
        onClick={() => setIsOpen(!isOpen)}
        className="lg:hidden fixed top-4 left-4 z-50 p-2 bg-white rounded-md shadow-md"
      >
        {isOpen ? <X size={24} /> : <Menu size={24} />}
      </button>

      {/* Sidebar */}
      <div className={`
        fixed inset-y-0 left-0 z-40 w-64 bg-zinc-900 text-zinc-300 transition-transform duration-300 ease-in-out flex flex-col
        ${isOpen ? 'translate-x-0' : '-translate-x-full'} lg:translate-x-0
      `}>
        <div className="flex items-center justify-center h-16 bg-zinc-950 text-white font-bold text-xl tracking-wider shrink-0">
          <Activity className="mr-2 text-emerald-500" />
          LifeTracker
        </div>
        <nav className="py-4 flex-1 overflow-y-auto">
          {links.map((link) => {
            const Icon = link.icon;
            const isActive = location.pathname === link.path;
            return (
              <Link
                key={link.name}
                to={link.path}
                onClick={() => setIsOpen(false)}
                className={`flex items-center px-6 py-3 mt-2 transition-colors ${
                  isActive 
                    ? 'bg-zinc-800 text-emerald-400 border-r-4 border-emerald-500' 
                    : 'hover:bg-zinc-800 hover:text-white'
                }`}
              >
                <Icon size={20} className="mr-3" />
                {link.name}
              </Link>
            );
          })}
        </nav>
        <div className="w-full p-4 border-t border-zinc-800 shrink-0 space-y-2">
          <Link
            to="/profile"
            onClick={() => setIsOpen(false)}
            className="flex items-center w-full px-4 py-3 text-zinc-300 hover:text-white hover:bg-zinc-800 rounded-lg transition-colors group"
          >
            <div className="w-8 h-8 rounded-full bg-emerald-500 flex items-center justify-center text-white font-bold mr-3 shrink-0">
              {user?.username?.charAt(0).toUpperCase() || <User size={16} />}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate">{user?.username}</p>
              <p className="text-xs text-zinc-500 truncate group-hover:text-zinc-400">{user?.email}</p>
            </div>
          </Link>
          <button
            onClick={onLogout}
            className="flex items-center w-full px-4 py-2 text-zinc-400 hover:text-white hover:bg-zinc-800 rounded-lg transition-colors"
          >
            <LogOut size={20} className="mr-3" />
            Sign Out
          </button>
        </div>
      </div>
    </>
  );
}

export default function App() {
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (token) {
      fetch('/api/user', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      })
        .then(res => {
          if (!res.ok) throw new Error('Invalid token');
          return res.json();
        })
        .then(data => {
          setUser(data);
          setLoading(false);
        })
        .catch(err => {
          console.error(err);
          localStorage.removeItem('token');
          setUser(null);
          setLoading(false);
        });
    } else {
      setLoading(false);
    }
  }, []);

  const handleLogin = (token: string, userData: any) => {
    localStorage.setItem('token', token);
    setUser(userData);
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    setUser(null);
  };

  if (loading) {
    return <div className="flex items-center justify-center h-screen bg-zinc-50 text-zinc-500">Loading...</div>;
  }

  return (
    <BrowserRouter>
      {!user ? (
        <Routes>
          <Route path="/login" element={<Login onLogin={handleLogin} />} />
          <Route path="/signup" element={<Signup onLogin={handleLogin} />} />
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      ) : (
        <div className="flex h-screen bg-zinc-50 font-sans text-zinc-900">
            <Sidebar user={user} onLogout={handleLogout} />
          <div className="flex-1 flex flex-col overflow-hidden lg:ml-64">
            <header className="flex items-center justify-between px-6 py-4 bg-white border-b border-zinc-200 lg:hidden">
              <div className="w-8"></div> {/* Spacer for mobile menu button */}
              <h1 className="text-xl font-bold text-zinc-800">LifeTracker</h1>
            </header>
            <main className="flex-1 overflow-x-hidden overflow-y-auto bg-zinc-50 p-6">
              <Routes>
                <Route path="/" element={<Dashboard user={user} />} />
                  {user?.role === 'admin' && <Route path="/admin" element={<AdminDashboard user={user} />} />}
                <Route path="/moods" element={<Moods user={user} />} />
                <Route path="/sleep" element={<Sleep user={user} />} />
                <Route path="/workouts" element={<Workouts user={user} />} />
                <Route path="/finance" element={<Finance user={user} />} />
                <Route path="/movies" element={<Movies user={user} />} />
                <Route path="/goals" element={<Goals user={user} />} />
                <Route path="/classes" element={<Classes user={user} />} />
                <Route path="/medicines" element={<Medicines user={user} />} />
                <Route path="/contacts" element={<EmergencyContacts user={user} />} />
                <Route path="/profile" element={<Profile user={user} onUpdateUser={setUser} />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </main>
          </div>
        </div>
      )}
    </BrowserRouter>
  );
}
