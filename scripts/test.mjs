// No Windows o terminal pode abrir com "c:" minúsculo, o que faz o Vitest se carregar duas vezes e falhar.
// Aqui o caminho é normalizado antes de iniciar.
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
const root = fileURLToPath(new URL('..', import.meta.url)).replace(/^[a-z]:/, (d) => d.toUpperCase())
const r = spawnSync(process.execPath, [root + 'node_modules/vitest/vitest.mjs', 'run', ...process.argv.slice(2)], { cwd: root, stdio: 'inherit' })
process.exit(r.status ?? 1)
