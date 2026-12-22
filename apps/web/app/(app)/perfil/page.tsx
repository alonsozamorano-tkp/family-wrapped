import { redirect } from 'next/navigation';

/** Todo el perfil ahora vive en "Yo del 2026". */
export default function Page() {
  redirect('/yo');
}
