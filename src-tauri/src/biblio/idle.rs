// Un gros objet (un modèle d'IA) chargé à la demande, puis libéré quand on ne s'en sert plus : sinon, une seule recherche
// gardait des centaines de Mo de mémoire jusqu'à la fermeture de Form. La recherche suivante le recharge.

use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::{LockResult, Mutex, MutexGuard};
use std::time::Duration;

/// Le temps sans utilisation avant de libérer : assez long pour enchaîner des recherches sans recharger.
const IDLE: Duration = Duration::from_secs(60);

pub struct IdleSlot<T> {
    slot: Mutex<Option<T>>,
    uses: AtomicU64,
    watching: AtomicBool,
}

impl<T: Send + 'static> IdleSlot<T> {
    pub const fn new() -> Self {
        Self { slot: Mutex::new(None), uses: AtomicU64::new(0), watching: AtomicBool::new(false) }
    }

    pub fn lock(&self) -> LockResult<MutexGuard<'_, Option<T>>> {
        self.slot.lock()
    }

    /// À appeler à chaque utilisation, verrou tenu : repousse la libération.
    pub fn used(&'static self) {
        self.used_for(IDLE);
    }

    fn used_for(&'static self, idle: Duration) {
        self.uses.fetch_add(1, Ordering::SeqCst);
        if self.watching.swap(true, Ordering::SeqCst) {
            return; // un veilleur attend déjà : il verra cette utilisation
        }
        std::thread::spawn(move || loop {
            let seen = self.uses.load(Ordering::SeqCst);
            std::thread::sleep(idle);
            // Une recherche en cours tient le verrou : on attend sa fin avant de décider.
            let mut guard = self.slot.lock().unwrap_or_else(|e| e.into_inner());
            if self.uses.load(Ordering::SeqCst) == seen {
                *guard = None;
                self.watching.store(false, Ordering::SeqCst);
                return;
            }
        });
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn use_it(slot: &'static IdleSlot<u8>, idle: Duration) {
        let mut g = slot.lock().unwrap();
        slot.used_for(idle);
        g.get_or_insert(7);
    }

    #[test]
    fn freed_after_idle_then_usable_again() {
        static SLOT: IdleSlot<u8> = IdleSlot::new();
        let idle = Duration::from_millis(200);
        for _ in 0..2 {
            use_it(&SLOT, idle);
            assert!(SLOT.lock().unwrap().is_some());
            std::thread::sleep(idle * 4);
            assert!(SLOT.lock().unwrap().is_none());
        }
    }

    #[test]
    fn kept_while_in_use() {
        static SLOT: IdleSlot<u8> = IdleSlot::new();
        let idle = Duration::from_millis(400);
        for _ in 0..10 {
            use_it(&SLOT, idle);
            std::thread::sleep(Duration::from_millis(100));
            assert!(SLOT.lock().unwrap().is_some());
        }
    }
}
