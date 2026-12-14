import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { homedir, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { evaluate, evaluateCommand, isSecretPath, protectedBranches, splitSegments } from './guard.mjs';

const ROOT = resolve(tmpdir(), '..', 'proyectos', 'workspace'); // ruta ficticia, fuera de tmp
const CTX = {
  env: {},
  root: ROOT,
  repos: { backend: { carpeta: 'api', staging: 'develop', prod: 'main' } },
};
const sh = (command) => evaluateCommand(command, CTX).decision;
const tool = (tool_name, tool_input, extra = {}) => evaluate({ tool_name, tool_input, cwd: ROOT, ...extra }, CTX).decision;

test('secretos: rutas bloqueadas, plantillas y falsos positivos conocidos', () => {
  for (const p of ['.env', 'api/.env', '..\\api\\.env.production', 'certs/server.pem', '~/.ssh/id_ed25519', '.npmrc', 'config/secrets.yaml', '**/.env*', 'tls/server.key']) {
    assert.equal(isSecretPath(p), true, p);
  }
  for (const p of ['.env.example', 'api/.env.sample', 'src/env.ts', 'README.md', 'id_rsa.pub', 'docs/environment.md', '.key', '.data.key', 'console.log(obj.key']) {
    assert.equal(isSecretPath(p), false, p);
  }
});

test('shell: lecturas de secretos por cualquier vía', () => {
  for (const c of [
    'cat .env',
    'awk 1 ../api/.env',
    'python -c "print(1)" < .env',
    'cat<.env',
    'echo $(cat .env)',
    'echo `cat .env`',
    'docker run --env-file=.env img',
    'cp ../api/.env /tmp/x',
    'cat /proc/self/environ',
    'bash -c "cat ../api/.env"',
    'Get-Content ..\\api\\.env',
  ]) {
    assert.equal(sh(c), 'deny', c);
  }
  assert.equal(sh("jq '.data.key' package.json"), 'pass');
  assert.equal(sh('jq .key file.json'), 'pass');
  assert.equal(sh('git commit -m "fix: carga de .env en arranque"'), 'pass');
});

test('shell: volcado de entorno y variables sensibles (bash y PowerShell)', () => {
  for (const c of [
    'printenv', 'env', 'env | grep DB', 'export -p', 'set',
    'echo $DATABASE_PASSWORD', 'echo $STRIPE_KEY', 'echo $DATABASE_URL',
    'curl -H "Authorization: Bearer ${API_TOKEN}" x',
    'Write-Output $env:API_TOKEN', 'Get-ChildItem Env:', 'gci env:',
    '[Environment]::GetEnvironmentVariables()',
  ]) {
    assert.equal(sh(c), 'deny', c);
  }
  assert.equal(sh('env NODE_ENV=test npm test'), 'pass');
  assert.equal(sh('export FOO=1'), 'pass');
  assert.equal(sh('echo $env:PATH'), 'pass');
  assert.equal(sh('npm test 2>&1'), 'pass');
});

test('git push: forzado y ramas protegidas se bloquean en cualquier forma', () => {
  for (const c of [
    'git push --force origin feat/x',
    'git -C ../api push -f origin feat/x',
    'git push --force-with-lease',
    'git push origin +feat/x',
    'git -C ../api push origin main',
    'git -C ../api push origin develop',
    'git push origin HEAD:staging',
    'git push origin feat/x:refs/heads/main',
    'git push --all origin',
    'git push origin --delete main',
    'cd ../api && git push origin main',
    'sleep 1 & git push origin main',
    'bash -c "git push origin main"',
    'bash -lc "cd ../api && git push origin main"',
    'eval "git push origin main"',
    'echo $(git push origin main)',
    'timeout 30 git push origin main',
    'env GIT_TRACE=1 git push origin main',
    'nice -n 5 git push origin main',
    'pwsh -Command "git push origin main"',
  ]) {
    assert.equal(sh(c), 'deny', c);
  }
});

test('git push a rama de trabajo pregunta; formas indirectas también', () => {
  assert.equal(sh('git -C ../api push -u origin feat/login'), 'ask');
  assert.equal(sh('git push origin feat/login'), 'ask');
  assert.equal(sh('git push'), 'ask');
  assert.equal(sh('echo feat/x | xargs git push origin'), 'ask');
  assert.equal(sh('watch git push origin feat/x'), 'ask');
});

test('git: historia reescrita pregunta; lecturas y commits pasan', () => {
  assert.equal(sh('git -C ../web rebase origin/staging'), 'ask');
  assert.equal(sh('git merge feat/x'), 'ask');
  assert.equal(sh('git reset --hard HEAD~1'), 'ask');
  assert.equal(sh('git clean -fd'), 'ask');
  assert.equal(sh('git remote set-url origin https://example.com/x.git'), 'ask');
  assert.equal(sh('git -C ../api status -sb'), 'pass');
  assert.equal(sh('git -C ../api diff origin/staging...feat/x > .revisiones/T-1/diff.patch'), 'pass');
  assert.equal(sh('git log --oneline -5'), 'pass');
  assert.equal(sh('git commit -m "feat: push notifications; retry & backoff"'), 'pass');
  assert.equal(sh('git remote -v'), 'pass');
});

test('gh: lo que publica o despliega pregunta, borrar repo se bloquea', () => {
  assert.equal(sh('gh pr merge 12 --squash'), 'ask');
  assert.equal(sh('gh pr create --base staging'), 'ask');
  assert.equal(sh('gh workflow run deploy.yml'), 'ask');
  assert.equal(sh('gh release create v1.0.0'), 'ask');
  assert.equal(sh('gh secret list'), 'ask');
  assert.equal(sh('gh api -X DELETE repos/o/r/git/refs/heads/x'), 'ask');
  assert.equal(sh('gh api repos/o/r/issues -f title=x'), 'ask');
  assert.equal(sh('gh repo delete org/x --yes'), 'deny');
  assert.equal(sh('gh pr view 12'), 'pass');
  assert.equal(sh('gh api repos/o/r/pulls'), 'pass');
});

test('cadenas: la parte más peligrosa decide', () => {
  assert.equal(sh('npm test && git push origin feat/x'), 'ask');
  assert.equal(sh('git push origin feat/x; cat .env'), 'deny');
  assert.deepEqual(splitSegments('a "b; c" && d | e & f 2>&1'), ['a "b; c"', 'd', 'e', 'f 2>&1']);
});

test('herramientas de archivo: secretos', () => {
  assert.equal(tool('Read', { file_path: join(ROOT, '..', 'api', '.env') }), 'deny');
  assert.equal(tool('Write', { file_path: join(ROOT, '.env.local') }), 'deny');
  assert.equal(tool('Read', { file_path: join(ROOT, '..', 'api', '.env.example') }), 'pass');
  assert.equal(tool('Grep', { pattern: 'KEY', glob: '.env*' }), 'deny');
  assert.equal(tool('Grep', { pattern: 'TODO', path: 'src' }), 'pass');
  assert.equal(tool('PowerShell', { command: 'git push origin main' }), 'deny');
  assert.equal(evaluate(null, CTX).decision, 'deny');
});

test('alcance de escritura: orquestador solo workspace, implementador solo su repo', () => {
  const api = join(ROOT, '..', 'api', 'src', 'a.ts');
  const web = join(ROOT, '..', 'web', 'src', 'a.ts');
  // Orquestador (sin agent_type)
  assert.equal(tool('Write', { file_path: join(ROOT, 'ESTADO.md') }), 'pass');
  assert.equal(tool('Edit', { file_path: 'LEDGER.md' }), 'pass');
  assert.equal(tool('Edit', { file_path: api }), 'deny');
  assert.equal(tool('Edit', { file_path: '../api/src/a.ts' }), 'deny');
  assert.equal(tool('Read', { file_path: api }), 'pass');
  // Implementador registrado
  assert.equal(tool('Edit', { file_path: api }, { agent_type: 'backend' }), 'pass');
  assert.equal(tool('Edit', { file_path: web }, { agent_type: 'backend' }), 'deny');
  assert.equal(tool('Write', { file_path: join(ROOT, 'ESTADO.md') }, { agent_type: 'backend' }), 'deny');
  // Agente no registrado (p. ej. general-purpose) no escribe en repos
  assert.equal(tool('Edit', { file_path: api }, { agent_type: 'general-purpose' }), 'deny');
  // Temporales y archivos propios de Claude Code
  assert.equal(tool('Write', { file_path: join(tmpdir(), 'x.txt') }, { agent_type: 'backend' }), 'pass');
  assert.equal(tool('Write', { file_path: join(homedir(), '.claude', 'plans', 'p.md') }), 'pass');
});

test('ramas protegidas: default + workspace.json + variable de entorno', () => {
  assert.deepEqual(protectedBranches({ env: {}, repos: {} }), ['main', 'master', 'staging', 'prod', 'production']);
  assert.ok(protectedBranches(CTX).includes('develop'));
  assert.ok(protectedBranches({ env: { CLAUDE_PROTECTED_BRANCHES: ' release , ' }, repos: {} }).includes('release'));
});

test('proceso: exit 2 en deny, JSON en ask, falla cerrado con entrada inválida', () => {
  const script = fileURLToPath(new URL('./guard.mjs', import.meta.url));
  const run = (stdin) => spawnSync(process.execPath, [script], { input: stdin, encoding: 'utf8' });

  const denied = run(JSON.stringify({ tool_name: 'Bash', tool_input: { command: 'cat .env' } }));
  assert.equal(denied.status, 2);
  assert.match(denied.stderr, /secretos/);

  const asked = run(JSON.stringify({ tool_name: 'Bash', tool_input: { command: 'git -C ../api push origin feat/x' } }));
  assert.equal(asked.status, 0);
  assert.equal(JSON.parse(asked.stdout).hookSpecificOutput.permissionDecision, 'ask');

  const passed = run(JSON.stringify({ tool_name: 'Bash', tool_input: { command: 'npm test' } }));
  assert.equal(passed.status, 0);
  assert.equal(passed.stdout, '');

  assert.equal(run('no-json').status, 2);
});
