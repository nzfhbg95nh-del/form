// Quand Form n'est plus au premier plan depuis un moment, on demande à WebView2 (le moteur d'affichage de Windows) de rendre
// la mémoire dont il peut se passer. C'est prévu par Microsoft pour les fenêtres inactives : rien ne s'arrête, la page reste telle
// quelle (défilement, saisie, téléchargements). Au retour sur Form, il reprend aussitôt son fonctionnement normal.

use std::sync::atomic::{AtomicU64, Ordering};
use std::time::Duration;
use tauri::{AppHandle, Manager};

/// Assez long pour ne rien faire quand on passe vite d'un logiciel à l'autre.
const BACKGROUND: Duration = Duration::from_secs(60);

/// Change à chaque passage d'une fenêtre à l'autre : une attente devenue inutile ne fait alors rien.
static CHANGES: AtomicU64 = AtomicU64::new(0);

pub fn focus_changed(app: &AppHandle, focused: bool) {
    let mine = CHANGES.fetch_add(1, Ordering::SeqCst) + 1;
    if focused {
        set_low(app, false);
        return;
    }
    let app = app.clone();
    std::thread::spawn(move || {
        std::thread::sleep(BACKGROUND);
        // Une autre fenêtre de Form (un moodboard flottant) a pris la main entre-temps : on ne touche à rien.
        if CHANGES.load(Ordering::SeqCst) == mine {
            set_low(&app, true);
        }
    });
}

#[cfg(windows)]
fn set_low(app: &AppHandle, low: bool) {
    use webview2_com::Microsoft::Web::WebView2::Win32::{
        ICoreWebView2_19, COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_LOW, COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_NORMAL,
    };
    use windows_core::Interface;
    let level = if low { COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_LOW } else { COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_NORMAL };
    for window in app.webview_windows().into_values() {
        // Une version de WebView2 trop ancienne ne connaît pas ce réglage : on s'en passe.
        let _ = window.with_webview(move |webview| unsafe {
            if let Ok(core) = webview.controller().CoreWebView2().and_then(|w| w.cast::<ICoreWebView2_19>()) {
                let _ = core.SetMemoryUsageTargetLevel(level);
            }
        });
    }
}

#[cfg(not(windows))]
fn set_low(_app: &AppHandle, _low: bool) {}
