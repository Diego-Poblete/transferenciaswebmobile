#!/bin/bash
set -euo pipefail

fail() {
  printf '%s\n' "$1" >&2
  exit 1
}

cd -- "$(dirname -- "$0")/.."
repo='https://github.com/Diego-Poblete/transferenciaswebmobile.git'
site='https://transferenciaswebmobile.pages.dev/'
preview_site='https://diego-poblete.github.io/transferenciaswebmobile/'
mode="${1:-publish}"

[[ $# -le 1 && ( "$mode" == publish || "$mode" == --check ) ]] ||
  fail 'Uso: bash scripts/publicar-web.sh [--check]'
[[ "$(git symbolic-ref --short -q HEAD)" == main ]] ||
  fail 'Selecciona la rama main en el editor para publicar la web.'
[[ "$(git remote get-url --push origin)" == "$repo" ]] ||
  fail 'El remoto origin apunta a otro destino. Revisa el repositorio en Control de código fuente.'

git fetch --no-tags origin main
if ! git merge-base --is-ancestor origin/main HEAD; then
  [[ "$mode" == publish ]] ||
    fail 'GitHub tiene commits más recientes. La tarea de publicación intentará incorporarlos antes de subir tus archivos.'
  git merge --ff-only origin/main ||
    fail 'Git no pudo incorporar los cambios de GitHub sin conflictos. Revisa Control de código fuente y vuelve a ejecutar la tarea.'
fi

paths=(
  index.html qa.html app.js auth.js styles.css 'check (1).svg' assets _config.yml
  README_AUTH.md README_PILOTO.md supabase_schema.sql supabase_pilot.sql
  Code.gs TasasBinance.gs AGENTS.md README.md DESIGN_SYSTEM.md OPERACION.md CHANGELOG.md
  tests/operaciones.mjs .github/workflows/operaciones.yml
  .gitignore .vscode/tasks.json scripts/publicar-web.sh scripts/n8n-avisos-operador.js scripts/n8n-resenas.json
)
exclude=()
files=()
for path in "${paths[@]}"; do
  exclude+=(":(exclude,literal)$path")
  if [[ -e "$path" ]] || [[ -n "$(git ls-files -- "$path")" ]]; then
    files+=("$path")
  fi
done

# Check every unpublished commit, including files that were added and later removed.
if [[ -n "$(git rev-list -1 origin/main..HEAD -- . "${exclude[@]}")" ]]; then
  fail 'Hay commits locales con archivos fuera del alcance de la web. Revísalos en Control de código fuente antes de publicar.'
fi

if [[ "$mode" == --check ]]; then
  printf '\nCambios locales que incluiría la tarea:\n'
  git status --short --untracked-files=all -- "${files[@]}"
  printf '\nCommits locales pendientes de enviar:\n'
  git log --oneline origin/main..HEAD
  git push --dry-run origin HEAD:refs/heads/main
  printf '\nRevisión terminada. GitHub acepta la conexión de publicación.\n'
  exit 0
fi

git add -A -- "${files[@]}"
if ! git diff --cached --quiet -- "${files[@]}"; then
  git commit --only -m "Actualizar Transferencias Express ($(date +%Y-%m-%d))" -- "${files[@]}"
fi

if [[ "$(git rev-parse HEAD)" == "$(git rev-parse origin/main)" ]]; then
  printf '\nLa rama main está al día en GitHub.\nProducción (Cloudflare): %s\nVista de prueba (GitHub Pages): %s\n' "$site" "$preview_site"
  exit 0
fi

git push origin HEAD:refs/heads/main
printf '\nGitHub recibió el commit %s. Los despliegues pueden tardar unos minutos.\nProducción (Cloudflare): %s\nVista de prueba (GitHub Pages): %s\n' "$(git rev-parse --short HEAD)" "$site" "$preview_site"
