import 'dotenv/config'

// Opciones de conexión a MySQL, compartidas por la API y los scripts.
export const opcionesConexion = {
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  // DB_SSL=true para bases de datos en la nube (TiDB Cloud exige conexión segura en su endpoint público)
  ssl: process.env.DB_SSL === 'true' ? { minVersion: 'TLSv1.2', rejectUnauthorized: true } : undefined,
}
