import 'dotenv/config'

const META_PREMIO = Number(process.env.META_PREMIO) || 50 // pesos que valen un sello
const SELLOS_META = Number(process.env.SELLOS_META) || 10 // sellos para completar la tarjeta

// Lo que se descuenta del acumulado al cobrar un premio
export const MONTO_CANJE = Math.round(META_PREMIO * SELLOS_META * 100) / 100
export const REGLA = { montoPorSello: META_PREMIO, sellosMeta: SELLOS_META }

function iniciales(nombre) {
  return nombre
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('')
}

// Cada META_PREMIO del acumulado disponible = 1 sello; la barra muestra lo que lleva del sello actual.
// Acumulado disponible = lo gastado en total menos lo que ya se usó en premios cobrados,
// así lo que sobra después de cobrar se conserva para la tarjeta siguiente.
// (Se calcula en centavos para evitar errores de redondeo con decimales.)
export function armarCliente(fila) {
  const total = Number(fila.total_gastado)
  const canjeado = Number(fila.total_canjeado ?? 0)
  const disponible = Math.max(0, Math.round(total * 100) - Math.round(canjeado * 100)) // centavos
  const sello = Math.round(META_PREMIO * 100)
  const sellosGanados = Math.floor(disponible / sello)

  return {
    id: fila.id,
    iniciales: iniciales(fila.nombre),
    nombre: fila.nombre,
    telefono: fila.telefono,
    fechaRegistro: fila.fecha_registro,
    totalGastado: total, // de por vida, no baja al cobrar
    metaParaPremio: META_PREMIO,
    gastado: (disponible % sello) / 100,
    sellosMeta: SELLOS_META,
    sellosAcumulados: Math.min(sellosGanados, SELLOS_META),
    tarjetaCompleta: sellosGanados >= SELLOS_META,
    premiosCobrados: Number(fila.num_canjes ?? 0),
  }
}
