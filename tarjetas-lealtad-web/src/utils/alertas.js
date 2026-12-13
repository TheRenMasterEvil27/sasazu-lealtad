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
