import React, { createContext, useContext, useEffect, useState } from 'react';
import { supabase } from '../supabaseClient';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [role, setRole] = useState(null); // 'Admin', 'Docente', 'Estudiante'
  const [dbUser, setDbUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Buscar la sesión activa
    const getSession = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (session) {
        setUser(session.user);
        await fetchUserProfile(session.user.id);
      } else {
        setLoading(false);
      }
    };

    getSession();

    // Escuchar cambios de autenticación (login, logout, token refresh)
    const { data: authListener } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (session) {
        setUser(session.user);
        await fetchUserProfile(session.user.id);
      } else {
        setUser(null);
        setRole(null);
        setDbUser(null);
        setLoading(false);
      }
    });

    return () => {
      authListener.subscription.unsubscribe();
    };
  }, []);

  const fetchUserProfile = async (userId) => {
    try {
      // 1. Obtener usuario de nuestra tabla
      let { data: userData, error: userError } = await supabase
        .from('usuarios')
        .select('*')
        .eq('id_usuario', userId)
        .single();
      
      // Auto-registro para usuarios de Google (alumnos nuevos)
      if (userError && userError.code === 'PGRST116') {
        const { data: { user: currentUser } } = await supabase.auth.getUser();
        
        if (currentUser) {
           const nombre = currentUser.user_metadata?.full_name || currentUser.email.split('@')[0];
           
           // Insertar en 'usuarios'
           await supabase.from('usuarios').insert([{
             id_usuario: userId,
             nombre: nombre,
             apellido: '',
             email: currentUser.email,
             password_hash: 'google_auth'
           }]);
           
           // Obtener ID del rol Estudiante
           const { data: estRole } = await supabase.from('roles').select('id_rol').eq('nombre', 'Estudiante').single();
           
           if (estRole) {
             await supabase.from('usuario_roles').insert([{
               id_usuario: userId,
               id_rol: estRole.id_rol
             }]);
           }

           // Crear Perfil
           await supabase.from('perfiles').insert([{
              id_usuario: userId,
              avatar_url: `https://api.dicebear.com/7.x/avataaars/svg?seed=${nombre}`
           }]);

           userData = { nombre, apellido: '', email: currentUser.email };
        }
      } else if (userError) {
        console.error('Error fetching user:', userError);
      }

      if (userData) {
        setDbUser(userData);
      }

      // 2. Obtener rol
      const { data: userRole, error: roleError } = await supabase
        .from('usuario_roles')
        .select(`
          id_rol,
          roles (
            nombre
          )
        `)
        .eq('id_usuario', userId)
        .single();

      if (roleError && roleError.code !== 'PGRST116') {
         console.error('Error fetching role:', roleError);
      }

      if (userRole && userRole.roles) {
        setRole(userRole.roles.nombre);
      } else {
        setRole('Estudiante'); // Fallback y Google fallbacks
      }

    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const login = async (email, password) => {
    // BYPASS para cuentas DEMO (Evita el Rate Limit de Supabase)
    const demoUsers = [
      { email: 'escamilla@tese.com', password: '123456', role: 'Estudiante', userData: { nombre: 'Escamilla', apellido: '' } },
      { email: 'jair@tese.com', password: '123456', role: 'Estudiante', userData: { nombre: 'Jair', apellido: '' } },
      { email: 'alexis@tese.com', password: '123456', role: 'Estudiante', userData: { nombre: 'Alexis', apellido: '' } },
      { email: 'profe1@tese.com', password: '123456', role: 'Docente', userData: { nombre: 'Profesor', apellido: 'Uno' } },
      { email: 'profe2@tese.com', password: '123456', role: 'Docente', userData: { nombre: 'Profesor', apellido: 'Dos' } },
      { email: 'admin@tese.com', password: '123456', role: 'administrador', userData: { nombre: 'Super', apellido: 'Admin' } }
    ];

    const demoUser = demoUsers.find(u => u.email === email && u.password === password);
    
    if (demoUser) {
      const stableIds = {
        'escamilla@tese.com': '550e8400-e29b-41d4-a716-446655440001',
        'jair@tese.com': '550e8400-e29b-41d4-a716-446655440002',
        'alexis@tese.com': '550e8400-e29b-41d4-a716-446655440003',
        'profe1@tese.com': '550e8400-e29b-41d4-a716-446655440004',
        'profe2@tese.com': '550e8400-e29b-41d4-a716-446655440005',
        'admin@tese.com': '550e8400-e29b-41d4-a716-446655440006'
      };
      const fakeId = stableIds[email];
      
      // Aplicar sesión falsa en FrontEnd
      setUser({ id: fakeId, email: demoUser.email });
      setRole(demoUser.role);
      setDbUser(demoUser.userData);
      
      // Asegurarnos que existan en la tabla pública para que las queries cruzadas no rompan
      const { data: rolDB } = await supabase.from('roles').select('id_rol').eq('nombre', demoUser.role).single();
      
      await supabase.from('usuarios').upsert([{ id_usuario: fakeId, nombre: demoUser.userData.nombre, apellido: demoUser.userData.apellido, email: demoUser.email, password_hash: 'demo_user' }]);
      if (rolDB) await supabase.from('usuario_roles').upsert([{ id_usuario: fakeId, id_rol: rolDB.id_rol }]);
      await supabase.from('perfiles').upsert([{ id_usuario: fakeId, avatar_url: `https://api.dicebear.com/7.x/avataaars/svg?seed=${demoUser.userData.nombre}` }]);

      return { user: { id: fakeId, email: demoUser.email } };
    }

    // Auth normal para el resto
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    return data;
  };

  const logout = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  };

  return (
    <AuthContext.Provider value={{ user, dbUser, role, loading, login, logout }}>
      {!loading && children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
