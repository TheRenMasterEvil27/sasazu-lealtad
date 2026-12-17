// Ejecuta un archivo .sql con las credenciales de tu .env o de las variables de entorno
// (no necesita el cliente "mysql"). Uso:  node scripts/aplicar-sql.js db/schema.sql
import fs from 'node:fs'
import mysql from 'mysql2/promise'
import { opcionesConexion } from '../src/conexion.js'

const archivo = process.argv[2]
if (!archivo || !fs.existsSync(archivo)) {
  console.error('Uso: node scripts/aplicar-sql.js db/schema.sql  (revisa que el archivo exista)')
  process.exit(1)
}

let conexion
try {
  // Sin "database": el propio .sql trae su USE (y schema.sql crea la base si no existe)
  conexion = await mysql.createConnection({ ...opcionesConexion, multipleStatements: true })
  await conexion.query(fs.readFileSync(archivo, 'utf8'))
  console.log(`Listo: ${archivo} aplicado en ${opcionesConexion.host}.`)
} catch (err) {
  console.error(`No se pudo aplicar ${archivo}: ${err.message}`)
  process.exitCode = 1
} finally {
  await conexion?.end()
}
