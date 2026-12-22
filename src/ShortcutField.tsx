import { useEffect, useId, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { AlertIcon, ChevronDownIcon } from "./icons";
import {
  MAIN_KEYS,
  MODIFIERS,
  formatShortcut,
  keyFromEvent,
  keyLabel,
  modifiersFromEvent,
  parseShortcut,
  shortcutLabels,
} from "./shortcuts";

interface Props {
  label: string;
  help: string;
  value: string;
  error: string | null;
  onChange: (value: string) => void;
}

export function Keycaps({ value }: { value: string }) {
  return (
    <span className="keycaps">
      {shortcutLabels(value).map((label) => (
        <kbd key={label}>{label}</kbd>
      ))}
    </span>
  );
}

export default function ShortcutField({ label, help, value, error, onChange }: Props) {
  const id = useId();
  const [recording, setRecording] = useState(false);
  const [held, setHeld] = useState<string[]>([]);
  const [manual, setManual] = useState(false);
  const parts = parseShortcut(value);

  useEffect(() => {
    if (!recording) return;

    // Suspende os atalhos globais: sem isso, o atalho atual abriria o recorte em vez de ser gravado.
    invoke("pause_shortcuts", { paused: true }).catch(console.error);
    setHeld([]);
    const stop = () => setRecording(false);

    function onKeyDown(e: KeyboardEvent) {
      const modifiers = modifiersFromEvent(e);
      if (e.key === "Tab" && modifiers.every((m) => m === "Shift")) return stop();
      e.preventDefault();
      e.stopPropagation();
      if (e.key === "Escape" && modifiers.length === 0) return stop();
      setHeld(modifiers);
      const key = keyFromEvent(e);
      if (key) {
        onChange(formatShortcut({ modifiers, key }));
        stop();
      }
    }
    function onKeyUp(e: KeyboardEvent) {
      e.preventDefault();
      setHeld(modifiersFromEvent(e));
    }

    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("keyup", onKeyUp, true);
    window.addEventListener("blur", stop);
    return () => {
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("keyup", onKeyUp, true);
      window.removeEventListener("blur", stop);
      invoke("pause_shortcuts", { paused: false }).catch(console.error);
    };
    // onChange só é usado durante uma gravação; reassinar a cada render reativaria os atalhos.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recording]);

  function toggleModifier(mod: string) {
    const modifiers = parts.modifiers.includes(mod)
      ? parts.modifiers.filter((m) => m !== mod)
      : [...parts.modifiers, mod];
    onChange(formatShortcut({ modifiers, key: parts.key }));
  }

  return (
    <div className="row row-stack" role="group" aria-labelledby={`${id}-label`}>
      <div className="row-main">
        <div className="row-text">
          <span className="row-label" id={`${id}-label`}>{label}</span>
          <p className="help" id={`${id}-help`}>{help}</p>
        </div>
        <button
          type="button"
          className={`recorder ${recording ? "is-recording" : ""} ${error ? "is-invalid" : ""}`}
          aria-describedby={`${id}-help${error ? ` ${id}-error` : ""}`}
          aria-label={
            recording
              ? `Gravando ${label}. Pressione a combinação ou Esc para cancelar`
              : `${label}: ${shortcutLabels(value).join(" + ")}. Alterar`
          }
          onClick={() => setRecording((r) => !r)}
          onBlur={() => setRecording(false)}
        >
          {recording ? (
            <>
              {held.length ? <Keycaps value={held.join("+")} /> : <span>Pressione as teclas…</span>}
              <span className="recorder-action">Esc cancela</span>
            </>
          ) : (
            <>
              <Keycaps value={value} />
              <span className="recorder-action">Alterar</span>
            </>
          )}
        </button>
      </div>

      {error && (
        <p className="message is-error" id={`${id}-error`} role="alert">
          <AlertIcon size={14} />
          {error}
        </p>
      )}

      <button
        type="button"
        className={`disclosure ${manual ? "is-open" : ""}`}
        aria-expanded={manual}
        aria-controls={`${id}-manual`}
        onClick={() => setManual((m) => !m)}
      >
        <ChevronDownIcon size={14} />
        Montar manualmente
      </button>
      {manual && (
        <div className="manual" id={`${id}-manual`}>
          {MODIFIERS.map((mod) => (
            <button
              key={mod}
              type="button"
              className="toggle"
              aria-pressed={parts.modifiers.includes(mod)}
              onClick={() => toggleModifier(mod)}
            >
              {mod}
            </button>
          ))}
          <select
            className="field"
            aria-label={`Tecla principal de ${label}`}
            value={parts.key}
            onChange={(e) => onChange(formatShortcut({ ...parts, key: e.target.value }))}
          >
            {!MAIN_KEYS.includes(parts.key) && <option value={parts.key}>{parts.key || "Escolha"}</option>}
            {MAIN_KEYS.map((k) => (
              <option key={k} value={k}>{keyLabel(k)}</option>
            ))}
          </select>
        </div>
      )}
    </div>
  );
}
