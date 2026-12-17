import Swal from 'sweetalert2'

// Aviso cuando una tarjeta llega a la meta de sellos (hay que entregar el premio)
export function avisarTarjetaCompleta(cliente) {
  return Swal.fire({
    icon: 'success',
    title: '¡Tarjeta completa!',
    // "text" (no "html"): el nombre lo escribe una persona y no debe interpretarse como código
    text: `${cliente.nombre} juntó ${cliente.sellosMeta} sellos y se gana una bebida gratis.`,
    confirmButtonText: 'Entendido',
    confirmButtonColor: '#3f6350',
    heightAuto: false,
  })
}

// Pregunta antes de cobrar, porque no se puede deshacer desde la app
export async function confirmarCobro(cliente) {
  const costo = cliente.metaParaPremio * cliente.sellosMeta
  const r = await Swal.fire({
    icon: 'question',
    title: '¿Cobrar el premio?',
    text: `Se entrega una bebida gratis a ${cliente.nombre} y se descuentan $${costo} de su acumulado. Lo que haya gastado de más se conserva.`,
    showCancelButton: true,
    confirmButtonText: 'Sí, cobrar',
    cancelButtonText: 'Cancelar',
    confirmButtonColor: '#3f6350',
    heightAuto: false,
  })
  return r.isConfirmed
}

// Aviso de que ya se cobró; dice con qué arranca la tarjeta nueva
export function avisarCobrado(cliente) {
  const n = cliente.sellosAcumulados
  let texto = 'Su tarjeta vuelve a empezar desde cero.'
  if (cliente.tarjetaCompleta) texto = 'Todavía tiene otro premio listo para cobrar.'
  else if (n > 0 || cliente.gastado > 0) {
    texto = `Su tarjeta nueva arranca con ${n} ${n === 1 ? 'sello' : 'sellos'} y $${cliente.gastado} de avance.`
  }
  return Swal.fire({
    icon: 'success',
    title: 'Premio cobrado',
    text: texto,
    confirmButtonText: 'Listo',
    confirmButtonColor: '#3f6350',
    heightAuto: false,
  })
}

export function avisarError(mensaje) {
  return Swal.fire({
    icon: 'error',
    title: 'No se pudo cobrar',
    text: mensaje,
    confirmButtonText: 'Entendido',
    confirmButtonColor: '#3f6350',
    heightAuto: false,
  })
}
