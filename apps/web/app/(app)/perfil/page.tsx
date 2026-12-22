import { redirect } from 'next/navigation';

/** El perfil ahora es "Yo". */
export default function Page() {
  redirect('/yo');
}
