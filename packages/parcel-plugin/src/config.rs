use std::path::{Path, PathBuf};

use serde::de::{self, MapAccess, Visitor};
use serde::{Deserialize, Deserializer, Serialize};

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
pub(crate) struct ThemeConfig {
  pub(crate) css: String,
  pub(crate) out: String,
  #[serde(default)]
  pub(crate) include_custom_vars: bool,
  #[serde(default)]
  pub(crate) base_css: Option<String>,
}

#[derive(Debug, Default, Clone, Deserialize, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub(crate) struct ResponsiveSafelistConfig {
  #[serde(default, skip_serializing_if = "Vec::is_empty")]
  pub(crate) breakpoints: Vec<String>,
  #[serde(default, skip_serializing_if = "Vec::is_empty")]
  pub(crate) variants: Vec<String>,
}

#[derive(Debug, Default, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct PluginConfig {
  #[serde(default)]
  pub(crate) include: Vec<String>,
  #[serde(default)]
  pub(crate) exclude: Vec<String>,
  #[serde(default)]
  pub(crate) theme: Option<ThemeConfig>,
  #[serde(default, deserialize_with = "deserialize_ordered_breakpoints")]
  pub(crate) breakpoints: Option<Vec<(String, String)>>,
  #[serde(default)]
  pub(crate) prune_responsive: Option<bool>,
  #[serde(default)]
  pub(crate) responsive_safelist: Option<ResponsiveSafelistConfig>,
  #[serde(default)]
  pub(crate) on_extraction_error: Option<String>,
}

#[derive(Debug, Default, Clone, Deserialize)]
pub(crate) struct PackageJson {
  #[serde(default)]
  pub(crate) name: Option<String>,
  #[serde(rename = "@cumulo/parcel-plugin")]
  pub(crate) plugin_config: Option<PluginConfig>,
}

pub(crate) fn resolve_config_path(base_dir: &Path, raw: &str) -> PathBuf {
  let candidate = Path::new(raw);
  if candidate.is_absolute() {
    candidate.to_path_buf()
  } else {
    base_dir.join(candidate)
  }
}
