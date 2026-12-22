import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { TARGET_LANGUAGES, languageName, withCurrent } from "./languages";
import { AlertIcon, CheckIcon, ChevronDownIcon, CloseIcon, CopyIcon } from "./icons";

/** Espelha `IslandState` em src-tauri/src/island.rs. */
interface IslandState {
  session: number;
  phase: "idle" | "loading" | "ready" | "error";
  original: string;
  translated: string | null;
  target_lang: string;
  duration: number;
  error: string | null;
}

const TOP = 12;
const COMPACT = 44;
/** Duração do recolhimento seguido do desaparecimento (ver .island em styles.css). */
const CLOSE_MS = 520;

function widthFor(state: IslandState): number {
  if (state.phase === "error") return 380;
  const length = Math.max(state.original.length, state.translated?.length ?? 0);
  return length <= 90 ? 400 : length <= 360 ? 480 : 580;
}

export default function Island() {
  const [state, setState] = useState<IslandState | null>(null);
  const [language, setLanguage] = useState("");
  const [translating, setTranslating] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const [hover, setHover] = useState(false);
  const [closing, setClosing] = useState(false);
  const [contentHeight, setContentHeight] = useState(0);
  const contentRef = useRef<HTMLDivElement>(null);
  /** Identifica a última tradução pedida: respostas anteriores são descartadas. */
  const request = useRef(0);

  useEffect(() => {
    const apply = (next: IslandState) => {
      request.current++;
      setState(next);
      setLanguage(next.target_lang);
      setTranslating(false);
      setPicking(false);
      setClosing(false);
      setNotice(
        next.phase === "ready" && next.translated === null
          ? "Não foi possível traduzir. Verifique sua conexão."
          : null
      );
      if (next.phase === "idle") setHover(false);
    };
    const offs = [
      listen<IslandState>("island-state", (e) => apply(e.payload)),
      listen<boolean>("island-hover", (e) => setHover(e.payload)),
    ];
    // Cobre um pedido feito antes de esta página terminar de carregar
    Promise.all(offs)
      .then(() => invoke<IslandState>("get_island_state"))
      .then((s) => s.phase !== "idle" && apply(s))
      .catch(console.error);
    return () => offs.forEach((off) => off.then((fn) => fn()));
  }, []);

  const session = state?.session ?? 0;
  const phase = state?.phase ?? "idle";
  const visible = phase !== "idle";
  const hasContent = phase === "ready" || phase === "error";
  const expanded = hasContent && !closing;

  const close = useCallback(() => {
    setClosing(true);
    invoke("cancel_island", { session }).catch(console.error);
  }, [session]);

  // Depois de um clique a ilha tem o foco do teclado até o mouse sair dela
  useEffect(() => {
    if (!visible || closing) return;
    const onKeyDown = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [visible, closing, close]);

  // Saída: recolhe, desaparece e só então oculta a janela
  useEffect(() => {
    if (!closing) return;
    const timer = setTimeout(() => {
      setState((s) => s && { ...s, phase: "idle" });
      setHover(false);
      invoke("hide_island", { session }).catch(console.error);
    }, CLOSE_MS);
    return () => clearTimeout(timer);
  }, [closing, session]);

  // Temporizador único: qualquer mudança de estado cancela a contagem e a reinicia do zero
  const counting = expanded && !hover && !picking && !translating;
  const duration = state?.duration ?? 15;
  useEffect(() => {
    if (!counting) return;
    const timer = setTimeout(close, duration * 1000);
    return () => clearTimeout(timer);
  }, [counting, duration, close]);

  useLayoutEffect(() => {
    const content = contentRef.current;
    if (!content) return;
    const measure = () => setContentHeight(content.offsetHeight);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(content);
    return () => observer.disconnect();
  }, [hasContent]);

  const contentWidth = state ? Math.min(widthFor(state), window.innerWidth - 40) : COMPACT;
  const width = expanded ? contentWidth : COMPACT;
  const height = expanded && contentHeight ? contentHeight : COMPACT;

  // Só esta área recebe o mouse; o resto da janela deixa os cliques passarem
  useEffect(() => {
    const dpr = window.devicePixelRatio || 1;
    const area =
      visible && !closing
        ? [((window.innerWidth - width) / 2) * dpr, TOP * dpr, width * dpr, height * dpr]
        : null;
    invoke("set_island_area", { area }).catch(console.error);
  }, [visible, closing, width, height, session]);

  async function translate(next: string) {
    if (!state) return;
    setPicking(false);
    if (next === language && state.translated !== null) return;

    const id = ++request.current;
    const previous = language;
    setLanguage(next);
    setTranslating(true);
    setNotice(null);
    try {
      const translated = await invoke<string>("translate_text_cmd", {
        text: state.original,
        targetLang: next,
      });
      if (id !== request.current) return;
      setState((s) => s && { ...s, translated });
    } catch (err) {
      if (id !== request.current) return;
      console.error("Falha ao traduzir:", err);
      // O texto na tela continua no idioma anterior
      if (state.translated !== null) setLanguage(previous);
      setNotice(`Não foi possível traduzir para ${languageName(next)}. Tente de novo.`);
    } finally {
      if (id === request.current) setTranslating(false);
    }
  }

  const shape = !visible ? "is-hidden" : closing ? "is-closing" : expanded ? "is-expanded" : "is-compact";

  return (
    <div className={`island ${shape}`} style={{ top: TOP, width, height }} aria-hidden={!visible}>
      {phase === "loading" && !closing && (
        <button type="button" className="island-orb" aria-label="Lendo e traduzindo. Cancelar" title="Cancelar" onClick={close}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" aria-hidden="true">
            <path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2" />
            <path className="island-scan" d="M7.5 12h9" />
          </svg>
          <CloseIcon />
        </button>
      )}

      {state && hasContent && (
        <div className="island-content" ref={contentRef} style={{ width: contentWidth }}>
          {phase === "error" ? (
            <div className="island-error" role="alert">
              <AlertIcon size={18} />
              <p>{state.error}</p>
              <button type="button" className="icon-btn" aria-label="Fechar" title="Fechar" onClick={close}>
                <CloseIcon />
              </button>
            </div>
          ) : (
            <>
              <div className="island-bar">
                <button
                  type="button"
                  className="island-lang"
                  aria-expanded={picking}
                  aria-label={`Traduzir para: ${languageName(language)}`}
                  onClick={() => setPicking((p) => !p)}
                >
                  {languageName(language)}
                  <ChevronDownIcon size={14} />
                </button>
                {translating && <span className="island-busy" role="status">Traduzindo…</span>}
                <span className="island-spacer" />
                {!picking && state.translated !== null && !translating && (
                  <CopyButton key={state.translated} text={state.translated} label="Copiar tradução" />
                )}
                <button type="button" className="icon-btn" aria-label="Fechar" title="Fechar" onClick={close}>
                  <CloseIcon />
                </button>
              </div>

              {picking ? (
                <div className="island-langs" role="group" aria-label="Idioma de destino">
                  {withCurrent(TARGET_LANGUAGES, language).map((l) => (
                    <button key={l.code} type="button" aria-pressed={l.code === language} onClick={() => translate(l.code)}>
                      {l.label}
                      {l.code === language && <CheckIcon size={14} />}
                    </button>
                  ))}
                </div>
              ) : (
                <>
                  {notice && (
                    <div className="island-notice" role="alert">
                      <p>{notice}</p>
                      {state.translated === null && (
                        <button type="button" className="btn btn-small" onClick={() => translate(language)}>
                          Tentar de novo
                        </button>
                      )}
                    </div>
                  )}
                  {state.translated !== null && (
                    <p className={`island-text is-translation ${translating ? "is-stale" : ""}`} aria-live="polite">
                      {state.translated}
                    </p>
                  )}
                  <div className="island-original">
                    <div className="island-label">
                      <span>Original</span>
                      <CopyButton text={state.original} label="Copiar original" />
                    </div>
                    <p className="island-text">{state.original}</p>
                  </div>
                </>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}

function CopyButton({ text, label }: { text: string; label: string }) {
  const [result, setResult] = useState<"copied" | "failed" | null>(null);

  useEffect(() => {
    if (!result) return;
    const timer = setTimeout(() => setResult(null), 1600);
    return () => clearTimeout(timer);
  }, [result]);

  async function copy() {
    try {
      await invoke("copy_to_clipboard", { text });
      setResult("copied");
    } catch (err) {
      console.error(err);
      setResult("failed");
    }
  }

  return (
    <button type="button" className="btn btn-small btn-quiet" aria-label={result ? undefined : label} title={label} onClick={copy}>
      {result === "copied" ? <CheckIcon size={14} /> : <CopyIcon size={14} />}
      <span aria-live="polite">
        {result === "copied" ? "Copiado" : result === "failed" ? "Não copiou" : "Copiar"}
      </span>
    </button>
  );
}
