import React, { useState, useEffect } from 'react';
import { supabase } from '../supabaseClient';
import { useAuth } from '../context/AuthContext';
import './DirectMessages.css';

const DirectMessages = () => {
  const { user } = useAuth();
  const [users, setUsers] = useState([]);
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState({ destinatario_id: '', contenido: '' });
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (user?.id) {
      fetchUsers();
      fetchMessages();
    }
  }, [user]);

  const fetchUsers = async () => {
    const { data, error } = await supabase
      .from('usuarios')
      .select('id_usuario, nombre, apellido, email, usuario_roles(roles(nombre))')
      .neq('id_usuario', user.id);
    
    if (data) {
       const formatted = data.map(u => ({
          id: u.id_usuario,
          nombre: `${u.nombre} ${u.apellido}`,
          email: u.email,
          rol: u.usuario_roles && u.usuario_roles.length > 0 ? u.usuario_roles[0].roles?.nombre : 'Desconocido'
       }));
       setUsers(formatted);
       if (formatted.length > 0) {
         setNewMessage(prev => ({ ...prev, destinatario_id: formatted[0].id }));
       }
    } else {
       console.error("Error fetching users for DM:", error);
    }
  };

  const fetchMessages = async () => {
    const { data } = await supabase
      .from('mensajes_directos')
      .select('*, usuarios!mensajes_directos_remitente_id_fkey(nombre, apellido)')
      .eq('destinatario_id', user.id)
      .order('fecha_envio', { ascending: false });
    
    if (data) setMessages(data);
  };

  const sendMessage = async (e) => {
    e.preventDefault();
    if (!newMessage.destinatario_id || !newMessage.contenido.trim()) return;

    setSending(true);
    const { error } = await supabase.from('mensajes_directos').insert([{
      remitente_id: user.id,
      destinatario_id: newMessage.destinatario_id,
      contenido: newMessage.contenido
    }]);

    setSending(false);

    if (!error) {
      alert('Mensaje enviado exitosamente.');
      setNewMessage(prev => ({ ...prev, contenido: '' })); 
    } else {
      alert('Hubo un error al enviar el mensaje.');
    }
  };

  return (
    <div className="dm-container glass-panel">
      
      <div className="dm-section">
        <h3><span className="icon">✉️</span> Bandeja de Entrada</h3>
        <div className="dm-inbox">
          {messages.length === 0 ? (
            <p className="empty-state" style={{marginTop: 0}}>No tienes mensajes nuevos.</p>
          ) : (
            messages.map(msg => (
              <div key={msg.id_mensaje} className="dm-message-card">
                <div className="dm-header">
                  <strong>De: {msg.usuarios?.nombre} {msg.usuarios?.apellido}</strong>
                  <span className="dm-date">{new Date(msg.fecha_envio).toLocaleString()}</span>
                </div>
                <div className="dm-body">{msg.contenido}</div>
              </div>
            ))
          )}
        </div>
      </div>

      <div className="dm-section">
        <h3><span className="icon">✏️</span> Enviar Mensaje Privado</h3>
        <form onSubmit={sendMessage} className="dm-form">
          <label className="form-label">Destinatario</label>
          <select 
            className="form-select" 
            value={newMessage.destinatario_id}
            onChange={(e) => setNewMessage({...newMessage, destinatario_id: e.target.value})}
          >
            {users.map(u => (
              <option key={u.id} value={u.id}>
                {u.nombre} ({u.rol}) - {u.email}
              </option>
            ))}
          </select>
          
          <label className="form-label">Mensaje</label>
          <textarea 
            className="form-input dm-textarea"
            placeholder="Escribe tu mensaje importante aquí..."
            value={newMessage.contenido}
            onChange={(e) => setNewMessage({...newMessage, contenido: e.target.value})}
            rows={3}
          ></textarea>

          <button type="submit" className="btn-primary dm-submit" disabled={sending}>
            {sending ? 'Enviando...' : 'Enviar Mensaje'}
          </button>
        </form>
      </div>

    </div>
  );
};

export default DirectMessages;
