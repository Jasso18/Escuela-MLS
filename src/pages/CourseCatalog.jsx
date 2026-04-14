import React, { useEffect, useState } from 'react';
import Layout from '../components/Layout';
import { supabase } from '../supabaseClient';
import { useAuth } from '../context/AuthContext';
import { Plus, Search, BookOpen } from 'lucide-react';
import { Link } from 'react-router-dom';
import './CourseCatalog.css';

const CourseCatalog = () => {
  const { user, role } = useAuth();
  const [courses, setCourses] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  // Modal State for Creation
  const [showModal, setShowModal] = useState(false);
  const [newCourse, setNewCourse] = useState({ titulo: '', descripcion: '', categoria: '' });
  const [categorias, setCategorias] = useState([]);

  const [misInscripciones, setMisInscripciones] = useState([]);

  useEffect(() => {
    fetchCourses();
    if (role === 'Docente' || role === 'Admin') {
      fetchCategorias();
    }
    if (role === 'Estudiante') {
       fetchInscripciones();
    }
  }, [role]);

  const fetchInscripciones = async () => {
    const { data } = await supabase.from('inscripciones').select('id_curso, estado, motivo_baja').eq('id_usuario', user.id);
    if (data) {
       setMisInscripciones(data);
    }
  };

  const fetchCourses = async () => {
    setLoading(true);
    let query = supabase.from('cursos').select('*, categorias(nombre), usuarios(nombre, apellido)');
    const { data } = await query;
    if (data) setCourses(data);
    setLoading(false);
  };

  const fetchCategorias = async () => {
    const { data } = await supabase.from('categorias').select('*');
    if (data) {
      setCategorias(data);
      if (data.length > 0) setNewCourse(prev => ({...prev, categoria: data[0].id_categoria}));
    }
  };

  const handleCreateCourse = async (e) => {
    e.preventDefault();
    const { data, error } = await supabase.from('cursos').insert([{
      titulo: newCourse.titulo,
      descripcion: newCourse.descripcion,
      id_categoria: newCourse.categoria,
      id_docente: user.id,
      estado: 'activo'
    }]).select();

    if (!error && data) {
      setCourses([...courses, { 
        ...data[0], 
        categorias: categorias.find(c => c.id_categoria === newCourse.categoria),
        usuarios: { nombre: 'Tú', apellido: '' }
      }]);
      setShowModal(false);
      setNewCourse({titulo:'', descripcion:'', categoria: categorias[0]?.id_categoria});
    }
  };

  const handleEnroll = async (courseId) => {
    const { error } = await supabase.from('inscripciones').insert([{
      id_curso: courseId,
      id_usuario: user.id
    }]);
    if (!error) {
      alert("¡Te has inscrito con éxito!");
      setMisInscripciones([...misInscripciones, { id_curso: courseId, estado: 'activa', motivo_baja: null }]);
    } else {
      if (error.code === '23505') alert("Ya estás inscrito en este curso.");
      else alert("Error al inscribirse");
    }
  };

  const filteredCourses = courses.filter(c => 
    c.titulo.toLowerCase().includes(search.toLowerCase()) || 
    (c.descripcion || '').toLowerCase().includes(search.toLowerCase())
  );

  return (
    <Layout>
      <div className="catalog-header">
        <div>
          <h1>Catálogo de Cursos</h1>
          <p className="subtitle">Explora y descubre nuevos conocimientos.</p>
        </div>
        {(role === 'Docente' || role === 'administrador') && (
          <button className="btn-primary" onClick={() => setShowModal(true)}>
            <Plus size={20} /> Crear Curso
          </button>
        )}
      </div>

      <div className="search-bar">
        <Search className="search-icon" size={20} />
        <input 
          type="text" 
          placeholder="Buscar cursos por título o descripción..." 
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="search-input"
        />
      </div>

      {loading ? (
         <div className="loading-state">Cargando cursos...</div>
      ) : (
        <div className="courses-grid">
          {filteredCourses.length > 0 ? filteredCourses.map(curso => {
            const inscripcion = misInscripciones.find(i => i.id_curso === curso.id_curso);
            const isEnrolled = !!inscripcion;
            const esBaja = inscripcion && inscripcion.estado === 'baja';

            return (
            <div key={curso.id_curso} className="course-card">
              <div className="course-image-placeholder">
                <BookOpen size={48} color="var(--primary)" opacity={0.5}/>
              </div>
              <div className="course-content">
                <div className="course-category">{curso.categorias?.nombre || 'General'}</div>
                <h3 className="course-title">{curso.titulo}</h3>
                <p className="course-desc">{curso.descripcion}</p>
                
                {esBaja && (
                   <div style={{marginTop: '1rem', padding: '0.5rem', background: '#ffebee', color: '#c62828', borderRadius: '4px', fontSize: '0.85rem'}}>
                     <strong>Fuiste dado de baja. Motivo:</strong> {inscripcion.motivo_baja || 'Sin especificar'}
                   </div>
                )}

                <div className="course-footer">
                  <span className="docente-name">Por {curso.usuarios?.nombre} {curso.usuarios?.apellido}</span>
                  {role === 'Estudiante' ? (
                    esBaja ? (
                       <button className="btn-secondary" style={{opacity: 0.5}} disabled>Bloqueado</button>
                    ) : isEnrolled ? (
                       <Link to={`/cursos/${curso.id_curso}`} className="btn-enroll" style={{background:'var(--secondary)'}}>Entrar al curso</Link>
                    ) : (
                       <button className="btn-enroll" onClick={() => handleEnroll(curso.id_curso)}>Inscribirme</button>
                    )
                  ) : (
                    <Link to={`/cursos/${curso.id_curso}`} className="btn-enroll">Administrar</Link>
                  )}
                </div>
              </div>
            </div>
          )}) : (
            <div className="empty-state">No se encontraron cursos activos.</div>
          )}
        </div>
      )}

      {/* Modal Creación de Curso */}
      {showModal && (
        <div className="modal-overlay">
          <div className="modal-content">
            <h2>Crear Nuevo Curso</h2>
            <form onSubmit={handleCreateCourse}>
              <div className="form-group">
                <label className="form-label">Título</label>
                <input required type="text" className="form-input" value={newCourse.titulo} onChange={e => setNewCourse({...newCourse, titulo: e.target.value})} />
              </div>
              <div className="form-group">
                <label className="form-label">Descripción</label>
                <textarea rows={3} className="form-input" value={newCourse.descripcion} onChange={e => setNewCourse({...newCourse, descripcion: e.target.value})}></textarea>
              </div>
              <div className="form-group">
                <label className="form-label">Categoría</label>
                <select className="form-select" value={newCourse.categoria} onChange={e => setNewCourse({...newCourse, categoria: e.target.value})}>
                  {categorias.map(c => <option key={c.id_categoria} value={c.id_categoria}>{c.nombre}</option>)}
                </select>
              </div>
              <div className="modal-actions">
                <button type="button" className="btn-cancel" onClick={() => setShowModal(false)}>Cancelar</button>
                <button type="submit" className="btn-primary">Guardar</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Layout>
  );
};

export default CourseCatalog;
