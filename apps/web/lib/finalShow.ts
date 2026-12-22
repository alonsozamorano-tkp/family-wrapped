/** Tiempos del show final de la tele (compartidos con el servidor para no adelantar el ganador en los celulares). */
export const FINAL_TIMES = {
  raceStart: 2.5,
  raceEnd: 19,
  /** carrera + "¡Quedan 3!" */
  race: 22,
  oscars: 17,
  winner: 11,
} as const;

export const FINAL_SHOW_SECONDS = FINAL_TIMES.race + FINAL_TIMES.oscars + FINAL_TIMES.winner;
