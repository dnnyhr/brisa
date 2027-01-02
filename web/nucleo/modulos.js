import {WIDGETS, DISENO} from "./datos.js";
// Los módulos de Brisa: piezas que se encienden y se apagan desde la app, sin volver a instalar nada. Apagado, un módulo desaparece de la calculadora con sus iconos y sus opciones.
// Para agregar uno basta con ponerlo al final de esta lista; su lugar en ella es su número y no debe cambiar. Lo que puede llevar:
//   app       su icono en la ventana de Apps: dónde empieza en el programa y en qué página, y qué dibujo usa (la hoja de arte/dibujar.py, y sus cuadros suelto y elegido)
//   programa  su código, si no está en brisa.asm. Se ensambla con lo demás, así que usa las mismas órdenes; `seccion 2` es la página con más relación con los aparatos
//   sonidos   true si solo sirve cuando Brisa se armó con sonidos
// El programa mira si está encendido con M_ID (su bit) en mapag, que tiene un uno por cada módulo apagado. Lo que guarde va en su propia AppVar.
export const MODULOS = [
  {id: "pomodoro", nombre: "Pomodoro", dice: "Un reloj para estudiar por ratos, con sus descansos. Está en Apps.", app: {nombre: "Pomodoro", empieza: "pomo", pagina: 2, hoja: 255, suelto: 0, elegido: 1}},
  {id: "sonido", nombre: "Sonido", dice: "Clics, avisos y el sonido de inicio, por el puerto de enlace. Necesita una bocina, y una Brisa instalada con sonidos.", sonidos: true},
];
export const TOPE_MODULOS = 8;  // un bit cada uno
// Lo que viene siempre y también se abre desde Apps
export const SIEMPRE = [{id: "calculadora", app: {nombre: "Cálculos", empieza: "calcu", pagina: 4, hoja: 2, suelto: 1, elegido: 4}}];
export const apagado = (apagados, id) => !!(apagados >> MODULOS.findIndex(m => m.id === id) & 1);
// El escritorio sin los widgets de los módulos apagados: así es como llega a la calculadora
export const sinWidget = (id, apagados) => { const m = WIDGETS.find(w => w.id === id)?.modulo; return !!m && apagado(apagados, m); };
export function escritorioVisible(diseno, apagados) { const d = {accesos: diseno.accesos, widgets: diseno.widgets.filter(w => !sinWidget(w.id, apagados))}; return d.accesos.length + d.widgets.length ? d : DISENO; }
