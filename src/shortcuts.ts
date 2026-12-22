export const MODIFIERS = ["Ctrl", "Shift", "Alt", "Win"] as const;

const LETTERS = Array.from({ length: 26 }, (_, i) => String.fromCharCode(65 + i));
const DIGITS = Array.from({ length: 10 }, (_, i) => String(i));
const F_KEYS = Array.from({ length: 12 }, (_, i) => `F${i + 1}`);

const NAMED_KEYS: Record<string, string> = {
  Space: "Espaço",
  Enter: "Enter",
  Tab: "Tab",
  Escape: "Esc",
  Delete: "Delete",
  Insert: "Insert",
  PrintScreen: "Print Screen",
};

export const MAIN_KEYS = [...LETTERS, ...DIGITS, ...F_KEYS, ...Object.keys(NAMED_KEYS)];

/** Teclas que podem ser atalho global sem modificador, pois não atrapalham a digitação. */
const STANDALONE_KEYS = new Set([...F_KEYS, "Insert", "PrintScreen"]);

export interface ShortcutParts {
  modifiers: string[];
  key: string;
}

export function parseShortcut(value: string): ShortcutParts {
  const parts = value.split("+").filter(Boolean);
  return {
    modifiers: MODIFIERS.filter((m) => parts.includes(m)),
    key: parts.find((p) => !(MODIFIERS as readonly string[]).includes(p)) ?? "",
  };
}

export function formatShortcut({ modifiers, key }: ShortcutParts): string {
  return [...MODIFIERS.filter((m) => modifiers.includes(m)), key].filter(Boolean).join("+");
}

export function keyLabel(key: string): string {
  return NAMED_KEYS[key] ?? key;
}

export function shortcutLabels(value: string): string[] {
  const { modifiers, key } = parseShortcut(value);
  return [...modifiers, key].filter(Boolean).map(keyLabel);
}

export function modifiersFromEvent(e: KeyboardEvent): string[] {
  const held = { Ctrl: e.ctrlKey, Shift: e.shiftKey, Alt: e.altKey, Win: e.metaKey };
  return MODIFIERS.filter((m) => held[m]);
}

/** Usa a tecla física (`code`), para que Shift+1 seja lido como "1" e não "!". */
export function keyFromEvent(e: KeyboardEvent): string | null {
  const key = e.code.replace(/^Key|^Digit/, "");
  return MAIN_KEYS.includes(key) ? key : null;
}

export function validateShortcut(value: string): string | null {
  const { modifiers, key } = parseShortcut(value);
  if (!key) return "Escolha uma tecla para completar o atalho.";
  if (modifiers.length === 0 && !STANDALONE_KEYS.has(key)) {
    return "Inclua Ctrl, Shift, Alt ou Win para não bloquear essa tecla nos outros programas.";
  }
  return null;
}
