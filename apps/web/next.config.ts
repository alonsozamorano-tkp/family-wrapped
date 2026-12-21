import type { NextConfig } from 'next';
// Fotos: requiere SUPABASE_URL y SUPABASE_SECRET_KEY en las variables de Vercel.

const config: NextConfig = {
  // Los paquetes del monorepo se publican como TypeScript: Next los compila.
  transpilePackages: ['@fw/db', '@fw/shared'],
  // Para probar desde el celular en la misma red Wi-Fi (pnpm dev:lan).
  // Ej: ALLOWED_DEV_ORIGINS=192.168.1.50
  allowedDevOrigins: (process.env.ALLOWED_DEV_ORIGINS ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
};

export default config;
