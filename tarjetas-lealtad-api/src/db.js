import mysql from 'mysql2/promise'
import { opcionesConexion } from './conexion.js'

export const pool = mysql.createPool({
  ...opcionesConexion,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  enableKeepAlive: true, // evita que el servicio de la nube cierre conexiones inactivas sin avisar
})
