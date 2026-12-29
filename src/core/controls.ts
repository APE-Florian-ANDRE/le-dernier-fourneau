/** Commandes : quelle touche fait quoi, quel appareil est en main, et comment le nommer à l'écran. Sans DOM.
 * Le jeu raisonne en touches d'origine (`KeyE`, `Space`) ; ce fichier traduit celles que le joueur a choisies. */
import type { Settings } from './types';

export type ActionId = 'avant' | 'arriere' | 'gauche' | 'droite' | 'courir' | 'doux' | 'esquive' | 'saut' | 'action' | 'estoc' | 'arme' | 'vague' | 'journal';
export type Keys = Partial<Record<ActionId, string>>;
export const ACTIONS: readonly { id: ActionId; code: string; what: string }[] = [
  { id: 'avant', code: 'KeyW', what: 'Avancer' }, { id: 'arriere', code: 'KeyS', what: 'Reculer' },
  { id: 'gauche', code: 'KeyA', what: 'Aller à gauche' }, { id: 'droite', code: 'KeyD', what: 'Aller à droite' },
  { id: 'courir', code: 'ShiftLeft', what: 'Courir' }, { id: 'doux', code: 'KeyX', what: 'Marcher à pas légers, hors combat' }, { id: 'esquive', code: 'Space', what: 'Esquiver la nuit, sauter au village' },
  { id: 'saut', code: 'KeyC', what: 'Sauter pendant la nuit' }, { id: 'action', code: 'KeyE', what: 'Compétence la nuit, interagir au village' },
  { id: 'estoc', code: 'KeyF', what: 'Estoc' }, { id: 'arme', code: 'KeyR', what: 'Regarder son arme de près' },
  { id: 'vague', code: 'KeyG', what: 'Appeler la vague suivante' }, { id: 'journal', code: 'KeyJ', what: 'Journal des quêtes, au village' },
];
/** Échap, Entrée, Tab, les flèches et les touches de fonction gardent leur rôle. */
export const bindable = (code: string): boolean => /^(Key[A-Z]|Digit\d|Numpad(\d|Add|Subtract|Multiply|Divide|Decimal)|Space|ShiftLeft|Backquote|Minus|Equal|BracketLeft|BracketRight|Backslash|Semicolon|Quote|Comma|Period|Slash|IntlBackslash)$/.test(code);
/** Les deux Maj n'en font qu'une. */
const one = (code: string): string => (code === 'ShiftRight' ? 'ShiftLeft' : code);
const own = (id: ActionId): string => ACTIONS.find((a) => a.id === id)!.code;
export const codeOf = (keys: Keys, id: ActionId): string => keys[id] ?? own(id);
/** Touche physique → touche d'origine que le jeu attend ; vide si le joueur lui a retiré son rôle. */
export function canon(keys: Keys, code: string): string {
  const c = one(code);
  for (const a of ACTIONS) if (codeOf(keys, a.id) === c) return a.code;
  return ACTIONS.some((a) => a.code === c) ? '' : c;
}
/** Donne une touche à une action. Si une autre s'en servait, elles échangent : aucune ne reste sans touche. */
export function rebind(keys: Keys, id: ActionId, code: string): Keys {
  const c = one(code); if (!bindable(c)) return keys;
  const all = Object.fromEntries(ACTIONS.map((a) => [a.id, codeOf(keys, a.id)])) as Record<ActionId, string>, was = all[id];
  for (const a of ACTIONS) if (all[a.id] === c) all[a.id] = was;
  all[id] = c;
  return trim(all);
}
/** Ne garde que ce qui diffère de l'origine. */
const trim = (all: Record<ActionId, string>): Keys => Object.fromEntries(ACTIONS.filter((a) => all[a.id] !== a.code).map((a) => [a.id, all[a.id]]));
/** Relit une sauvegarde : une touche inconnue ou en double rend tout l'ensemble à l'origine. */
export function cleanKeys(v: unknown): Keys {
  if (typeof v !== 'object' || v === null) return {};
  const raw = v as Record<string, unknown>, all = Object.fromEntries(ACTIONS.map((a) => { const c = raw[a.id]; return [a.id, typeof c === 'string' && bindable(c) ? c : a.code]; })) as Record<ActionId, string>;
  // Réglage d'avant les pas légers : si leur touche était déjà prise, ils en reçoivent une libre et le joueur garde tout le reste.
  if (raw.doux === undefined) { const used = new Set(ACTIONS.filter((a) => a.id !== 'doux').map((a) => all[a.id])); all.doux = ['KeyX', 'KeyV', 'KeyB', 'KeyN'].concat(ACTIONS.map((a) => a.code)).find((c) => !used.has(c)) ?? all.doux; }
  return new Set(Object.values(all)).size === ACTIONS.length ? trim(all) : {};
}

/* ---------- appareil en main ---------- */
export type Brand = 'xbox' | 'playstation';
/** Ce que la manette tient. `move` : stick gauche, x à droite, y vers l'avant, longueur 0 à 1. */
/** Un stick presque droit est droit : pas de recul ni d'esquive de travers pour un pouce mal posé. */
export const straight = (x: number, y: number): [number, number] => { const l = Math.hypot(x, y) * 0.3; return [Math.abs(x) < l ? 0 : x, Math.abs(y) < l ? 0 : y]; };
export const controls = { device: 'clavier' as 'clavier' | 'manette', brand: 'xbox' as Brand, move: { x: 0, y: 0 } };

/** Lettres vues au clavier : la touche physique KeyW porte un Z en AZERTY. */
const letters = new Map<string, string>([['KeyW', 'Z'], ['KeyA', 'Q'], ['KeyQ', 'A'], ['KeyZ', 'W'], ['KeyM', ','], ['Semicolon', 'M']]);
/** Retient ce que la touche écrit vraiment ; vrai si on l'ignorait. */
export function learn(code: string, char: string): boolean {
  if ([...char].length !== 1 || char === ' ' || /^(Digit|Numpad)/.test(code)) return false;
  const c = char.toLocaleUpperCase('fr'); if (letters.get(code) === c) return false;
  letters.set(code, c); return true;
}
const NAMES: Record<string, string> = { Space: 'Espace', ShiftLeft: 'Maj', NumpadAdd: 'Pavé +', NumpadSubtract: 'Pavé -', NumpadMultiply: 'Pavé *', NumpadDivide: 'Pavé /', NumpadDecimal: 'Pavé .', Backquote: '²', Minus: ')', Equal: '=', BracketLeft: '^', BracketRight: '$', Backslash: '*', Quote: 'ù', Comma: ';', Period: ':', Slash: '!', IntlBackslash: '<' };
export const keyName = (code: string): string => letters.get(code) ?? NAMES[code] ?? code.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Pavé ');

export type HintId = ActionId | 'frapper' | 'garder' | 'pause' | 'valider' | 'retour';
/** Numéros de la disposition « standard » des navigateurs. */
export const PAD: Readonly<Partial<Record<HintId, number>>> = { esquive: 0, valider: 0, saut: 1, retour: 1, action: 2, vague: 3, courir: 4, estoc: 5, garder: 6, frapper: 7, journal: 8, pause: 9, arme: 12 };
const BUTTONS: Record<Brand, readonly string[]> = {
  xbox: ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'Vue', 'Menu', 'L3', 'R3', 'Croix haut'],
  playstation: ['Croix', 'Rond', 'Carré', 'Triangle', 'L1', 'R1', 'L2', 'R2', 'Create', 'Options', 'L3', 'R3', 'Flèche haut'],
};
export const padName = (n: number, brand: Brand = controls.brand): string => BUTTONS[brand][n] ?? `Bouton ${n + 1}`;
type Bound = Pick<Settings, 'keys' | 'swapMouse'>;
let bound: Bound = { keys: {}, swapMouse: false };
/** Réglages à lire pour nommer les commandes : ceux du jeu en cours. */
export const readFrom = (s: Bound): void => { bound = s; };
/** Nom de la commande sur l'appareil en main. */
export function hint(id: HintId): string {
  if (controls.device === 'manette') return id === 'avant' || id === 'arriere' || id === 'gauche' || id === 'droite' || id === 'doux' ? 'Stick gauche' : padName(PAD[id]!);
  if (id === 'frapper' || id === 'garder') return (id === 'frapper') !== bound.swapMouse ? 'Clic gauche' : 'Clic droit';
  if (id === 'pause' || id === 'retour') return 'Échap';
  if (id === 'valider') return 'Entrée';
  return keyName(codeOf(bound.keys, id));
}
/** Remplace {esquive}, {action}… dans un texte. `{clavier|manette}` choisit selon l'appareil et peut contenir des actions. */
export const fill = (text: string): string => once(once(text));
const once = (text: string): string => text.replace(/\{([^{}|]*)(?:\|([^{}]*))?\}/g, (_, a: string, b?: string) => (b === undefined ? hint(a as HintId) : controls.device === 'manette' ? b : a));
