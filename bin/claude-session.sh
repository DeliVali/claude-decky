#!/bin/bash
# Abre Claude Code en la carpeta elegida desde el plugin. Lo lanza Steam como juego externo para que se vea en modo juego.
unset LD_PRELOAD LD_LIBRARY_PATH          # la superposición de Steam no sirve dentro de una terminal
export PATH="$HOME/.local/bin:$PATH"
here="$(dirname "$(readlink -f "$0")")"
state="${CLAUDE_ALLY_STATE:-$HOME/homebrew/data/claude-ally/session}"
dir="$(cat "$state/dir" 2>/dev/null)"
[ -d "$dir" ] || dir="$HOME"
args=(--settings "$here/session-settings.json")
[ -s "$state/context" ] && args+=(--append-system-prompt "$(cat "$state/context")")
# En modo juego no hay teclado a la vista: se pide a Steam que lo muestre cuando la ventana ya está abierta.
if [ -n "$GAMESCOPE_WAYLAND_DISPLAY" ] && [ -p "$HOME/.steam/steam.pipe" ]; then
  (sleep 4; echo "steam steam://open/keyboard" >"$HOME/.steam/steam.pipe") &
fi
run='cd "$1" && shift && { claude "$@" || { echo; read -rp "Claude se cerró con un error. Pulsa Intro para salir."; }; }'
if command -v konsole >/dev/null; then
  exec konsole --separate --fullscreen --hide-menubar --hide-toolbars --hide-tabbar -p "Font=Hack,${CLAUDE_ALLY_FONT:-16}" -e bash -c "$run" _ "$dir" "${args[@]}"
fi
exec xterm -fullscreen -fa Monospace -fs "${CLAUDE_ALLY_FONT:-16}" -e bash -c "$run" _ "$dir" "${args[@]}"
