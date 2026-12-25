import { fileURLToPath } from 'node:url';
export const ROOT = fileURLToPath(new URL('../../../', import.meta.url)), WORK = fileURLToPath(new URL('../work/tour/', import.meta.url)), APP = `${WORK}app/`;
process.chdir(ROOT); // the test database reads its SQL from the project folder
export const { host } = await import('../../../docs/redesign/static-host.mjs'), { start } = await import('./harness.mjs');
