export interface LanguageOption {
  code: string;
  label: string;
}

export interface OcrLanguageInfo {
  tag: string;
  display_name: string;
}

export const TARGET_LANGUAGES: LanguageOption[] = [
  { code: "pt-BR", label: "Português (Brasil)" },
  { code: "en-US", label: "Inglês (EUA)" },
  { code: "es-ES", label: "Espanhol" },
  { code: "fr-FR", label: "Francês" },
  { code: "de-DE", label: "Alemão" },
  { code: "it-IT", label: "Italiano" },
  { code: "ja-JP", label: "Japonês" },
  { code: "zh-CN", label: "Chinês (simplificado)" },
  { code: "ru-RU", label: "Russo" },
];

/** Usado enquanto a lista de idiomas instalados no Windows não está disponível. */
const FALLBACK_OCR_LANGUAGES = TARGET_LANGUAGES.slice(0, 6);

export function ocrLanguageOptions(installed: OcrLanguageInfo[], current: string): LanguageOption[] {
  const options = installed.length
    ? installed.map((l) => ({ code: l.tag, label: l.display_name }))
    : FALLBACK_OCR_LANGUAGES;
  return withCurrent([{ code: "auto", label: "Detectar automaticamente" }, ...options], current);
}

/** Garante que o valor salvo sempre apareça no seletor, mesmo fora da lista. */
export function withCurrent(options: LanguageOption[], current: string): LanguageOption[] {
  return options.some((o) => o.code === current)
    ? options
    : [...options, { code: current, label: languageName(current) }];
}

export function languageName(code: string): string {
  if (code === "auto") return "Automático";
  return TARGET_LANGUAGES.find((l) => l.code === code)?.label ?? code;
}
