import { ButtonItem, DialogButton, Field, Focusable, Navigation, PanelSection, PanelSectionRow, SliderField, ToggleField, staticClasses } from "@decky/ui";
import { addEventListener, callable, definePlugin, removeEventListener, routerHook, toaster } from "@decky/api";
import { useEffect, useState } from "react";
import { FaRobot } from "react-icons/fa";
import { enrollNewGames, Tuning } from "./lsfg";

interface Reply { ok: boolean; text: string }
interface Game { appid: string; name: string; done: string | null; backup: boolean; external?: boolean; tuned?: Tuning }
interface State {
  settings: { tdp_auto: boolean; tdp_battery_cap: number; tdp_ac_cap: number; auto_lsfg: boolean; auto_graphics: boolean };
  claude: boolean; sync_installed: boolean; tdp_error: string; optimizing: string | null;
  sync: { time?: number; os?: string; loader?: string; updated?: string[]; pending?: string[]; errors?: string[]; waiting?: boolean };
  live: { gpu?: number; cpu?: number; ac?: boolean; tdp?: number | null; watts?: number; battery?: number };
  game: { appid: string; name: string } | null;
}
const getState = callable<[], State>("get_state");
const setSetting = callable<[string, boolean | number], boolean>("set_setting");
const optimizeGame = callable<[string], Reply>("optimize_game");
const restoreGame = callable<[string], Reply>("restore_game");
const listGames = callable<[], Game[]>("list_games");
const prepareSession = callable<[string], { script: string; home: string; shortcut: number }>("prepare_session");
const setSessionShortcut = callable<[number], boolean>("set_session_shortcut");
const syncNow = callable<[], Reply>("sync_now");
const forgetLsfg = callable<[], boolean>("lsfg_forget");

const GAMES = "/claude-ally/juegos";
const toast = (title: string, body: string) => toaster.toast({ title, body });
const open = (route: string) => { Navigation.Navigate(route); Navigation.CloseSideMenus(); };

// ---------- sesión de Claude ----------
const SHORTCUT = "Claude Code";
declare const SteamClient: any;
declare const appStore: any;
const sleep = (ms: number) => new Promise((r) => window.setTimeout(r, ms));
const overview = (id: number) => (id ? appStore.GetAppOverviewByAppID(id) : null);

/** Steam solo muestra en modo juego lo que él lanza, así que Claude se abre como un juego externo. */
async function openSession(appid = "") {
  try {
    const s = await prepareSession(appid);
    let id = s.shortcut;
    if (!overview(id)) {
      id = await SteamClient.Apps.AddShortcut(SHORTCUT, s.script, s.home, "");
      for (let i = 0; i < 20 && !overview(id); i++) await sleep(250);
      if (!overview(id)) throw new Error("Steam no creó el acceso directo");
      await SteamClient.Apps.SetShortcutName(id, SHORTCUT);
      await setSessionShortcut(id);
    }
    // La ruta del plugin puede cambiar al reinstalarlo
    await SteamClient.Apps.SetShortcutExe(id, `"${s.script}"`);
    Navigation.CloseSideMenus();
    SteamClient.Apps.RunGame(overview(id).GetGameID?.() ?? overview(id).m_gameid, "", -1, 100);
  } catch (e) { toast("Claude", String((e as Error).message ?? e)); }
}

const describe = (g: Game) => [
  g.done,
  g.tuned && (g.tuned.framegen ? `Frame gen x${g.tuned.multiplier}, límite sugerido ${g.tuned.base_fps} FPS. ${g.tuned.note}` : `Sin frame gen. ${g.tuned.note}`),
].filter(Boolean).join("\n") || "Sin ajustar todavía";

function GamesPage() {
  const [games, setGames] = useState<Game[]>([]);
  const [busy, setBusy] = useState("");
  const load = () => listGames().then(setGames);
  useEffect(() => { load(); }, []);
  const act = async (g: Game, fn: (id: string) => Promise<Reply>) => {
    setBusy(g.appid);
    try { const r = await fn(g.appid); toast(g.name, r.text); } catch (e) { toast(g.name, String(e)); }
    setBusy("");
    load();
  };
  return (
    <Focusable style={{ margin: "44px 24px 0", height: "calc(100% - 92px)", overflowY: "auto" }}>
      <div className={staticClasses.Title}>Claude por juego</div>
      {games.map((g) => (
        <Field key={g.appid} label={g.name} description={busy === g.appid ? "Claude está ajustando… (1-5 min)" : describe(g)} childrenLayout="inline">
          <Focusable style={{ display: "flex", gap: 8 }}>
            <DialogButton style={{ minWidth: 0, width: 130 }} onClick={() => openSession(g.appid)}>Abrir Claude</DialogButton>
            <DialogButton style={{ minWidth: 0, width: 110 }} disabled={!!busy || g.external} onClick={() => act(g, optimizeGame)}>Gráficos</DialogButton>
            <DialogButton style={{ minWidth: 0, width: 110 }} disabled={!!busy || !g.backup} onClick={() => act(g, restoreGame)}>Restaurar</DialogButton>
          </Focusable>
        </Field>
      ))}
    </Focusable>
  );
}

let lsfgProblem = "", lsfgBusy = false;
async function checkLsfg() {
  if (lsfgBusy) return;
  lsfgBusy = true;
  try {
    const r = await enrollNewGames();
    lsfgProblem = r.problem ?? "";
    if (r.enabled.length) toast("Lossless Scaling activado", r.enabled.join(", "));
  } catch (e) {
    lsfgProblem = String((e as Error).message ?? e);
  } finally { lsfgBusy = false; }
}

function Panel() {
  const [s, setS] = useState<State | null>(null);
  const refresh = () => getState().then(setS).catch(() => {});
  useEffect(() => { refresh(); const t = window.setInterval(refresh, 2000); return () => window.clearInterval(t); }, []);
  if (!s) return <PanelSection title="Cargando…" />;
  const c = s.settings, live = s.live;
  const set = async (k: string, v: boolean | number) => { setS({ ...s, settings: { ...c, [k]: v } }); await setSetting(k, v); };
  return (
    <>
      <PanelSection title="Claude">
        {!s.claude && <PanelSectionRow><Field label="Claude Code no está instalado" description="Escritorio > Konsole: curl -fsSL https://claude.ai/install.sh | bash" /></PanelSectionRow>}
        <PanelSectionRow><ButtonItem layout="below" disabled={!s.claude} onClick={() => openSession(s.game?.appid)}
          description="Toca Espacio para hablar y otra vez para enviar, o escribe con STEAM + X.">{s.game ? `Claude en ${s.game.name}` : "Abrir Claude"}</ButtonItem></PanelSectionRow>
        <PanelSectionRow>
          <ButtonItem layout="below" disabled={!s.claude} onClick={() => open(GAMES)}
            description={s.optimizing ? `Ajustando ${s.optimizing}…` : undefined}>Elegir juego</ButtonItem>
        </PanelSectionRow>
        <PanelSectionRow>
          <ToggleField label="Gráficos automáticos" description="Tras la primera partida de cada juego. Usa tu cuota de Claude."
            checked={c.auto_graphics} onChange={(v) => set("auto_graphics", v)} />
        </PanelSectionRow>
      </PanelSection>
      <PanelSection title="Batería y potencia">
        <PanelSectionRow>
          <Field label={`${live.battery ?? "?"} % · ${live.ac ? "enchufada" : `${live.watts ?? "?"} W`}`}
            description={`GPU ${live.gpu ?? 0} % · núcleo ${live.cpu ?? 0} %${live.tdp ? ` · límite ${live.tdp} W` : ""}`} />
        </PanelSectionRow>
        <PanelSectionRow>
          <ToggleField label="Potencia automática" checked={c.tdp_auto} onChange={(v) => set("tdp_auto", v)}
            description={s.tdp_error || "Baja los vatios cuando al juego le sobran. No uses a la vez el límite TDP de Steam."} />
        </PanelSectionRow>
        {c.tdp_auto && <PanelSectionRow><SliderField label="Máximo con batería (W)" value={c.tdp_battery_cap} min={8} max={30} step={1} showValue onChange={(v) => set("tdp_battery_cap", v)} /></PanelSectionRow>}
        {c.tdp_auto && <PanelSectionRow><SliderField label="Máximo enchufada (W)" value={c.tdp_ac_cap} min={8} max={30} step={1} showValue onChange={(v) => set("tdp_ac_cap", v)} /></PanelSectionRow>}
      </PanelSection>
      <PanelSection title="Lossless Scaling">
        <PanelSectionRow>
          <ToggleField label="Activar en juegos nuevos" checked={c.auto_lsfg} description={lsfgProblem || "Claude elige el perfil de cada juego. Usa tu cuota."}
            onChange={(v) => { set("auto_lsfg", v); if (v) checkLsfg(); }} />
        </PanelSectionRow>
        <PanelSectionRow><ButtonItem layout="below" onClick={async () => { await forgetLsfg(); await checkLsfg(); refresh(); }}>Aplicar a todos ahora</ButtonItem></PanelSectionRow>
      </PanelSection>
      {s.sync_installed && <PanelSection title="Actualizaciones">
        <PanelSectionRow>
          <Field label={`Decky ${s.sync.loader ?? "?"}`} description={
            s.sync.errors?.length ? s.sync.errors.join(" · ")
            : s.sync.waiting ? `Al cerrar el juego: ${s.sync.pending?.join(", ")}`
            : s.sync.updated?.length ? `Actualizado: ${s.sync.updated.join(", ")}`
            : s.sync.time ? `Todo al día (${new Date(s.sync.time * 1000).toLocaleString()})` : "Sin revisar todavía"} />
        </PanelSectionRow>
        <PanelSectionRow>
          <ButtonItem layout="below" onClick={async () => { const r = await syncNow(); toast("Actualizaciones", r.text); }}>Actualizar Decky y plugins</ButtonItem>
        </PanelSectionRow>
      </PanelSection>}
    </>
  );
}

export default definePlugin(() => {
  routerHook.addRoute(GAMES, GamesPage, { exact: true });
  const doneListener = addEventListener<[string, boolean, string]>("graphics_done", (name, ok, text) => toast(ok ? `Gráficos: ${name}` : `Gráficos: ${name} (error)`, text));
  const auto = () => getState().then((s) => { if (s.settings.auto_lsfg && !s.game) checkLsfg(); }).catch(() => {});
  const first = window.setTimeout(auto, 20000), timer = window.setInterval(auto, 60000);
  return {
    name: "Claude Ally",
    titleView: <div className={staticClasses.Title}>Claude Ally</div>,
    content: <Panel />,
    icon: <FaRobot />,
    onDismount() {
      window.clearTimeout(first);
      window.clearInterval(timer);
      removeEventListener("graphics_done", doneListener);
      routerHook.removeRoute(GAMES);
    },
  };
});
