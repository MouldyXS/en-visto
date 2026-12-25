import { PROFILES } from '../../fixtures/profiles.ts';

/** Los perfiles fijan sus horas en UTC. Aquí se leen como locales, para que la madrugada lo sea en cualquier país. */
function asLocalTime(iso: string): string {
  const utc = new Date(iso);
  return new Date(
    utc.getUTCFullYear(), utc.getUTCMonth(), utc.getUTCDate(), utc.getUTCHours(), utc.getUTCMinutes(), utc.getUTCSeconds(),
  ).toISOString();
}

/** Historial inventado en forma de archivo: recorre la misma importación que uno real. */
export function createDemoFile(): File {
  const records = PROFILES.showcase().map(({ time = '', ...record }) => ({ ...record, time: asLocalTime(time) }));
  return new File([JSON.stringify(records)], 'demostracion.json', { type: 'application/json' });
}
