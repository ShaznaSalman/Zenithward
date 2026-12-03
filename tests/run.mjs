// Starts vitest from the folder's real path. On Windows, VS Code may open the project as d:\ while Node
// resolves D:\, which makes vitest load twice and fail with "failed to find the current suite".
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';

const root = process.cwd().replace(/^[a-z]:/, (drive) => drive.toUpperCase());
const { status } = spawnSync(process.execPath, [join(root, 'node_modules/vitest/vitest.mjs'), 'run', ...process.argv.slice(2)], { cwd: root, stdio: 'inherit' });
process.exit(status ?? 1);
