import { Router } from 'express'
import { pool } from '../db.js'
import { armarCliente, MONTO_CANJE } from '../tarjeta.js'

const router = Router()

// Subconsultas (no JOIN) para que sumar consumos y canjes a la vez no duplique cantidades
const SQL_CLIENTES = `
  SELECT c.id, c.nombre, c.telefono, c.fecha_registro,
         COALESCE((SELECT SUM(monto) FROM consumos WHERE cliente_id = c.id), 0) AS total_gastado,
         COALESCE((SELECT SUM(monto) FROM canjes WHERE cliente_id = c.id), 0) AS total_canjeado,
         (SELECT COUNT(*) FROM canjes WHERE cliente_id = c.id) AS num_canjes
  FROM clientes c
`

async function obtenerCliente(id) {
  const [filas] = await pool.query(`${SQL_CLIENTES} WHERE c.id = ?`, [id])
  if (filas.length === 0) return null

  const cliente = armarCliente(filas[0])
  const [consumos] = await pool.query(
    'SELECT id, monto, fecha FROM consumos WHERE cliente_id = ? ORDER BY fecha DESC, id DESC',
    [id]
  )
  cliente.historial = consumos.map((c) => ({ id: c.id, monto: Number(c.monto), fecha: c.fecha }))

  const [canjes] = await pool.query(
    'SELECT id, monto, fecha FROM canjes WHERE cliente_id = ? ORDER BY fecha DESC, id DESC',
    [id]
  )
  cliente.canjes = canjes.map((c) => ({ id: c.id, monto: Number(c.monto), fecha: c.fecha }))
  return cliente
}

// GET /api/clientes?buscar=maria  -> lista (con búsqueda opcional por nombre o teléfono)
router.get('/', async (req, res) => {
  const buscar = (req.query.buscar ?? '').trim()
  const filtro = buscar ? 'WHERE c.nombre LIKE ? OR c.telefono LIKE ?' : ''
  const params = buscar ? [`%${buscar}%`, `%${buscar}%`] : []
  const [filas] = await pool.query(`${SQL_CLIENTES} ${filtro} ORDER BY c.nombre`, params)
  res.json(filas.map(armarCliente))
})

// GET /api/clientes/:id  -> un cliente con su historial
router.get('/:id', async (req, res) => {
  const cliente = await obtenerCliente(req.params.id)
  if (!cliente) return res.status(404).json({ error: 'Cliente no encontrado' })
  res.json(cliente)
})

// POST /api/clientes  { nombre, telefono, consumoInicial? }
router.post('/', async (req, res) => {
  const { nombre, telefono, consumoInicial } = req.body
  if (!nombre?.trim() || !telefono?.trim()) {
    return res.status(400).json({ error: 'nombre y telefono son obligatorios' })
  }

  const conn = await pool.getConnection()
  try {
    await conn.beginTransaction()
    const [r] = await conn.query('INSERT INTO clientes (nombre, telefono) VALUES (?, ?)', [
      nombre.trim(),
      telefono.trim(),
    ])
    const monto = Number(consumoInicial)
    if (monto > 0) {
      await conn.query('INSERT INTO consumos (cliente_id, monto) VALUES (?, ?)', [r.insertId, monto])
    }
    await conn.commit()
    res.status(201).json(await obtenerCliente(r.insertId))
  } catch (err) {
    await conn.rollback()
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'Ya existe un cliente con ese teléfono' })
    }
    throw err
  } finally {
    conn.release()
  }
})

// PUT /api/clientes/:id  { nombre, telefono }  -> corregir datos del cliente
router.put('/:id', async (req, res) => {
  const { nombre, telefono } = req.body
  if (!nombre?.trim() || !telefono?.trim()) {
    return res.status(400).json({ error: 'nombre y telefono son obligatorios' })
  }
  try {
    const [r] = await pool.query('UPDATE clientes SET nombre = ?, telefono = ? WHERE id = ?', [
      nombre.trim(),
      telefono.trim(),
      req.params.id,
    ])
    if (r.affectedRows === 0) return res.status(404).json({ error: 'Cliente no encontrado' })
    res.json(await obtenerCliente(req.params.id))
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'Ya existe un cliente con ese teléfono' })
    }
    throw err
  }
})

// POST /api/clientes/:id/consumos  { monto }  -> registrar un consumo
router.post('/:id/consumos', async (req, res) => {
  const monto = Number(req.body.monto)
  if (!(monto > 0)) return res.status(400).json({ error: 'monto debe ser mayor a 0' })

  const [existe] = await pool.query('SELECT id FROM clientes WHERE id = ?', [req.params.id])
  if (existe.length === 0) return res.status(404).json({ error: 'Cliente no encontrado' })

  await pool.query('INSERT INTO consumos (cliente_id, monto) VALUES (?, ?)', [req.params.id, monto])
  res.status(201).json(await obtenerCliente(req.params.id))
})

// Cambia o borra un consumo, pero nunca deja el total gastado por debajo de lo ya cobrado en premios
// (si eso pasara, el cliente tendría un "acumulado" negativo).
async function modificarConsumo(req, res, sql, params) {
  const id = req.params.id
  const conn = await pool.getConnection()
  try {
    await conn.beginTransaction()
    await conn.query('SELECT id FROM clientes WHERE id = ? FOR UPDATE', [id])
    const [r] = await conn.query(sql, params)
    if (r.affectedRows === 0) {
      await conn.rollback()
      return res.status(404).json({ error: 'Consumo no encontrado' })
    }
    const [[t]] = await conn.query(
      `SELECT COALESCE((SELECT SUM(monto) FROM consumos WHERE cliente_id = ?), 0) AS gastado,
              COALESCE((SELECT SUM(monto) FROM canjes WHERE cliente_id = ?), 0) AS canjeado`,
      [id, id]
    )
    if (Math.round(Number(t.gastado) * 100) < Math.round(Number(t.canjeado) * 100)) {
      await conn.rollback()
      return res.status(409).json({ error: 'No se puede: ese consumo ya se usó para cobrar un premio' })
    }
    await conn.commit()
  } catch (err) {
    await conn.rollback()
    throw err
  } finally {
    conn.release()
  }
  res.json(await obtenerCliente(id))
}

// PUT /api/clientes/:id/consumos/:consumoId  { monto }  -> corregir el monto de un consumo
router.put('/:id/consumos/:consumoId', async (req, res) => {
  const monto = Number(req.body.monto)
  if (!(monto > 0)) return res.status(400).json({ error: 'monto debe ser mayor a 0' })
  await modificarConsumo(req, res, 'UPDATE consumos SET monto = ? WHERE id = ? AND cliente_id = ?', [
    monto,
    req.params.consumoId,
    req.params.id,
  ])
})

// DELETE /api/clientes/:id/consumos/:consumoId  -> borrar un consumo capturado por error
router.delete('/:id/consumos/:consumoId', async (req, res) => {
  await modificarConsumo(req, res, 'DELETE FROM consumos WHERE id = ? AND cliente_id = ?', [
    req.params.consumoId,
    req.params.id,
  ])
})

// POST /api/clientes/:id/canjes  -> cobrar el premio: descuenta el costo de la tarjeta del acumulado
// y conserva lo que el cliente haya gastado de más.
router.post('/:id/canjes', async (req, res) => {
  const id = req.params.id
  const conn = await pool.getConnection()
  try {
    await conn.beginTransaction()
    // Bloquea al cliente: si dos personas pulsan "Cobrar" a la vez, solo una puede cobrar
    const [existe] = await conn.query('SELECT id FROM clientes WHERE id = ? FOR UPDATE', [id])
    if (existe.length === 0) {
      await conn.rollback()
      return res.status(404).json({ error: 'Cliente no encontrado' })
    }
    const [filas] = await conn.query(`${SQL_CLIENTES} WHERE c.id = ?`, [id])
    if (!armarCliente(filas[0]).tarjetaCompleta) {
      await conn.rollback()
      return res.status(409).json({ error: 'La tarjeta todavía no está completa' })
    }
    await conn.query('INSERT INTO canjes (cliente_id, usuario_id, monto) VALUES (?, ?, ?)', [
      id,
      req.usuario?.id ?? null,
      MONTO_CANJE,
    ])
    await conn.commit()
  } catch (err) {
    await conn.rollback()
    throw err
  } finally {
    conn.release()
  }
  res.status(201).json(await obtenerCliente(id))
})

export default router
