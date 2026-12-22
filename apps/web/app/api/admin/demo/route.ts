import { demo, state } from '@fw/db';
import { handler } from '@/lib/api';
import { requireAdmin } from '@/lib/auth';

/** Eventos de PRUEBA (para ensayar animaciones). */
export const GET = handler(async () => {
  await requireAdmin();
  return { items: await demo.listDemo() };
});

/** Crea un evento de prueba por cada animación de resultados. */
export const POST = handler(async () => {
  await requireAdmin();
  return { created: await demo.createDemo() };
});

/** Borra todos los eventos de prueba (con sus votos, apuestas y respuestas). */
export const DELETE = handler(async () => {
  await requireAdmin();
  const items = await demo.listDemo();
  const screen = (await state.get()).screen;
  const onScreen =
    (screen.type === 'category' && items.some((i) => i.kind === 'category' && i.id === screen.categoryId)) ||
    (screen.type === 'question' && items.some((i) => i.kind === 'question' && i.id === screen.questionId)) ||
    screen.type === 'picker';
  if (onScreen) await state.setScreen({ type: 'welcome' });
  return demo.deleteDemo();
});
