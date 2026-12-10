use std::sync::atomic::{AtomicBool, Ordering};
use tauri::Manager;

pub trait LauncherWindow {
    fn hide(&self) -> Result<(), String>;
    fn restore(&self);
}

pub struct MainWindow(pub tauri::AppHandle);

impl LauncherWindow for MainWindow {
    fn hide(&self) -> Result<(), String> {
        self.0
            .get_webview_window("main")
            .ok_or("Launcher window unavailable")?
            .hide()
            .map_err(crate::util::err)
    }

    fn restore(&self) {
        if let Some(window) = self.0.get_webview_window("main") {
            // Attempt every operation even if one fails: a minimized or hidden
            // launcher must not stay inaccessible after Minecraft exits.
            let _ = window.show();
            let _ = window.unminimize();
            let _ = window.set_focus();
        }
    }
}

/// Owns the single-launch lock for preparation and process supervision. Only a
/// successful JVM spawn hides the UI; every subsequent exit path restores it.
pub struct LaunchSession<'a, W: LauncherWindow> {
    running: &'a AtomicBool,
    game_running: &'a AtomicBool,
    window: W,
    started: bool,
}

impl<'a, W: LauncherWindow> LaunchSession<'a, W> {
    pub fn acquire(
        running: &'a AtomicBool,
        game_running: &'a AtomicBool,
        window: W,
    ) -> Result<Self, String> {
        running
            .compare_exchange(false, true, Ordering::SeqCst, Ordering::SeqCst)
            .map_err(|_| "Minecraft уже запущен".to_owned())?;
        Ok(Self {
            running,
            game_running,
            window,
            started: false,
        })
    }

    pub fn game_started(&mut self) -> Result<(), String> {
        if self.started {
            return Ok(());
        }
        self.started = true;
        self.game_running.store(true, Ordering::SeqCst);
        self.window.hide()
    }

    pub fn game_finished(&mut self) {
        self.game_running.store(false, Ordering::SeqCst);
        if self.started {
            self.started = false;
            self.window.restore();
        }
    }
}

impl<W: LauncherWindow> Drop for LaunchSession<'_, W> {
    fn drop(&mut self) {
        self.game_finished();
        // Release only after restoring the UI, so an overlapping new launch
        // cannot hide the window and then be undone by this session's cleanup.
        self.running.store(false, Ordering::SeqCst);
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::{
        panic::{catch_unwind, AssertUnwindSafe},
        sync::{Arc, Mutex},
    };

    #[derive(Clone, Default)]
    struct TestWindow {
        calls: Arc<Mutex<Vec<&'static str>>>,
        fail_hide: bool,
    }

    impl LauncherWindow for TestWindow {
        fn hide(&self) -> Result<(), String> {
            self.calls.lock().unwrap().push("hide");
            if self.fail_hide {
                Err("Cannot hide".into())
            } else {
                Ok(())
            }
        }

        fn restore(&self) {
            self.calls.lock().unwrap().push("restore");
        }
    }

    #[test]
    fn preparation_and_spawn_failures_do_not_hide_the_launcher() {
        let running = AtomicBool::new(false);
        let game = AtomicBool::new(false);
        let window = TestWindow::default();
        {
            let _session = LaunchSession::acquire(&running, &game, window.clone()).unwrap();
            assert!(running.load(Ordering::SeqCst));
            assert!(!game.load(Ordering::SeqCst));
        }
        assert!(!running.load(Ordering::SeqCst));
        assert!(!game.load(Ordering::SeqCst));
        assert!(window.calls.lock().unwrap().is_empty());
    }

    #[test]
    fn successful_spawn_hides_once_and_completion_restores() {
        let running = AtomicBool::new(false);
        let game = AtomicBool::new(false);
        let window = TestWindow::default();
        {
            let mut session = LaunchSession::acquire(&running, &game, window.clone()).unwrap();
            session.game_started().unwrap();
            session.game_started().unwrap();
            assert!(running.load(Ordering::SeqCst));
            assert!(game.load(Ordering::SeqCst));
            assert_eq!(*window.calls.lock().unwrap(), ["hide"]);
        }
        assert_eq!(*window.calls.lock().unwrap(), ["hide", "restore"]);
        assert!(!running.load(Ordering::SeqCst));
        assert!(!game.load(Ordering::SeqCst));
    }

    #[test]
    fn process_exit_restores_before_log_finalization_and_only_once() {
        let running = AtomicBool::new(false);
        let game = AtomicBool::new(false);
        let window = TestWindow::default();
        let mut session = LaunchSession::acquire(&running, &game, window.clone()).unwrap();
        session.game_started().unwrap();
        session.game_finished();
        assert!(!game.load(Ordering::SeqCst));
        assert!(running.load(Ordering::SeqCst));
        assert_eq!(*window.calls.lock().unwrap(), ["hide", "restore"]);
        drop(session);
        assert!(!running.load(Ordering::SeqCst));
        assert_eq!(*window.calls.lock().unwrap(), ["hide", "restore"]);
    }

    #[test]
    fn post_spawn_error_restores_the_launcher() {
        let running = AtomicBool::new(false);
        let game = AtomicBool::new(false);
        let window = TestWindow::default();
        let result: Result<(), String> = (|| {
            let mut session = LaunchSession::acquire(&running, &game, window.clone())?;
            session.game_started()?;
            Err("Minecraft process failed".into())
        })();
        assert!(result.is_err());
        assert_eq!(*window.calls.lock().unwrap(), ["hide", "restore"]);
        assert!(!running.load(Ordering::SeqCst));
        assert!(!game.load(Ordering::SeqCst));
    }

    #[test]
    fn cancelling_a_pending_launch_future_restores_the_launcher() {
        use std::{future::Future, task::Context};
        let running = AtomicBool::new(false);
        let game = AtomicBool::new(false);
        let window = TestWindow::default();
        let mut launch = Box::pin(async {
            let mut session = LaunchSession::acquire(&running, &game, window.clone()).unwrap();
            session.game_started().unwrap();
            std::future::pending::<()>().await;
        });
        let waker = futures_util::task::noop_waker();
        assert!(launch
            .as_mut()
            .poll(&mut Context::from_waker(&waker))
            .is_pending());
        assert!(running.load(Ordering::SeqCst));
        assert!(game.load(Ordering::SeqCst));
        drop(launch);
        assert_eq!(*window.calls.lock().unwrap(), ["hide", "restore"]);
        assert!(!running.load(Ordering::SeqCst));
        assert!(!game.load(Ordering::SeqCst));
    }

    #[test]
    fn unwind_releases_launch_lock_and_restores_the_launcher() {
        let running = AtomicBool::new(false);
        let game = AtomicBool::new(false);
        let window = TestWindow::default();
        let panic = catch_unwind(AssertUnwindSafe(|| {
            let mut session = LaunchSession::acquire(&running, &game, window.clone()).unwrap();
            session.game_started().unwrap();
            panic!("supervisor failure");
        }));
        assert!(panic.is_err());
        assert_eq!(*window.calls.lock().unwrap(), ["hide", "restore"]);
        assert!(!running.load(Ordering::SeqCst));
        assert!(!game.load(Ordering::SeqCst));
    }

    #[test]
    fn rejected_second_launch_does_not_release_the_first_launch() {
        let running = AtomicBool::new(false);
        let game = AtomicBool::new(false);
        let window = TestWindow::default();
        let mut session = LaunchSession::acquire(&running, &game, window.clone()).unwrap();
        session.game_started().unwrap();
        assert!(LaunchSession::acquire(&running, &game, window.clone()).is_err());
        assert!(running.load(Ordering::SeqCst));
        assert!(game.load(Ordering::SeqCst));
        assert_eq!(*window.calls.lock().unwrap(), ["hide"]);
        drop(session);
        assert_eq!(*window.calls.lock().unwrap(), ["hide", "restore"]);
    }

    #[test]
    fn hide_failure_still_restores_and_unlocks() {
        let running = AtomicBool::new(false);
        let game = AtomicBool::new(false);
        let window = TestWindow {
            fail_hide: true,
            ..TestWindow::default()
        };
        {
            let mut session = LaunchSession::acquire(&running, &game, window.clone()).unwrap();
            assert!(session.game_started().is_err());
            assert!(game.load(Ordering::SeqCst));
        }
        assert_eq!(*window.calls.lock().unwrap(), ["hide", "restore"]);
        assert!(!running.load(Ordering::SeqCst));
        assert!(!game.load(Ordering::SeqCst));
    }
}
