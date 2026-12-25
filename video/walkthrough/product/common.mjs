// Shared by the probe and the recorder: the invented students, the built app and a sample coaching report.
import { fileURLToPath } from 'node:url';
export const ROOT = fileURLToPath(new URL('../../../', import.meta.url)), APP = fileURLToPath(new URL('../work/app/', import.meta.url));
process.chdir(ROOT); // the test database reads its SQL from the project folder
export const { host } = await import('../../../docs/redesign/static-host.mjs'), { start } = await import('../../../docs/redesign/harness.mjs');
export const world_ = await import('../../scripts/lib/world.mjs');
