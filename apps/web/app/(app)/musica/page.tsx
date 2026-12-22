import { redirect } from 'next/navigation';

/** La música ahora está en "Yo". */
export default function Page() {
  redirect('/yo#musica');
}
