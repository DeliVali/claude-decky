// Activa Lossless Scaling en juegos nuevos usando el backend del plugin Decky LSFG-VK.
import { callable } from "@decky/api";

const LSFG = "Decky LSFG-VK";
const WRAPPER = "~/.lsfg";
const seen = callable<[], string[]>("lsfg_seen");
const mark = callable<[string], boolean>("lsfg_mark");

export interface Tuning {
  framegen: boolean; multiplier: number; flow_scale: number; performance_mode: boolean;
  base_fps: number; env: string[]; args: string[]; note: string;
}
const tune = callable<[{ appid: string; name: string }[]], Record<string, Tuning>>("lsfg_tune");

declare const DeckyBackend: { call: (route: string, ...args: any[]) => Promise<any> };
declare const SteamClient: any;

const lsfg = (method: string, ...args: any[]) => DeckyBackend.call("loader/call_plugin_method", LSFG, method, ...args);

const WORKAROUNDS = {
  dxvkFrameRate: 0, disableGamescopeWsi: true, disableHdr: true,
  disableSteamdeckMode: false, disableVkbasalt: false, enableZink: false,
};
// Perfil de reserva si Claude no responde: el autor de lsfg-vk aconseja 85-100 % de flujo con modo rendimiento
const PROFILE = {
  multiplier: 2, flow_scale: 0.85, performance_mode: true, pacing_mode: "vsync",
  override_present_mode: true, preserve_swapchain_image_count: false,
};

function readOptions(appid: number, nonSteam: boolean): Promise<string> {
  return new Promise((resolve, reject) => {
    let reg: any, done = false;
    const finish = (fn: () => void) => {
      if (done) return;
      done = true;
      window.clearTimeout(timer);
      window.setTimeout(() => reg?.unregister?.(), 0);
      fn();
    };
    const timer = window.setTimeout(() => finish(() => reject(new Error("Steam no respondió"))), 5000);
    reg = SteamClient.Apps.RegisterForAppDetails(appid, (d: any) =>
      finish(() => resolve((nonSteam ? d?.strShortcutLaunchOptions : d?.strLaunchOptions) || "")));
  });
}

/** Quita el lanzador antiguo (~/lsfg) y antepone el nuevo, conservando el resto de opciones. */
export function withWrapper(options: string): { value: string; addedCommand: boolean } {
  let o = options.replace(/(^|\s)(?:~|\/(?:var\/)?home\/[^/\s]+)\/lsfg(?=\s|$)/g, "$1").replace(/\s+/g, " ").trim();
  if (o.includes(`${WRAPPER} %command%`)) return { value: o, addedCommand: false };
  if (/%command%/i.test(o)) return { value: o.replace(/%command%/i, `${WRAPPER} %command%`), addedCommand: false };
  return { value: `${WRAPPER} %command%${o ? ` ${o}` : ""}`, addedCommand: true };
}

/** Añade variables antes de %command% y argumentos al final, sin repetir ni pisar lo que ya hubiera. */
export function withLaunch(options: string, env: string[], args: string[]): string {
  let o = options.trim();
  const has = (t: string) => o.split(/\s+/).includes(t);
  const newEnv = env.filter((e) => !new RegExp(`(^|\\s)${e.split("=")[0]}=`).test(o));
  const newArgs = args.filter((a) => !has(a));
  if (newEnv.length && !/%command%/i.test(o)) o = `%command%${o ? ` ${o}` : ""}`;
  return [...newEnv, o, ...newArgs].filter(Boolean).join(" ");
}

export interface LsfgResult { enabled: string[]; problem?: string }

export async function enrollNewGames(): Promise<LsfgResult> {
  const enabled: string[] = [];
  let installed: any;
  try {
    installed = await lsfg("check_lsfg_vk_installed");
  } catch {
    return { enabled, problem: "Falta el plugin Decky LSFG-VK" };
  }
  const branch = await lsfg("get_lossless_scaling_branch_status");
  if (!branch?.installed) return { enabled, problem: "Instala Lossless Scaling desde Steam" };
  if (branch.needs_switch) return { enabled, problem: "Lossless Scaling → Propiedades → Betas → elige «lsfg-vk»" };
  if (!installed?.installed) {
    const r = await lsfg("install_lsfg_vk");
    if (!r?.success) return { enabled, problem: r?.error || "No se pudo instalar LSFG-VK" };
  }
  const [games, configs, already] = await Promise.all([lsfg("get_installed_games"), lsfg("get_game_configs"), seen()]);
  if (!games?.success || !configs?.success) return { enabled, problem: games?.error || configs?.error || "LSFG-VK no responde" };
  const configured = new Set((configs.games || []).map((g: any) => String(g.appid)));
  // Cada juego se activa una sola vez: si luego lo quitas a mano, se respeta.
  const pending = (games.games || []).filter((g: any) =>
    !configured.has(String(g.appid)) && !already.includes(String(g.appid)) && !g.isFlatpakShortcut && g.name !== "Claude Code");
  if (!pending.length) return { enabled };
  let tuned: Record<string, Tuning> = {}, problem: string | undefined;
  try {
    tuned = await tune(pending.map((g: any) => ({ appid: String(g.appid), name: g.name })));
  } catch (e) {
    problem = `Perfil general; Claude no respondió: ${(e as Error).message}`;
  }
  for (const g of pending) {
    const id = String(g.appid), t = tuned[id];
    const appid = Number(id), non = !!g.nonSteam;
    const set = (v: string) => non ? SteamClient.Apps.SetShortcutLaunchOptions(appid, v) : SteamClient.Apps.SetAppLaunchOptions(appid, v);
    let before: string | null = null;
    try {
      before = await readOptions(appid, non);
      if (t && !t.framegen) {
        const value = withLaunch(before, t.env, t.args);
        if (value !== before) await set(value);
        await mark(id);
        continue;
      }
      const next = withWrapper(before);
      const value = withLaunch(next.value, t?.env ?? [], t?.args ?? []);
      if (value !== before) await set(value);
      const state = await lsfg("set_workaround_state", id, WORKAROUNDS, next.addedCommand, non);
      if (!state?.success) throw new Error(state?.error || "estado");
      const cfg = await lsfg("update_game_config", id, g.name,
        t ? { ...PROFILE, multiplier: t.multiplier, flow_scale: t.flow_scale, performance_mode: t.performance_mode } : PROFILE);
      if (!cfg?.success) throw new Error(cfg?.error || "perfil");
      await mark(id);
      enabled.push(g.name);
    } catch (e) {
      console.error("[Claude Ally] LSFG", g.name, e);
      if (before !== null) await set(before);
      return { enabled, problem: `${g.name}: ${(e as Error).message}` };
    }
  }
  return { enabled, problem };
}
