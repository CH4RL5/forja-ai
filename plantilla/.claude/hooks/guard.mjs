#!/usr/bin/env node
/**
 * Hook PreToolUse del workspace (defensa en profundidad, no el control principal).
 *
 *  deny  (exit 2, motivo por stderr): leer secretos, volcar el entorno, expandir variables
 *        sensibles, push forzado, push a ramas protegidas, --all/--mirror, y escribir archivos
 *        fuera del alcance del agente (orquestador → solo workspace; implementador → solo su repo).
 *        Delegar a un implementador sin "Tarea: <spec>#T-NN" de una spec aprobada y sin cambios
 *        (spec-driven: sin spec aprobada no se implementa). Escribir aprobacion.json a mano.
 *  ask   (JSON por stdout): operaciones que publican o reescriben historia, en cualquier forma
 *        (`git -C ../repo push`, `bash -c "git push"`, `xargs git push`…), aprobar una spec
 *        (`spec.mjs aprobar|implementada`: la confirmación del usuario ES la aprobación) y HOTFIX.
 *  pass  (exit 0 sin salida): todo lo demás sigue las reglas de settings.json.
 *
 * Fuente de verdad de repos y ramas protegidas: .claude/workspace.json (lo escribe agregar-repo).
 * Falla cerrado: entrada no interpretable o error interno → bloquea. En settings.json el hook
 * lleva además "onFailure": "block" para que un crash o timeout del proceso también bloquee.
 */
import { readFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { APROBACION, SPECS_DIR, buscarTarea, estadoSpec } from '../../scripts/lib/spec.mjs';
import { familia, leerPolitica, modeloEfectivo } from '../../scripts/lib/modelos.mjs';

export const DEFAULT_PROTECTED = ['main', 'master', 'staging', 'prod', 'production'];

const SECRET_FILE =
  /(^|[\\/])(\.env(\.[\w.-]+)?|[\w-][\w.-]*\.(pem|key|p12|pfx|jks|keystore)|id_(rsa|dsa|ecdsa|ed25519)|credentials(\.json)?|\.npmrc|\.pypirc|\.netrc|\.pgpass|secrets?\.(json|ya?ml|toml))$/i;
const SECRET_GLOB = /(^|[\\/*{,])\.env(\*|\.\*|$)/i;
const SAFE_TEMPLATE = /(^|[\\/])\.env\.(example|sample|template|dist)$/i;
const PROC_ENVIRON = /^\/proc\/[^/]+\/environ$/;
const SENSITIVE_VAR =
  /\$\{?(env:)?\w*(SECRET|TOKEN|PASSWORD|PASSWD|PRIVATE|CREDENTIAL|APIKEY|_KEY|DATABASE_URL|_DSN|CONNECTION_STRING)/i;
const POWERSHELL_ENV_DUMP =
  /\b(gci|ls|dir|get-childitem|get-item)\s+env:|\[(System\.)?Environment\]::GetEnvironmentVariables/i;
const ENV_DUMP = new Set(['printenv', 'env', 'export', 'declare', 'set', 'compgen']);
const WRAPPERS = new Set(['sudo', 'command', 'builtin', 'exec', 'time', 'nohup', 'nice', 'stdbuf', 'noglob', 'env', 'timeout']);
const SHELLS = /^(.*[\\/])?(bash|sh|zsh|dash|ksh|pwsh|powershell)(\.exe)?$/i;
const GIT_OPTS_WITH_VALUE = new Set(['-C', '-c', '--git-dir', '--work-tree', '--namespace', '--exec-path']);
const WRITE_TOOLS = new Set(['Edit', 'Write', 'MultiEdit', 'NotebookEdit']);
const FILE_TOOLS = new Set(['Read', ...WRITE_TOOLS]);
const MAX_DEPTH = 3;

const pass = () => ({ decision: 'pass' });
const deny = (reason) => ({ decision: 'deny', reason });
const ask = (reason) => ({ decision: 'ask', reason });
const worst = (a, b) => (a.decision === 'deny' ? a : b.decision === 'deny' ? b : a.decision === 'ask' ? a : b);

/* ---------- contexto ---------- */

export function loadContext(env = process.env) {
  const root = env.CLAUDE_PROJECT_DIR || resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
  let repos = {};
  try {
    repos = JSON.parse(readFileSync(join(root, '.claude', 'workspace.json'), 'utf8')).repos ?? {};
  } catch {
    // Sin workspace.json: aplican solo las ramas protegidas por defecto.
  }
  return { env, root, repos, politica: leerPolitica(root) };
}

export function protectedBranches(ctx) {
  const extra = (ctx.env?.CLAUDE_PROTECTED_BRANCHES ?? '').split(',').map((b) => b.trim()).filter(Boolean);
  const fromRepos = Object.values(ctx.repos ?? {}).flatMap((r) => [r.staging, r.prod]).filter(Boolean);
  return [...new Set([...DEFAULT_PROTECTED, ...extra, ...fromRepos])];
}

/* ---------- secretos ---------- */

const stripToken = (t) =>
  t.replace(/^\$\(/, '').replace(/^[\s"'`(<>]+/, '').replace(/[\s"'`)<>;]+$/, '');

export function isSecretPath(value) {
  if (typeof value !== 'string' || value.trim() === '') return false;
  const p = stripToken(value.trim());
  if (SAFE_TEMPLATE.test(p)) return false;
  return SECRET_FILE.test(p) || SECRET_GLOB.test(p) || PROC_ENVIRON.test(p);
}

/* ---------- análisis de comandos ---------- */

/** Divide por operadores de shell (&&, ||, ;, |, &, salto de línea) respetando comillas. */
export function splitSegments(command) {
  const segments = [];
  let current = '';
  let quote = null;
  for (let i = 0; i < command.length; i += 1) {
    const ch = command[i];
    if (quote) {
      current += ch;
      if (ch === quote) quote = null;
    } else if (ch === '"' || ch === "'") {
      quote = ch;
      current += ch;
    } else if (ch === ';' || ch === '|' || ch === '&' || ch === '\n' || ch === '\r') {
      const isRedirect = ch === '&' && (command[i - 1] === '>' || command[i + 1] === '>');
      if (isRedirect) current += ch;
      else { segments.push(current); current = ''; }
    } else {
      current += ch;
    }
  }
  segments.push(current);
  return segments.map((s) => s.trim()).filter(Boolean);
}

function tokenize(segment) {
  return (segment.match(/"[^"]*"|'[^']*'|[^\s]+/g) ?? []).map(stripToken).filter(Boolean);
}

const isAssignment = (t) => /^[A-Za-z_][A-Za-z0-9_]*=/.test(t);

/** Índice del comando real, saltando VAR=valor y envoltorios (sudo, env, timeout 30, nice -n 5…). */
function commandStart(tokens) {
  let i = 0;
  while (i < tokens.length) {
    if (isAssignment(tokens[i])) { i += 1; continue; }
    if (!WRAPPERS.has(tokens[i])) break;
    i += 1;
    while (i < tokens.length && (tokens[i].startsWith('-') || /^\d+(\.\d+)?[smhd]?$/.test(tokens[i]))) i += 1;
  }
  return i;
}

function dumpsEnvironment(tokens) {
  let i = 0;
  while (i < tokens.length && (isAssignment(tokens[i]) || tokens[i] === 'sudo')) i += 1;
  const head = tokens[i];
  if (!ENV_DUMP.has(head)) return false;
  const args = tokens.slice(i + 1);
  return (
    head === 'printenv' ||
    (head === 'env' && args.every((a) => a.startsWith('-'))) ||
    (head === 'export' && (args.length === 0 || args.includes('-p'))) ||
    (head === 'declare' && args.some((a) => /^-[a-z]*[xp]/.test(a))) ||
    (head === 'set' && args.length === 0) ||
    (head === 'compgen' && args.includes('-e'))
  );
}

function gitInvocation(tokens, start) {
  const head = tokens[start];
  if (!head || !(head === 'git' || /[\\/]git(\.exe)?$/i.test(head))) return null;
  let j = start + 1;
  while (j < tokens.length && tokens[j].startsWith('-')) {
    j += GIT_OPTS_WITH_VALUE.has(tokens[j]) ? 2 : 1;
  }
  if (j >= tokens.length) return null;
  return { sub: tokens[j], args: tokens.slice(j + 1) };
}

function evaluatePush(args, protectedList) {
  const isForceFlag = (a) =>
    a === '--force' ||
    a.startsWith('--force-with-lease') ||
    a.startsWith('--force-if-includes') ||
    (/^-[A-Za-z]+$/.test(a) && a.includes('f'));
  if (args.some(isForceFlag)) return deny('push forzado (--force / -f).');
  if (args.some((a) => a === '--mirror' || a === '--all')) return deny('push --all/--mirror.');

  const positional = [];
  for (let k = 0; k < args.length; k += 1) {
    const a = args[k];
    if (a === '-o' || a === '--push-option' || a === '--repo') { k += 1; continue; }
    if (!a.startsWith('-')) positional.push(a);
  }
  for (const ref of positional.slice(1)) { // el primero es el remoto
    if (ref.startsWith('+')) return deny(`refspec forzado "${ref}".`);
    const dest = (ref.includes(':') ? ref.slice(ref.lastIndexOf(':') + 1) : ref).replace(/^refs\/heads\//, '');
    if (protectedList.includes(dest)) {
      return deny(`push directo a rama protegida "${dest}". Usa una rama de trabajo y PR.`);
    }
  }
  return ask('git push publica cambios: requiere confirmación del usuario.');
}

function evaluateGit(sub, args, protectedList) {
  switch (sub) {
    case 'push':
      return evaluatePush(args, protectedList);
    case 'merge':
    case 'rebase':
    case 'filter-branch':
    case 'filter-repo':
      return ask(`git ${sub} reescribe o integra historia: requiere confirmación.`);
    case 'reset':
      return args.includes('--hard') ? ask('git reset --hard descarta trabajo: requiere confirmación.') : pass();
    case 'clean':
      return args.some((a) => /^-[A-Za-z]*f/.test(a) || a === '--force')
        ? ask('git clean -f borra archivos no versionados: requiere confirmación.')
        : pass();
    case 'branch':
      return args.some((a) => a === '-D' || (a === '-d' && args.includes('--force')))
        ? ask('borrado forzado de rama: requiere confirmación.')
        : pass();
    case 'remote':
      return ['add', 'set-url', 'rename', 'remove', 'rm'].includes(args[0])
        ? ask('git remote cambia a dónde se publica: requiere confirmación.')
        : pass();
    default:
      return pass();
  }
}

const GH_ASK = {
  pr: ['merge', 'create', 'close', 'reopen'],
  workflow: ['run', 'enable', 'disable'],
  release: ['create', 'delete', 'edit', 'upload'],
  secret: ['set', 'delete', 'remove', 'list'],
  variable: ['set', 'delete', 'remove'],
  repo: ['edit', 'archive', 'rename', 'create', 'sync'],
};

function evaluateGh(tokens, start) {
  const rest = tokens.slice(start + 1);
  const [group, action] = rest.filter((t) => !t.startsWith('-'));
  if (group === 'repo' && action === 'delete') return deny('gh repo delete.');
  if (GH_ASK[group]?.includes(action)) return ask(`gh ${group} ${action}: requiere confirmación del usuario.`);
  if (group === 'api') {
    const writes = rest.some(
      (t, i) =>
        (['-X', '--method'].includes(t) && /^(POST|PUT|PATCH|DELETE)$/i.test(rest[i + 1] ?? '')) ||
        /^(-f|-F|--field|--raw-field|--input)$/.test(t) ||
        /^--method=(POST|PUT|PATCH|DELETE)$/i.test(t),
    );
    if (writes) return ask('gh api con escritura: requiere confirmación.');
  }
  return pass();
}

/** Comandos anidados que hay que analizar aparte: bash -c "…", eval …, cmd /c …, $(…), `…`. */
function nestedCommands(segment, tokens, start) {
  const nested = [];
  for (const m of segment.matchAll(/\$\(([^()]*)\)/g)) nested.push(m[1]);
  for (const m of segment.matchAll(/`([^`]*)`/g)) nested.push(m[1]);
  const head = tokens[start] ?? '';
  if (SHELLS.test(head)) {
    const idx = tokens.findIndex((t, i) => i > start && (/^-[a-z]*c$/.test(t) || /^-(c|command)$/i.test(t)));
    if (idx !== -1 && tokens[idx + 1]) nested.push(tokens.slice(idx + 1).join(' '));
  } else if (head === 'eval') {
    nested.push(tokens.slice(start + 1).join(' '));
  } else if (/^cmd(\.exe)?$/i.test(head) && /^\/c$/i.test(tokens[start + 1] ?? '')) {
    nested.push(tokens.slice(start + 2).join(' '));
  }
  return nested;
}

export function evaluateCommand(command, ctx, depth = 0) {
  if (typeof command !== 'string') return deny('comando no interpretable.');
  if (SENSITIVE_VAR.test(command)) return deny('expande una variable sensible (SECRET/TOKEN/PASSWORD/KEY/DATABASE_URL).');
  if (POWERSHELL_ENV_DUMP.test(command)) return deny('vuelca variables de entorno.');
  if (command.includes(APROBACION)) return deny(`${APROBACION} solo lo escribe "node scripts/spec.mjs aprobar" con confirmación del usuario.`);

  const protectedList = protectedBranches(ctx);
  let result = pass();

  for (const segment of splitSegments(command)) {
    const tokens = tokenize(segment);
    if (tokens.length === 0) continue;

    for (const token of tokens) {
      for (const part of token.split(/[=<>]/)) {
        if (isSecretPath(part)) return deny(`toca un archivo de secretos (${part}).`);
      }
    }
    if (dumpsEnvironment(tokens)) return deny('vuelca variables de entorno.');

    const start = commandStart(tokens);
    const head = tokens[start];
    const git = gitInvocation(tokens, start);

    let current = pass();
    if (git) current = evaluateGit(git.sub, git.args, protectedList);
    else if (head === 'gh') current = evaluateGh(tokens, start);
    else if (/(^|[\s"'])git(\.exe)?\s[^\n]*\bpush\b/.test(segment)) {
      current = ask('posible git push dentro de otro comando: requiere confirmación.');
    }

    if (depth < MAX_DEPTH) {
      for (const inner of nestedCommands(segment, tokens, start)) {
        current = worst(evaluateCommand(inner, ctx, depth + 1), current);
      }
    }
    if (/(^|[\\/\s])spec\.mjs\s+(aprobar|implementada)\b/.test(segment)) {
      current = worst(current, ask('Aprobación de spec: solo el usuario aprueba. Confirma únicamente si revisaste el resumen de /aprobar.'));
    }
    if (current.decision === 'deny') return current;
    result = worst(result, current);
  }
  return result;
}

/* ---------- alcance de escritura por agente ---------- */

function isInside(base, target) {
  const rel = relative(base, target);
  return rel === '' || (!rel.startsWith('..') && !isAbsolute(rel));
}

export function evaluateWriteScope(input, ctx) {
  const ti = input.tool_input ?? {};
  const raw = ti.file_path ?? ti.notebook_path;
  if (typeof raw !== 'string' || raw === '') return pass();
  const target = resolve(input.cwd || ctx.root, raw);

  // El cronista va primero: no tiene ninguna exención (ni temporales).
  if (input.agent_type === 'cronista') {
    const rel = relative(ctx.root, target).split(/[\\/]/).join('/');
    return rel === 'ESTADO.md' || /^docs\/bitacora\/[^/]+\.md$/.test(rel)
      ? pass()
      : deny('el cronista solo escribe ESTADO.md y docs/bitacora/*.md.');
  }

  // Archivos propios de Claude Code (planes, memoria) y temporales: siempre permitidos.
  if (isInside(join(homedir(), '.claude'), target) || isInside(tmpdir(), target)) return pass();

  const repo = input.agent_type ? ctx.repos?.[input.agent_type] : undefined;
  if (repo) {
    const repoDir = resolve(ctx.root, '..', repo.carpeta);
    return isInside(repoDir, target)
      ? pass()
      : deny(`el agente "${input.agent_type}" solo escribe dentro de ../${repo.carpeta}. Repórtalo como dependencia.`);
  }
  return isInside(ctx.root, target)
    ? pass()
    : deny('solo los implementadores registrados escriben en los repos. Delega con /delegar.');
}

/* ---------- compuerta spec-driven ---------- */

const TAREA_RE = /^Tarea:\s*(?:specs\/)?(\d{3}-[a-z0-9]+(?:-[a-z0-9]+)*)#(T-\d{2,})\s*$/m;
const FLUJO = '/levantar → /especificar → /disenar → /desglosar → /aprobar → /delegar';

/** Ningún subagente corre con el modelo del orquestador (política en workspace.json → modelos). */
export function evaluateAgentModel(input, ctx) {
  const ti = input.tool_input ?? {};
  if (!ctx.politica) return pass();
  const orq = familia(ctx.politica.orquestador);
  const efectivo = modeloEfectivo({
    subagentType: ti.subagent_type ?? 'general-purpose',
    modeloParametro: ti.model,
    root: ctx.root,
    politica: ctx.politica,
  });
  if (efectivo !== orq) return pass();
  const sugerido = ctx.politica.revisor ?? 'sonnet';
  return deny(
    ti.model
      ? `el modelo "${ti.model}" es el del orquestador; los subagentes usan otro. Quita el parámetro model o usa "${sugerido}".`
      : `el agente "${ti.subagent_type ?? 'general-purpose'}" correría con el modelo del orquestador (${ctx.politica.orquestador}). Invócalo con model: "${sugerido}" o usa un agente del workspace.`,
  );
}

export function evaluateAgent(input, ctx) {
  const modelo = evaluateAgentModel(input, ctx);
  if (modelo.decision === 'deny') return modelo;
  const ti = input.tool_input ?? {};
  const tipo = ti.subagent_type;
  if (!tipo || !ctx.repos?.[tipo]) return pass(); // solo los implementadores registrados escriben código
  const prompt = String(ti.prompt ?? '');

  if (/^Tarea:\s*HOTFIX\b/mi.test(prompt)) {
    return ask('Implementación SIN spec aprobada (HOTFIX). Confirma solo si hay un riesgo activo en prod; la spec ligera se registra después.');
  }
  const m = prompt.match(TAREA_RE);
  if (!m) {
    return deny(`no se delega implementación sin una tarea de spec aprobada. El brief debe tener la línea "Tarea: <NNN-slug>#T-NN". Flujo: ${FLUJO}.`);
  }
  const [, specId, tareaId] = m;
  const dir = join(ctx.root, SPECS_DIR, specId);
  const st = estadoSpec(dir);
  if (!st.existe) return deny(`la spec ${specId} no existe en ${SPECS_DIR}/.`);
  if (!st.aprobada) {
    return deny(
      st.desactualizada
        ? `la spec ${specId} cambió después de aprobarse (${st.cambios.join(', ')}). Registra el cambio en su historial y vuelve a /aprobar.`
        : `la spec ${specId} no está aprobada. Termina el flujo: ${FLUJO}.`,
    );
  }
  if (st.implementada) return deny(`la spec ${specId} ya está implementada. Un cambio nuevo es una spec nueva.`);
  const tarea = buscarTarea(dir, tareaId);
  if (!tarea) return deny(`${tareaId} no existe en ${specId}/tareas.md.`);
  if (tarea.repo !== tipo) return deny(`${tareaId} es del repo "${tarea.repo}", no de "${tipo}".`);
  return pass();
}

/* ---------- entrada ---------- */

export function evaluate(input, ctx = loadContext()) {
  if (!input || typeof input !== 'object') return deny('entrada del hook no interpretable.');
  const tool = input.tool_name;
  const ti = input.tool_input ?? {};

  if (tool === 'Bash' || tool === 'PowerShell') return evaluateCommand(ti.command, ctx);
  if (tool === 'Agent' || tool === 'Task') return evaluateAgent(input, ctx);
  if (FILE_TOOLS.has(tool)) {
    const target = ti.file_path ?? ti.notebook_path;
    if (isSecretPath(target)) return deny(`archivo de secretos (${target}).`);
    if (WRITE_TOOLS.has(tool) && typeof target === 'string' && /(^|[\\/])aprobacion\.json$/i.test(target)) {
      return deny(`${APROBACION} solo lo escribe "node scripts/spec.mjs aprobar" con confirmación del usuario.`);
    }
    return WRITE_TOOLS.has(tool) ? evaluateWriteScope(input, ctx) : pass();
  }
  if (tool === 'Grep') {
    for (const v of [ti.path, ti.glob]) if (isSecretPath(v)) return deny(`búsqueda dentro de secretos (${v}).`);
  }
  return pass();
}

function main() {
  let result;
  try {
    result = evaluate(JSON.parse(readFileSync(0, 'utf8')));
  } catch {
    process.stderr.write('guard: error al evaluar la llamada; bloqueada por seguridad.\n');
    process.exit(2);
  }
  if (result.decision === 'deny') {
    process.stderr.write(`Bloqueado por la política del workspace: ${result.reason}\n`);
    process.exit(2);
  }
  if (result.decision === 'ask') {
    process.stdout.write(
      JSON.stringify({
        hookSpecificOutput: {
          hookEventName: 'PreToolUse',
          permissionDecision: 'ask',
          permissionDecisionReason: result.reason,
        },
      }),
    );
  }
  process.exit(0);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
