use std::collections::hash_map::DefaultHasher;
use std::fs;
use std::hash::{Hash, Hasher};
use std::path::{Path, PathBuf};
use std::time::SystemTime;

use crate::config::PluginConfig;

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

pub(crate) fn is_scannable_user_js_path(normalized_path: &str) -> bool {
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

pub(crate) fn is_js_ts_source_path(path: &Path) -> bool {
  matches!(
    path.extension().and_then(|e| e.to_str()),
    Some("js" | "jsx" | "mjs" | "cjs" | "ts" | "tsx" | "mts" | "cts")
  )
}

pub(crate) fn to_compiled_js_virtual_path(normalized_path: &str) -> String {
  if normalized_path.ends_with(".js")
    || normalized_path.ends_with(".mjs")
    || normalized_path.ends_with(".cjs")
  {
    normalized_path.to_owned()
  } else {
    format!("{normalized_path}.js")
  }
}

pub(crate) fn normalize_path_str(path: &Path) -> String {
  path.to_string_lossy().replace('\\', "/")
}

pub(crate) fn matches_any_pattern(id: &str, patterns: &[String]) -> bool {
  patterns.iter().any(|pattern| !pattern.is_empty() && id.contains(pattern.as_str()))
}

pub(crate) fn has_allowed_extension(id: &str) -> bool {
  let lower = id.to_ascii_lowercase();
  ALLOWED_EXTENSIONS.iter().any(|ext| lower.ends_with(ext))
}

pub(crate) fn is_candidate_path(file_path: &Path, config: &PluginConfig) -> bool {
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

pub(crate) fn is_ident_byte(b: u8) -> bool {
  b.is_ascii_alphanumeric() || b == b'_' || b == b'$'
}

pub(crate) fn contains_ident_word(slice: &str, word: &str) -> bool {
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
pub(crate) fn has_named_vars_import(code: &str) -> bool {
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
pub(crate) fn has_module_dependencies(code: &str) -> bool {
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

pub(crate) fn should_process_file(code: &str, file_path: &Path, config: &PluginConfig) -> bool {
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

pub(crate) fn hash_str(value: &str) -> u64 {
  let mut hasher = DefaultHasher::new();
  value.hash(&mut hasher);
  hasher.finish()
}

pub(crate) fn file_stamp(path: &Path) -> Option<(SystemTime, u64)> {
  let meta = fs::metadata(path).ok()?;
  let modified = meta.modified().ok()?;
  Some((modified, meta.len()))
}

pub(crate) fn collect_dep_stamps(dependencies: &[String]) -> Vec<(PathBuf, Option<(SystemTime, u64)>)> {
  dependencies
    .iter()
    .map(|dep| {
      let path = PathBuf::from(dep);
      let stamp = file_stamp(&path);
      (path, stamp)
    })
    .collect()
}

pub(crate) fn dep_stamps_match(stamps: &[(PathBuf, Option<(SystemTime, u64)>)]) -> bool {
  stamps
    .iter()
    .all(|(path, expected)| file_stamp(path) == *expected)
}
