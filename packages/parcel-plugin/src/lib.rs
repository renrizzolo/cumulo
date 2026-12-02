use std::collections::HashMap;
use std::collections::hash_map::DefaultHasher;
use std::fs;
use std::hash::{Hash, Hasher};
use std::io::{BufRead, BufReader, Write};
use std::path::{Path, PathBuf};
use std::process::{Child, ChildStdin, ChildStdout, Command, Stdio};
use std::sync::{Condvar, LazyLock, Mutex};
use std::time::SystemTime;

use parcel_plugin::{
  Asset, AssetFlags, BuildMode, Bundle, BundleGraph, Config, ContentBuffer, DependencyFlags,
  DependencyOptions, Diagnostic, ImportType, LogLevel, OptimizeResult, Options, Plugin,
  SpecifierType, register_plugin,
};
use serde::de::{self, MapAccess, Visitor};
use serde::{Deserialize, Deserializer, Serialize};

const PACKAGE_NAME: &str = "@cumulo/parcel-plugin";
const CSS_PIPELINE: &str = "cumulo-css";
const IPC_PREFIX: &str = "__CUMULO_PARCEL_IPC__";
const WORKER_ENV_VAR: &str = "CUMULO_PARCEL_WORKER";

const ALLOWED_EXTENSIONS: &[&str] = &[".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs"];
const SKIPPED_CUMULO_PACKAGES: &[&str] = &[
  "node_modules/@cumulo/css/",
  "node_modules/@cumulo/parcel-plugin/",
  "node_modules/@cumulo/parcel-transformer/",
  "node_modules/@cumulo/unplugin/",
];
const CUMULO_CSS_SPECIFIERS: &[&str] = &["'@cumulo/css'", "\"@cumulo/css\""];
const CUMULO_CONTRACT_SPECIFIERS: &[&str] = &[
  "'@cumulo/core/contract'",
  "\"@cumulo/core/contract\"",
];
const CUMULO_CORE_SPECIFIERS: &[&str] = &["'@cumulo/core'", "\"@cumulo/core\""];

fn deserialize_ordered_breakpoints<'de, D>(
  deserializer: D,
) -> Result<Option<Vec<(String, String)>>, D::Error>
where
  D: Deserializer<'de>,
{
  struct OrderedMapVisitor;

  impl<'de> Visitor<'de> for OrderedMapVisitor {
    type Value = Vec<(String, String)>;

    fn expecting(&self, formatter: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
      formatter.write_str("a JSON object mapping breakpoint names to query strings")
    }

    fn visit_map<M>(self, mut access: M) -> Result<Self::Value, M::Error>
    where
      M: MapAccess<'de>,
    {
      let mut entries = Vec::with_capacity(access.size_hint().unwrap_or(0));
      while let Some((key, value)) = access.next_entry::<String, String>()? {
        entries.push((key, value));
      }
      Ok(entries)
    }
  }

  struct OptionVisitor;

  impl<'de> Visitor<'de> for OptionVisitor {
    type Value = Option<Vec<(String, String)>>;

    fn expecting(&self, formatter: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
      formatter.write_str("an optional breakpoint map")
    }

    fn visit_none<E>(self) -> Result<Self::Value, E>
    where
      E: de::Error,
    {
      Ok(None)
    }

    fn visit_unit<E>(self) -> Result<Self::Value, E>
    where
      E: de::Error,
    {
      Ok(None)
    }

    fn visit_some<D2>(self, deserializer: D2) -> Result<Self::Value, D2::Error>
    where
      D2: Deserializer<'de>,
    {
      deserializer.deserialize_map(OrderedMapVisitor).map(Some)
    }

    fn visit_map<M>(self, access: M) -> Result<Self::Value, M::Error>
    where
      M: MapAccess<'de>,
    {
      OrderedMapVisitor.visit_map(access).map(Some)
    }
  }

  deserializer.deserialize_option(OptionVisitor)
}

#[derive(Debug, Clone, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
struct ThemeConfig {
  css: String,
  out: String,
  #[serde(default)]
  include_custom_vars: bool,
  #[serde(default)]
  base_css: Option<String>,
}

#[derive(Debug, Default, Clone, Deserialize, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
struct ResponsiveSafelistConfig {
  #[serde(default, skip_serializing_if = "Vec::is_empty")]
  breakpoints: Vec<String>,
  #[serde(default, skip_serializing_if = "Vec::is_empty")]
  variants: Vec<String>,
}

#[derive(Debug, Default, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
struct PluginConfig {
  #[serde(default)]
  include: Vec<String>,
  #[serde(default)]
  exclude: Vec<String>,
  #[serde(default)]
  theme: Option<ThemeConfig>,
  #[serde(default, deserialize_with = "deserialize_ordered_breakpoints")]
  breakpoints: Option<Vec<(String, String)>>,
  #[serde(default)]
  prune_responsive: Option<bool>,
  #[serde(default)]
  responsive_safelist: Option<ResponsiveSafelistConfig>,
}

#[derive(Debug, Default, Clone, Deserialize)]
struct PackageJson {
  #[serde(rename = "@cumulo/parcel-plugin")]
  plugin_config: Option<PluginConfig>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct ExtractRequest<'a> {
  file_path: &'a str,
  code: &'a str,
  project_root: &'a str,
  #[serde(skip_serializing_if = "Option::is_none")]
  breakpoints: Option<&'a [(String, String)]>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct SyncThemeRequest<'a> {
  #[serde(rename = "type")]
  request_type: &'static str,
  css: &'a str,
  out: &'a str,
  include_custom_vars: bool,
  #[serde(skip_serializing_if = "Option::is_none")]
  base_css: Option<&'a str>,
  project_root: &'a str,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct JsSourcePayload {
  file_path: String,
  code: String,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct ComputeDeadResponsiveRequest<'a> {
  #[serde(rename = "type")]
  request_type: &'static str,
  recipe_sources: &'a [JsSourcePayload],
  user_sources: &'a [JsSourcePayload],
  #[serde(skip_serializing_if = "Option::is_none")]
  breakpoint_keys: Option<Vec<&'a str>>,
  #[serde(skip_serializing_if = "Option::is_none")]
  safelist: Option<&'a ResponsiveSafelistConfig>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct PruneCssRequest<'a> {
  #[serde(rename = "type")]
  request_type: &'static str,
  css: &'a str,
  dead_classes: &'a [String],
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
struct ExtractResponse {
  css: String,
  code: Option<String>,
  #[serde(default)]
  dependencies: Vec<String>,
  #[serde(default)]
  dead_classes: Vec<String>,
  warning: Option<String>,
}

#[derive(Debug, Clone)]
struct CachedExtraction {
  response: ExtractResponse,
  dep_stamps: Vec<(PathBuf, Option<(SystemTime, u64)>)>,
}

type ThemeStamp = (Option<(SystemTime, u64)>, Option<(SystemTime, u64)>);

struct ExtractorWorker {
  child: Child,
  stdin: ChildStdin,
  stdout: BufReader<ChildStdout>,
}

impl ExtractorWorker {
  fn spawn(worker_path: &Path, project_root: &Path) -> Result<Self, String> {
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

  fn extract(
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

  fn sync_theme(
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

  fn compute_dead_responsive(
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

  fn prune_css(&mut self, css: &str, dead_classes: &[String]) -> Result<ExtractResponse, String> {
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

struct WorkerPoolState {
  idle: Vec<(WorkerKey, ExtractorWorker)>,
  active: usize,
  max_workers: usize,
}

struct WorkerPool {
  state: Mutex<WorkerPoolState>,
  available: Condvar,
}

impl WorkerPool {
  fn new(max_workers: usize) -> Self {
    Self {
      state: Mutex::new(WorkerPoolState {
        idle: Vec::new(),
        active: 0,
        max_workers: max_workers.max(1),
      }),
      available: Condvar::new(),
    }
  }

  fn acquire(&self, worker_path: &Path, project_root: &Path) -> Result<WorkerLease<'_>, String> {
    let key: WorkerKey = (worker_path.to_path_buf(), project_root.to_path_buf());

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
          drop(evicted);
          break None;
        }

        state = self
          .available
          .wait(state)
          .map_err(|_| format!("Failed to wait on {PACKAGE_NAME} worker pool"))?;
      }
    };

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

struct WorkerLease<'a> {
  pool: &'a WorkerPool,
  key: WorkerKey,
  worker: Option<ExtractorWorker>,
}

impl WorkerLease<'_> {
  fn worker_mut(&mut self) -> Option<&mut ExtractorWorker> {
    self.worker.as_mut()
  }

  fn discard(&mut self) {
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

fn default_worker_pool_size() -> usize {
  std::thread::available_parallelism()
    .map(|n| n.get())
    .unwrap_or(2)
    .clamp(1, 4)
}

/// Process-wide extraction cache shared across all `.parcelrc` pipeline instances
/// (Pass 1a pre-JS, Pass 1b post-JS, and Pass 2 `cumulo-css:*`).
static SHARED_CACHE: LazyLock<Mutex<HashMap<PathBuf, (u64, CachedExtraction)>>> =
  LazyLock::new(|| Mutex::new(HashMap::new()));

/// Process-wide theme sync stamps keyed by output path so repeated pipeline passes
/// do not re-sync unchanged theme CSS files.
static SHARED_THEME_STAMPS: LazyLock<Mutex<HashMap<PathBuf, ThemeStamp>>> =
  LazyLock::new(|| Mutex::new(HashMap::new()));

/// Process-wide dead responsive class cache shared across CSS optimizer invocations.
/// Keyed by bundle graph fingerprint so multiple instances/graphs do not evict each other.
static SHARED_DEAD_RESPONSIVE_CACHE: LazyLock<Mutex<HashMap<u64, Vec<String>>>> =
  LazyLock::new(|| Mutex::new(HashMap::new()));

const MAX_DEAD_RESPONSIVE_CACHE_ENTRIES: usize = 16;

/// Process-wide bounded pool of Node extractor workers shared across all plugin instances.
static WORKER_POOL: LazyLock<WorkerPool> =
  LazyLock::new(|| WorkerPool::new(default_worker_pool_size()));

pub struct CumuloPlugin {
  config: PluginConfig,
  project_root: PathBuf,
  config_dir: Option<PathBuf>,
}

impl CumuloPlugin {
  fn resolve_config(config: &Config, options: &Options) -> Result<Self, Diagnostic> {
    let inline = if config.bytes().is_empty() {
      PluginConfig::default()
    } else {
      serde_json::from_slice::<PluginConfig>(config.bytes())
        .map_err(|err| Diagnostic::new(format!("Invalid {PACKAGE_NAME} configuration: {err}")))?
    };

    let config_dir = config
      .path()
      .parent()
      .filter(|p| !p.as_os_str().is_empty())
      .map(Path::to_path_buf);

    let project_root = options.project_root();

    let pkg_config = config_dir
      .as_deref()
      .and_then(|dir| load_package_json(&dir.join("package.json"), options))
      .or_else(|| load_package_json(&project_root.join("package.json"), options))
      .and_then(|pkg| pkg.plugin_config)
      .unwrap_or_default();

    let merged = PluginConfig {
      include: if !inline.include.is_empty() {
        inline.include
      } else {
        pkg_config.include
      },
      exclude: if !inline.exclude.is_empty() {
        inline.exclude
      } else {
        pkg_config.exclude
      },
      theme: inline.theme.or(pkg_config.theme),
      breakpoints: inline.breakpoints.or(pkg_config.breakpoints),
      prune_responsive: inline.prune_responsive.or(pkg_config.prune_responsive),
      responsive_safelist: inline.responsive_safelist.or(pkg_config.responsive_safelist),
    };

    Ok(Self {
      config: merged,
      project_root,
      config_dir,
    })
  }

  fn cache_key_hash(&self, code: &str) -> u64 {
    let mut hasher = DefaultHasher::new();
    code.hash(&mut hasher);
    self.project_root.hash(&mut hasher);
    self.config.include.hash(&mut hasher);
    self.config.exclude.hash(&mut hasher);
    if let Some(ref theme) = self.config.theme {
      theme.css.hash(&mut hasher);
      theme.out.hash(&mut hasher);
      theme.include_custom_vars.hash(&mut hasher);
      theme.base_css.hash(&mut hasher);
    }
    if let Some(ref bps) = self.config.breakpoints {
      for (k, v) in bps {
        k.hash(&mut hasher);
        v.hash(&mut hasher);
      }
    }
    hasher.finish()
  }

  fn maybe_sync_theme(&self, file_path: &Path, options: &Options) -> Result<(), Diagnostic> {
    let Some(ref theme) = self.config.theme else {
      return Ok(());
    };

    let base_dir = self.config_dir.as_deref().unwrap_or(&self.project_root);
    let css_path = resolve_config_path(base_dir, &theme.css);
    let out_path = resolve_config_path(base_dir, &theme.out);
    let base_css_path = theme
      .base_css
      .as_deref()
      .map(|p| resolve_config_path(base_dir, p));

    // Track the theme CSS file in Parcel's dependency graph so watch mode invalidates on edit.
    let _ = options.read_file(&css_path);
    if let Some(ref base_css) = base_css_path {
      let _ = options.read_file(base_css);
    }

    let current_stamp: ThemeStamp = (
      file_stamp(&css_path),
      base_css_path.as_deref().and_then(file_stamp),
    );

    if let Ok(guard) = SHARED_THEME_STAMPS.lock()
      && guard.get(&out_path) == Some(&current_stamp)
      && out_path.is_file()
    {
      return Ok(());
    }

    let worker_path = find_worker_script(
      file_path,
      self.config_dir.as_deref(),
      &self.project_root,
      options,
    )
    .ok_or_else(|| {
      Diagnostic::new(format!(
        "Could not locate {PACKAGE_NAME} extractor worker (dist/worker.mjs) from \"{}\" or \"{}\".",
        file_path.display(),
        self.project_root.display()
      ))
      .with_hint(format!(
        "Ensure {PACKAGE_NAME} is installed and built (packages/parcel-plugin/dist/worker.mjs)."
      ))
    })?;

    for attempt in 0..2 {
      let mut lease = WORKER_POOL
        .acquire(&worker_path, &self.project_root)
        .map_err(Diagnostic::new)?;

      if let Some(worker) = lease.worker_mut() {
        match worker.sync_theme(
          &css_path,
          &out_path,
          theme.include_custom_vars,
          base_css_path.as_deref(),
          &self.project_root,
        ) {
          Ok(response) => {
            maybe_log_warning(response.warning.as_deref(), options);
            if let Ok(mut stamp_guard) = SHARED_THEME_STAMPS.lock() {
              stamp_guard.insert(out_path, current_stamp);
            }
            return Ok(());
          }
          Err(err) => {
            lease.discard();
            if attempt == 1 {
              return Err(Diagnostic::new(err));
            }
          }
        }
      }
    }

    Err(Diagnostic::new(format!(
      "{PACKAGE_NAME} theme sync failed after restarting worker"
    )))
  }

  fn run_extraction(
    &self,
    file_path: &Path,
    code: &str,
    options: &Options,
  ) -> Result<ExtractResponse, Diagnostic> {
    let worker_path = find_worker_script(
      file_path,
      self.config_dir.as_deref(),
      &self.project_root,
      options,
    )
    .ok_or_else(|| {
      Diagnostic::new(format!(
        "Could not locate {PACKAGE_NAME} extractor worker (dist/worker.mjs) from \"{}\" or \"{}\".",
        file_path.display(),
        self.project_root.display()
      ))
      .with_hint(format!(
        "Ensure {PACKAGE_NAME} is installed and built (packages/parcel-plugin/dist/worker.mjs)."
      ))
    })?;

    for attempt in 0..2 {
      let mut lease = WORKER_POOL
        .acquire(&worker_path, &self.project_root)
        .map_err(Diagnostic::new)?;

      if let Some(worker) = lease.worker_mut() {
        match worker.extract(
          file_path,
          code,
          &self.project_root,
          self.config.breakpoints.as_deref(),
        ) {
          Ok(response) => return Ok(response),
          Err(err) => {
            lease.discard();
            if attempt == 1 {
              return Err(Diagnostic::new(err));
            }
          }
        }
      }
    }

    Err(Diagnostic::new(format!(
      "{PACKAGE_NAME} extraction failed after restarting worker"
    )))
  }

  fn extract_pass1(
    &self,
    file_path: &Path,
    code: &str,
    options: &Options,
  ) -> Result<ExtractResponse, Diagnostic> {
    let response = self.run_extraction(file_path, code, options)?;
    let dep_stamps = collect_dep_stamps(&response.dependencies);
    let content_hash = self.cache_key_hash(code);

    if let Ok(mut cache) = SHARED_CACHE.lock() {
      cache.insert(
        file_path.to_path_buf(),
        (
          content_hash,
          CachedExtraction {
            response: response.clone(),
            dep_stamps,
          },
        ),
      );
    }

    Ok(response)
  }

  fn extract_cached(
    &self,
    file_path: &Path,
    code: &str,
    options: &Options,
  ) -> Result<ExtractResponse, Diagnostic> {
    let content_hash = self.cache_key_hash(code);

    if let Ok(cache) = SHARED_CACHE.lock()
      && let Some((cached_hash, entry)) = cache.get(file_path)
      && *cached_hash == content_hash
      && dep_stamps_match(&entry.dep_stamps)
    {
      return Ok(entry.response.clone());
    }

    self.extract_pass1(file_path, code, options)
  }
}

impl Plugin for CumuloPlugin {
  fn new(config: &Config, options: &Options) -> Result<Self, Diagnostic> {
    Self::resolve_config(config, options)
  }

  fn transform(&self, asset: &mut Asset, options: &Options) -> Result<(), Diagnostic> {
    let file_path = asset.file_path();

    // Pass 2: Extract CSS and convert this virtual pipeline asset into CSS in place.
    if asset.pipeline().as_deref() == Some(CSS_PIPELINE) {
      let code = asset.content()?;
      let result = self.extract_cached(&file_path, &code, options)?;

      track_dependencies(&result.dependencies, options);
      maybe_log_warning(result.warning.as_deref(), options);

      asset.set_type("css");
      asset.set_pipeline(None);
      asset.set_flags(asset.flags() | AssetFlags::SIDE_EFFECTS);
      asset.set_content(&result.css);
      return Ok(());
    }

    // Only intercept normal (un-pipelined) JS/TS assets on Pass 1.
    if asset.pipeline().is_some() {
      return Ok(());
    }

    if self.config.theme.is_some() {
      self.maybe_sync_theme(&file_path, options)?;
    }

    if !is_candidate_path(&file_path, &self.config) {
      return Ok(());
    }

    let asset_content = asset.content()?;
    let disk_source = options.read_to_string(&file_path).ok();
    let is_post_js = asset.dependency_count() > 0
      || disk_source.as_deref().is_some_and(|raw| {
        raw != asset_content && !should_process_file(&asset_content, &file_path, &self.config)
      });

    // Read the original source from disk when running after Parcel's JS transformer
    // so Pass 1a, Pass 1b, and Pass 2 share the exact same cache key.
    let source = if is_post_js {
      disk_source.unwrap_or(asset_content)
    } else {
      asset_content
    };

    if !should_process_file(&source, &file_path, &self.config) {
      return Ok(());
    }

    let result = self.extract_cached(&file_path, &source, options)?;
    track_dependencies(&result.dependencies, options);
    maybe_log_warning(result.warning.as_deref(), options);

    let has_css = !result.css.trim().is_empty();
    let Some(file_name) = file_path.file_name().and_then(|name| name.to_str()) else {
      return Ok(());
    };

    if !is_post_js {
      if let Some(rewritten) = result.code {
        let has_remaining_imports = has_module_dependencies(&rewritten);
        asset.set_content(&rewritten);
        // If no JS imports/re-exports remain (e.g. a file with only createGlobalStyles),
        // Parcel's JS transformer won't add any dependencies, so attach the stylesheet here.
        if has_css && !has_remaining_imports {
          add_css_dependency(asset, file_name)?;
        }
        return Ok(());
      }

      // If rewriting was skipped and the user did not configure a post-JS pass,
      // attach the stylesheet dependency directly if there are no imports to conflict with.
      if has_css && !has_module_dependencies(&source) {
        add_css_dependency(asset, file_name)?;
      }
      return Ok(());
    }

    if !has_css {
      return Ok(());
    }

    // Avoid duplicating the dependency if Pass 1a already attached it.
    let expected_specifier = format!("{CSS_PIPELINE}:./{file_name}");
    if asset
      .dependencies()
      .any(|dep| dep.specifier() == expected_specifier)
    {
      return Ok(());
    }

    add_css_dependency(asset, file_name)?;
    Ok(())
  }

  fn optimize(
    &self,
    bundle_graph: &BundleGraph,
    bundle: &Bundle,
    contents: &[u8],
    source_map: Option<&[u8]>,
    options: &Options,
  ) -> Result<OptimizeResult, Diagnostic> {
    let passthrough = || {
      let mut res = OptimizeResult::new(ContentBuffer::Bytes(contents.to_vec()));
      if let Some(sm) = source_map {
        res = res.with_source_map(sm.to_vec());
      }
      res
    };

    if self.config.prune_responsive == Some(false)
      || options.mode() == BuildMode::Development
      || options.hmr()
      || bundle.asset_type() != "css"
      || !contents.windows(4).any(|w| w == b".rv-")
    {
      return Ok(passthrough());
    }

    let css_str = match std::str::from_utf8(contents) {
      Ok(s) => s,
      Err(_) => return Ok(passthrough()),
    };

    let dead_classes = self.compute_or_get_dead_responsive_classes(bundle_graph, options)?;
    if dead_classes.is_empty() {
      return Ok(passthrough());
    }

    let pruned = self.run_prune_css(css_str, &dead_classes, options)?;
    if pruned == css_str {
      return Ok(passthrough());
    }

    Ok(OptimizeResult::new(ContentBuffer::Bytes(pruned.into_bytes())))
  }
}

impl CumuloPlugin {
  fn compute_or_get_dead_responsive_classes(
    &self,
    bundle_graph: &BundleGraph,
    options: &Options,
  ) -> Result<Vec<String>, Diagnostic> {
    let mut recipe_sources: Vec<JsSourcePayload> = Vec::new();
    let mut user_sources: Vec<JsSourcePayload> = Vec::new();
    let mut seen_recipe_paths: std::collections::HashSet<String> = std::collections::HashSet::new();
    let mut seen_user_paths: std::collections::HashSet<String> = std::collections::HashSet::new();
    let mut hasher = DefaultHasher::new();

    for asset in bundle_graph.assets() {
      if asset.asset_type() != "js" {
        continue;
      }
      let file_path = asset.file_path();
      let path_str = file_path.to_string_lossy().replace('\\', "/");
      let is_user_source = is_scannable_user_js_path(&path_str);

      let Ok(compiled_code) = asset.content() else {
        continue;
      };

      let has_recipe_meta = compiled_code.contains("rv-") && compiled_code.contains("responsive");
      if has_recipe_meta && seen_recipe_paths.insert(path_str.clone()) {
        path_str.hash(&mut hasher);
        compiled_code.len().hash(&mut hasher);
        hash_str(&compiled_code).hash(&mut hasher);
        recipe_sources.push(JsSourcePayload {
          file_path: to_compiled_js_virtual_path(&path_str),
          code: compiled_code.clone(),
        });
      }

      if is_user_source && seen_user_paths.insert(path_str.clone()) {
        let (scan_path, scan_code) = if is_js_ts_source_path(&file_path) {
          match options.read_to_string(&file_path) {
            Ok(disk_code) => (path_str.clone(), disk_code),
            Err(_) => (to_compiled_js_virtual_path(&path_str), compiled_code),
          }
        } else {
          (to_compiled_js_virtual_path(&path_str), compiled_code)
        };

        if scan_code.contains('{') {
          scan_path.hash(&mut hasher);
          scan_code.len().hash(&mut hasher);
          hash_str(&scan_code).hash(&mut hasher);
          user_sources.push(JsSourcePayload {
            file_path: scan_path,
            code: scan_code,
          });
        }
      }
    }

    if recipe_sources.is_empty() {
      return Ok(Vec::new());
    }

    let graph_fingerprint = hasher.finish();
    if let Ok(guard) = SHARED_DEAD_RESPONSIVE_CACHE.lock()
      && let Some(cached_dead) = guard.get(&graph_fingerprint)
    {
      return Ok(cached_dead.clone());
    }

    let worker_path = find_worker_script(
      &self.project_root,
      self.config_dir.as_deref(),
      &self.project_root,
      options,
    )
    .ok_or_else(|| {
      Diagnostic::new(format!(
        "Could not locate {PACKAGE_NAME} extractor worker (dist/worker.mjs) from \"{}\".",
        self.project_root.display()
      ))
    })?;

    let breakpoint_keys: Option<Vec<&str>> = self
      .config
      .breakpoints
      .as_ref()
      .map(|bps| bps.iter().map(|(k, _)| k.as_str()).collect());

    for attempt in 0..2 {
      let mut lease = WORKER_POOL
        .acquire(&worker_path, &self.project_root)
        .map_err(Diagnostic::new)?;

      if let Some(worker) = lease.worker_mut() {
        match worker.compute_dead_responsive(
          &recipe_sources,
          &user_sources,
          breakpoint_keys.clone(),
          self.config.responsive_safelist.as_ref(),
        ) {
          Ok(response) => {
            maybe_log_warning(response.warning.as_deref(), options);
            if let Ok(mut cache_guard) = SHARED_DEAD_RESPONSIVE_CACHE.lock() {
              if cache_guard.len() >= MAX_DEAD_RESPONSIVE_CACHE_ENTRIES {
                cache_guard.clear();
              }
              cache_guard.insert(graph_fingerprint, response.dead_classes.clone());
            }
            return Ok(response.dead_classes);
          }
          Err(err) => {
            lease.discard();
            if attempt == 1 {
              return Err(Diagnostic::new(err));
            }
          }
        }
      }
    }

    Err(Diagnostic::new(format!(
      "{PACKAGE_NAME} responsive optimizer failed after restarting worker"
    )))
  }

  fn run_prune_css(
    &self,
    css: &str,
    dead_classes: &[String],
    options: &Options,
  ) -> Result<String, Diagnostic> {
    let worker_path = find_worker_script(
      &self.project_root,
      self.config_dir.as_deref(),
      &self.project_root,
      options,
    )
    .ok_or_else(|| {
      Diagnostic::new(format!(
        "Could not locate {PACKAGE_NAME} extractor worker (dist/worker.mjs) from \"{}\".",
        self.project_root.display()
      ))
    })?;

    for attempt in 0..2 {
      let mut lease = WORKER_POOL
        .acquire(&worker_path, &self.project_root)
        .map_err(Diagnostic::new)?;

      if let Some(worker) = lease.worker_mut() {
        match worker.prune_css(css, dead_classes) {
          Ok(response) => {
            maybe_log_warning(response.warning.as_deref(), options);
            return Ok(response.css);
          }
          Err(err) => {
            lease.discard();
            if attempt == 1 {
              return Err(Diagnostic::new(err));
            }
          }
        }
      }
    }

    Err(Diagnostic::new(format!(
      "{PACKAGE_NAME} CSS pruner failed after restarting worker"
    )))
  }
}

fn is_scannable_user_js_path(normalized_path: &str) -> bool {
  if normalized_path.contains("/node_modules/")
    || normalized_path.contains("/packages/core/src/")
    || normalized_path.contains("/packages/core/dist/")
    || normalized_path.contains("/packages/css/src/")
    || normalized_path.contains("/packages/css/dist/")
  {
    return false;
  }
  true
}

fn is_js_ts_source_path(path: &Path) -> bool {
  matches!(
    path.extension().and_then(|e| e.to_str()),
    Some("js" | "jsx" | "mjs" | "cjs" | "ts" | "tsx" | "mts" | "cts")
  )
}

fn to_compiled_js_virtual_path(normalized_path: &str) -> String {
  if normalized_path.ends_with(".js")
    || normalized_path.ends_with(".mjs")
    || normalized_path.ends_with(".cjs")
  {
    normalized_path.to_owned()
  } else {
    format!("{normalized_path}.js")
  }
}

fn add_css_dependency(asset: &mut Asset, file_name: &str) -> Result<(), Diagnostic> {
  asset.add_dependency(
    DependencyOptions::new(format!("{CSS_PIPELINE}:./{file_name}"))
      .specifier_type(SpecifierType::Esm)
      .import_type(ImportType::StyleSheet)
      .flags(DependencyFlags::SIDE_EFFECTS),
  )
}

register_plugin!(CumuloPlugin);

fn load_package_json(path: &Path, options: &Options) -> Option<PackageJson> {
  let content = options.read_to_string(path).ok()?;
  serde_json::from_str(&content).ok()
}

fn track_dependencies(dependencies: &[String], options: &Options) {
  for dep in dependencies {
    let dep_path = Path::new(dep);
    if dep_path.is_absolute() {
      let _ = options.read_file(dep_path);
    }
  }
}

fn maybe_log_warning(warning: Option<&str>, options: &Options) {
  let Some(message) = warning else {
    return;
  };
  let should_log =
    options.mode() == BuildMode::Development || options.env("DEBUG_CUMULO").is_some();
  if should_log {
    options.log(LogLevel::Warn, format!("[{PACKAGE_NAME}] {message}"));
  }
}

fn normalize_path_str(path: &Path) -> String {
  path.to_string_lossy().replace('\\', "/")
}

fn matches_any_pattern(id: &str, patterns: &[String]) -> bool {
  patterns.iter().any(|pattern| !pattern.is_empty() && id.contains(pattern.as_str()))
}

fn has_allowed_extension(id: &str) -> bool {
  let lower = id.to_ascii_lowercase();
  ALLOWED_EXTENSIONS.iter().any(|ext| lower.ends_with(ext))
}

fn is_candidate_path(file_path: &Path, config: &PluginConfig) -> bool {
  let id = normalize_path_str(file_path);
  if id.is_empty() {
    return false;
  }
  if matches_any_pattern(&id, &config.exclude) {
    return false;
  }
  if matches_any_pattern(&id, &config.include) {
    return true;
  }
  if id.starts_with('\0') || id.contains('\0') {
    return false;
  }
  if id.contains("node_modules") {
    if !id.contains("@cumulo") {
      return false;
    }
    if SKIPPED_CUMULO_PACKAGES.iter().any(|pkg| id.contains(pkg)) {
      return false;
    }
  }
  if id.ends_with(".cumulo.css") || id.contains("virtual:cumulo") {
    return false;
  }
  has_allowed_extension(&id)
}

fn is_ident_byte(b: u8) -> bool {
  b.is_ascii_alphanumeric() || b == b'_' || b == b'$'
}

fn contains_ident_word(slice: &str, word: &str) -> bool {
  let bytes = slice.as_bytes();
  let mut search_from = 0;
  while let Some(rel) = slice[search_from..].find(word) {
    let start = search_from + rel;
    let end = start + word.len();
    let before_ok = start == 0 || !is_ident_byte(bytes[start - 1]);
    let after_ok = end == bytes.len() || !is_ident_byte(bytes[end]);
    if before_ok && after_ok {
      return true;
    }
    search_from = start + 1;
  }
  false
}

/// Matches named value imports referencing `vars` (e.g. `import { vars } from './vars'`
/// or `import { vars as tokens } from '@cumulo/core'`), excluding `import type { ... }`.
fn has_named_vars_import(code: &str) -> bool {
  let bytes = code.as_bytes();
  let mut search_from = 0;

  while let Some(rel) = code[search_from..].find("import") {
    let start = search_from + rel;
    let end = start + "import".len();
    search_from = end;

    if start > 0 && is_ident_byte(bytes[start - 1]) {
      continue;
    }
    if end < bytes.len() && is_ident_byte(bytes[end]) {
      continue;
    }

    let rest = code[end..].trim_start();
    let Some(after_brace) = rest.strip_prefix('{') else {
      continue;
    };
    let Some(close_idx) = after_brace.find('}') else {
      continue;
    };
    let specifiers = &after_brace[..close_idx];
    if !contains_ident_word(specifiers, "vars") {
      continue;
    }
    let after_close = after_brace[close_idx + 1..].trim_start();
    if let Some(after_from) = after_close.strip_prefix("from") {
      let after_from_bytes = after_from.as_bytes();
      if after_from_bytes.first().is_some_and(|b| is_ident_byte(*b)) {
        continue;
      }
      let spec = after_from.trim_start();
      if spec.starts_with('\'') || spec.starts_with('"') {
        return true;
      }
    }
  }

  false
}

/// Checks whether JS/TS source still contains ESM import or re-export statements
/// (`import ...` or `export ... from '...'`) that Parcel's JS transformer will turn
/// into module dependencies.
fn has_module_dependencies(code: &str) -> bool {
  if code.contains("import ")
    || code.contains("import{")
    || code.contains("import*")
    || code.contains("import'")
    || code.contains("import\"")
  {
    return true;
  }

  let bytes = code.as_bytes();
  let mut search_from = 0;
  while let Some(rel) = code[search_from..].find("export") {
    let start = search_from + rel;
    let end = start + "export".len();
    search_from = end;

    if start > 0 && is_ident_byte(bytes[start - 1]) {
      continue;
    }
    if end < bytes.len() && is_ident_byte(bytes[end]) {
      continue;
    }

    let rest = code[end..].trim_start();
    let after_clause = if let Some(after_brace) = rest.strip_prefix('{') {
      let Some(close_idx) = after_brace.find('}') else {
        continue;
      };
      after_brace[close_idx + 1..].trim_start()
    } else if let Some(after_star) = rest.strip_prefix('*') {
      let after_star = after_star.trim_start();
      if let Some(after_as) = after_star.strip_prefix("as") {
        let trimmed = after_as.trim_start();
        let ident_end = trimmed
          .bytes()
          .position(|b| !is_ident_byte(b))
          .unwrap_or(trimmed.len());
        trimmed[ident_end..].trim_start()
      } else {
        after_star
      }
    } else {
      continue;
    };

    if let Some(after_from) = after_clause.strip_prefix("from") {
      if after_from.as_bytes().first().is_some_and(|b| is_ident_byte(*b)) {
        continue;
      }
      let spec = after_from.trim_start();
      if spec.starts_with('\'') || spec.starts_with('"') {
        return true;
      }
    }
  }

  false
}

fn should_process_file(code: &str, file_path: &Path, config: &PluginConfig) -> bool {
  if code.is_empty() {
    return false;
  }
  let id = normalize_path_str(file_path);
  if id.is_empty() {
    return false;
  }
  if matches_any_pattern(&id, &config.exclude) {
    return false;
  }
  if matches_any_pattern(&id, &config.include) {
    return true;
  }
  if !is_candidate_path(file_path, config) {
    return false;
  }
  if CUMULO_CSS_SPECIFIERS.iter().any(|spec| code.contains(spec))
    || CUMULO_CONTRACT_SPECIFIERS
      .iter()
      .any(|spec| code.contains(spec))
  {
    return true;
  }

  if CUMULO_CORE_SPECIFIERS
    .iter()
    .any(|spec| code.contains(spec))
    && (code.contains("vars.") || code.contains("vars["))
  {
    return true;
  }

  has_named_vars_import(code)
}

fn hash_str(value: &str) -> u64 {
  let mut hasher = DefaultHasher::new();
  value.hash(&mut hasher);
  hasher.finish()
}

fn file_stamp(path: &Path) -> Option<(SystemTime, u64)> {
  let meta = fs::metadata(path).ok()?;
  let modified = meta.modified().ok()?;
  Some((modified, meta.len()))
}

fn collect_dep_stamps(dependencies: &[String]) -> Vec<(PathBuf, Option<(SystemTime, u64)>)> {
  dependencies
    .iter()
    .map(|dep| {
      let path = PathBuf::from(dep);
      let stamp = file_stamp(&path);
      (path, stamp)
    })
    .collect()
}

fn dep_stamps_match(stamps: &[(PathBuf, Option<(SystemTime, u64)>)]) -> bool {
  stamps
    .iter()
    .all(|(path, expected)| file_stamp(path) == *expected)
}

fn find_worker_script(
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

#[cfg(test)]
mod tests {
  use super::*;
  use std::time::UNIX_EPOCH;

  #[test]
  fn test_should_process_file_filters_correctly() {
    let config = PluginConfig::default();

    assert!(should_process_file(
      "import { style } from '@cumulo/css';\nexport const box = style({ padding: 8 });",
      Path::new("/app/src/Card.tsx"),
      &config
    ));
    assert!(should_process_file(
      "import { recipe } from \"@cumulo/css\";\nexport const btn = recipe({ base: {} });",
      Path::new("/app/node_modules/@cumulo/core/dist/components/Button.mjs"),
      &config
    ));
    assert!(should_process_file(
      "import { vars } from '@cumulo/core';\nexport const w = vars.size.xl;",
      Path::new("/app/src/Box.tsx"),
      &config
    ));
    assert!(should_process_file(
      "import { vars as tokens } from '@cumulo/core/contract';\nexport const w = tokens.size.xl;",
      Path::new("/app/src/Box.tsx"),
      &config
    ));
    assert!(should_process_file(
      "import { vars } from './vars';\nexport const r = vars.radius.md;",
      Path::new("/app/src/Box.tsx"),
      &config
    ));
    assert!(should_process_file(
      "import {\n  vars as tokens,\n} from '../theme-vars';\nexport const r = tokens.radius.md;",
      Path::new("/app/src/Box.tsx"),
      &config
    ));
    assert!(!should_process_file(
      "import type { vars } from './vars';",
      Path::new("/app/src/Types.ts"),
      &config
    ));
    assert!(!should_process_file(
      "import { myvars } from './utils';",
      Path::new("/app/src/Box.tsx"),
      &config
    ));
    assert!(!should_process_file(
      "import { runtimeStyle } from '@cumulo/css/runtime';",
      Path::new("/app/src/Card.tsx"),
      &config
    ));
    assert!(!should_process_file(
      "export function recipe() {}\nexport const btn = recipe({ base: {} });",
      Path::new("/app/src/App.tsx"),
      &config
    ));
    assert!(!should_process_file(
      "const obj = Object.create(null);",
      Path::new("/app/src/utils.ts"),
      &config
    ));
    assert!(!should_process_file(
      "import { Button } from '@cumulo/core';",
      Path::new("/app/src/Page.tsx"),
      &config
    ));
    assert!(!should_process_file(
      "import { recipe } from '@cumulo/css';",
      Path::new("/app/node_modules/some-other-pkg/index.js"),
      &config
    ));
    assert!(!should_process_file(
      "import { style } from '@cumulo/css';",
      Path::new("/app/node_modules/@cumulo/css/dist/create.mjs"),
      &config
    ));
    assert!(!should_process_file(
      "export const x = 42;",
      Path::new("/app/src/utils.ts"),
      &config
    ));
    assert!(!should_process_file(
      "import { style } from '@cumulo/css';",
      Path::new("/app/src/styles.css"),
      &config
    ));
    assert!(!should_process_file(
      "import { style } from '@cumulo/css';",
      Path::new("/app/src/Card.tsx.cumulo.css"),
      &config
    ));
  }

  #[test]
  fn test_has_module_dependencies_detects_imports_and_reexports() {
    assert!(has_module_dependencies("import { x } from './a';"));
    assert!(has_module_dependencies("import{x}from './a';"));
    assert!(has_module_dependencies("import'./side-effect';"));
    assert!(has_module_dependencies("export { Foo } from './Foo';"));
    assert!(has_module_dependencies("export * from './Bar';"));
    assert!(has_module_dependencies("export * as NS from \"./Baz\";"));
    assert!(!has_module_dependencies("void 0;\nexport const x = 1;"));
    assert!(!has_module_dependencies("export const from = 'local';"));
  }

  #[test]
  fn test_include_and_exclude_patterns() {
    let config = PluginConfig {
      include: vec!["custom-styles".to_owned()],
      exclude: vec!["ignored.tsx".to_owned()],
      theme: None,
      breakpoints: None,
      prune_responsive: None,
      responsive_safelist: None,
    };

    assert!(!should_process_file(
      "import { style } from '@cumulo/css';",
      Path::new("/app/src/ignored.tsx"),
      &config
    ));
    assert!(should_process_file(
      "export const x = 1;",
      Path::new("/app/src/custom-styles.ts"),
      &config
    ));
  }

  #[test]
  fn test_windows_path_normalization() {
    let config = PluginConfig::default();
    assert!(should_process_file(
      "import { style } from '@cumulo/css';",
      Path::new(r"C:\repo\node_modules\@cumulo\core\dist\Button.js"),
      &config
    ));
    assert!(!should_process_file(
      "import { style } from '@cumulo/css';",
      Path::new(r"C:\repo\node_modules\react\index.js"),
      &config
    ));
  }

  #[test]
  fn test_dep_stamps_detect_modification() {
    let unique = SystemTime::now()
      .duration_since(UNIX_EPOCH)
      .unwrap_or_default()
      .as_nanos();
    let dir = std::env::temp_dir().join(format!("cumulo-parcel-plugin-stamp-{unique}"));
    let file = dir.join("tokens.ts");
    fs::create_dir_all(&dir).unwrap();
    fs::write(&file, "export const color = 'red';\n").unwrap();

    let stamps = collect_dep_stamps(&[file.to_string_lossy().into_owned()]);
    assert!(dep_stamps_match(&stamps));

    fs::write(&file, "export const color = 'blue'; // changed length\n").unwrap();
    assert!(!dep_stamps_match(&stamps));

    let _ = fs::remove_dir_all(&dir);
  }

  #[test]
  fn test_deserialize_theme_config() {
    let pkg: PackageJson = serde_json::from_str(
      r#"{
        "@cumulo/parcel-plugin": {
          "theme": {
            "css": "./src/styles.css",
            "out": "./src/vars.ts",
            "includeCustomVars": true
          }
        }
      }"#,
    )
    .expect("valid package.json config");

    let theme = pkg
      .plugin_config
      .and_then(|cfg| cfg.theme)
      .expect("theme config");
    assert_eq!(theme.css, "./src/styles.css");
    assert_eq!(theme.out, "./src/vars.ts");
    assert!(theme.include_custom_vars);
    assert_eq!(theme.base_css, None);
  }

  #[test]
  fn test_deserialize_ordered_breakpoints() {
    let pkg: PackageJson = serde_json::from_str(
      r#"{
        "@cumulo/parcel-plugin": {
          "breakpoints": {
            "sm": "@media (min-width: 640px)",
            "md": "768px",
            "lg": "@media (min-width: 1024px)",
            "cardWide": "@container card (min-width: 600px)"
          }
        }
      }"#,
    )
    .expect("valid package.json breakpoints config");

    let breakpoints = pkg
      .plugin_config
      .and_then(|cfg| cfg.breakpoints)
      .expect("breakpoints config");
    assert_eq!(
      breakpoints,
      vec![
        ("sm".to_owned(), "@media (min-width: 640px)".to_owned()),
        ("md".to_owned(), "768px".to_owned()),
        ("lg".to_owned(), "@media (min-width: 1024px)".to_owned()),
        (
          "cardWide".to_owned(),
          "@container card (min-width: 600px)".to_owned()
        ),
      ]
    );
  }

  #[test]
  fn test_default_worker_pool_size_is_bounded() {
    let size = default_worker_pool_size();
    assert!((1..=4).contains(&size));
  }

  #[test]
  fn test_cache_key_hash_varies_with_config_and_project_root() {
    let base = CumuloPlugin {
      config: PluginConfig {
        breakpoints: Some(vec![("sm".to_owned(), "640px".to_owned())]),
        ..PluginConfig::default()
      },
      project_root: PathBuf::from("/app-a"),
      config_dir: None,
    };
    let diff_bp = CumuloPlugin {
      config: PluginConfig {
        breakpoints: Some(vec![("sm".to_owned(), "768px".to_owned())]),
        ..PluginConfig::default()
      },
      project_root: PathBuf::from("/app-a"),
      config_dir: None,
    };
    let diff_theme = CumuloPlugin {
      config: PluginConfig {
        breakpoints: Some(vec![("sm".to_owned(), "640px".to_owned())]),
        theme: Some(ThemeConfig {
          css: "./theme.css".to_owned(),
          out: "./vars.ts".to_owned(),
          include_custom_vars: true,
          base_css: None,
        }),
        ..PluginConfig::default()
      },
      project_root: PathBuf::from("/app-a"),
      config_dir: None,
    };
    let diff_root = CumuloPlugin {
      config: PluginConfig {
        breakpoints: Some(vec![("sm".to_owned(), "640px".to_owned())]),
        ..PluginConfig::default()
      },
      project_root: PathBuf::from("/app-b"),
      config_dir: None,
    };

    let code = "export const x = style({ padding: 8 });";
    assert_eq!(base.cache_key_hash(code), base.cache_key_hash(code));
    assert_ne!(base.cache_key_hash(code), diff_bp.cache_key_hash(code));
    assert_ne!(base.cache_key_hash(code), diff_theme.cache_key_hash(code));
    assert_ne!(base.cache_key_hash(code), diff_root.cache_key_hash(code));
  }

  #[test]
  fn test_shared_dead_responsive_cache_retains_multiple_graphs() {
    let mut guard = SHARED_DEAD_RESPONSIVE_CACHE.lock().unwrap();
    guard.insert(101, vec!["rv-sm-a".to_owned()]);
    guard.insert(202, vec!["rv-md-b".to_owned()]);
    assert_eq!(guard.get(&101), Some(&vec!["rv-sm-a".to_owned()]));
    assert_eq!(guard.get(&202), Some(&vec!["rv-md-b".to_owned()]));
    guard.remove(&101);
    guard.remove(&202);
  }
}

fn resolve_config_path(base_dir: &Path, raw: &str) -> PathBuf {
  let candidate = Path::new(raw);
  if candidate.is_absolute() {
    candidate.to_path_buf()
  } else {
    base_dir.join(candidate)
  }
}
