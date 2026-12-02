---
'@cumulo/parcel-plugin': patch
---

Share the extraction cache, theme sync stamps, dead responsive class cache, and a bounded pool of Node extractor workers process-wide across all `.parcelrc` pipeline instances, eliminating 3× redundant CSS extractions across Pass 1a, Pass 1b, and Pass 2 and enabling parallel extraction across CPU cores.
