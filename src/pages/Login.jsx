import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../supabaseClient';
import { LogIn } from 'lucide-react';

const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      await login(email, password);
      navigate('/dashboard');
    } catch (err) {
      setError(err.message || 'Error al iniciar sesión');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-container">
      <div className="auth-card">
        <h1 className="auth-title">Escuela LMS</h1>
        <p className="auth-subtitle">Inicia sesión en tu cuenta</p>
        
        {error && <div className="error-msg">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label">Correo Electrónico</label>
            <input 
              type="email" 
              className="form-input" 
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required 
              placeholder="tu@email.com"
            />
          </div>
          
          <div className="form-group">
            <label className="form-label">Contraseña</label>
            <input 
              type="password" 
              className="form-input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required 
              placeholder="••••••••"
            />
          </div>

          <button type="submit" className="btn-primary" disabled={loading}>
            <LogIn size={20} />
            {loading ? 'Iniciando...' : 'Iniciar Sesión'}
          </button>
        </form>

        <div style={{ textAlign: 'center', margin: '1.5rem 0' }}>
           <span style={{color: 'var(--text-muted)'}}>O ingresa con:</span>
        </div>

        <button 
           type="button" 
           className="btn-primary" 
           style={{ backgroundColor: '#EF4444', marginBottom: '1rem', color: 'white' }}
           onClick={() => supabase.auth.signInWithOAuth({ provider: 'google' })}
        >
          Iniciar Sesión con Google
        </button>

        <div className="auth-switch">
          ¿No tienes una cuenta? <Link to="/signup">Regístrate aquí</Link>
        </div>
      </div>
    </div>
  );
};

export default Login;
