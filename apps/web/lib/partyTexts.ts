import { settings } from '@fw/db';

/** Textos de la presentación de la fiesta (editables en Admin → Fiesta). */
export interface PartyTexts {
  kittyTitle: string;
  kittyText: string;
  backTitle: string;
  backText: string;
  yearPhrase: string;
}

export const DEFAULT_TEXTS: PartyTexts = {
  kittyTitle: 'Para Kitty 🐾',
  kittyText:
    'Este año nos despedimos de nuestra querida Kitty.\nGracias por tu compañía, tus ronroneos y todo el cariño que nos diste.\nSiempre vas a ser parte de esta familia.',
  backTitle: '¡De vuelta a la fiesta!',
  backText: 'Kitty estaría feliz de vernos juntos.\nAhora recordemos todo lo que vivimos este 2026.',
  yearPhrase: 'El año en que, pase lo que pase, seguimos juntos',
};

export async function getTexts(): Promise<PartyTexts> {
  try {
    const saved = JSON.parse((await settings.get('party_texts')) ?? '{}') as Partial<PartyTexts>;
    const out = { ...DEFAULT_TEXTS };
    for (const k of Object.keys(DEFAULT_TEXTS) as (keyof PartyTexts)[]) if (saved[k]?.trim()) out[k] = saved[k]!.trim();
    return out;
  } catch {
    return DEFAULT_TEXTS;
  }
}

export async function saveTexts(patch: Partial<PartyTexts>) {
  const current = await getTexts();
  await settings.set('party_texts', JSON.stringify({ ...current, ...patch }));
}
