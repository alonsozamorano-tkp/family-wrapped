/** Tiempos del show final de la tele (compartidos con el servidor para no adelantar el ganador en los celulares). */
export const FINAL_TIMES = {
  raceStart: 2.5,
  /** hasta aquí se van eliminando (de menos a más puntos) */
  raceEnd: 21,
  /** la cámara se detiene y los 3 finalistas suben hasta salir de la pantalla */
  camStop: 24,
  /** carrera completa (incluye la salida de los finalistas) */
  race: 27,
  oscars: 22,
  winner: 14,
} as const;

export const FINAL_SHOW_SECONDS = FINAL_TIMES.race + FINAL_TIMES.oscars + FINAL_TIMES.winner;
