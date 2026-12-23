import { startServer } from './serveur.ts';

const number = (name: string, fallback: number, max: number): number => {
  const raw = process.env[name]; if (!raw) return fallback;
  const n = Number(raw); if (Number.isInteger(n) && n >= 1 && n <= max) return n;
  console.error(`${name} doit être un nombre entier entre 1 et ${max}.`); process.exit(1);
};
try {
  const s = await startServer({
    host: process.env.HOTE || '127.0.0.1', port: number('PORT', 8790, 65535), proxy: process.env.MANDATAIRE === '1',
    salons: number('SALONS', 500, 1e5), joueurs: number('JOUEURS', 1000, 1e5), parAdresse: number('PAR_ADRESSE', 8, 1e5),
  });
  console.log(`Serveur des duels à l’écoute sur ${s.host}, port ${s.port}.`);
  const stop = (): void => { void s.close().then(() => process.exit(0)); };
  process.once('SIGINT', stop); process.once('SIGTERM', stop);
} catch (e) { console.error(`Écoute impossible : ${(e as Error).message}`); process.exit(1); }
