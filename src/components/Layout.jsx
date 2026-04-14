import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { LayoutDashboard, BookOpen, LogOut, Moon, Sun, User as UserIcon } from 'lucide-react';
import { supabase } from '../supabaseClient';
import './Layout.css';

const Layout = ({ children }) => {
  const { user, dbUser, role, logout } = useAuth();
  const location = useLocation();
  const [theme, setTheme] = useState(localStorage.getItem('theme') || 'light');
  const [avatar, setAvatar] = useState(null);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('theme', theme);
  }, [theme]);

  // Fetch avatar on mount
  useEffect(() => {
    if (user?.id) {
       supabase.from('perfiles').select('avatar_url').eq('id_usuario', user.id).single()
       .then(({data}) => {
         if (data?.avatar_url) setAvatar(data.avatar_url);
       });
    }
  }, [user]);

  const toggleTheme = () => {
    setTheme(prev => prev === 'light' ? 'dark' : 'light');
  };

  const navLinks = [
    { name: 'Dashboard', path: '/dashboard', icon: <LayoutDashboard size={20} /> },
    { name: 'Catálogo de Cursos', path: '/cursos', icon: <BookOpen size={20} /> },
  ];

  return (
    <div className="layout-container">
      {/* Sidebar */}
      <aside className="sidebar">
        <div className="sidebar-header">
          <h2>Escuela LMS</h2>
          <span className="role-badge">{role}</span>
        </div>

        <nav className="sidebar-nav">
          {navLinks.map(link => (
            <Link 
              key={link.path} 
              to={link.path} 
              className={`nav-link ${location.pathname.startsWith(link.path) && link.path !== '/' ? 'active' : ''}`}
            >
              {link.icon}
              <span>{link.name}</span>
            </Link>
          ))}
        </nav>

        <div className="sidebar-footer">
          <button className="theme-toggle" onClick={toggleTheme}>
            {theme === 'light' ? <Moon size={20} /> : <Sun size={20} />}
            <span>Tema {theme === 'light' ? 'Oscuro' : 'Claro'}</span>
          </button>
          
          <div className="user-info">
            {avatar ? (
              <img src={avatar} alt="Avatar" className="user-avatar" />
            ) : (
              <div className="user-avatar-placeholder"><UserIcon size={20}/></div>
            )}
            <div className="user-details">
              <span className="user-name">{dbUser?.nombre} {dbUser?.apellido}</span>
              <span className="user-email">{user?.email}</span>
            </div>
          </div>
          
          <button className="logout-btn" onClick={logout}>
            <LogOut size={20} />
            <span>Cerrar Sesión</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="main-content">
        <div className="content-inner">
          {children}
        </div>
      </main>
    </div>
  );
};

export default Layout;
