# Claude Ally

Plugin de [Decky Loader](https://decky.xyz) que abre [Claude Code](https://claude.com/claude-code) **dentro de la carpeta de cada juego**, sin salir del modo juego. Le hablas o le escribes: «instálame este mod», «este juego se cierra al abrir», «¿qué Proton le va mejor?».

> No oficial. Sin relación con Anthropic, Valve, ASUS ni Decky. La mayor parte del código se escribió con Claude.

*[English below](#english)*

## Qué hace

- **Abrir Claude** en la carpeta del juego que tengas abierto, o en la del que elijas de la lista. También en juegos externos.
- **Texto o voz**: toca `Espacio` para hablar y otra vez para enviar, o escribe con el teclado de Steam, que se abre solo (si lo cierras: `STEAM + X`; en la ROG Ally, mantén pulsado *Command Center*).
- **Gráficos**: Claude edita copias de los archivos de configuración del juego; el plugin las valida, guarda los originales y permite restaurarlos. No toca la carpeta de juegos con anti-trampas.
- **Lossless Scaling por juego**: elige multiplicador, *flow scale* y FPS base con el plugin [Decky LSFG-VK](https://github.com/xXJSONDeruloXx/decky-lsfg-vk).
- **Potencia automática**: baja los vatios cuando al juego le sobran (SteamOS, mediante `steamosctl`).

## Requisitos

- SteamOS con Decky Loader. Hecho en una ROG Ally (Z1 Extreme) con SteamOS 3.9; no se ha probado en otros equipos.
- Claude Code instalado y con sesión iniciada: `curl -fsSL https://claude.ai/install.sh | bash`. Usa tu cuenta y tu cuota.
- Para el frame gen: Lossless Scaling comprado en Steam y el plugin Decky LSFG-VK.

## Instalar

Decky → ajustes → *Desarrollador* → *Instalar plugin desde ZIP* → el archivo de [Releases](../../releases).

La primera vez en cada carpeta, Claude pregunta si confías en ella: elige **Yes**.

## Conviene saber

- En la sesión, Claude pide permiso antes de ejecutar comandos o cambiar archivos. Lee lo que apruebas.
- Los ajustes automáticos (gráficos y frame gen) funcionan sin terminal, con una lista cerrada de herramientas, y se pueden desactivar.
- No pongas mods en juegos en línea con anti-trampas: pueden costarte la cuenta.
- El plugin no recoge datos. Los nombres de los juegos y los archivos de configuración que se ajustan se envían a Claude con tu cuenta.

## Compilar

```bash
npm install --legacy-peer-deps
npm run check && npm run build
```

---

## English

A [Decky Loader](https://decky.xyz) plugin that opens [Claude Code](https://claude.com/claude-code) **inside a game's folder** without leaving Gaming Mode, using text or voice, to install mods and fix compatibility issues.

Unofficial; not affiliated with Anthropic, Valve, ASUS or Decky. Most of the code was written with Claude.

- Opens Claude in the running game's folder or any installed game, including non-Steam ones.
- Optional: graphics tuning with backups, per-game Lossless Scaling profiles (needs Decky LSFG-VK), automatic TDP.
- Needs SteamOS, Decky and a logged-in Claude Code; it uses your own account and quota. Only tested on a ROG Ally (Z1 Extreme).
- Install: Decky → Settings → Developer → Install plugin from ZIP, using the file in [Releases](../../releases).
- The interface is in Spanish. Contributions for other languages are welcome.

## Licencia / License

[BSD-3-Clause](LICENSE)
