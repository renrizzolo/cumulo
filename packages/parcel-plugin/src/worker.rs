use std::io::{BufRead, BufReader, Write};
use std::path::{Path, PathBuf};
use std::process::{Child, ChildStdin, ChildStdout, Command, Stdio};
use std::sync::{Condvar, Mutex};

use parcel_plugin::Options;

use crate::config::ResponsiveSafelistConfig;
use crate::protocol::{
  ComputeDeadResponsiveRequest, ExtractRequest, ExtractResponse, JsSourcePayload, PruneCssRequest,
  SyncThemeRequest,
};
use crate::{IPC_PREFIX, PACKAGE_NAME, WORKER_ENV_VAR};

pub(crate) struct ExtractorWorker {
  child: Child,
  stdin: ChildStdin,
  stdout: BufReader<ChildStdout>,
}

impl ExtractorWorker {
  pub(crate) fn spawn(worker_path: &Path, project_root: &Path) -> Result<Self, String> {
    let mut child = Command::new("node")
      .arg(worker_path)
      .arg("--project-root")
      .arg(project_root)
      .current_dir(project_root)
      .stdin(Stdio::piped())
      .stdout(Stdio::piped())
      .stderr(Stdio::inherit())
      .spawn()
      .map_err(|err| {
        format!(
          "Failed to spawn {PACKAGE_NAME} Node worker at {}: {err}",
          worker_path.display()
        )
      })?;

    let stdin = child
      .stdin
      .take()
      .ok_or_else(|| format!("Failed to open stdin for {PACKAGE_NAME} worker"))?;
    let stdout = child
      .stdout
      .take()
      .ok_or_else(|| format!("Failed to open stdout for {PACKAGE_NAME} worker"))?;

    Ok(Self {
      child,
      stdin,
      stdout: BufReader::new(stdout),
    })
  }

  fn send_and_read(&mut self, payload: &str) -> Result<ExtractResponse, String> {
    self
      .stdin
      .write_all(payload.as_bytes())
      .and_then(|_| self.stdin.write_all(b"\n"))
      .and_then(|_| self.stdin.flush())
      .map_err(|err| format!("Failed to write request to {PACKAGE_NAME} worker: {err}"))?;

    let mut line = String::new();
    loop {
      line.clear();
      let bytes = self
        .stdout
        .read_line(&mut line)
        .map_err(|err| format!("Failed to read response from {PACKAGE_NAME} worker: {err}"))?;

      if bytes == 0 {
        return Err(format!("{PACKAGE_NAME} worker closed unexpectedly"));
      }

      let trimmed = line.trim_end_matches(&['\r', '\n'][..]);
      if let Some(json_str) = trimmed.strip_prefix(IPC_PREFIX) {
        return serde_json::from_str::<ExtractResponse>(json_str)
          .map_err(|err| format!("Invalid response from {PACKAGE_NAME} worker: {err}"));
      }
    }
  }

  pub(crate) fn extract(
    &mut self,
    file_path: &Path,
    code: &str,
    project_root: &Path,
    breakpoints: Option<&[(String, String)]>,
  ) -> Result<ExtractResponse, String> {
    let file_path_str = file_path.to_string_lossy();
    let project_root_str = project_root.to_string_lossy();

    let request = ExtractRequest {
      file_path: &file_path_str,
      code,
      project_root: &project_root_str,
      breakpoints,
    };

    let payload = serde_json::to_string(&request)
      .map_err(|err| format!("Failed to serialize extraction request: {err}"))?;
    self.send_and_read(&payload)
  }

  pub(crate) fn sync_theme(
    &mut self,
    css: &Path,
    out: &Path,
    include_custom_vars: bool,
    base_css: Option<&Path>,
    project_root: &Path,
  ) -> Result<ExtractResponse, String> {
    let css_str = css.to_string_lossy();
    let out_str = out.to_string_lossy();
    let base_css_str = base_css.map(|p| p.to_string_lossy());
    let project_root_str = project_root.to_string_lossy();

    let request = SyncThemeRequest {
      request_type: "syncTheme",
      css: &css_str,
      out: &out_str,
      include_custom_vars,
      base_css: base_css_str.as_deref(),
      project_root: &project_root_str,
    };

    let payload = serde_json::to_string(&request)
      .map_err(|err| format!("Failed to serialize theme sync request: {err}"))?;
    self.send_and_read(&payload)
  }

  pub(crate) fn compute_dead_responsive(
    &mut self,
    recipe_sources: &[JsSourcePayload],
    user_sources: &[JsSourcePayload],
    breakpoint_keys: Option<Vec<&str>>,
    safelist: Option<&ResponsiveSafelistConfig>,
  ) -> Result<ExtractResponse, String> {
    let request = ComputeDeadResponsiveRequest {
      request_type: "computeDeadResponsive",
      recipe_sources,
      user_sources,
      breakpoint_keys,
      safelist,
    };

    let payload = serde_json::to_string(&request)
      .map_err(|err| format!("Failed to serialize computeDeadResponsive request: {err}"))?;
    self.send_and_read(&payload)
  }

  pub(crate) fn prune_css(&mut self, css: &str, dead_classes: &[String]) -> Result<ExtractResponse, String> {
    let request = PruneCssRequest {
      request_type: "pruneCss",
      css,
      dead_classes,
    };

    let payload = serde_json::to_string(&request)
      .map_err(|err| format!("Failed to serialize pruneCss request: {err}"))?;
    self.send_and_read(&payload)
  }
}

impl Drop for ExtractorWorker {
  fn drop(&mut self) {
    let _ = self.child.kill();
    let _ = self.child.wait();
  }
}

type WorkerKey = (PathBuf, PathBuf);

pub(crate) struct WorkerPoolState {
  idle: Vec<(WorkerKey, ExtractorWorker)>,
  active: usize,
  max_workers: usize,
}

pub(crate) struct WorkerPool {
  state: Mutex<WorkerPoolState>,
  available: Condvar,
}

impl WorkerPool {
  pub(crate) fn new(max_workers: usize) -> Self {
    Self {
      state: Mutex::new(WorkerPoolState {
        idle: Vec::new(),
        active: 0,
        max_workers: max_workers.max(1),
      }),
      available: Condvar::new(),
    }
  }

  pub(crate) fn acquire(&self, worker_path: &Path, project_root: &Path) -> Result<WorkerLease<'_>, String> {
    let key: WorkerKey = (worker_path.to_path_buf(), project_root.to_path_buf());

    let mut evicted_worker = None;
    let existing = {
      let mut state = self
        .state
        .lock()
        .map_err(|_| format!("Failed to acquire {PACKAGE_NAME} worker pool lock"))?;

      loop {
        if let Some(idx) = state.idle.iter().position(|(k, _)| k == &key) {
          let (_, worker) = state.idle.swap_remove(idx);
          break Some(worker);
        }

        if state.active < state.max_workers {
          state.active += 1;
          break None;
        }

        // If all slots are occupied by idle workers for a different key, evict one before blocking.
        if let Some((_, evicted)) = state.idle.pop() {
          evicted_worker = Some(evicted);
          break None;
        }

        state = self
          .available
          .wait(state)
          .map_err(|_| format!("Failed to wait on {PACKAGE_NAME} worker pool"))?;
      }
    };
    drop(evicted_worker);

    let worker = match existing {
      Some(worker) => worker,
      None => match ExtractorWorker::spawn(worker_path, project_root) {
        Ok(spawned) => spawned,
        Err(err) => {
          self.release_slot();
          return Err(err);
        }
      },
    };

    Ok(WorkerLease {
      pool: self,
      key,
      worker: Some(worker),
    })
  }

  fn release_slot(&self) {
    if let Ok(mut state) = self.state.lock() {
      state.active = state.active.saturating_sub(1);
      self.available.notify_one();
    }
  }

  fn return_worker(&self, key: WorkerKey, worker: ExtractorWorker) {
    if let Ok(mut state) = self.state.lock() {
      state.idle.push((key, worker));
      self.available.notify_one();
    }
  }
}

pub(crate) struct WorkerLease<'a> {
  pool: &'a WorkerPool,
  key: WorkerKey,
  worker: Option<ExtractorWorker>,
}

impl WorkerLease<'_> {
  pub(crate) fn worker_mut(&mut self) -> Option<&mut ExtractorWorker> {
    self.worker.as_mut()
  }

  pub(crate) fn discard(&mut self) {
    if let Some(worker) = self.worker.take() {
      drop(worker);
      self.pool.release_slot();
    }
  }
}

impl Drop for WorkerLease<'_> {
  fn drop(&mut self) {
    if let Some(worker) = self.worker.take() {
      self.pool.return_worker(std::mem::take(&mut self.key), worker);
    }
  }
}

pub(crate) fn default_worker_pool_size() -> usize {
  std::thread::available_parallelism()
    .map(|n| n.get())
    .unwrap_or(2)
    .clamp(1, 4)
}

pub(crate) fn find_worker_script(
  asset_path: &Path,
  config_dir: Option<&Path>,
  project_root: &Path,
  options: &Options,
) -> Option<PathBuf> {
  if let Some(env_path) = options
    .env(WORKER_ENV_VAR)
    .or_else(|| std::env::var(WORKER_ENV_VAR).ok())
  {
    let candidate = PathBuf::from(env_path);
    if candidate.is_file() {
      return Some(candidate);
    }
  }

  let rel_node_modules = Path::new("node_modules/@cumulo/parcel-plugin/dist/worker.mjs");
  let rel_workspace = Path::new("packages/parcel-plugin/dist/worker.mjs");

  let cwd = std::env::current_dir().ok();
  let mut roots: Vec<&Path> = Vec::new();
  if let Some(parent) = asset_path.parent() {
    roots.push(parent);
  }
  if let Some(dir) = config_dir {
    roots.push(dir);
  }
  roots.push(project_root);
  if let Some(ref dir) = cwd {
    roots.push(dir.as_path());
  }

  for root in &roots {
    for ancestor in root.ancestors() {
      let candidate = ancestor.join(rel_node_modules);
      if candidate.is_file() {
        return Some(candidate);
      }
    }
  }

  for root in &roots {
    for ancestor in root.ancestors() {
      let candidate = ancestor.join(rel_workspace);
      if candidate.is_file() {
        return Some(candidate);
      }
    }
  }

  None
}
