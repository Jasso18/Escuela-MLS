import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '../supabaseClient';
import { UserPlus } from 'lucide-react';

const Signup = () => {
  const [nombre, setNombre] = useState('');
  const [apellido, setApellido] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rol, setRol] = useState('');
  const [rolesList, setRolesList] = useState([]);
  
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchRoles = async () => {
      const { data, error } = await supabase.from('roles').select('*');
      if (!error && data) {
        setRolesList(data);
        const est = data.find(r => r.nombre === 'Estudiante');
        if (est) setRol(est.id_rol);
      }
    };
    fetchRoles();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      // 1. Crear usuario en Supabase Auth
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email,
        password,
      });

      if (authError) throw authError;

      const userId = authData.user.id;

      // 2. Insertar en nuestra tabla 'usuarios'
      const { error: dbError } = await supabase.from('usuarios').insert([
        {
          id_usuario: userId,
          nombre,
          apellido,
          email,
          password_hash: 'managed_by_supabase_auth'
        }
      ]);

      if (dbError) throw dbError;

      // 3. Asignar rol
      const { error: roleError } = await supabase.from('usuario_roles').insert([
        {
          id_usuario: userId,
          id_rol: rol
        }
      ]);

      if (roleError) throw roleError;

      // 4. Crear Perfil (Avatar automático)
      await supabase.from('perfiles').insert([
        {
          id_usuario: userId,
          avatar_url: `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(nombre + apellido)}`
        }
      ]);

      navigate('/dashboard');
    } catch (err) {
      setError(err.message || 'Error al registrarte. Intenta de nuevo.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-container">
      <div className="auth-card">
        <h1 className="auth-title">Crear Cuenta</h1>
        <p className="auth-subtitle">Únete a la plataforma Escuela LMS</p>
        
        {error && <div className="error-msg">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
            <div className="form-group">
              <label className="form-label">Nombre</label>
              <input 
                type="text" 
                className="form-input" 
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">Apellido</label>
              <input 
                type="text" 
                className="form-input" 
                value={apellido}
                onChange={(e) => setApellido(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Correo Electrónico</label>
            <input 
              type="email" 
              className="form-input" 
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required 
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
            />
          </div>

          <div className="form-group">
            <label className="form-label">Quiero ser un:</label>
            <select 
              className="form-select"
              value={rol}
              onChange={(e) => setRol(e.target.value)}
              required
            >
              {rolesList.filter(r => r.nombre !== 'Admin').map(r => (
                <option key={r.id_rol} value={r.id_rol}>{r.nombre}</option>
              ))}
            </select>
          </div>

          <button type="submit" className="btn-primary" disabled={loading || !rol}>
            <UserPlus size={20} />
            {loading ? 'Procesando...' : 'Registrarse'}
          </button>
        </form>

        <div style={{ textAlign: 'center', margin: '1.5rem 0' }}>
           <span style={{color: 'var(--text-muted)'}}>O si eres alumno nuevo:</span>
        </div>

        <button 
           type="button" 
           className="btn-primary" 
           style={{ backgroundColor: '#EF4444', marginBottom: '1rem', color: 'white' }}
           onClick={() => supabase.auth.signInWithOAuth({ provider: 'google' })}
        >
          Registrarse con Google (Solo Alumnos)
        </button>

        <div className="auth-switch">
          ¿Ya tienes cuenta? <Link to="/login">Inicia sesión</Link>
        </div>
      </div>
    </div>
  );
};

export default Signup;
