import { redirect } from 'next/navigation';

/** Las preguntas ahora están separadas en "Yo" y "Mis números". */
export default function Page() {
  redirect('/admin/numeros');
}
