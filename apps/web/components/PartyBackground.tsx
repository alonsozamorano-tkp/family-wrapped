/**
 * Fondo animado de la fiesta: degradado negro con verdes y morados que se mueve lento (no distrae).
 * behind = se pone detrás del contenido de un contenedor que ya crea su propio contexto (z-index -1).
 */
export function PartyBackground({ behind = false }: { behind?: boolean }) {
  return <div aria-hidden className="fw-party-bg" style={behind ? { zIndex: -1 } : undefined} />;
}
