---
name: agregar-repo
description: Registra uno o varios repos hermanos en el workspace desde Claude Code - detecta stack, comando de verificación, ramas y remoto; confirma lo dudoso con el usuario; crea el agente implementador y redacta las reglas del repo. Úsala cuando el usuario quiera agregar, conectar o registrar un repo, o al configurar un workspace nuevo.
---
# /agregar-repo [carpeta]

Los datos técnicos los detecta un script; tú no adivinas un comando de pruebas ni una rama.

## 1. Encontrar el repo
- Con carpeta: `node scripts/detectar-repo.mjs <carpeta>`.
- Sin carpeta: `node scripts/detectar-repo.mjs --todas`. Lista las carpetas hermanas con git que no están
  registradas; pregunta cuáles agregar (AskUserQuestion, selección múltiple).
- Si el repo todavía no está clonado junto al workspace, pide la URL y propón:
  `git clone <url> ../<carpeta>`. Corre el clon solo con confirmación del usuario.

## 2. Confirmar con el usuario
Muestra por repo una tabla con lo detectado: parte, stack, comando de verificación, rama de staging,
rama de prod, remoto y si tiene CLAUDE.md. Después:
- Cada línea de `dudas` se convierte en pregunta, con opciones cuando existan.
- Pregunta siempre por el **comando de verificación**, aunque se haya detectado: es lo que el implementador
  corre antes de entregar. Ofrece el detectado como primera opción.
- Modelo del implementador: el de la política (`node scripts/modelos.mjs`). Pregúntalo solo si el usuario
  menciona costos o un repo crítico. Nunca el del orquestador.
- Si el repo no tiene CLAUDE.md, díselo: lo puede crear corriendo `/init` dentro de ese repo. Este
  workspace no escribe en los repos.

## 3. Registrar
```bash
node scripts/agregar-repo.mjs --parte <parte> --carpeta <carpeta> --stack "<stack>" \
  --verificar "<comando>" --repo <dueño/repo> --staging <rama> --prod <rama> [--modelo <modelo>]
```
Claude Code pide confirmación: el comando cambia permisos y directorios del workspace. Si falla por un
nombre reservado o repetido, propone otro nombre de parte y pregunta.

## 4. Reglas del repo
`agregar-repo` crea `.claude/rules/repos/<parte>.md` con marcadores. Llénalo así:
1. Lee el CLAUDE.md, el README y la estructura de carpetas del repo. Para un repo grande, lanza
   `analista` con `model: "sonnet"`.
2. Redacta propuestas para **Convenciones** y **Contratos con otras partes** a partir de lo que leíste,
   citando de dónde sale cada punto.
3. Para **Zonas sensibles** y **Prohibido**, propone candidatos con su motivo (auth, pagos, migraciones,
   datos personales), pero son decisiones del usuario: pregúntalas.
4. Muestra el archivo completo antes de escribirlo. Menos de 40 líneas y sin marcadores pendientes.

## 5. Cerrar
1. `npx github:CH4RL5/framework-ai doctor .` (o `node scripts/verificar-plantilla.mjs`) sin errores
   para ese repo.
2. Si es el primer repo, recuerda llenar los marcadores de `CLAUDE.md` y correr `/constitucion`.
3. `/bitacora`: qué repos se registraron, con qué ramas y comando de verificación.
4. Dile al usuario que **reinicie la sesión de Claude Code**: el agente nuevo se carga al iniciar.
