import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import Layout from '../components/Layout';
import { supabase } from '../supabaseClient';
import { useAuth } from '../context/AuthContext';
import ReactQuill from 'react-quill-new';
import 'react-quill-new/dist/quill.snow.css';
import './CourseDetail.css';

const CourseDetail = () => {
  const { id_curso } = useParams();
  const { user, role } = useAuth();
  const [curso, setCurso] = useState(null);
  const [modulos, setModulos] = useState([]);
  const [activeTab, setActiveTab] = useState('modulos');
  
  // Foros state
  const [foros, setForos] = useState([]);
  const [nuevoForo, setNuevoForo] = useState({titulo: '', contenido: ''});

  // Estudiantes inscritos (para docentes)
  const [estudiantesInfo, setEstudiantesInfo] = useState([]);
  const [todasLasEntregas, setTodasLasEntregas] = useState([]);

  // Estructura de progreso estudiantil
  const [progress, setProgress] = useState(0);
  const [misEntregas, setMisEntregas] = useState([]);

  // CRUD Modales
  const [showTaskModal, setShowTaskModal] = useState(false);
  const [taskForm, setTaskForm] = useState({ id_tarea: null, id_modulo: null, titulo: '', instrucciones: '', tipo_tarea: 'ambos' });

  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [submitForm, setSubmitForm] = useState({ id_tarea: null, tipo_tarea: 'ambos', link: '', file: null, isUploading: false });

  const [showBajaModal, setShowBajaModal] = useState(false);
  const [bajaForm, setBajaForm] = useState({ id_inscripcion: null, motivo_baja: '' });

  useEffect(() => {
    fetchCourseDetails();
  }, [id_curso]);

  const fetchCourseDetails = async () => {
    // 1. Fetch Course
    const { data: cursoData } = await supabase.from('cursos').select('*').eq('id_curso', id_curso).single();
    if (cursoData) setCurso(cursoData);

    // 2. Fetch Modules
    const { data: modulosData } = await supabase.from('modulos').select('*, tareas(*)').eq('id_curso', id_curso).order('orden');
    if (modulosData) {
       // Sort tasks within modules by created dates or id
       modulosData.forEach(m => m.tareas.sort((a,b) => a.titulo.localeCompare(b.titulo)));
       setModulos(modulosData);
    }

    // 3. Fetch Foros
    const { data: forosData } = await supabase.from('foros').select('*, temas_foro(*, mensajes_foro(*, usuarios(nombre, apellido)))').eq('id_curso', id_curso);
    if (forosData) setForos(forosData);

    // 4. Si es docente o admin, cargar inscripciones (Alumnos inscritos) y entregas globales
    if (role === 'Docente' || role === 'administrador') {
       const { data: insc } = await supabase.from('inscripciones').select('*, usuarios(nombre, apellido, email)').eq('id_curso', id_curso);
       if (insc) setEstudiantesInfo(insc);

       if (modulosData && modulosData.length > 0) {
          const tIds = [];
          modulosData.forEach(m => {
            if (m.tareas) m.tareas.forEach(t => tIds.push(t.id_tarea));
          });
          
          if (tIds.length > 0) {
             const { data: entregasData } = await supabase.from('entregas').select('*, tareas(titulo), usuarios(nombre, apellido)').in('id_tarea', tIds).order('fecha_entrega', { ascending: false });
             if (entregasData) setTodasLasEntregas(entregasData);
          }
       }
    }

    // 5. Fetch progreso estudiante
    if (role === 'Estudiante') {
       if (modulosData && modulosData.length > 0) {
          const tIds = [];
          modulosData.forEach(m => {
            if (m.tareas) m.tareas.forEach(t => tIds.push(t.id_tarea));
          });
          
          if (tIds.length > 0) {
             const { data: entregasPropias } = await supabase.from('entregas').select('id_tarea').eq('id_usuario', user.id).in('id_tarea', tIds);
             if (entregasPropias) {
                 const idSet = entregasPropias.map(e => e.id_tarea);
                 setMisEntregas(idSet);
                 const calcProgress = Math.round((idSet.length / tIds.length) * 100);
                 setProgress(calcProgress);
             }
          } else {
             setProgress(0);
          }
       }
    }
  };

  /* ----- CURSOS CRUD ----- */
  const handleEditCurso = async () => {
     const t = prompt("Nuevo título del curso:", curso.titulo);
     if (!t) return;
     const d = prompt("Nueva descripción:", curso.descripcion);
     await supabase.from('cursos').update({ titulo: t, descripcion: d }).eq('id_curso', id_curso);
     fetchCourseDetails();
  }

  /* ----- MÓDULOS CRUD ----- */
  const handleCrearModulo = async () => {
    const titulo = prompt("Título del módulo:");
    if (!titulo) return;
    await supabase.from('modulos').insert([{ id_curso, titulo, orden: modulos.length + 1 }]);
    fetchCourseDetails();
  };

  const handleEditModulo = async (id_modulo, currTitulo) => {
    const titulo = prompt("Nuevo título:", currTitulo);
    if (!titulo) return;
    await supabase.from('modulos').update({ titulo }).eq('id_modulo', id_modulo);
    fetchCourseDetails();
  };

  const handleDeleteModulo = async (id_modulo) => {
    if (!window.confirm("¿Seguro que deseas eliminar este módulo y todas sus tareas?")) return;
    await supabase.from('modulos').delete().eq('id_modulo', id_modulo);
    fetchCourseDetails();
  };

  /* ----- TAREAS CRUD ----- */
  const openCrearTareaModal = (id_modulo) => {
     setTaskForm({ id_tarea: null, id_modulo, titulo: '', instrucciones: '', tipo_tarea: 'ambos' });
     setShowTaskModal(true);
  };

  const openEditarTareaModal = (t) => {
     setTaskForm({ id_tarea: t.id_tarea, id_modulo: t.id_modulo, titulo: t.titulo, instrucciones: t.instrucciones, tipo_tarea: t.tipo_tarea || 'ambos' });
     setShowTaskModal(true);
  };

  const saveTask = async () => {
     if (!taskForm.titulo) return;
     
     if (taskForm.id_tarea) {
        await supabase.from('tareas').update({
           titulo: taskForm.titulo, 
           instrucciones: taskForm.instrucciones,
           tipo_tarea: taskForm.tipo_tarea
        }).eq('id_tarea', taskForm.id_tarea);
     } else {
        await supabase.from('tareas').insert([{ 
           id_modulo: taskForm.id_modulo, 
           titulo: taskForm.titulo, 
           instrucciones: taskForm.instrucciones,
           tipo_tarea: taskForm.tipo_tarea 
        }]);
     }
     setShowTaskModal(false);
     fetchCourseDetails();
  }

  const handleDeleteTarea = async (id_tarea) => {
    if (!window.confirm("¿Seguro que deseas eliminar esta tarea?")) return;
    await supabase.from('tareas').delete().eq('id_tarea', id_tarea);
    fetchCourseDetails();
  };

  /* ----- ENTREGAS ESTUDIANTES ----- */
  const openSubmitModal = (t) => {
     let validTipo = t.tipo_tarea;
     if (!['texto_enlace', 'archivo', 'ambos'].includes(validTipo)) validTipo = 'ambos';

     setSubmitForm({ id_tarea: t.id_tarea, tipo_tarea: validTipo, link: '', file: null, isUploading: false });
     setShowSubmitModal(true);
  }

  const submitEntrega = async () => {
     setSubmitForm(prev => ({...prev, isUploading: true}));
     
     let finalUrl = '';
     // Upload file si el estudiante subió algo
     if (submitForm.file) {
        const ext = submitForm.file.name.split('.').pop();
        const safeName = `${Date.now()}_file.${ext}`;
        const filePath = `${id_curso}/${user.id}/${safeName}`;
        
        const { error } = await supabase.storage.from('entregas').upload(filePath, submitForm.file);
        if (!error) {
           const { data } = supabase.storage.from('entregas').getPublicUrl(filePath);
           finalUrl = data.publicUrl;
        } else {
           alert("Error subiendo el archivo al Storage");
        }
     }

     if (!finalUrl && !submitForm.link && submitForm.tipo_tarea !== 'archivo' && submitForm.tipo_tarea !== 'texto_enlace') {
        alert("Debes añadir un enlace o un archivo");
        setSubmitForm(prev => ({...prev, isUploading: false}));
        return;
     }

     await supabase.from('entregas').insert([{ 
        id_tarea: submitForm.id_tarea, 
        id_usuario: user.id, 
        contenido: submitForm.link || 'Sin texto', 
        archivo_url: finalUrl 
     }]);

     alert("¡Entregado con éxito!");
     setShowSubmitModal(false);
     fetchCourseDetails(); 
  };

  /* ----- BAJA DE ESTUDIANTE ----- */
  const openBajaModal = (id_inscripcion) => {
     setBajaForm({ id_inscripcion, motivo_baja: '' });
     setShowBajaModal(true);
  };

  const submitBaja = async () => {
    if (!bajaForm.motivo_baja.trim()) {
      alert("Por favor, ingresa el motivo antes de dar de baja.");
      return;
    }
    await supabase.from('inscripciones').update({
       estado: 'baja',
       motivo_baja: bajaForm.motivo_baja
    }).eq('id_inscripcion', bajaForm.id_inscripcion);
    
    alert("Estudiante dado de baja con éxito.");
    setShowBajaModal(false);
    fetchCourseDetails();
  };


  /* ----- FORO ----- */
  const handleCrearForo = async () => {
    let foroVigente = foros[0];
    if (!foroVigente) {
      const { data } = await supabase.from('foros').insert([{ id_curso, titulo: 'Foro General' }]).select();
      foroVigente = data[0];
    }
    const { data: tema } = await supabase.from('temas_foro').insert([{ id_foro: foroVigente.id_foro, id_usuario: user.id, titulo: nuevoForo.titulo }]).select();
    await supabase.from('mensajes_foro').insert([{ id_tema: tema[0].id_tema, id_usuario: user.id, contenido: nuevoForo.contenido }]);
    setNuevoForo({titulo: '', contenido: ''});
    fetchCourseDetails();
  };

  if (!curso) return <Layout><div className="loading-state">Cargando curso...</div></Layout>;

  return (
    <Layout>
      <div className="course-header-banner">
        <div style={{display:'flex', justifyContent:'space-between', alignItems:'flex-start'}}>
           <div>
             <h1>{curso.titulo}</h1>
             <p>{curso.descripcion}</p>
           </div>
           {(role === 'Docente' || role === 'administrador') && (
              <button className="btn-secondary" onClick={handleEditCurso}>Editar Curso</button>
           )}
        </div>
        
        {role === 'Estudiante' && (
          <>
            <div className="progress-bar-container">
               <div className="progress-bar-fill" style={{width: `${progress}%`}}></div>
            </div>
            <small>Tu progreso actual: {progress}% completado</small>
          </>
        )}
      </div>

      <div className="tabs">
        <button className={activeTab === 'modulos' ? 'active' : ''} onClick={() => setActiveTab('modulos')}>Módulos y Tareas</button>
        <button className={activeTab === 'foro' ? 'active' : ''} onClick={() => setActiveTab('foro')}>Foro Académico</button>
        {(role === 'Docente' || role === 'administrador') && (
           <button className={activeTab === 'estudiantes' ? 'active' : ''} onClick={() => setActiveTab('estudiantes')}>Estudiantes</button>
        )}
      </div>

      <div className="tab-content">
        {activeTab === 'modulos' && (
           <div>
             <div className="flex-between" style={{marginBottom: '1rem'}}>
               <h2>Contenido del Curso</h2>
               {(role === 'Docente' || role === 'administrador') && (
                 <button className="btn-primary" onClick={handleCrearModulo}>Añadir Módulo</button>
               )}
            </div>

            {modulos.length === 0 ? <p className="empty-state">Aún no hay módulos en este curso.</p> : null}

            {modulos.map(m => (
              <div key={m.id_modulo} className="modulo-card">
                <div className="flex-between">
                   <h3>{m.titulo}</h3>
                   {(role === 'Docente' || role === 'administrador') && (
                       <div className="admin-actions">
                          <button className="btn-edit" onClick={() => handleEditModulo(m.id_modulo, m.titulo)}>Editar</button>
                          <button className="btn-danger" onClick={() => handleDeleteModulo(m.id_modulo)}>Eliminar</button>
                       </div>
                   )}
                </div>
                
                <div className="tareas-list">
                  {m.tareas?.length > 0 ? (
                    m.tareas.map(t => {
                      const yaEntregada = misEntregas.includes(t.id_tarea);
                      return (
                      <div key={t.id_tarea} className="tarea-item" style={{display:'flex', flexDirection:'column', alignItems:'flex-start', gap:'0.5rem'}}>
                         
                         <div className="tarea-item-header">
                            <span>
                               📝 <strong>{t.titulo}</strong> 
                               <span className="icon-badge">
                                 {t.tipo_tarea === 'archivo' ? '📁 Archivo' : t.tipo_tarea === 'texto_enlace' ? '🔗 Enlace/Texto' : '📁/🔗 Libre'}
                               </span>
                            </span>

                            {role === 'Estudiante' && (
                              yaEntregada ? (
                                <span style={{color: 'var(--accent)', fontWeight: 'bold'}}>✓ Entregado</span>
                              ) : (
                                <button className="btn-secondary" onClick={() => openSubmitModal(t)}>Entregar</button>
                              )
                            )}
                            
                            {(role === 'Docente' || role === 'administrador') && (
                               <div className="admin-actions">
                                 <button className="btn-edit" onClick={() => openEditarTareaModal(t)}>Editar</button>
                                 <button className="btn-danger" onClick={() => handleDeleteTarea(t.id_tarea)}>Borrar</button>
                               </div>
                            )}
                         </div>
                         {t.instrucciones && <p style={{fontSize:'0.85rem', color:'var(--text-muted)', margin: 0}}>{t.instrucciones}</p>}
                         
                      </div>
                    )})
                  ) : (
                    <p style={{fontSize: '0.85rem', color: 'var(--text-muted)'}}>No hay tareas creadas.</p>
                  )}
                  
                  {(role === 'Docente' || role === 'administrador') && (
                     <button className="btn-text" onClick={() => openCrearTareaModal(m.id_modulo)}>+ Añadir Tarea</button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* --------- REST OF TABS --------- */}
        {activeTab === 'foro' && (
          <div>
            <h2>Foro de Discusión</h2>
            <div className="nuevo-tema-box glass-panel">
               <h3>Iniciar nuevo tema</h3>
               <input className="form-input" style={{marginBottom:'1rem'}} placeholder="Asunto..." value={nuevoForo.titulo} onChange={e => setNuevoForo({...nuevoForo, titulo: e.target.value})} />
               <div className="editor-container" style={{background: 'var(--input-bg)'}}>
                 <ReactQuill theme="snow" value={nuevoForo.contenido} onChange={content => setNuevoForo({...nuevoForo, contenido: content})} />
               </div>
               <button className="btn-primary" style={{marginTop:'1rem', width:'auto'}} onClick={handleCrearForo}>Publicar</button>
            </div>
            <div className="temas-list">
              {foros[0]?.temas_foro?.map(tema => (
                 <div key={tema.id_tema} className="tema-card">
                   <h4>{tema.titulo}</h4>
                   <div className="tema-mensajes">
                     {tema.mensajes_foro?.map(m => (
                        <div key={m.id_mensaje} className="mensaje-item">
                          <strong style={{color:'var(--primary)'}}>{m.usuarios?.nombre}: </strong>
                          <span dangerouslySetInnerHTML={{__html: m.contenido}}></span>
                        </div>
                     ))}
                   </div>
                 </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'estudiantes' && (role === 'Docente' || role === 'administrador') && (
           <div>
              <h2>Alumnos Inscritos ({estudiantesInfo.filter(al => al.estado !== 'baja').length})</h2>
              <div className="courses-grid" style={{marginBottom: '2rem'}}>
                 {estudiantesInfo.map(al => (
                    <div key={al.id_inscripcion} className="modulo-card" style={{margin: 0, opacity: al.estado === 'baja' ? 0.6 : 1}}>
                       <div style={{display:'flex', justifyContent:'space-between', alignItems:'flex-start'}}>
                          <div>
                            <h4>{al.usuarios?.nombre} {al.usuarios?.apellido}</h4>
                            <p className="modulo-desc" style={{marginBottom: '0.25rem'}}>{al.usuarios?.email}</p>
                            {al.estado === 'baja' ? (
                               <span style={{color:'var(--danger)', fontSize:'0.85rem', fontWeight:'bold'}}>Dado de Baja</span>
                            ) : (
                               <small>Inscrito el: {new Date(al.fecha_inscripcion).toLocaleDateString()}</small>
                            )}
                          </div>
                          {role === 'administrador' && al.estado !== 'baja' && (
                             <button className="btn-danger" style={{padding:'0.25rem 0.5rem'}} onClick={() => openBajaModal(al.id_inscripcion)}>
                               Dar de Baja
                             </button>
                          )}
                       </div>
                       {al.estado === 'baja' && al.motivo_baja && (
                          <p style={{fontSize:'0.85rem', color:'var(--text-muted)', marginTop:'0.5rem', background:'var(--bg-color)', padding:'0.5rem'}}>Motivo: {al.motivo_baja}</p>
                       )}
                    </div>
                 ))}
              </div>

              <h2>Entregas Recibidas</h2>
              <div style={{marginTop: '1rem', display:'flex', flexDirection:'column', gap:'1rem'}}>
                 {todasLasEntregas.map(ent => (
                    <div key={ent.id_entrega} className="tema-card">
                       <p><strong>Alumno:</strong> {ent.usuarios?.nombre} {ent.usuarios?.apellido}</p>
                       <p><strong>Tarea:</strong> {ent.tareas?.titulo}</p>
                       <div style={{background: 'var(--bg-color)', padding: '1rem', marginTop:'0.5rem', borderRadius:'0.5rem'}}>
                          <p style={{marginBottom:'0.5rem'}}><strong>Mensaje/Link:</strong> {ent.contenido}</p>
                          {ent.archivo_url && (
                             <a href={ent.archivo_url} target="_blank" rel="noreferrer" className="btn-primary" style={{display:'inline-block'}}>Ver Archivo Adjunto</a>
                          )}
                       </div>
                    </div>
                 ))}
                 {todasLasEntregas.length === 0 && <p className="empty-state">No hay tareas entregadas.</p>}
              </div>
           </div>
        )}
      </div>

      {/* --- MODAL PARA CREAR/EDITAR TAREAS (DOCENTE) --- */}
      {showTaskModal && (
        <div className="modal-overlay">
           <div className="modal-content glass-panel">
              <h3>{taskForm.id_tarea ? 'Editar Tarea' : 'Nueva Tarea'}</h3>
              
              <label>Título de la Tarea</label>
              <input type="text" className="form-input" value={taskForm.titulo} onChange={e => setTaskForm({...taskForm, titulo: e.target.value})} />
              
              <label>Instrucciones</label>
              <textarea className="form-input" rows="3" value={taskForm.instrucciones} onChange={e => setTaskForm({...taskForm, instrucciones: e.target.value})}></textarea>
              
              <label>Tipo de Entrega Exigida</label>
              <select className="form-input" value={taskForm.tipo_tarea} onChange={e => setTaskForm({...taskForm, tipo_tarea: e.target.value})}>
                 <option value="ambos">Libre (Cualquiera)</option>
                 <option value="texto_enlace">Solo Enlace o Texto</option>
                 <option value="archivo">Solo Archivo Subido</option>
              </select>

              <div className="modal-actions">
                 <button className="btn-text" onClick={() => setShowTaskModal(false)}>Cancelar</button>
                 <button className="btn-primary" onClick={saveTask}>Guardar Tarea</button>
              </div>
           </div>
        </div>
      )}

      {/* --- MODAL PARA ENTREGAR TAREA (ESTUDIANTE) --- */}
      {showSubmitModal && (
        <div className="modal-overlay">
           <div className="modal-content glass-panel">
              <h3>Realizar Entrega</h3>
              
              {(submitForm.tipo_tarea === 'texto_enlace' || submitForm.tipo_tarea === 'ambos') && (
                 <>
                   <label>Enlace externo o Mensaje (Requerido)*</label>
                   <textarea className="form-input" rows="2" placeholder="Pega tu link de Google Drive, Github, o escribe tu respuesta aquí..." value={submitForm.link} onChange={e => setSubmitForm({...submitForm, link: e.target.value})}></textarea>
                 </>
              )}

              {(submitForm.tipo_tarea === 'archivo' || submitForm.tipo_tarea === 'ambos') && (
                 <>
                   <label>Subir Archivo de la Tarea: (Opcional según instrucciones)</label>
                   <input type="file" className="form-input" onChange={e => setSubmitForm({...submitForm, file: e.target.files[0]})} />
                 </>
              )}

              <div className="modal-actions">
                 <button className="btn-text" onClick={() => setShowSubmitModal(false)} disabled={submitForm.isUploading}>Cancelar</button>
                 <button className="btn-primary" onClick={submitEntrega} disabled={submitForm.isUploading}>
                    {submitForm.isUploading ? 'Subiendo...' : 'Enviar mi Tarea'}
                 </button>
              </div>
           </div>
        </div>
      )}

      {/* --- MODAL PARA DAR DE BAJA --- */}
      {showBajaModal && (
        <div className="modal-overlay">
           <div className="modal-content glass-panel">
              <h3>Dar de baja al estudiante</h3>
              <p style={{marginBottom: '1rem', color: 'var(--text-muted)'}}>
                 Por favor, explica el motivo por el cual estás eliminando a este estudiante del curso. Este mensaje podrá ser visto por el estudiante.
              </p>
              
              <label>Motivo de la Baja</label>
              <textarea className="form-input" rows="3" placeholder="Ingresa el motivo aquí..." value={bajaForm.motivo_baja} onChange={e => setBajaForm({...bajaForm, motivo_baja: e.target.value})}></textarea>

              <div className="modal-actions">
                 <button className="btn-text" onClick={() => setShowBajaModal(false)}>Cancelar</button>
                 <button className="btn-danger" onClick={submitBaja}>Confirmar Baja</button>
              </div>
           </div>
        </div>
      )}

    </Layout>
  );
};

export default CourseDetail;
