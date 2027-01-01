---
'@cumulo/parcel-plugin': minor
---

Upgrade Parcel v3 support to `3.0.0-alpha.6`.

- Pin `parcel-plugin` crate to `v3.0.0-alpha.6` and bump `engines.parcel` to `^3.0.0-alpha.6`.
- Export presets at `@cumulo/parcel-plugin/parcelrc.json` (extends `@parcel/config-default`) and `@cumulo/parcel-plugin/rsc.parcelrc.json` (extends `@parcel/config-rsc`) using `configBindings`.
- Tag assets emitting responsive `.rv-*` rules with `Asset::add_tag` and look them up directly via `BundleGraph::assets_tagged` in the CSS optimizer instead of scanning all JS assets.
