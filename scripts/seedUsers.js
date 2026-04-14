const { createClient } = require('@supabase/supabase-js');

// Configuración de Supabase
const supabaseUrl = 'https://umzltfmnklnntaktcfwm.supabase.co';
const supabaseKey = 'sb_publishable_8RBrmeMIGhd1xiivYJkfgQ_u-Sh3Uwl'; // Publishable Key

const supabase = createClient(supabaseUrl, supabaseKey);

const roles = [
  { rolName: 'Docente', targetId: null },
  { rolName: 'Estudiante', targetId: null }
];

const usersData = [
  { email: 'docente1@escuela.com', password: 'password123', nombre: 'Carlos', apellido: 'Gómez', rolName: 'Docente' },
  { email: 'docente2@escuela.com', password: 'password123', nombre: 'María', apellido: 'Pérez', rolName: 'Docente' },
  { email: 'docente3@escuela.com', password: 'password123', nombre: 'José', apellido: 'Ruiz', rolName: 'Docente' },
  { email: 'estudiante1@escuela.com', password: 'password123', nombre: 'Ana', apellido: 'Torres', rolName: 'Estudiante' },
  { email: 'estudiante2@escuela.com', password: 'password123', nombre: 'Luis', apellido: 'López', rolName: 'Estudiante' }
];

const seedUsers = async () => {
  console.log("Obteniendo IDs de roles...");
  const { data: dbRoles } = await supabase.from('roles').select('*');

  usersData.forEach(ud => {
    const dbRol = dbRoles.find(r => r.nombre === ud.rolName);
    if (dbRol) ud.rolId = dbRol.id_rol;
  });

  console.log("Iniciando creación de usuarios...");

  for (const ud of usersData) {
    console.log(`- Creando [${ud.rolName}]: ${ud.email}`);

    // 1. SignUp via Auth
    const { data: aData, error: aErr } = await supabase.auth.signUp({
      email: ud.email,
      password: ud.password
    });

    if (aErr) {
      console.log("  ✗ Error auth:", aErr.message);
      continue;
    }

    const userId = aData.user.id;

    // 2. Insert into usuarios
    await supabase.from('usuarios').insert([{
      id_usuario: userId,
      nombre: ud.nombre,
      apellido: ud.apellido,
      email: ud.email,
      password_hash: 'managed_by_supabase_auth'
    }]);

    // 3. Insert role
    await supabase.from('usuario_roles').insert([{
      id_usuario: userId,
      id_rol: ud.rolId
    }]);

    // 4. Perfil avatar
    await supabase.from('perfiles').insert([{
      id_usuario: userId,
      avatar_url: `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(ud.nombre + ud.apellido)}`
    }]);

    console.log("  ✓ Correctamente creado y vinculado.");
  }

  console.log("Proceso terminado.");
  process.exit(0);
};

seedUsers();
