import React, { useEffect, useState } from 'react';
import Layout from '../components/Layout';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../supabaseClient';
import DirectMessages from '../components/DirectMessages';
import './Dashboard.css';

const Dashboard = () => {
  const { user, dbUser, role } = useAuth();
  const [quote, setQuote] = useState(null);
  const [stats, setStats] = useState({ cursos: 0, tareasPendientes: 0 });

  useEffect(() => {
    // 1. Fetch Motivational Quote (External API)
    fetch('https://api.quotable.io/quotes/random?tags=education|inspirational')
      .then(res => res.json())
      .then(data => {
        if (data && data.length > 0) {
          setQuote(data[0]);
        }
      })
      .catch(err => console.error("Error fetching quote:", err));

    // 2. Fetch User Stats
    const fetchStats = async () => {
      // Basic stats query depending on role
      if (role === 'Estudiante') {
        const { count: cursosIns } = await supabase
          .from('inscripciones')
          .select('*', { count: 'exact', head: true })
          .eq('id_usuario', user.id);
        
        setStats(prev => ({ ...prev, cursos: cursosIns || 0 }));
      } else if (role === 'Docente') {
        const { count: cursosCrea } = await supabase
          .from('cursos')
          .select('*', { count: 'exact', head: true })
          .eq('id_docente', user.id);
        
        setStats(prev => ({ ...prev, cursos: cursosCrea || 0 }));
      } else if (role === 'administrador') {
         // Get id of rol 'Estudiante' and 'Docente'
         const { data: roles } = await supabase.from('roles').select('id_rol, nombre');
         
         if (roles) {
            const docenteId = roles.find(r => r.nombre === 'Docente')?.id_rol;
            const estId = roles.find(r => r.nombre === 'Estudiante')?.id_rol;

            if (docenteId) {
               const { count: cDoc } = await supabase.from('usuario_roles').select('*', { count: 'exact', head: true }).eq('id_rol', docenteId);
               setStats(prev => ({ ...prev, docentes: cDoc || 0 }));
            }
            if (estId) {
               const { count: cEst } = await supabase.from('usuario_roles').select('*', { count: 'exact', head: true }).eq('id_rol', estId);
               setStats(prev => ({ ...prev, estudiantes: cEst || 0 }));
            }
         }
      }
    };

    if (user?.id) {
      fetchStats();
    }
  }, [user, role]);

  return (
    <Layout>
      <div className="dashboard-header">
        <h1>¡Bienvenido/a, {dbUser?.nombre}!</h1>
        <p className="subtitle">Aquí tienes el resumen de tu actividad académica.</p>
      </div>

      {quote && (
        <div className="quote-card glass-panel">
          <p className="quote-content">"{quote.content}"</p>
          <p className="quote-author">- {quote.author}</p>
        </div>
      )}

      {role === 'administrador' ? (
        <div className="stats-grid">
          <div className="stat-card">
            <h3>Profesores Registrados</h3>
            <div className="stat-value">{stats.docentes || 0}</div>
          </div>
          <div className="stat-card">
            <h3>Alumnos Registrados</h3>
            <div className="stat-value">{stats.estudiantes || 0}</div>
          </div>
        </div>
      ) : (
        <>
          <div className="stats-grid">
            <div className="stat-card">
              <h3>Cursos {role === 'Estudiante' ? 'Inscritos' : 'Creados'}</h3>
              <div className="stat-value">{stats.cursos || 0}</div>
            </div>
            <div className="stat-card">
              <h3>Tareas Pendientes</h3>
              <div className="stat-value">{stats.tareasPendientes || 0}</div>
              <p className="stat-desc">A entregar próximamente</p>
            </div>
          </div>
          
          <div className="dashboard-widgets">
             <div className="widget glass-panel">
                <h3>Progreso Reciente</h3>
                <div className="empty-state">No hay actividad reciente para mostrar.</div>
             </div>
          </div>
        </>
      )}

      {/* Private Messaging Component for all roles */}
      <DirectMessages />

    </Layout>
  );
};

export default Dashboard;
