// Ménager le compte Instagram de Victor : Instagram n'aime pas les téléchargements automatiques et peut restreindre un compte.
// Règles : 1 heure entre deux téléchargements, 4 au plus en 24 h, un nombre limité de fichiers à la fois, et au premier signe de blocage on s'arrête net
// et on laisse le compte tranquille une semaine. L'état est gardé dans un petit fichier, pour tenir même si les Réglages sont fermés.

use serde::{Deserialize, Serialize};
use std::path::{Path, PathBuf};
use std::time::{SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Manager};

const DAY: i64 = 86_400;
/// Après un signe de blocage : pas de demande à Instagram pendant ce temps.
pub const PAUSE: i64 = 7 * DAY;
/// Temps à laisser entre deux téléchargements des enregistrés. Instagram ne publie aucune limite : c'est un choix prudent, pas un seuil
/// garanti (le programme libre Instaloader compte ses demandes sur des fenêtres de 10 à 30 minutes).
pub const WAIT: i64 = 3600;
/// Téléchargements au plus sur 24 heures : c'est surtout la quantité de demandes qui attire l'attention.
pub const MAX_RUNS: usize = 4;
/// Nouveaux fichiers Instagram au plus par téléchargement.
pub const MAX_NEW: usize = 60;

#[derive(Serialize, Deserialize, Default, Clone, Debug, PartialEq)]
#[serde(default)]
pub struct Guard {
    /// Instagram a montré un signe de blocage : rien avant cette date (secondes Unix, 0 = pas de pause).
    pub paused_until: i64,
    /// Début du dernier téléchargement des enregistrés (0 = jamais).
    pub last_run: i64,
    /// Débuts des téléchargements des dernières 24 heures.
    pub recent: Vec<i64>,
    /// Fichiers reçus depuis le dernier téléchargement allé au bout : la suite de la liste se trouve après eux.
    pub pending: u32,
    /// Ce qu'Instagram a répondu au dernier téléchargement raté (pour comprendre après coup), ou rien.
    pub last_problem: String,
}

/// Du moins grave au plus grave : quand plusieurs lignes parlent, la plus grave l'emporte.
#[derive(Debug, PartialEq, Eq, PartialOrd, Ord, Clone, Copy)]
pub enum Signal {
    /// Instagram a répondu par une liste vide.
    Empty,
    /// Une autre erreur (réponse illisible, panne, pas de réseau…).
    Failed,
    /// La connexion n'est plus valable.
    Login,
    /// Instagram limite ou bloque les demandes.
    Blocked,
}

impl Signal {
    /// Faut-il arrêter gallery-dl tout de suite ?
    pub fn must_stop(self) -> bool {
        self >= Signal::Login
    }
}

/// Ce qu'une ligne de gallery-dl dit de l'état du compte (seulement les messages du site, pas ceux des fichiers).
pub fn read_signal(line: &str) -> Option<Signal> {
    let l = line.trim().to_lowercase();
    if !l.starts_with("[instagram]") {
        return None;
    }
    const BLOCKED: [&str; 8] = ["redirect to challenge", "checkpoint_required", "challenge_required", "feedback_required", "please wait a few minutes", "'401 ", "'403 ", "'429 "];
    if BLOCKED.iter().any(|w| l.contains(w)) {
        return Some(Signal::Blocked);
    }
    // Un compte à vérifier ou limité reçoit aussi un simple « 400 » sur la liste des enregistrés (gallery-dl n'en montre pas la raison).
    // Ailleurs, un 400 peut vouloir dire que le post n'existe plus : ce n'est pas un blocage.
    if l.contains("'400 ") && l.contains("/feed/saved/") {
        return Some(Signal::Blocked);
    }
    if l.contains("redirect to login") || l.contains("redirect to home") || l.contains("login_required") {
        return Some(Signal::Login);
    }
    if l.starts_with("[instagram][error]") {
        return Some(Signal::Failed);
    }
    if l.contains("no results for") {
        return Some(Signal::Empty);
    }
    None
}

pub fn is_instagram(url: &str) -> bool {
    let host = url.split("://").nth(1).unwrap_or(url).split('/').next().unwrap_or("").to_lowercase();
    host == "instagram.com" || host.ends_with(".instagram.com")
}

fn days_left(until: i64, now: i64) -> i64 {
    ((until - now) + DAY - 1) / DAY
}

/// « 35 min » ou « 5 h », arrondi au-dessus.
fn duration(secs: i64) -> String {
    if secs <= 3600 { format!("{} min", (secs + 59) / 60) } else { format!("{} h", (secs + 3599) / 3600) }
}

impl Guard {
    /// Pourquoi on ne demande rien à Instagram en ce moment (pause après un blocage), ou rien.
    pub fn paused(&self, now: i64) -> Option<String> {
        (self.paused_until > now).then(|| {
            let d = days_left(self.paused_until, now);
            format!("Instagram a limité ton compte : Form le laisse tranquille encore {d} jour{}.", if d > 1 { "s" } else { "" })
        })
    }

    /// Pareil pour le téléchargement des enregistrés : en plus, un délai entre deux.
    pub fn refusal(&self, now: i64) -> Option<String> {
        self.paused(now).or_else(|| {
            let day: Vec<i64> = self.recent.iter().copied().filter(|t| *t <= now && now - *t < DAY).collect();
            if day.len() >= MAX_RUNS {
                // Une place se libère quand le plus ancien des 4 derniers a plus de 24 heures.
                let left = day[day.len() - MAX_RUNS] + DAY - now;
                return Some(format!("Instagram : {MAX_RUNS} téléchargements en 24 h au plus, pour protéger ton compte. Prochain possible dans {}.", duration(left)));
            }
            (self.last_run > 0 && self.last_run <= now && now - self.last_run < WAIT).then(|| {
                format!("Instagram : 1 h entre deux téléchargements, pour protéger ton compte. Prochain possible dans {}.", duration(self.last_run + WAIT - now))
            })
        })
    }

    /// Note le début d'un téléchargement.
    pub fn start(&mut self, now: i64) {
        self.last_run = now;
        self.recent.retain(|t| *t <= now && now - *t < DAY);
        self.recent.push(now);
    }

    /// Note la fin d'un téléchargement. `complete` : allé au bout de lui-même, sans erreur.
    pub fn finish(&mut self, new: usize, complete: bool, blocked: bool, now: i64) {
        self.pending = if complete { 0 } else { self.pending.saturating_add(new as u32) };
        if blocked {
            self.paused_until = now + PAUSE;
        }
    }
}

pub fn now() -> i64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_secs() as i64).unwrap_or(0)
}

fn file(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app.path().app_config_dir().map_err(|e| e.to_string())?;
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    Ok(dir.join("instagram-protection.json"))
}

fn read(path: &Path) -> Guard {
    std::fs::read_to_string(path).ok().and_then(|t| serde_json::from_str(&t).ok()).unwrap_or_default()
}

pub fn load(app: &AppHandle) -> Guard {
    file(app).map(|p| read(&p)).unwrap_or_default()
}

pub fn save(app: &AppHandle, g: &Guard) -> Result<(), String> {
    let text = serde_json::to_string_pretty(g).map_err(|e| e.to_string())?;
    std::fs::write(file(app)?, text).map_err(|e| format!("Impossible de noter l'état de la protection Instagram : {e}"))
}

/// Ce que les Réglages affichent : pourquoi Instagram attend, ou rien si un téléchargement est possible.
#[tauri::command]
pub fn instagram_wait(app: AppHandle) -> Option<String> {
    load(&app).refusal(now())
}

#[cfg(test)]
mod tests {
    use super::*;
    const T: i64 = 1_800_000_000;

    #[test]
    fn block_messages_are_recognised() {
        for l in [
            "[instagram][error] HTTP redirect to challenge page (https://www.instagram.com/challenge/)",
            "[instagram][warning] '429 Too Many Requests' for 'https://www.instagram.com/api/v1/feed/saved/posts/' (1/1)",
            "[instagram][error] HttpError: '400 Bad Request' for 'https://www.instagram.com/api/v1/feed/saved/posts/?count=50'",
            "[instagram][error] HttpError: '401 Unauthorized' for 'https://www.instagram.com/api/'",
        ] {
            assert_eq!(read_signal(l), Some(Signal::Blocked), "{l}");
        }
        assert_eq!(read_signal("[instagram][error] HTTP redirect to login page (https://x)"), Some(Signal::Login));
    }

    /// Les phrases exactes de gallery-dl 1.32.18, relevées avec de fausses réponses du site.
    #[test]
    fn a_failed_or_empty_answer_is_not_silent() {
        assert_eq!(read_signal("[instagram][info] No results for https://www.instagram.com/moi/saved/"), Some(Signal::Empty));
        for l in [
            "[instagram][error] An unexpected error occurred: KeyError - 'items'. Please run gallery-dl again",
            "[instagram][error] HttpError: '500 Error' for 'https://www.instagram.com/api/v1/feed/saved/posts/?count=50'",
            "[instagram][error] HttpError: '400 Bad Request' for 'https://www.instagram.com/api/v1/media/1/info/'",
        ] {
            assert_eq!(read_signal(l), Some(Signal::Failed), "{l}");
        }
        assert!(Signal::Blocked > Signal::Login && Signal::Login > Signal::Failed && Signal::Failed > Signal::Empty);
        assert!(Signal::Blocked.must_stop() && Signal::Login.must_stop() && !Signal::Failed.must_stop() && !Signal::Empty.must_stop());
    }

    #[test]
    fn other_lines_are_not_a_block() {
        assert_eq!(read_signal("[downloader.http][warning] '403 Forbidden' for 'https://cdn'"), None);
        assert_eq!(read_signal("[pinterest][error] '429 Too Many Requests'"), None);
        assert_eq!(read_signal("[instagram][warning] post 429abc sans image"), None);
        assert_eq!(read_signal("C:\\instagram\\challenge\\a.jpg"), None);
    }

    #[test]
    fn one_hour_between_downloads() {
        assert_eq!(Guard::default().refusal(T), None);
        let g = Guard { last_run: T, ..Guard::default() };
        assert!(g.refusal(T + 600).unwrap().contains("dans 50 min"));
        assert_eq!(g.paused(T + 3600), None);
        assert_eq!(g.refusal(T + WAIT), None);
    }

    #[test]
    fn four_downloads_in_a_day_at_most() {
        let mut g = Guard::default();
        for i in 0..4 {
            assert_eq!(g.refusal(T + i * WAIT), None);
            g.start(T + i * WAIT);
        }
        assert!(g.refusal(T + 4 * WAIT).unwrap().contains("dans 20 h"));
        assert_eq!(g.refusal(T + DAY), None);
        g.start(T + DAY);
        assert_eq!(g.recent.len(), 4);
        // Le fichier d'une version précédente, sans la liste, se lit toujours.
        let old: Guard = serde_json::from_str(r#"{"paused_until":0,"last_run":5,"pending":0}"#).unwrap();
        assert_eq!((old.last_run, old.recent.len()), (5, 0));
    }

    #[test]
    fn a_block_pauses_a_week() {
        let mut g = Guard::default();
        g.finish(5, false, true, T);
        assert!(g.paused(T).unwrap().contains("7 jours"));
        assert!(g.refusal(T + 6 * DAY + 1).unwrap().contains("1 jour."));
        assert_eq!(g.refusal(T + PAUSE), None);
    }

    #[test]
    fn the_rest_of_the_list_is_remembered() {
        let mut g = Guard::default();
        g.finish(60, false, false, T);
        g.finish(60, false, false, T);
        assert_eq!(g.pending, 120);
        g.finish(3, true, false, T);
        assert_eq!(g.pending, 0);
    }

    #[test]
    fn instagram_addresses() {
        assert!(is_instagram("https://www.instagram.com/moi/saved/"));
        assert!(!is_instagram("https://www.pinterest.com/instagram.com/"));
    }
}
