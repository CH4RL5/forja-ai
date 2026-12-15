#!/usr/bin/env node
/**
 * Comprueba que el workspace está listo para usarse:
 *  - no quedan marcadores de doble llave fuera de plantillas/ y specs/
 *  - settings.json es JSON válido y el hook existe
 *  - cada agente y skill tiene frontmatter con name (igual al archivo/carpeta) y description
 *  - hay al menos un implementador en workspace.json y cada uno tiene su archivo de agente
 *  - ningún agente que no sea implementador tiene Bash/Edit/Write
 *  - existen las plantillas de spec y docs/constitucion.md; ninguna spec aprobada fue modificada
 * Sale con código 1 si encuentra problemas.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SPECS_DIR, estadoSpec, listarSpecs, validarSpec } from './lib/spec.mjs';
import { familia, leerPolitica, modeloPara, problemasPolitica } from './lib/modelos.mjs';
import { esEntrada } from './lib/entrada.mjs';

const DEFAULT_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SKIP_DIRS = new Set(['node_modules', '.git', 'plantillas', '.revisiones', 'specs']);
const TEXT_EXT = /\.(md|json|mjs|js|ts|ya?ml|txt)$/i;

function* walk(dir) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      if (!SKIP_DIRS.has(entry)) yield* walk(full);
    } else if (TEXT_EXT.test(entry)) {
      yield full;
    }
  }
}

export function frontmatter(text) {
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!m) return null;
  const fields = {};
  for (const line of m[1].split(/\r?\n/)) {
    const kv = line.match(/^([a-zA-Z-]+):\s*(.*)$/);
    if (kv) fields[kv[1]] = kv[2].trim();
  }
  return fields;
}

export function check(root = DEFAULT_ROOT) {
  const problems = [];

  for (const file of walk(root)) {
    if (relative(root, file) === join('scripts', 'verificar-plantilla.mjs') || file.endsWith('.test.mjs')) continue;
    // En Markdown, los bloques de código (p. ej. Mermaid, cuyo hexágono es {{…}}) no son marcadores.
    let enCodigo = false;
    const lines = readFileSync(file, 'utf8').split(/\r?\n/).map((l) => {
      if (!file.endsWith('.md')) return l;
      if (/^\s*```/.test(l)) { enCodigo = !enCodigo; return ''; }
      return enCodigo ? '' : l;
    });
    lines.forEach((line, i) => {
      for (const m of line.matchAll(/\{\{[^}\n]*\}\}/g)) {
        problems.push(`${relative(root, file)}:${i + 1} marcador sin llenar ${m[0]}`);
      }
    });
  }

  const settingsPath = join(root, '.claude', 'settings.json');
  try {
    const s = JSON.parse(readFileSync(settingsPath, 'utf8'));
    if (!existsSync(join(root, '.claude', 'hooks', 'guard.mjs'))) problems.push('.claude/hooks/guard.mjs no existe');
    const hook = s.hooks?.PreToolUse?.[0];
    if (!hook) problems.push('settings.json no registra el hook PreToolUse');
    else {
      for (const t of ['Bash', 'PowerShell', 'Edit', 'Write', 'Agent']) {
        if (!new RegExp(`\\b${t}\\b`).test(hook.matcher ?? '')) problems.push(`settings.json: el matcher del hook debe incluir ${t}`);
      }
      if (hook.hooks?.[0]?.onFailure !== 'block') problems.push('settings.json: el hook debe llevar "onFailure": "block" (si no, un fallo del hook deja pasar la llamada)');
    }
    for (const k of ['allow', 'ask', 'deny']) {
      for (const regla of s.permissions?.[k] ?? []) {
        if (/^(Write|MultiEdit|NotebookEdit)\(/.test(regla)) problems.push(`settings.json: la regla ${k} "${regla}" no tiene efecto; usa Edit(...) (cubre todas las herramientas de edición)`);
      }
    }
    const politicaSettings = leerPolitica(root);
    if (s.model && familia(s.model) !== familia(politicaSettings.orquestador)) {
      problems.push(`settings.json: model "${s.model}" no coincide con modelos.orquestador "${politicaSettings.orquestador}"`);
    }
    if (!(s.hooks?.SessionStart ?? []).some((g) => (g.hooks ?? []).some((h) => /sesion\.mjs/.test(h.command ?? '')))) {
      problems.push('settings.json: falta el hook SessionStart (sesion.mjs) que reinyecta el estado tras compactar');
    }
    if (!s.permissions?.additionalDirectories?.length) problems.push('settings.json: no hay repos en additionalDirectories (usa scripts/agregar-repo.mjs)');
  } catch (err) {
    problems.push(`settings.json inválido: ${err.message}`);
  }

  let repos = {};
  try {
    repos = JSON.parse(readFileSync(join(root, '.claude', 'workspace.json'), 'utf8')).repos ?? {};
  } catch (err) {
    problems.push(`.claude/workspace.json inválido o ausente: ${err.message}`);
  }
  const politica = leerPolitica(root);
  const agentsDir = join(root, '.claude', 'agents');
  for (const [name, repo] of Object.entries(repos)) {
    if (!existsSync(join(agentsDir, `${name}.md`))) problems.push(`workspace.json: el repo "${name}" no tiene agents/${name}.md`);
    for (const k of ['carpeta', 'staging', 'prod']) if (!repo?.[k]) problems.push(`workspace.json: "${name}" sin ${k}`);
  }
  for (const f of existsSync(agentsDir) ? readdirSync(agentsDir).filter((x) => x.endsWith('.md')) : []) {
    const fm = frontmatter(readFileSync(join(agentsDir, f), 'utf8'));
    const stem = basename(f, '.md');
    if (!fm) { problems.push(`agents/${f}: sin frontmatter`); continue; }
    if (fm.name !== stem) problems.push(`agents/${f}: name "${fm.name}" no coincide con el archivo`);
    if (!fm.description) problems.push(`agents/${f}: sin description`);
    const prohibidas = stem === 'cronista' ? /\b(Bash|PowerShell|NotebookEdit|Agent)\b/ : /\b(Bash|PowerShell|Edit|Write|NotebookEdit|Agent)\b/;
    if (!(stem in repos) && (!fm.tools || prohibidas.test(fm.tools))) {
      problems.push(`agents/${f}: un agente que no implementa debe declarar tools sin Bash/PowerShell${stem === 'cronista' ? '' : '/Edit/Write'}/Agent`);
    }
    // Modelos: explícito, nunca el del orquestador, y el que asigna la política.
    if (!fm.model || fm.model === 'inherit') problems.push(`agents/${f}: sin "model" explícito (heredaría el del orquestador)`);
    else {
      if (familia(fm.model) === familia(politica.orquestador)) problems.push(`agents/${f}: usa el modelo del orquestador (${fm.model})`);
      const esperado = modeloPara(stem, politica, repos);
      if (familia(fm.model) !== familia(esperado)) problems.push(`agents/${f}: model "${fm.model}" ≠ política "${esperado}" (corre node scripts/modelos.mjs --aplicar)`);
    }
  }
  for (const p of problemasPolitica(politica, repos)) problems.push(`workspace.json: ${p}`);
  if (!existsSync(join(agentsDir, 'cronista.md'))) problems.push('falta el agente cronista (historial del workspace)');
  if (Object.keys(repos).length === 0) problems.push('no hay agentes implementadores (usa scripts/agregar-repo.mjs)');

  const skillsDir = join(root, '.claude', 'skills');
  for (const d of existsSync(skillsDir) ? readdirSync(skillsDir) : []) {
    const p = join(skillsDir, d, 'SKILL.md');
    if (!existsSync(p)) { problems.push(`skills/${d}: falta SKILL.md`); continue; }
    const fm = frontmatter(readFileSync(p, 'utf8'));
    if (!fm || fm.name !== d || !fm.description) problems.push(`skills/${d}/SKILL.md: frontmatter incompleto o name distinto de la carpeta`);
  }
  // Flujo spec-driven: plantillas, constitución y specs aprobadas intactas.
  for (const f of ['requisitos.md', 'spec-completo.md', 'spec-ligero.md', 'diseno.md', 'tareas.md']) {
    if (!existsSync(join(root, 'plantillas', 'spec', f))) problems.push(`falta plantillas/spec/${f}`);
  }
  if (!existsSync(join(root, 'docs', 'constitucion.md'))) problems.push('falta docs/constitucion.md (usa /constitucion)');
  for (const f of ['orquestacion.md', 'spec-driven.md', 'revisiones.md', 'seguridad.md']) {
    if (!existsSync(join(root, '.claude', 'rules', 'framework', f))) problems.push(`falta .claude/rules/framework/${f}`);
  }
  for (const id of listarSpecs(root)) {
    const dir = join(root, SPECS_DIR, id);
    const st = estadoSpec(dir);
    if (st.desactualizada) problems.push(`${SPECS_DIR}/${id}: modificada después de aprobarse (${st.cambios.join(', ')}); vuelve a /aprobar`);
    if (st.aprobada) {
      const { errores } = validarSpec(dir, { repos });
      if (errores.length) problems.push(`${SPECS_DIR}/${id}: aprobada pero ya no valida (${errores.length} error(es))`);
    }
  }
  return problems;
}

if (esEntrada(import.meta.url)) {
  const problems = check();
  if (problems.length) {
    console.error(`${problems.length} problema(s):\n- ${problems.join('\n- ')}`);
    process.exit(1);
  }
  console.log('Workspace listo.');
}
