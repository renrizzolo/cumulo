use std::path::PathBuf;
use std::time::SystemTime;

use serde::{Deserialize, Serialize};

use crate::config::ResponsiveSafelistConfig;

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct ExtractRequest<'a> {
  pub(crate) file_path: &'a str,
  pub(crate) code: &'a str,
  pub(crate) project_root: &'a str,
  #[serde(skip_serializing_if = "Option::is_none")]
  pub(crate) breakpoints: Option<&'a [(String, String)]>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct SyncThemeRequest<'a> {
  #[serde(rename = "type")]
  pub(crate) request_type: &'static str,
  pub(crate) css: &'a str,
  pub(crate) out: &'a str,
  pub(crate) include_custom_vars: bool,
  #[serde(skip_serializing_if = "Option::is_none")]
  pub(crate) base_css: Option<&'a str>,
  pub(crate) project_root: &'a str,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct JsSourcePayload {
  pub(crate) file_path: String,
  pub(crate) code: String,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct ComputeDeadResponsiveRequest<'a> {
  #[serde(rename = "type")]
  pub(crate) request_type: &'static str,
  pub(crate) recipe_sources: &'a [JsSourcePayload],
  pub(crate) user_sources: &'a [JsSourcePayload],
  #[serde(skip_serializing_if = "Option::is_none")]
  pub(crate) breakpoint_keys: Option<Vec<&'a str>>,
  #[serde(skip_serializing_if = "Option::is_none")]
  pub(crate) safelist: Option<&'a ResponsiveSafelistConfig>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct PruneCssRequest<'a> {
  #[serde(rename = "type")]
  pub(crate) request_type: &'static str,
  pub(crate) css: &'a str,
  pub(crate) dead_classes: &'a [String],
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct ExtractResponse {
  pub(crate) css: String,
  pub(crate) code: Option<String>,
  #[serde(default)]
  pub(crate) dependencies: Vec<String>,
  #[serde(default)]
  pub(crate) dead_classes: Vec<String>,
  pub(crate) warning: Option<String>,
}

#[derive(Debug, Clone)]
pub(crate) struct CachedExtraction {
  pub(crate) response: ExtractResponse,
  pub(crate) dep_stamps: Vec<(PathBuf, Option<(SystemTime, u64)>)>,
}

pub(crate) type ThemeStamp = (Option<(SystemTime, u64)>, Option<(SystemTime, u64)>);
