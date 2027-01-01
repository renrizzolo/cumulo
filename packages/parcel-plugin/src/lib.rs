mod config;
mod filter;
mod protocol;
mod worker;

use std::collections::HashMap;
use std::collections::hash_map::DefaultHasher;
use std::hash::{Hash, Hasher};
use std::path::{Path, PathBuf};
use std::sync::{LazyLock, Mutex};

use parcel_plugin::{
  Asset, AssetFlags, BuildMode, Bundle, BundleGraph, Config, ContentBuffer, DependencyFlags,
  DependencyOptions, Diagnostic, ImportType, LogLevel, OptimizeResult, Options, Plugin,
  SpecifierType, Tag, register_plugin, tag,
};

use config::{PackageJson, PluginConfig, resolve_config_path};
use filter::{
  collect_dep_stamps, dep_stamps_match, file_stamp, has_module_dependencies, hash_str,
  is_candidate_path, is_js_ts_source_path, is_scannable_user_js_path, should_process_file,
  to_compiled_js_virtual_path,
};
use protocol::{CachedExtraction, ExtractResponse, JsSourcePayload, ThemeStamp};
use worker::{WorkerPool, default_worker_pool_size, find_worker_script};

const PACKAGE_NAME: &str = "@cumulo/parcel-plugin";
const CSS_PIPELINE: &str = "cumulo-css";
const IPC_PREFIX: &str = "__CUMULO_PARCEL_IPC__";
const WORKER_ENV_VAR: &str = "CUMULO_PARCEL_WORKER";

/// Marks JS/TS assets whose extracted CSS contains responsive `.rv-*` recipe rules
/// so the CSS optimizer can look them up directly via `BundleGraph::assets_tagged`.
static RESPONSIVE_RECIPE: Tag = tag!("responsive-recipe");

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
      .map(Path::to_path_buf)
      .filter(|dir| {
        let pkg = load_package_json(&dir.join("package.json"), options);
        !is_own_or_node_modules_dir(dir, pkg.as_ref())
      });

    let project_root = options.project_root();

    let pkg_config = config_dir
      .as_deref()
      .and_then(|dir| load_package_json(&dir.join("package.json"), options))
      .and_then(|pkg| pkg.plugin_config)
      .or_else(|| {
        load_package_json(&project_root.join("package.json"), options)
          .and_then(|pkg| pkg.plugin_config)
      })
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
      on_extraction_error: inline.on_extraction_error.or(pkg_config.on_extraction_error),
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
      handle_extraction_warning(&self.config, result.warning.as_deref(), options)?;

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
    handle_extraction_warning(&self.config, result.warning.as_deref(), options)?;

    let has_css = !result.css.trim().is_empty();
    let has_responsive = has_css && result.css.contains(".rv-");
    let Some(file_name) = file_path.file_name().and_then(|name| name.to_str()) else {
      return Ok(());
    };

    if has_responsive {
      asset.add_tag(RESPONSIVE_RECIPE);
    }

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

    for asset in bundle_graph.assets_tagged(RESPONSIVE_RECIPE) {
      if asset.asset_type() != "js" {
        continue;
      }
      let file_path = asset.file_path();
      let path_str = file_path.to_string_lossy().replace('\\', "/");
      if !seen_recipe_paths.insert(path_str.clone()) {
        continue;
      }
      let Ok(compiled_code) = asset.content() else {
        continue;
      };
      if compiled_code.contains("rv-") && compiled_code.contains("responsive") {
        path_str.hash(&mut hasher);
        compiled_code.len().hash(&mut hasher);
        hash_str(&compiled_code).hash(&mut hasher);
        recipe_sources.push(JsSourcePayload {
          file_path: to_compiled_js_virtual_path(&path_str),
          code: compiled_code,
        });
      }
    }

    if recipe_sources.is_empty() {
      return Ok(Vec::new());
    }

    for asset in bundle_graph.assets() {
      if asset.asset_type() != "js" {
        continue;
      }
      let file_path = asset.file_path();
      let path_str = file_path.to_string_lossy().replace('\\', "/");
      if !is_scannable_user_js_path(&path_str) || !seen_user_paths.insert(path_str.clone()) {
        continue;
      }

      let (scan_path, scan_code) = if is_js_ts_source_path(&file_path) {
        match options.read_to_string(&file_path) {
          Ok(disk_code) => (path_str.clone(), disk_code),
          Err(_) => match asset.content() {
            Ok(compiled_code) => (to_compiled_js_virtual_path(&path_str), compiled_code),
            Err(_) => continue,
          },
        }
      } else {
        match asset.content() {
          Ok(compiled_code) => (to_compiled_js_virtual_path(&path_str), compiled_code),
          Err(_) => continue,
        }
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

    if let Some(breakpoints) = &self.config.breakpoints {
      for (k, v) in breakpoints {
        k.hash(&mut hasher);
        v.hash(&mut hasher);
      }
    }
    if let Some(safelist) = &self.config.responsive_safelist {
      for bp in &safelist.breakpoints {
        bp.hash(&mut hasher);
      }
      for variant in &safelist.variants {
        variant.hash(&mut hasher);
      }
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

fn is_own_or_node_modules_dir(dir: &Path, pkg: Option<&PackageJson>) -> bool {
  if dir
    .components()
    .any(|c| c == std::path::Component::Normal("node_modules".as_ref()))
  {
    return true;
  }
  pkg.and_then(|p| p.name.as_deref()) == Some(PACKAGE_NAME)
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

fn handle_extraction_warning(
  config: &PluginConfig,
  warning: Option<&str>,
  options: &Options,
) -> Result<(), Diagnostic> {
  let Some(message) = warning else {
    return Ok(());
  };
  let explicit_warn = config.on_extraction_error.as_deref() == Some("warn");
  let is_error_mode = match config.on_extraction_error.as_deref() {
    Some("error") => true,
    Some("warn") => false,
    _ => options.mode() == BuildMode::Production,
  };
  if is_error_mode {
    return Err(Diagnostic::new(format!("[{PACKAGE_NAME}] {message}")));
  }
  if explicit_warn {
    options.log(LogLevel::Warn, format!("[{PACKAGE_NAME}] {message}"));
  } else {
    maybe_log_warning(Some(message), options);
  }
  Ok(())
}


#[cfg(test)]
mod tests {
  use super::*;
  use crate::config::ThemeConfig;
  use std::fs;
  use std::time::{SystemTime, UNIX_EPOCH};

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
      on_extraction_error: None,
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

  #[test]
  fn test_is_own_or_node_modules_dir() {
    let own_pkg = PackageJson {
      name: Some(PACKAGE_NAME.to_owned()),
      plugin_config: None,
    };
    let app_pkg = PackageJson {
      name: Some("my-app".to_owned()),
      plugin_config: None,
    };

    assert!(is_own_or_node_modules_dir(
      Path::new("/app/node_modules/@cumulo/parcel-plugin"),
      None
    ));
    assert!(is_own_or_node_modules_dir(
      Path::new("/monorepo/packages/parcel-plugin"),
      Some(&own_pkg)
    ));
    assert!(!is_own_or_node_modules_dir(
      Path::new("/monorepo/apps/docs"),
      Some(&app_pkg)
    ));
    assert!(!is_own_or_node_modules_dir(Path::new("/app"), None));
  }
}
