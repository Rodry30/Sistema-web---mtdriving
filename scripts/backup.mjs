import { mkdir, writeFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { finished } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';

const raiz = new URL('../', import.meta.url);
const carpeta = new URL('backups/', raiz);
await mkdir(carpeta, { recursive: true });
const fecha = new Date().toISOString().replaceAll(':', '-');
const destino = new URL(`mtdriving-${fecha}.dump`, carpeta);

const docker = spawn('docker', ['compose', 'exec', '-T', 'db', 'sh', '-c',
  'exec pg_dump -Fc -U "$POSTGRES_USER" -d "$POSTGRES_DB"'], {
  cwd: fileURLToPath(raiz),
  stdio: ['ignore', 'pipe', 'inherit'],
});
const resultado = new Promise((resolve, reject) => {
  docker.once('error', reject);
  docker.once('close', resolve);
});
const bloques = [];
docker.stdout.on('data', (dato) => bloques.push(dato));
const [codigo] = await Promise.all([resultado, finished(docker.stdout)]);
if (codigo !== 0) throw new Error(`pg_dump terminó con código ${codigo}.`);
await writeFile(destino, Buffer.concat(bloques), { flag: 'wx' });
console.log(fileURLToPath(destino));
