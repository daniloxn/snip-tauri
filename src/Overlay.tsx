import { useCallback, useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";

const ORIGIN = { x: 0, y: 0 };

/** Tela de seleção. O resultado é apresentado pela ilha, em janela própria. */
function Overlay() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const start = useRef(ORIGIN);
  const end = useRef(ORIGIN);
  const [drawing, setDrawing] = useState(false);
  // A tela só aparece (com fade-in) depois de limpa, para não exibir o quadro anterior
  const [ready, setReady] = useState(false);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);

  const selection = () => ({
    x: Math.min(start.current.x, end.current.x),
    y: Math.min(start.current.y, end.current.y),
    w: Math.abs(end.current.x - start.current.x),
    h: Math.abs(end.current.y - start.current.y),
  });

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "rgba(0, 0, 0, 0.45)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const { x, y, w, h } = selection();
    if (w === 0 && h === 0) return;

    // Área selecionada: sem escurecimento e com um leve brilho, para destacar o texto
    ctx.clearRect(x, y, w, h);
    ctx.fillStyle = "rgba(255, 255, 255, 0.1)";
    ctx.fillRect(x, y, w, h);

    // Contorno duplo, por fora do recorte: visível sobre conteúdo claro ou escuro
    ctx.lineWidth = 1;
    ctx.strokeStyle = "rgba(0, 0, 0, 0.7)";
    ctx.strokeRect(x - 2.5, y - 2.5, w + 5, h + 5);
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#ffffff";
    ctx.strokeRect(x - 1, y - 1, w + 2, h + 2);
  }, []);

  const reset = useCallback(() => {
    start.current = ORIGIN;
    end.current = ORIGIN;
    setDrawing(false);
    setSize(null);
    draw();
  }, [draw]);

  useEffect(() => {
    const fit = () => {
      const canvas = canvasRef.current!;
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
      draw();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      invoke("close_overlay_windows").catch(console.error);
    };

    fit();
    window.addEventListener("resize", fit);
    window.addEventListener("keydown", onKeyDown);
    const unlisten = Promise.all([
      listen("reset-overlay", () => {
        setReady(false);
        fit();
        reset();
      }),
      listen("overlay-ready", () => requestAnimationFrame(() => setReady(true))),
    ]);
    return () => {
      window.removeEventListener("resize", fit);
      window.removeEventListener("keydown", onKeyDown);
      unlisten.then((offs) => offs.forEach((off) => off()));
    };
  }, [draw, reset]);

  function position(e: React.MouseEvent) {
    const rect = canvasRef.current!.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  function onMouseDown(e: React.MouseEvent) {
    start.current = position(e);
    end.current = start.current;
    setDrawing(true);
    setSize(null);
    draw();
  }

  function onMouseMove(e: React.MouseEvent) {
    if (!drawing) return;
    end.current = position(e);
    const { w, h } = selection();
    setSize({ w, h });
    draw();
  }

  function onMouseUp() {
    if (!drawing) return;
    const { x, y, w, h } = selection();

    // Clique sem arrasto: mantém o overlay pronto para uma nova seleção
    if (w < 8 || h < 8) return reset();

    const dpr = window.devicePixelRatio || 1;
    setDrawing(false);
    invoke("start_capture", {
      x: Math.round((x + window.screenLeft) * dpr),
      y: Math.round((y + window.screenTop) * dpr),
      w: Math.round(w * dpr),
      h: Math.round(h * dpr),
    }).catch(console.error);
  }

  return (
    <>
      <canvas
        ref={canvasRef}
        className={`capture-canvas ${ready ? "is-ready" : ""}`}
        onMouseDown={onMouseDown}
        onMouseMove={onMouseMove}
        onMouseUp={onMouseUp}
      />
      <div className={`capture-hint ${ready ? "is-ready" : ""}`}>
        {drawing && size
          ? `${Math.round(size.w)} × ${Math.round(size.h)} px`
          : "Arraste para selecionar o texto. Esc cancela."}
      </div>
    </>
  );
}

export default Overlay;
