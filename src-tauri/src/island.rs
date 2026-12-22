//! Ilha flutuante que apresenta as traduções.
//!
//! Existe uma única janela, criada oculta na inicialização e reutilizada. Ela é maior do que a
//! ilha visível para que as transições rodem em CSS, sem redimensionar a janela nativa. A área
//! vazia deixa os cliques passarem: enquanto a janela está visível, uma thread compara o cursor
//! com o retângulo da ilha informado pela interface e só captura o mouse dentro dele.

use serde::Serialize;
use std::sync::atomic::{AtomicBool, AtomicIsize, AtomicU64, Ordering};
use std::sync::Mutex;
use std::time::Duration;
use tauri::{AppHandle, Emitter, Manager, WebviewWindow};

const LABEL: &str = "island";
/// Tamanho lógico da janela: ilha no tamanho máximo mais a margem da sombra.
const WINDOW_SIZE: (f64, f64) = (660.0, 580.0);
const CURSOR_POLL: Duration = Duration::from_millis(30);
/// Tempo para o Windows remover o overlay da tela antes da captura.
const OVERLAY_HIDE_DELAY: Duration = Duration::from_millis(90);

#[derive(Serialize, Clone, Copy, PartialEq)]
#[serde(rename_all = "lowercase")]
enum Phase {
    Idle,
    Loading,
    Ready,
    Error,
}

#[derive(Serialize, Clone)]
pub struct IslandState {
    session: u64,
    phase: Phase,
    original: String,
    /// `None` com fase `Ready`: o texto foi extraído, mas a tradução falhou.
    translated: Option<String>,
    target_lang: String,
    /// Segundos em que a ilha fica visível depois de pronta.
    duration: u32,
    error: Option<String>,
}

static STATE: Mutex<IslandState> = Mutex::new(IslandState {
    session: 0,
    phase: Phase::Idle,
    original: String::new(),
    translated: None,
    target_lang: String::new(),
    duration: 15,
    error: None,
});
/// Retângulo da ilha dentro da janela, em pixels físicos: x, y, largura, altura.
static HIT_AREA: Mutex<Option<[f64; 4]>> = Mutex::new(None);
static VISIBLE: AtomicBool = AtomicBool::new(false);
static WATCHER: AtomicU64 = AtomicU64::new(0);
/// Último programa em primeiro plano. Um clique na WebView ativa a ilha; ao sair, o foco volta.
static PREVIOUS_FOCUS: AtomicIsize = AtomicIsize::new(0);

pub enum Source {
    Area { x: i32, y: i32, w: i32, h: i32 },
    Clipboard,
}

pub fn create(app: &AppHandle) -> tauri::Result<()> {
    tauri::WebviewWindowBuilder::new(app, LABEL, tauri::WebviewUrl::App("/island".into()))
        .title("SnipTranslate")
        .inner_size(WINDOW_SIZE.0, WINDOW_SIZE.1)
        .transparent(true)
        .decorations(false)
        .shadow(false)
        .resizable(false)
        .always_on_top(true)
        .skip_taskbar(true)
        .focused(false)
        .focusable(false)
        .visible(false)
        .build()?;
    Ok(())
}

/// Extrai e traduz fora da thread principal. Um pedido novo invalida o anterior.
pub fn start(app: &AppHandle, source: Source) {
    let settings = crate::load_settings(app.clone());
    let session = begin(app, &settings);
    let app = app.clone();

    std::thread::spawn(move || {
        let (point, input) = match source {
            Source::Area { x, y, w, h } => {
                std::thread::sleep(OVERLAY_HIDE_DELAY);
                // Captura antes de mostrar a ilha, para que ela nunca apareça na imagem
                let png = crate::capture_area_to_png_bytes(x, y, w, h);
                (Some((x + w / 2, y + h / 2)), Ok(png))
            }
            Source::Clipboard => (native::cursor(), Err(crate::clipboard_text())),
        };
        if !is_current(session) {
            return;
        }
        show(&app, point);

        let extracted = match input {
            Ok(png) => png
                .and_then(|png| crate::recognize(&png, &settings))
                .map_err(|e| {
                    eprintln!("Falha na extração: {}", e);
                    if settings.ocr_mode == "online" && settings.gemini_api_key.is_empty() {
                        "Adicione uma chave do Gemini nas configurações para ler o texto.".to_string()
                    } else {
                        "Não foi possível ler o texto da tela. Tente de novo.".to_string()
                    }
                })
                .and_then(|text| {
                    if text.is_empty() || text == crate::NO_TEXT {
                        Err("Nenhum texto encontrado. Selecione outra área.".to_string())
                    } else {
                        Ok(text)
                    }
                }),
            Err(clipboard) => clipboard
                .map_err(|e| {
                    eprintln!("{}", e);
                    "Não foi possível ler o texto copiado.".to_string()
                })
                .and_then(|text| {
                    if text.is_empty() {
                        Err("Nenhum texto copiado. Use Ctrl+C antes do atalho.".to_string())
                    } else {
                        Ok(text)
                    }
                }),
        };

        let original = match extracted {
            Ok(text) => text,
            Err(message) => {
                publish(&app, session, |s| {
                    s.phase = Phase::Error;
                    s.error = Some(message);
                });
                return;
            }
        };
        if !is_current(session) {
            return;
        }

        let translated = crate::translate_and_store(&app, &original, &settings.translate_to);
        if let Err(e) = &translated {
            eprintln!("Falha na tradução: {}", e);
        }
        publish(&app, session, |s| {
            s.phase = Phase::Ready;
            s.original = original;
            s.translated = translated.ok();
        });
    });
}

/// Some imediatamente, sem animação: usado antes de abrir o overlay de seleção.
pub fn dismiss(app: &AppHandle) {
    let session = {
        let mut state = STATE.lock().unwrap();
        state.session += 1;
        state.phase = Phase::Idle;
        let _ = app.emit_to(LABEL, "island-state", state.clone());
        state.session
    };
    hide_if_current(app, session);
}

fn begin(app: &AppHandle, settings: &crate::AppSettings) -> u64 {
    let mut state = STATE.lock().unwrap();
    *state = IslandState {
        session: state.session + 1,
        phase: Phase::Loading,
        original: String::new(),
        translated: None,
        target_lang: settings.translate_to.clone(),
        duration: settings.island_duration.clamp(3, 120),
        error: None,
    };
    let _ = app.emit_to(LABEL, "island-state", state.clone());
    state.session
}

fn is_current(session: u64) -> bool {
    STATE.lock().unwrap().session == session
}

/// Atualiza a interface somente se o pedido ainda for o mais recente.
fn publish(app: &AppHandle, session: u64, change: impl FnOnce(&mut IslandState)) {
    let mut state = STATE.lock().unwrap();
    if state.session == session && state.phase == Phase::Loading {
        change(&mut state);
        let _ = app.emit_to(LABEL, "island-state", state.clone());
    }
}

fn show(app: &AppHandle, point: Option<(i32, i32)>) {
    let Some(window) = app.get_webview_window(LABEL) else { return };
    let monitors = app.available_monitors().unwrap_or_default();
    let monitor = point
        .and_then(|(x, y)| {
            monitors.iter().find(|m| {
                let (p, s) = (m.position(), m.size());
                x >= p.x && x < p.x + s.width as i32 && y >= p.y && y < p.y + s.height as i32
            })
        })
        .or(monitors.first());
    let Some(monitor) = monitor else { return };

    // Topo central do monitor em que o texto foi capturado
    let scale = monitor.scale_factor();
    let (pos, size) = (monitor.position(), monitor.size());
    let width = ((WINDOW_SIZE.0 * scale) as i32).min(size.width as i32);
    let height = ((WINDOW_SIZE.1 * scale) as i32).min(size.height as i32);
    let x = pos.x + (size.width as i32 - width) / 2;

    let appearing = !VISIBLE.swap(true, Ordering::SeqCst);
    if appearing {
        native::set_click_through(&window, true);
    }
    native::show(&window, x, pos.y, width, height);
    if appearing {
        watch_cursor(app.clone(), window);
    }
}

fn hide_if_current(app: &AppHandle, session: u64) {
    if !is_current(session) {
        return;
    }
    VISIBLE.store(false, Ordering::SeqCst);
    *HIT_AREA.lock().unwrap() = None;
    if let Some(window) = app.get_webview_window(LABEL) {
        native::restore_focus(&window, &PREVIOUS_FOCUS);
        native::hide(&window);
    }
}

fn watch_cursor(app: AppHandle, window: WebviewWindow) {
    let id = WATCHER.fetch_add(1, Ordering::SeqCst) + 1;
    std::thread::spawn(move || {
        let mut last = None;
        while VISIBLE.load(Ordering::SeqCst) && WATCHER.load(Ordering::SeqCst) == id {
            native::remember_focus(&window, &PREVIOUS_FOCUS);
            let area = *HIT_AREA.lock().unwrap();
            let inside = match (area, native::cursor(), native::origin(&window)) {
                (Some([x, y, w, h]), Some((cx, cy)), Some((ox, oy))) => {
                    let (rx, ry) = ((cx - ox) as f64, (cy - oy) as f64);
                    rx >= x && rx < x + w && ry >= y && ry < y + h
                }
                _ => false,
            };
            if last != Some(inside) {
                last = Some(inside);
                native::set_click_through(&window, !inside);
                if !inside {
                    native::restore_focus(&window, &PREVIOUS_FOCUS);
                }
                let _ = app.emit_to(LABEL, "island-hover", inside);
            }
            std::thread::sleep(CURSOR_POLL);
        }
    });
}

#[tauri::command]
pub fn get_island_state() -> IslandState {
    STATE.lock().unwrap().clone()
}

#[tauri::command]
pub fn set_island_area(area: Option<[f64; 4]>) {
    *HIT_AREA.lock().unwrap() = area;
}

/// Chamado ao fim da animação de saída. Ignorado se um novo pedido já ocupou a ilha.
#[tauri::command]
pub fn hide_island(app: AppHandle, session: u64) {
    hide_if_current(&app, session);
}

/// Cancela o pedido em andamento, para que o resultado não reabra a ilha.
#[tauri::command]
pub fn cancel_island(session: u64) {
    let mut state = STATE.lock().unwrap();
    if state.session == session {
        state.phase = Phase::Idle;
    }
}

/// Win32 direto: `WebviewWindow::show` ativa a janela e tiraria o foco do programa em uso.
mod native {
    use std::sync::atomic::{AtomicIsize, Ordering};
    use tauri::WebviewWindow;
    use windows::Win32::Foundation::{HWND, POINT, RECT};
    use windows::Win32::UI::WindowsAndMessaging::{
        GetCursorPos, GetForegroundWindow, GetWindowLongPtrW, GetWindowRect, SetForegroundWindow,
        SetWindowLongPtrW, SetWindowPos, ShowWindow,
        GWL_EXSTYLE, HWND_TOPMOST, SWP_NOACTIVATE, SWP_SHOWWINDOW, SW_HIDE, WS_EX_LAYERED,
        WS_EX_NOACTIVATE, WS_EX_TRANSPARENT,
    };

    fn handle(window: &WebviewWindow) -> Option<HWND> {
        window.hwnd().ok().map(|h| HWND(h.0 as _))
    }

    pub fn show(window: &WebviewWindow, x: i32, y: i32, w: i32, h: i32) {
        let Some(hwnd) = handle(window) else { return };
        unsafe {
            // A primeira chamada pode trocar o DPI da janela; a segunda garante o tamanho final
            for _ in 0..2 {
                let _ = SetWindowPos(hwnd, HWND_TOPMOST, x, y, w, h, SWP_NOACTIVATE | SWP_SHOWWINDOW);
            }
        }
    }

    pub fn hide(window: &WebviewWindow) {
        if let Some(hwnd) = handle(window) {
            unsafe {
                let _ = ShowWindow(hwnd, SW_HIDE);
            }
        }
    }

    pub fn set_click_through(window: &WebviewWindow, enabled: bool) {
        let Some(hwnd) = handle(window) else { return };
        let through = (WS_EX_TRANSPARENT | WS_EX_LAYERED).0 as isize;
        unsafe {
            let style = GetWindowLongPtrW(hwnd, GWL_EXSTYLE) | WS_EX_NOACTIVATE.0 as isize;
            let style = if enabled { style | through } else { style & !through };
            SetWindowLongPtrW(hwnd, GWL_EXSTYLE, style);
        }
    }

    pub fn remember_focus(window: &WebviewWindow, previous: &AtomicIsize) {
        let foreground = unsafe { GetForegroundWindow() };
        if !foreground.is_invalid() && handle(window) != Some(foreground) {
            previous.store(foreground.0 as isize, Ordering::SeqCst);
        }
    }

    pub fn restore_focus(window: &WebviewWindow, previous: &AtomicIsize) {
        let target = previous.load(Ordering::SeqCst);
        if target != 0 && handle(window) == Some(unsafe { GetForegroundWindow() }) {
            unsafe {
                let _ = SetForegroundWindow(HWND(target as _));
            }
        }
    }

    pub fn cursor() -> Option<(i32, i32)> {
        let mut point = POINT::default();
        unsafe { GetCursorPos(&mut point) }.ok()?;
        Some((point.x, point.y))
    }

    pub fn origin(window: &WebviewWindow) -> Option<(i32, i32)> {
        let mut rect = RECT::default();
        unsafe { GetWindowRect(handle(window)?, &mut rect) }.ok()?;
        Some((rect.left, rect.top))
    }
}
