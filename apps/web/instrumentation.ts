/**
 * Se ejecuta una vez al arrancar el servidor. Captura promesas rechazadas sin manejar
 * (p. ej. consultas que siguieron vivas tras cortarse un pedido): se registran en vez de
 * dejar que Node reinicie la instancia, lo que botaba los demás pedidos en curso.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  process.on('unhandledRejection', (reason) => {
    const err = reason as Error & { code?: string };
    console.error('[sin manejar]', err?.code ?? '', err?.message ?? String(reason));
  });
}
