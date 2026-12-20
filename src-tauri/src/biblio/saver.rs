// Télécharger mes enregistrements Instagram et mes épingles Pinterest (ce que faisait Form), directement depuis Form.
// Form lance gallery-dl (programme libre, fourni avec l'installateur) avec exactement les mêmes réglages que Form : mêmes dossiers,
// mêmes noms de fichiers, même liste des fichiers déjà téléchargés (`_archive.sqlite3`). Pour Instagram, des règles en plus protègent
// le compte (voir `ig_guard.rs`) : rythme conseillé par gallery-dl, 6 heures entre deux téléchargements, peu de fichiers, arrêt au premier blocage.
// Seuls les nouveaux fichiers sont téléchargés. Form n'utilise jamais de mot de passe : seulement les fichiers cookies.txt exportés par Victor.

use super::ig_guard::{self, is_instagram, read_signal, Signal};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::io::{BufRead, BufReader};
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use tauri::{AppHandle, Emitter, Manager};

static RUNNING: AtomicBool = AtomicBool::new(false);
static STOP: AtomicBool = AtomicBool::new(false);
static CHILD: Mutex<Option<Child>> = Mutex::new(None);

/// Nombre de fichiers déjà présents, d'affilée, après lequel le téléchargement s'arrête (un post Instagram peut compter jusqu'à 20 images).
pub const STOP_AFTER_KNOWN: u32 = 30;

/// Pauses pour Instagram, en secondes : entre deux demandes au site, et entre deux fichiers.
const IG_SLEEP_REQUEST: [f64; 2] = [6.0, 12.0];
const IG_SLEEP: [f64; 2] = [2.0, 4.0];

/// Le fichier de réglages de gallery-dl : identique à celui de Form.
/// `full` (« Tout retélécharger ») : on parcourt toute la liste, sans la liste des fichiers déjà téléchargés ; un fichier encore présent
/// sur le disque est sauté, un fichier disparu (ou jamais reçu) est téléchargé de nouveau, à sa place habituelle.
/// `ig_pending` : fichiers Instagram reçus depuis le dernier téléchargement allé au bout ; il faut les dépasser pour trouver la suite.
pub fn build_config(out_dir: &Path, full: bool, ig_pending: u32) -> Value {
    let mut c = build_base_config(out_dir);
    c["extractor"]["instagram"]["skip"] = json!(format!("abort:{}", STOP_AFTER_KNOWN.saturating_add(ig_pending)));
    if full {
        let e = c["extractor"].as_object_mut().expect("extractor");
        e.remove("archive");
        e.insert("skip".into(), json!(true));
    }
    c
}

fn build_base_config(out_dir: &Path) -> Value {
    json!({
        "extractor": {
            "base-directory": out_dir.to_string_lossy(),
            "sleep-request": [2.0, 5.0],
            "sleep": [0.5, 1.5],
            "retries": 4,
            "archive": out_dir.join("_archive.sqlite3").to_string_lossy(),
            // Les enregistrements arrivent du plus récent au plus ancien : après ce nombre de fichiers déjà pris d'affilée,
            // on est arrivé à l'ancien et on s'arrête (pour ce compte ou ce tableau), au lieu de parcourir toute la liste.
            "skip": format!("abort:{STOP_AFTER_KNOWN}"),
            "instagram": {
                // Le rythme par défaut de gallery-dl pour Instagram. Une demande refusée n'est jamais retentée.
                "sleep-request": IG_SLEEP_REQUEST,
                "sleep": IG_SLEEP,
                "retries": 0,
                "directory": ["instagram", "{username}"],
                "filename": "{date:%Y%m%d}_{shortcode}_{num:>02}.{extension}",
                "videos": true,
                "include": "all"
            },
            "pinterest": {
                "directory": ["pinterest", "{board[owner][username]|'?'}", "{board[name]|'sans-board'}"],
                "filename": "{id}.{extension}",
                "videos": true
            }
        },
        // Un fichier coupé en route (réseau) peut être repris : ça ne redemande rien au site lui-même.
        "downloader": { "retries": 4 }
    })
}

/// Une ligne que gallery-dl écrit : « # fichier » = déjà présent ; un chemin = nouveau fichier ; « [source][niveau] … » = message.
#[derive(Debug, PartialEq, Clone, Copy)]
pub enum LineKind {
    New,
    Skipped,
    Log,
    Empty,
}

pub fn classify_line(line: &str) -> LineKind {
    let t = line.trim();
    if t.is_empty() {
        LineKind::Empty
    } else if line.starts_with("# ") {
        LineKind::Skipped
    } else if t.starts_with('[') {
        LineKind::Log
    } else {
        LineKind::New
    }
}

#[derive(Deserialize, Clone)]
pub struct SaverJob {
    pub url: String,
    /// Fichier cookies.txt de ce site.
    pub cookies: String,
}

#[derive(Serialize, Clone)]
struct LineEvent {
    text: String,
    kind: &'static str,
}

#[derive(Serialize, Clone)]
struct CountEvent {
    new: usize,
    skipped: usize,
}

#[derive(Serialize, Clone)]
struct DoneEvent {
    error: Option<String>,
    stopped: bool,
    new: usize,
    skipped: usize,
    /// Ce que Victor doit savoir d'Instagram (attente, limite atteinte, blocage), ou rien.
    notice: Option<String>,
    /// Instagram n'a pas répondu normalement : ne pas annoncer « Terminé ».
    failed: bool,
}

/// Où se trouve gallery-dl : fourni avec Form (dossier des ressources), ou, pendant le développement, dans `src-tauri/resources`.
fn find_gallery_dl(app: &AppHandle) -> Option<PathBuf> {
    let mut candidates: Vec<PathBuf> = Vec::new();
    if let Ok(dir) = app.path().resource_dir() {
        candidates.push(dir.join("gallery-dl.exe"));
        candidates.push(dir.join("resources").join("gallery-dl.exe"));
    }
    if let Ok(exe) = std::env::current_exe() {
        if let Some(dir) = exe.parent() {
            candidates.push(dir.join("gallery-dl.exe"));
            candidates.push(dir.join("resources").join("gallery-dl.exe"));
        }
    }
    candidates.push(PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("resources").join("gallery-dl.exe"));
    candidates.into_iter().find(|p| p.is_file())
}

#[cfg(windows)]
fn hide_window(cmd: &mut Command) {
    use std::os::windows::process::CommandExt;
    cmd.creation_flags(0x0800_0000); // CREATE_NO_WINDOW
}
#[cfg(not(windows))]
fn hide_window(_cmd: &mut Command) {}

/// Arrête gallery-dl. Le programme tourne en deux processus (un lanceur et le vrai travail) : il faut arrêter les deux,
/// sinon le téléchargement continue sans que Form le montre.
fn stop_child() {
    if let Ok(mut guard) = CHILD.lock() {
        if let Some(child) = guard.as_mut() {
            #[cfg(windows)]
            {
                let mut cmd = Command::new("taskkill");
                cmd.args(["/PID", &child.id().to_string(), "/T", "/F"]).stdout(Stdio::null()).stderr(Stdio::null());
                hide_window(&mut cmd);
                let _ = cmd.status();
            }
            let _ = child.kill();
        }
    }
}

/// Lit une ligne de message d'Instagram ; au premier signe de blocage ou de connexion perdue, tout s'arrête.
fn watch_signal(line: &str, seen: &Mutex<Option<(Signal, String)>>) {
    if let Some(sig) = read_signal(line) {
        if let Ok(mut s) = seen.lock() {
            if s.as_ref().map_or(true, |(old, _)| sig > *old) {
                *s = Some((sig, line.trim().to_string()));
            }
        }
        if sig.must_stop() {
            stop_child();
        }
    }
}

const BLOCKED_TEXT: &str = "Instagram a limité les demandes : Form s'est arrêté et laisse ton compte tranquille pendant 7 jours.";
const EMPTY_TEXT: &str = "Instagram a répondu que tu n'as aucun enregistrement. Si tu les vois bien sur Instagram, c'est sans doute que ton compte est encore limité : attends quelques jours avant de réessayer.";
const FAILED_TEXT: &str = "Instagram n'a pas répondu normalement : le téléchargement n'est pas allé au bout. Le détail est dans le journal, plus bas.";
const LOGIN_TEXT: &str = "Instagram demande de te reconnecter. Ouvre d'abord Instagram normalement pour voir s'il y a un message sur ton compte.";

fn read_lines<R: std::io::Read>(reader: R, mut each: impl FnMut(String)) {
    let mut reader = BufReader::new(reader);
    let mut buf = Vec::new();
    loop {
        buf.clear();
        match reader.read_until(b'\n', &mut buf) {
            Ok(0) | Err(_) => break,
            Ok(_) => each(String::from_utf8_lossy(&buf).trim_end_matches(['\r', '\n']).to_string()),
        }
    }
}

fn run(app: &AppHandle, out_dir: PathBuf, jobs: Vec<SaverJob>, full: bool) -> Result<(usize, usize, Option<String>, bool), String> {
    let exe = find_gallery_dl(app).ok_or("Je ne trouve pas gallery-dl, le programme qui télécharge. Il est fourni avec l'installateur de Form : réinstalle Form.")?;
    std::fs::create_dir_all(&out_dir).map_err(|e| format!("Impossible de créer le dossier de sauvegarde : {e}"))?;
    let config_dir = app.path().app_config_dir().map_err(|e| e.to_string())?;
    std::fs::create_dir_all(&config_dir).map_err(|e| e.to_string())?;
    let config_path = config_dir.join("gallery-dl.conf");
    std::fs::write(&config_path, serde_json::to_string_pretty(&build_config(&out_dir, full, ig_guard::load(app).pending)).map_err(|e| e.to_string())?).map_err(|e| e.to_string())?;

    let (mut new, mut skipped) = (0usize, 0usize);
    let mut notice: Option<String> = None;
    let mut failed = false;
    for job in jobs {
        if STOP.load(Ordering::SeqCst) {
            break;
        }
        let _ = app.emit("saver-line", LineEvent { text: format!("=== {} ===", job.url), kind: "title" });
        let insta = is_instagram(&job.url);
        if insta {
            let mut g = ig_guard::load(app);
            // Reparcourir tous les enregistrés ferait beaucoup trop de demandes d'un coup.
            let refusal = if full { Some("Instagram : « Tout retélécharger » n'est pas possible, pour protéger ton compte.".to_string()) } else { g.refusal(ig_guard::now()) };
            if let Some(text) = refusal {
                let _ = app.emit("saver-line", LineEvent { text: text.clone(), kind: "log" });
                notice = Some(text);
                continue;
            }
            g.last_run = ig_guard::now();
            ig_guard::save(app, &g)?;
        }
        let before = new;
        let mut capped = false;
        let signal: Arc<Mutex<Option<(Signal, String)>>> = Arc::new(Mutex::new(None));
        let mut cmd = Command::new(&exe);
        cmd.args(["--config-ignore", "--config"]).arg(&config_path).arg("--cookies").arg(&job.cookies).arg(&job.url);
        cmd.stdout(Stdio::piped()).stderr(Stdio::piped());
        hide_window(&mut cmd);
        let mut child = cmd.spawn().map_err(|e| format!("Impossible de lancer gallery-dl : {e}"))?;
        let stdout = child.stdout.take();
        let stderr = child.stderr.take();
        *CHILD.lock().map_err(|e| e.to_string())? = Some(child);

        // Les messages d'erreur arrivent sur l'autre flux : on les affiche aussi.
        let err_app = app.clone();
        let err_signal = signal.clone();
        let err_thread = stderr.map(|s| {
            std::thread::spawn(move || {
                read_lines(s, |l| {
                    if !l.trim().is_empty() {
                        watch_signal(&l, &err_signal);
                        let _ = err_app.emit("saver-line", LineEvent { text: l, kind: "log" });
                    }
                })
            })
        });
        if let Some(out) = stdout {
            read_lines(out, |line| match classify_line(&line) {
                LineKind::New => {
                    new += 1;
                    let _ = app.emit("saver-line", LineEvent { text: line, kind: "new" });
                    let _ = app.emit("saver-count", CountEvent { new, skipped });
                    if insta && !capped && new - before >= ig_guard::MAX_NEW {
                        capped = true;
                        stop_child();
                    }
                }
                LineKind::Skipped => {
                    skipped += 1;
                    if skipped % 25 == 0 {
                        let _ = app.emit("saver-count", CountEvent { new, skipped });
                    }
                }
                LineKind::Log => {
                    watch_signal(&line, &signal);
                    let _ = app.emit("saver-line", LineEvent { text: line, kind: "log" });
                }
                LineKind::Empty => {}
            });
        }
        if let Some(t) = err_thread {
            let _ = t.join();
        }
        let mut success = false;
        if let Some(mut child) = CHILD.lock().map_err(|e| e.to_string())?.take() {
            success = child.wait().map(|s| s.success()).unwrap_or(false);
        }
        let _ = app.emit("saver-count", CountEvent { new, skipped });
        if insta {
            let found = signal.lock().ok().and_then(|mut s| s.take());
            let seen = found.as_ref().map(|(s, _)| *s);
            let complete = success && !capped && seen.is_none() && !STOP.load(Ordering::SeqCst);
            let mut g = ig_guard::load(app);
            g.last_problem = found.map(|(_, line)| line).unwrap_or_default();
            g.finish(new - before, complete, seen == Some(Signal::Blocked), ig_guard::now());
            ig_guard::save(app, &g)?;
            failed = seen.is_some();
            notice = match seen {
                Some(Signal::Blocked) => Some(BLOCKED_TEXT.into()),
                Some(Signal::Login) => Some(LOGIN_TEXT.into()),
                Some(Signal::Failed) => Some(FAILED_TEXT.into()),
                Some(Signal::Empty) => Some(EMPTY_TEXT.into()),
                None if capped => Some(format!("Instagram : {} fichiers reçus, le maximum à la fois. La suite au prochain téléchargement.", ig_guard::MAX_NEW)),
                None => notice,
            };
        }
    }
    Ok((new, skipped, notice, failed))
}

/// Lance les téléchargements (un site après l'autre), en arrière-plan. Événements : « saver-line », « saver-count », « saver-done ».
#[tauri::command]
pub fn saver_start(app: AppHandle, out_dir: String, jobs: Vec<SaverJob>, full: Option<bool>) -> Result<bool, String> {
    if jobs.is_empty() {
        return Err("Rien à télécharger : coche au moins une source.".into());
    }
    if RUNNING.swap(true, Ordering::SeqCst) {
        return Ok(false);
    }
    STOP.store(false, Ordering::SeqCst);
    std::thread::spawn(move || {
        let result = run(&app, PathBuf::from(out_dir), jobs, full.unwrap_or(false));
        RUNNING.store(false, Ordering::SeqCst);
        let stopped = STOP.swap(false, Ordering::SeqCst);
        let event = match result {
            Ok((new, skipped, notice, failed)) => DoneEvent { error: None, stopped, new, skipped, notice, failed },
            Err(e) => DoneEvent { error: Some(e), stopped, new: 0, skipped: 0, notice: None, failed: true },
        };
        let _ = app.emit("saver-done", event);
    });
    Ok(true)
}

/// Arrête le téléchargement en cours (les fichiers déjà reçus restent ; au prochain lancement, on reprend où on s'était arrêté).
#[tauri::command]
pub fn saver_stop() {
    STOP.store(true, Ordering::SeqCst);
    stop_child();
}

#[derive(Serialize, Default)]
pub struct SaverDefaults {
    pub ig_user: Option<String>,
    pub pin_url: Option<String>,
    pub do_ig: Option<bool>,
    pub do_pin: Option<bool>,
    pub ig_cookies: Option<String>,
    pub pin_cookies: Option<String>,
}

/// Les réglages de Form sur le Bureau (lecture seule) pour préremplir Form : pseudo, lien Pinterest, fichiers de cookies.
#[tauri::command]
pub fn saver_defaults(app: AppHandle) -> SaverDefaults {
    let Ok(desktop) = app.path().desktop_dir() else { return SaverDefaults::default() };
    let folder = desktop.join("Social Saver");
    let text = |v: &Value, key: &str| v.get(key).and_then(Value::as_str).map(str::trim).filter(|s| !s.is_empty()).map(String::from);
    let json: Value = std::fs::read_to_string(folder.join("settings.json")).ok().and_then(|s| serde_json::from_str(&s).ok()).unwrap_or(Value::Null);
    let existing = |p: PathBuf| p.is_file().then(|| p.to_string_lossy().to_string());
    // Le fichier de cookies du site : celui indiqué dans les réglages s'il correspond, sinon celui rangé dans le dossier de la bibliothèque.
    let cookies_for = |site: &str| {
        text(&json, "cookies").filter(|c| c.contains(site) && Path::new(c).is_file()).or_else(|| existing(folder.join(format!("www.{site}.com_cookies.txt"))))
    };
    SaverDefaults {
        ig_user: text(&json, "ig_user"),
        pin_url: text(&json, "pin_url"),
        do_ig: json.get("do_ig").and_then(Value::as_bool),
        do_pin: json.get("do_pin").and_then(Value::as_bool),
        ig_cookies: cookies_for("instagram"),
        pin_cookies: cookies_for("pinterest"),
    }
}

/// Ancienneté (en jours) du fichier de cookies, ou rien s'il n'existe pas : les cookies expirent, Form prévient quand ils sont vieux.
#[tauri::command]
pub fn saver_file_age_days(path: String) -> Option<u64> {
    let modified = std::fs::metadata(&path).ok()?.modified().ok()?;
    Some(std::time::SystemTime::now().duration_since(modified).ok()?.as_secs() / 86_400)
}

// ───────────────────────── Images d'un lien (moodboard) ─────────────────────────
// Un tableau Pinterest ou un post Instagram est téléchargé dans un dossier TEMPORAIRE (jamais dans la bibliothèque), avec les mêmes pauses
// que Form, puis Form lit les images, les pose sur la toile et efface le dossier.

/// Les réglages de gallery-dl pour un import dans un moodboard : tout à plat dans un dossier, sans liste d'archive (on re-télécharge à chaque fois),
/// sans les vidéos (une toile de moodboard n'accueille que des images).
pub fn build_import_config(dir: &Path) -> Value {
    build_fetch_config(dir, false)
}

/// Comme `build_import_config` ; `videos` : prendre aussi les vidéos (pour retrouver un fichier introuvable qui était une vidéo).
pub fn build_fetch_config(dir: &Path, videos: bool) -> Value {
    json!({
        "extractor": {
            "base-directory": dir.to_string_lossy(),
            "sleep-request": [2.0, 5.0],
            "sleep": [0.5, 1.5],
            "retries": 4,
            "instagram": {
                "sleep-request": IG_SLEEP_REQUEST, "sleep": IG_SLEEP, "retries": 0,
                "directory": [], "filename": "{shortcode}_{num:>02}.{extension}", "videos": videos
            },
            "pinterest": { "directory": [], "filename": "{id}.{extension}", "videos": videos }
        },
        "downloader": { "retries": 4 }
    })
}

#[derive(Serialize)]
pub struct LinkFetch {
    pub dir: String,
    pub files: Vec<String>,
}

#[derive(Serialize, Clone)]
struct LinkCount {
    count: usize,
}

fn import_root(app: &AppHandle) -> Result<PathBuf, String> {
    Ok(app.path().app_local_data_dir().map_err(|e| e.to_string())?.join("link-import"))
}

/// Libère le « téléchargement en cours » quoi qu'il arrive (erreur, arrêt).
struct RunGuard;
impl Drop for RunGuard {
    fn drop(&mut self) {
        RUNNING.store(false, Ordering::SeqCst);
        if let Ok(mut c) = CHILD.lock() {
            *c = None;
        }
    }
}

fn fetch_link(app: &AppHandle, url: &str, cookies: Option<&str>, limit: u32, videos: bool) -> Result<LinkFetch, String> {
    let exe = find_gallery_dl(app).ok_or("Je ne trouve pas gallery-dl, le programme qui télécharge. Il est fourni avec l'installateur de Form : réinstalle Form.")?;
    if is_instagram(url) {
        if let Some(text) = ig_guard::load(app).paused(ig_guard::now()) {
            return Err(text);
        }
    }
    if RUNNING.swap(true, Ordering::SeqCst) {
        return Err("Un téléchargement est déjà en cours.".into());
    }
    let _guard = RunGuard;
    STOP.store(false, Ordering::SeqCst);
    let stamp = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_millis()).unwrap_or(0);
    let root = import_root(app)?;
    let dir = root.join(stamp.to_string());
    std::fs::create_dir_all(&dir).map_err(|e| format!("Impossible de créer le dossier temporaire : {e}"))?;
    let conf = root.join(format!("{stamp}.conf"));
    std::fs::write(&conf, serde_json::to_string_pretty(&build_fetch_config(&dir, videos)).map_err(|e| e.to_string())?).map_err(|e| e.to_string())?;

    let mut cmd = Command::new(&exe);
    cmd.args(["--config-ignore", "--config"]).arg(&conf);
    if let Some(c) = cookies.filter(|c| !c.trim().is_empty() && Path::new(c).is_file()) {
        cmd.arg("--cookies").arg(c);
    }
    cmd.arg("--range").arg(format!("1-{}", limit.max(1))).arg(url);
    cmd.stdout(Stdio::piped()).stderr(Stdio::piped());
    hide_window(&mut cmd);
    let mut child = cmd.spawn().map_err(|e| format!("Impossible de lancer gallery-dl : {e}"))?;
    let stdout = child.stdout.take();
    let stderr = child.stderr.take();
    *CHILD.lock().map_err(|e| e.to_string())? = Some(child);

    let signal: Arc<Mutex<Option<(Signal, String)>>> = Arc::new(Mutex::new(None));
    let err_signal = signal.clone();
    let log: Arc<Mutex<Vec<String>>> = Arc::new(Mutex::new(Vec::new()));
    let err_log = log.clone();
    let err_thread = stderr.map(|s| {
        std::thread::spawn(move || {
            read_lines(s, |l| {
                if !l.trim().is_empty() {
                    watch_signal(&l, &err_signal);
                    if let Ok(mut v) = err_log.lock() {
                        v.push(l);
                    }
                }
            })
        })
    });
    let mut count = 0usize;
    if let Some(out) = stdout {
        read_lines(out, |line| {
            if classify_line(&line) == LineKind::New {
                count += 1;
                let _ = app.emit("linkimport-count", LinkCount { count });
            } else if classify_line(&line) == LineKind::Log {
                watch_signal(&line, &signal);
                if let Ok(mut v) = log.lock() {
                    v.push(line);
                }
            }
        });
    }
    if let Some(t) = err_thread {
        let _ = t.join();
    }
    if let Some(mut child) = CHILD.lock().map_err(|e| e.to_string())?.take() {
        let _ = child.wait();
    }
    let _ = std::fs::remove_file(&conf);
    let stopped = STOP.swap(false, Ordering::SeqCst);
    let seen = signal.lock().ok().and_then(|s| s.as_ref().map(|(sig, _)| *sig));
    if seen == Some(Signal::Blocked) {
        let mut g = ig_guard::load(app);
        g.paused_until = ig_guard::now() + ig_guard::PAUSE;
        ig_guard::save(app, &g)?;
    }

    let mut files: Vec<String> = std::fs::read_dir(&dir)
        .map(|rd| rd.filter_map(|e| e.ok()).map(|e| e.path()).filter(|p| p.is_file()).map(|p| p.to_string_lossy().to_string()).collect())
        .unwrap_or_default();
    files.sort();
    if files.is_empty() {
        let _ = std::fs::remove_dir_all(&dir);
        if stopped {
            return Err("Arrêté.".into());
        }
        match seen {
            Some(Signal::Blocked) => return Err(BLOCKED_TEXT.into()),
            Some(Signal::Login) => return Err(LOGIN_TEXT.into()),
            _ => {}
        }
        let last = log.lock().ok().and_then(|v| v.iter().rev().find(|l| l.contains("error") || l.contains("Error") || l.contains("warning")).cloned().or_else(|| v.last().cloned()));
        return Err(match last {
            Some(l) => format!("Aucune image reçue. gallery-dl dit : {l}"),
            None => "Aucune image reçue : vérifie le lien (et ta connexion pour Instagram).".to_string(),
        });
    }
    Ok(LinkFetch { dir: dir.to_string_lossy().to_string(), files })
}

/// Télécharge dans un dossier temporaire les images d'un tableau Pinterest ou d'un post Instagram (au plus `limit`). Événement : « linkimport-count ».
#[tauri::command]
pub async fn link_fetch(app: AppHandle, url: String, cookies: Option<String>, limit: u32, videos: Option<bool>) -> Result<LinkFetch, String> {
    tauri::async_runtime::spawn_blocking(move || fetch_link(&app, &url, cookies.as_deref(), limit, videos.unwrap_or(false))).await.map_err(|e| e.to_string())?
}

/// Efface le dossier temporaire d'un import (seulement un dossier de `link-import`, jamais ailleurs).
#[tauri::command]
pub fn link_cleanup(app: AppHandle, dir: String) -> Result<(), String> {
    let root = import_root(&app)?;
    let target = PathBuf::from(&dir);
    let inside = target.canonicalize().ok().zip(root.canonicalize().ok()).map(|(t, r)| t.starts_with(r) && t != root.canonicalize().unwrap_or_default()).unwrap_or(false);
    if !inside {
        return Err("Dossier refusé : ce n'est pas un dossier d'import.".into());
    }
    std::fs::remove_dir_all(&target).map_err(|e| e.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_config_matches_social_saver() {
        let c = build_config(Path::new("C:/Social Saver/Save images"), false, 0);
        let e = &c["extractor"];
        assert_eq!(e["sleep-request"], json!([2.0, 5.0]));
        assert_eq!(e["sleep"], json!([0.5, 1.5]));
        assert_eq!(e["retries"], 4);
        assert_eq!(e["skip"], "abort:30");
        assert!(e["archive"].as_str().unwrap().ends_with("_archive.sqlite3"));
        assert_eq!(e["instagram"]["directory"], json!(["instagram", "{username}"]));
        assert_eq!(e["instagram"]["filename"], "{date:%Y%m%d}_{shortcode}_{num:>02}.{extension}");
        assert_eq!(e["pinterest"]["directory"][2], "{board[name]|'sans-board'}");
        assert_eq!(e["pinterest"]["filename"], "{id}.{extension}");
    }

    #[test]
    fn instagram_is_asked_gently() {
        for e in [&build_config(Path::new("C:/B"), false, 0)["extractor"], &build_import_config(Path::new("C:/tmp"))["extractor"]] {
            assert_eq!(e["instagram"]["sleep-request"], json!([6.0, 12.0]));
            assert_eq!(e["instagram"]["retries"], 0);
        }
        // Après un arrêt à la limite, on dépasse les fichiers déjà reçus pour trouver la suite de la liste.
        assert_eq!(build_config(Path::new("C:/B"), false, 120)["extractor"]["instagram"]["skip"], "abort:150");
    }

    #[test]
    fn a_full_download_skips_files_on_disk_but_ignores_the_archive() {
        let c = build_config(Path::new("C:/Bibliotheque"), true, 0);
        let e = &c["extractor"];
        assert!(e.get("archive").is_none());
        assert_eq!(e["skip"], json!(true));
        // Mêmes dossiers et mêmes noms : un fichier retéléchargé revient exactement à sa place.
        assert_eq!(e["instagram"]["filename"], "{date:%Y%m%d}_{shortcode}_{num:>02}.{extension}");
        assert_eq!(e["pinterest"]["filename"], "{id}.{extension}");
    }

    #[test]
    fn the_import_config_is_flat_without_archive_or_videos() {
        let c = build_import_config(Path::new("C:/tmp/imp"));
        let e = &c["extractor"];
        assert_eq!(e["instagram"]["directory"], json!([]));
        assert_eq!(e["instagram"]["videos"], false);
        assert_eq!(e["pinterest"]["directory"], json!([]));
        assert!(e.get("archive").is_none());
        assert_eq!(e["sleep-request"], json!([2.0, 5.0]));
    }

    #[test]
    fn lines_are_told_apart() {
        assert_eq!(classify_line("# C:\\Save images\\instagram\\x\\a.jpg"), LineKind::Skipped);
        assert_eq!(classify_line("C:\\Save images\\instagram\\x\\b.jpg"), LineKind::New);
        assert_eq!(classify_line("[instagram][warning] quelque chose"), LineKind::Log);
        assert_eq!(classify_line("  "), LineKind::Empty);
    }
}
