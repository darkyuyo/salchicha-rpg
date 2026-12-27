import { randomUUID } from 'node:crypto';
import * as vscode from 'vscode';
import { abilityBlock } from '../engine/abilities';
import { CLASSES } from '../engine/classes';
import { DiagnosticsTracker } from '../engine/diagnostics';
import { BOSS_NAMES } from '../engine/flavor';
import { DEFAULT_DAILY_XP_CAP, MAX_LEVEL, maxHp } from '../engine/progression';
import { systemRng } from '../engine/rng';
import { type AbilitySlot, type Effect, type GameEvent } from '../engine/types';
import { toSnapshot, trimEffects, type HostMessage } from '../shared/messages';
import { Game } from './game';
import { watchCommits } from './git';
import { WindowLock } from './lock';
import { PanelProvider, VIEW_ID } from './panel';
import { loadSalt, ProblemWatcher } from './problems';
import { SaveStore } from './store';
import { watchTests } from './tests';
import { exportSave, importSave, resetSave } from './transfer';

const TICK_MS = 1_000;
const TICKS_PER_SYNC = 2;
const IDLE_MS = 2 * 60_000;
const ASSISTED_SHARE: Record<string, number> = { none: 0, half: 0.5, full: 1 };

let game: Game | undefined;

export function activate(context: vscode.ExtensionContext): { game: Game } | undefined {
  const dir = context.globalStorageUri.fsPath;
  const id = randomUUID();
  const settings = () => vscode.workspace.getConfiguration('salchichaRpg');
  const focusMode = () => settings().get('focusMode', false);
  const output = vscode.window.createOutputChannel('Salchicha RPG');
  const tracker = new DiagnosticsTracker();
  const store = new SaveStore(dir, id);
  let lastActivity = 0;

  const status = vscode.window.createStatusBarItem('salchichaRpg.status', vscode.StatusBarAlignment.Right, 50);
  status.name = 'Salchicha RPG';
  status.command = 'salchichaRpg.openPanel';

  const current = new Game({
    store,
    lock: new WindowLock(dir, id),
    rng: systemRng,
    clock: Date.now,
    dailyXpCap: () => settings().get('dailyXpCap', DEFAULT_DAILY_XP_CAP),
    liveEnemies: () => tracker.liveEnemies(),
    onUpdate: (effects) => refresh(effects),
    onError: (error) => output.appendLine(`No se pudo guardar: ${error instanceof Error ? error.message : 'error desconocido'}`),
  });
  game = current;

  const message = (effects: Effect[]): HostMessage => ({
    type: 'update',
    snapshot: toSnapshot(current.state, current.owner, {
      animations: settings().get('animations', true) && !focusMode(),
      sounds: settings().get('sounds', false) && !focusMode(),
    }),
    effects: trimEffects(effects),
  });

  const play = (event: GameEvent): void => {
    current.sync(vscode.window.state.focused);
    if (current.owner) current.dispatch([event]);
    else void vscode.window.showInformationMessage('Tu perro está jugando en otra ventana. Vuelve a intentarlo en unos segundos.');
  };
  const panel = new PanelProvider(context.extensionUri, () => message([]), (event) => {
    if (event.type === 'REMOVE_DOG') void removeDog(event.id);
    else if (event.type === 'RETIRE') void retire();
    else play(event);
  });

  function refresh(effects: Effect[]): void {
    panel.post(message(effects));
    updateStatus();
    if (!settings().get('notifications', true) || focusMode()) return;
    const name = current.state.dog?.name ?? 'Tu perro';
    const news = effects.flatMap((effect) => {
      if (effect.type === 'levelUp') return [`¡${name} llegó al nivel ${effect.level}!`];
      if (effect.type === 'retire') return [`¡${name} se jubila con honores y vuelve al nivel 1!`];
      if (effect.type === 'bossSpawn') return [`¡Aparece ${BOSS_NAMES[effect.kind]}!`];
      if (effect.type === 'bossDown') return [`¡${name} venció a ${BOSS_NAMES[effect.kind]}!`];
      return [];
    });
    if (news.length > 0) void vscode.window.showInformationMessage(news.join(' '));
  }

  function updateStatus(): void {
    const { dog, activeClass, classes, sleepUntil } = current.state;
    const progress = activeClass && classes[activeClass];
    if (!dog || !activeClass || !progress) {
      status.text = '$(heart) Crea tu salchicha';
      status.tooltip = 'Abrir Salchicha RPG';
    } else {
      const hp = `${progress.hp}/${maxHp(activeClass, progress)}`;
      status.text = `${sleepUntil === null ? '$(heart)' : '$(debug-pause)'} ${CLASSES[activeClass].name} Nv ${progress.level} · ${hp}`;
      status.tooltip = `${dog.name}, ${CLASSES[activeClass].name} de nivel ${progress.level}. Vida ${hp}.${sleepUntil === null ? '' : ' Está durmiendo.'}`;
    }
    status.accessibilityInformation = { label: `Salchicha RPG: ${status.tooltip}` };
  }

  async function removeDog(id: number): Promise<void> {
    const { state } = current;
    const name = (id === state.dogId ? state : state.kennel.find((entry) => entry.id === id))?.dog?.name;
    if (!name) return;
    const detail = 'Se pierden sus niveles y objetos. No se puede deshacer.';
    if ((await vscode.window.showWarningMessage(`¿Eliminar a ${name}?`, { modal: true, detail }, 'Eliminar')) === 'Eliminar') play({ type: 'REMOVE_DOG', id });
  }

  async function retire(): Promise<void> {
    const { dog, dogId, activeClass, classes } = current.state;
    if (!dog || !activeClass || (classes[activeClass]?.level ?? 0) < MAX_LEVEL) return;
    const detail = `${CLASSES[activeClass].name} vuelve al nivel 1 y pierde sus talentos y su subclase. Conserva los objetos y las croquetas. No se puede deshacer.`;
    if ((await vscode.window.showWarningMessage(`¿Jubilar a ${dog.name} con honores?`, { modal: true, detail }, 'Jubilar')) !== 'Jubilar') return;
    // Another window may have changed the dog while the question was open.
    current.sync(vscode.window.state.focused);
    if (current.state.dogId === dogId) play({ type: 'RETIRE' });
  }

  async function changeDog(): Promise<void> {
    const { kennel } = current.state;
    if (kennel.length === 0) {
      void vscode.window.showInformationMessage('No hay otro perro todavía. Adopta uno con el botón "Perros" del panel.');
      return void vscode.commands.executeCommand(`${VIEW_ID}.focus`);
    }
    const items = kennel.map(({ id, dog, activeClass, classes }) => ({
      id,
      label: dog?.name ?? '',
      description: activeClass ? `${CLASSES[activeClass].name}, nivel ${classes[activeClass]?.level ?? 1}` : '',
    }));
    const choice = await vscode.window.showQuickPick(items, { title: 'Cambiar de perro', placeHolder: `Ahora juega ${current.state.dog?.name}` });
    if (choice) play({ type: 'SWITCH_DOG', id: choice.id });
  }

  function useAbility(slot: AbilitySlot): void {
    const { activeClass, classes, sleepUntil, enemies, boss } = current.state;
    const progress = activeClass && classes[activeClass];
    if (!activeClass || !progress) return void vscode.commands.executeCommand(`${VIEW_ID}.focus`);
    const scene = { now: Date.now(), asleep: sleepUntil !== null, hasTarget: boss !== null || Object.keys(enemies).length > 0 };
    const reason = abilityBlock(activeClass, progress, slot, scene);
    if (reason) void vscode.window.setStatusBarMessage(`${CLASSES[activeClass][slot].name}: ${reason}`, 4000);
    else play({ type: 'USE_ABILITY', slot });
  }

  const active = (): void => void (lastActivity = Date.now());
  const saving = new Set<string>();
  context.subscriptions.push(
    output,
    status,
    new ProblemWatcher(tracker, loadSalt(dir), (events) => current.dispatch(events), () => ASSISTED_SHARE[settings().get('assistedXp', 'half')] ?? 0.5),
    vscode.window.registerWebviewViewProvider(VIEW_ID, panel),
    vscode.commands.registerCommand('salchichaRpg.openPanel', () => vscode.commands.executeCommand(`${VIEW_ID}.focus`)),
    vscode.commands.registerCommand('salchichaRpg.changeDog', changeDog),
    vscode.commands.registerCommand('salchichaRpg.useAbility', () => useAbility('ability')),
    vscode.commands.registerCommand('salchichaRpg.useUltimate', () => useAbility('ultimate')),
    vscode.commands.registerCommand('salchichaRpg.toggleFocusMode', async () => {
      const on = !focusMode();
      await settings().update('focusMode', on, vscode.ConfigurationTarget.Global);
      vscode.window.setStatusBarMessage(on ? 'Modo concentración activado: el perro juega en silencio.' : 'Modo concentración desactivado.', 4000);
    }),
    vscode.commands.registerCommand('salchichaRpg.exportSave', () => exportSave(current)),
    vscode.commands.registerCommand('salchichaRpg.importSave', (source?: unknown) => importSave(current, source instanceof vscode.Uri ? source : undefined)),
    vscode.commands.registerCommand('salchichaRpg.resetSave', () => resetSave(current)),
    watchTests(() => settings().get<string[]>('testCommands', []), () => current.dispatch([{ type: 'TESTS_PASSED' }])),
    watchCommits(() => current.dispatch([{ type: 'COMMIT_CREATED' }])),
    vscode.window.onDidChangeTextEditorSelection(active),
    vscode.workspace.onDidChangeTextDocument(({ document }) => {
      if (document.uri.scheme !== 'output') active();
    }),
    vscode.workspace.onWillSaveTextDocument(({ document }) => {
      if (document.isDirty) saving.add(document.uri.toString());
    }),
    vscode.workspace.onDidSaveTextDocument(({ uri }) => {
      if (saving.delete(uri.toString())) current.dispatch([{ type: 'FILE_SAVED' }]);
    }),
    vscode.workspace.onDidChangeConfiguration((event) => {
      if (event.affectsConfiguration('salchichaRpg')) refresh([]);
    }),
    vscode.window.onDidChangeWindowState(({ focused }) => current.sync(focused)),
  );

  let ticks = 0;
  const timer = setInterval(() => {
    if (++ticks % TICKS_PER_SYNC === 0) current.sync(vscode.window.state.focused);
    const now = Date.now();
    current.dispatch([...tracker.tick(now), { type: 'TICK', active: now - lastActivity < IDLE_MS && !focusMode() }]);
  }, TICK_MS);
  context.subscriptions.push({ dispose: () => clearInterval(timer) });

  current.sync(vscode.window.state.focused);
  updateStatus();
  status.show();
  if (current.loadStatus === 'recovered') {
    void vscode.window.showWarningMessage('La partida de Salchicha RPG estaba dañada y se recuperó desde el respaldo.');
  } else if (current.loadStatus === 'lost') {
    void vscode.window.showWarningMessage('La partida de Salchicha RPG no se pudo leer. Se guardó una copia y empieza una nueva.');
  }
  return context.extensionMode === vscode.ExtensionMode.Test ? { game: current } : undefined;
}

export function deactivate(): void {
  game?.dispose();
  game = undefined;
}
