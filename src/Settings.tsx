import { useEffect, useId, useRef, useState } from "react";
import type { ReactNode } from "react";
import { invoke } from "@tauri-apps/api/core";
import ShortcutField, { Keycaps } from "./ShortcutField";
import { TARGET_LANGUAGES, languageName, ocrLanguageOptions, withCurrent } from "./languages";
import type { OcrLanguageInfo } from "./languages";
import { validateShortcut } from "./shortcuts";
import {
  AlertIcon,
  CheckIcon,
  CopyIcon,
  EyeIcon,
  EyeOffIcon,
  HistoryIcon,
  KeyIcon,
  KeyboardIcon,
  LogoIcon,
  SearchIcon,
  SlidersIcon,
  TrashIcon,
} from "./icons";

interface Settings {
  deepl_api_key: string;
  ocr_lang: string;
  translate_to: string;
  shortcut: string;
  selection_shortcut: string;
  ocr_mode: string;
  gemini_api_key: string;
  island_duration: number;
}

interface HistoryItem {
  id: string;
  timestamp: string;
  original_text: string;
  translated_text: string;
  ocr_lang: string;
  target_lang: string;
}

type Tab = "general" | "shortcuts" | "keys" | "history";
type SaveState = "idle" | "saving" | "saved" | "error";

const TABS: { id: Tab; label: string; icon: ReactNode }[] = [
  { id: "general", label: "Geral", icon: <SlidersIcon /> },
  { id: "shortcuts", label: "Atalhos", icon: <KeyboardIcon /> },
  { id: "keys", label: "Chaves de API", icon: <KeyIcon /> },
  { id: "history", label: "Histórico", icon: <HistoryIcon /> },
];

const DURATION = { min: 3, max: 120 };

const REJECTED_SHORTCUT = "O Windows recusou este atalho. Outro programa pode estar usando a combinação.";

export default function SettingsPage() {
  const [tab, setTab] = useState<Tab>("general");
  const [saved, setSaved] = useState<Settings | null>(null);
  const [draft, setDraft] = useState<Settings | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [rejected, setRejected] = useState<string[]>([]);
  const [languages, setLanguages] = useState<OcrLanguageInfo[]>([]);

  function load() {
    setLoadFailed(false);
    invoke<Settings>("load_settings")
      .then((s) => {
        setSaved(s);
        setDraft(s);
      })
      .catch((err) => {
        console.error("Erro ao carregar configurações:", err);
        setLoadFailed(true);
      });
  }

  useEffect(() => {
    load();
    invoke<OcrLanguageInfo[]>("get_available_ocr_languages")
      .then((langs) => setLanguages(langs ?? []))
      .catch(console.error);
  }, []);

  useEffect(() => {
    if (saveState !== "saved") return;
    const timer = setTimeout(() => setSaveState("idle"), 2400);
    return () => clearTimeout(timer);
  }, [saveState]);

  function update(patch: Partial<Settings>) {
    setDraft((prev) => prev && { ...prev, ...patch });
    setRejected((prev) => prev.filter((field) => !(field in patch)));
    setSaveState("idle");
  }

  const dirty =
    !!draft && !!saved && (Object.keys(draft) as (keyof Settings)[]).some((k) => draft[k] !== saved[k]);

  function shortcutError(field: "shortcut" | "selection_shortcut"): string | null {
    if (!draft) return null;
    const invalid = validateShortcut(draft[field]);
    if (invalid) return invalid;
    if (field === "selection_shortcut" && draft.shortcut === draft.selection_shortcut) {
      return "Este atalho já é usado para capturar a tela. Escolha outro.";
    }
    return rejected.includes(field) ? REJECTED_SHORTCUT : null;
  }

  const captureError = shortcutError("shortcut");
  const selectionError = shortcutError("selection_shortcut");
  const invalidShortcut = [captureError, selectionError].some((e) => e && e !== REJECTED_SHORTCUT);
  const seconds = draft?.island_duration ?? DURATION.min;
  const invalidDuration = !Number.isInteger(seconds) || seconds < DURATION.min || seconds > DURATION.max;
  const invalidTab: Tab | null = invalidDuration ? "general" : invalidShortcut ? "shortcuts" : null;

  async function save() {
    if (!draft) return;
    if (invalidTab) {
      setTab(invalidTab);
      return;
    }
    const next = {
      ...draft,
      deepl_api_key: draft.deepl_api_key.trim(),
      gemini_api_key: draft.gemini_api_key.trim(),
    };
    setSaveState("saving");
    try {
      const failed = (await invoke<string[] | null>("save_settings", { settings: next })) ?? [];
      setSaved(next);
      setDraft(next);
      setRejected(failed);
      setSaveState("saved");
      if (failed.length) setTab("shortcuts");
    } catch (err) {
      console.error("Erro ao salvar:", err);
      setSaveState("error");
    }
  }

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <LogoIcon size={20} />
          <span>SnipTranslate</span>
        </div>
        <nav aria-label="Seções das configurações">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              className="nav-item"
              aria-current={tab === t.id ? "page" : undefined}
              onClick={() => setTab(t.id)}
            >
              {t.icon}
              {t.label}
            </button>
          ))}
        </nav>
      </aside>

      <div className="content">
        <main className="page" key={tab}>
          {loadFailed && (
            <div className="empty">
              <h1>Não foi possível abrir as configurações</h1>
              <p>O arquivo de configurações não respondeu.</p>
              <button type="button" className="btn" onClick={load}>Tentar de novo</button>
            </div>
          )}

          {draft && tab === "general" && (
            <GeneralTab
              draft={draft}
              update={update}
              languages={languages}
              invalidDuration={invalidDuration}
              openKeys={() => setTab("keys")}
            />
          )}

          {draft && tab === "shortcuts" && (
            <>
              <PageHeader title="Atalhos">Funcionam em qualquer programa, com o SnipTranslate aberto na bandeja.</PageHeader>
              <section className="group">
                <ShortcutField
                  label="Capturar área da tela"
                  help="Escurece a tela para você selecionar o texto que quer ler e traduzir."
                  value={draft.shortcut}
                  error={captureError}
                  onChange={(shortcut) => update({ shortcut })}
                />
                <ShortcutField
                  label="Traduzir texto copiado"
                  help="Copie um texto com Ctrl+C e use este atalho para ver a tradução."
                  value={draft.selection_shortcut}
                  error={selectionError}
                  onChange={(selection_shortcut) => update({ selection_shortcut })}
                />
              </section>
            </>
          )}

          {draft && tab === "keys" && (
            <>
              <PageHeader title="Chaves de API">
                Opcionais. Sem nenhuma chave, o SnipTranslate traduz pelo Google Tradutor.
              </PageHeader>
              <section className="group">
                <ApiKeyField
                  label="DeepL"
                  help="Quando preenchida, o DeepL passa a ser o tradutor principal. Use uma chave do plano DeepL API Free."
                  value={draft.deepl_api_key}
                  onChange={(deepl_api_key) => update({ deepl_api_key })}
                />
                <ApiKeyField
                  label="Google Gemini"
                  help="Necessária para o reconhecimento pelo Gemini. Também traduz quando os outros serviços falham. Crie a sua no Google AI Studio."
                  value={draft.gemini_api_key}
                  onChange={(gemini_api_key) => update({ gemini_api_key })}
                />
              </section>
              <p className="help">As chaves ficam salvas em um arquivo neste computador, sem criptografia.</p>
            </>
          )}

          {tab === "history" && <HistoryTab shortcut={saved?.shortcut ?? ""} />}
        </main>

        <div className="savebar" data-visible={dirty || saveState !== "idle"}>
          <p role="status" className={saveState === "error" ? "is-error" : ""}>
            {saveState === "error"
              ? "Não foi possível salvar. Tente de novo."
              : saveState === "saved"
                ? rejected.length ? "Salvo, mas há um atalho recusado" : "Alterações salvas"
                : dirty
                  ? invalidTab
                    ? `Corrija ${invalidDuration ? "o tempo na tela" : "os atalhos"} para salvar`
                    : "Alterações não salvas"
                  : ""}
          </p>
          {dirty && (
            <>
              <button
                type="button"
                className="btn btn-quiet"
                disabled={saveState === "saving"}
                onClick={() => {
                  setDraft(saved);
                  setSaveState("idle");
                }}
              >
                Descartar
              </button>
              <button type="button" className="btn btn-primary" disabled={saveState === "saving"} onClick={save}>
                {saveState === "saving" ? "Salvando…" : invalidTab ? "Ver campo" : "Salvar"}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function PageHeader({ title, children }: { title: string; children: ReactNode }) {
  return (
    <header className="page-header">
      <h1>{title}</h1>
      <p>{children}</p>
    </header>
  );
}

function GeneralTab({
  draft,
  update,
  languages,
  invalidDuration,
  openKeys,
}: {
  draft: Settings;
  update: (patch: Partial<Settings>) => void;
  languages: OcrLanguageInfo[];
  invalidDuration: boolean;
  openKeys: () => void;
}) {
  const id = useId();
  const engines = [
    {
      value: "local",
      name: "Windows",
      note: "Recomendado",
      help: "Rápido e sem internet. A imagem não sai do seu computador.",
    },
    {
      value: "online",
      name: "Google Gemini",
      note: "Requer chave de API",
      help: "Melhor para manuscritos e imagens difíceis. Envia a imagem ao Google.",
    },
  ];

  return (
    <>
      <PageHeader title="Geral">Como o SnipTranslate lê e traduz o que você captura.</PageHeader>

      <section className="group" aria-labelledby={`${id}-lang`}>
        <h2 id={`${id}-lang`}>Idiomas</h2>
        <div className="row">
          <div className="row-text">
            <label className="row-label" htmlFor={`${id}-from`}>Idioma do texto na tela</label>
            <p className="help" id={`${id}-from-help`}>O automático usa os idiomas do seu Windows.</p>
          </div>
          <select
            id={`${id}-from`}
            className="field"
            aria-describedby={`${id}-from-help`}
            value={draft.ocr_lang}
            onChange={(e) => update({ ocr_lang: e.target.value })}
          >
            {ocrLanguageOptions(languages, draft.ocr_lang).map((l) => (
              <option key={l.code} value={l.code}>{l.label}</option>
            ))}
          </select>
        </div>
        <div className="row">
          <div className="row-text">
            <label className="row-label" htmlFor={`${id}-to`}>Traduzir para</label>
            <p className="help" id={`${id}-to-help`}>Idioma padrão. Dá para trocar em cada tradução.</p>
          </div>
          <select
            id={`${id}-to`}
            className="field"
            aria-describedby={`${id}-to-help`}
            value={draft.translate_to}
            onChange={(e) => update({ translate_to: e.target.value })}
          >
            {withCurrent(TARGET_LANGUAGES, draft.translate_to).map((l) => (
              <option key={l.code} value={l.code}>{l.label}</option>
            ))}
          </select>
        </div>
      </section>

      <section className="group" aria-labelledby={`${id}-island`}>
        <h2 id={`${id}-island`}>Resultado</h2>
        <div className="row">
          <div className="row-text">
            <label className="row-label" htmlFor={`${id}-duration`}>Tempo na tela</label>
            <p className="help" id={`${id}-duration-help`}>
              A tradução some sozinha depois desse tempo. Com o mouse em cima, ela espera.
            </p>
          </div>
          <div>
            <div className="number">
              <input
                id={`${id}-duration`}
                className="field"
                type="number"
                min={DURATION.min}
                max={DURATION.max}
                aria-invalid={invalidDuration}
                aria-describedby={`${id}-duration-help${invalidDuration ? ` ${id}-duration-error` : ""}`}
                value={Number.isNaN(draft.island_duration) ? "" : draft.island_duration}
                onChange={(e) => update({ island_duration: e.target.valueAsNumber })}
              />
              <span className="help">segundos</span>
            </div>
            {invalidDuration && (
              <p className="message is-error" id={`${id}-duration-error`} role="alert">
                Use um número inteiro de {DURATION.min} a {DURATION.max}.
              </p>
            )}
          </div>
        </div>
      </section>

      <fieldset className="group">
        <legend>Reconhecimento de texto</legend>
        {engines.map((engine) => (
          <label key={engine.value} className="option">
            <input
              type="radio"
              name="ocr_mode"
              value={engine.value}
              checked={draft.ocr_mode === engine.value}
              onChange={() => update({ ocr_mode: engine.value })}
            />
            <span className="row-text">
              <span className="row-label">
                {engine.name} <span className="note">{engine.note}</span>
              </span>
              <span className="help">{engine.help}</span>
            </span>
          </label>
        ))}
        {draft.ocr_mode === "online" && !draft.gemini_api_key.trim() && (
          <div className="message is-warning" role="status">
            <AlertIcon size={16} />
            <span>As capturas vão falhar até você adicionar uma chave do Gemini.</span>
            <button type="button" className="btn btn-small" onClick={openKeys}>Adicionar chave</button>
          </div>
        )}
      </fieldset>
    </>
  );
}

function ApiKeyField({
  label,
  help,
  value,
  onChange,
}: {
  label: string;
  help: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const id = useId();
  const [visible, setVisible] = useState(false);

  return (
    <div className="row row-stack">
      <div className="row-text">
        <span className="row-label">
          <label htmlFor={id}>{label}</label>
          {value.trim() && <span className="note is-success"><CheckIcon size={13} /> Preenchida</span>}
        </span>
        <p className="help" id={`${id}-help`}>{help}</p>
      </div>
      <div className="input-group">
        <input
          id={id}
          className="field field-code"
          type={visible ? "text" : "password"}
          aria-describedby={`${id}-help`}
          placeholder="Cole a chave aqui"
          autoComplete="off"
          spellCheck={false}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
        <button
          type="button"
          className="icon-btn"
          aria-label={visible ? `Ocultar chave ${label}` : `Mostrar chave ${label}`}
          title={visible ? "Ocultar" : "Mostrar"}
          onClick={() => setVisible((v) => !v)}
        >
          {visible ? <EyeOffIcon /> : <EyeIcon />}
        </button>
      </div>
    </div>
  );
}

function HistoryTab({ shortcut }: { shortcut: string }) {
  const [items, setItems] = useState<HistoryItem[] | null>(null);
  const [query, setQuery] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const refresh = () =>
      invoke<HistoryItem[]>("get_history")
        .then((list) => {
          setItems(list ?? []);
          setError(null);
        })
        .catch((err) => {
          console.error("Erro ao carregar histórico:", err);
          setItems((prev) => prev ?? []);
          setError("Não foi possível ler o histórico.");
        });
    refresh();
    // A janela fica oculta na bandeja: atualiza ao voltar para ela.
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, []);

  useEffect(() => {
    if (confirming) cancelRef.current?.focus();
  }, [confirming]);

  async function clear() {
    try {
      await invoke("clear_history");
      setItems([]);
      setQuery("");
      setError(null);
    } catch (err) {
      console.error("Erro ao limpar histórico:", err);
      setError("Não foi possível apagar o histórico.");
    } finally {
      setConfirming(false);
    }
  }

  const term = query.trim().toLowerCase();
  const visible = (items ?? []).filter(
    (i) => i.original_text.toLowerCase().includes(term) || i.translated_text.toLowerCase().includes(term)
  );

  return (
    <>
      <PageHeader title="Histórico">As últimas 100 traduções, salvas neste computador.</PageHeader>

      {error && (
        <p className="message is-error" role="alert"><AlertIcon size={14} />{error}</p>
      )}

      {items && items.length === 0 && !error && (
        <div className="empty">
          <HistoryIcon size={24} />
          <h2>Nenhuma tradução ainda</h2>
          <p>Capture um texto na tela e ele aparece aqui.</p>
          {shortcut && <Keycaps value={shortcut} />}
        </div>
      )}

      {items && items.length > 0 && (
        <>
          <div className="toolbar">
            {confirming ? (
              <div className="confirm" role="alertdialog" aria-label="Apagar histórico">
                <span>
                  {items.length === 1 ? "Apagar 1 tradução?" : `Apagar ${items.length} traduções?`} Não dá para desfazer.
                </span>
                <button ref={cancelRef} type="button" className="btn" onClick={() => setConfirming(false)}>Cancelar</button>
                <button type="button" className="btn btn-danger" onClick={clear}>Apagar</button>
              </div>
            ) : (
              <>
                <div className="search">
                  <SearchIcon />
                  <input
                    type="search"
                    className="field"
                    aria-label="Buscar no histórico"
                    placeholder="Buscar no histórico"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                </div>
                <button type="button" className="btn" onClick={() => setConfirming(true)}>
                  <TrashIcon /> Apagar tudo
                </button>
              </>
            )}
          </div>

          {visible.length === 0 ? (
            <div className="empty">
              <h2>Nada encontrado</h2>
              <p>Nenhuma tradução contém “{query.trim()}”.</p>
            </div>
          ) : (
            <ul className="history">
              {visible.map((item) => <HistoryEntry key={item.id} item={item} />)}
            </ul>
          )}
        </>
      )}
    </>
  );
}

function HistoryEntry({ item }: { item: HistoryItem }) {
  const [expanded, setExpanded] = useState(false);
  const [copied, setCopied] = useState<"original" | "translated" | null>(null);
  const long = [item.original_text, item.translated_text].some(
    (t) => t.length > 220 || t.split("\n").length > 3
  );

  async function copy(which: "original" | "translated") {
    try {
      await invoke("copy_to_clipboard", {
        text: which === "original" ? item.original_text : item.translated_text,
      });
      setCopied(which);
      setTimeout(() => setCopied(null), 1600);
    } catch (err) {
      console.error("Erro ao copiar:", err);
    }
  }

  return (
    <li className="entry">
      <div className="entry-meta">
        <span>{languageName(item.ocr_lang)} para {languageName(item.target_lang)}</span>
        <time>{item.timestamp}</time>
      </div>
      <p className={`entry-text ${expanded ? "" : "is-clamped"}`}>{item.translated_text}</p>
      <p className={`entry-text is-original ${expanded ? "" : "is-clamped"}`}>{item.original_text}</p>
      <div className="entry-actions">
        <button type="button" className="btn btn-small" onClick={() => copy("translated")}>
          {copied === "translated" ? <CheckIcon size={14} /> : <CopyIcon size={14} />}
          {copied === "translated" ? "Copiado" : "Copiar tradução"}
        </button>
        <button type="button" className="btn btn-small btn-quiet" onClick={() => copy("original")}>
          {copied === "original" ? "Copiado" : "Copiar original"}
        </button>
        {long && (
          <button
            type="button"
            className="btn btn-small btn-quiet"
            aria-expanded={expanded}
            onClick={() => setExpanded((x) => !x)}
          >
            {expanded ? "Mostrar menos" : "Mostrar tudo"}
          </button>
        )}
      </div>
    </li>
  );
}
