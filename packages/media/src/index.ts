// Playback engines
export { HtmlAudioEngine, type HtmlAudioEngineOptions } from './engine/htmlAudioEngine.js';
export { WebAudioBufferEngine, type WebAudioBufferEngineOptions } from './engine/webAudioEngine.js';
export type {
  MediaPlaybackEngine,
  MediaPlaybackState,
  MediaStatus,
  StateListener,
  TimeListener,
  TimeRange,
} from './engine/types.js';

// Waveform peak extraction & normalization
export {
  extractPeaks,
  extractPeaksFromArrayBuffer,
  normalizePeaks,
  selectPeakLevel,
  type PeakLevel,
  type PeakPyramid,
  type ExtractPeaksOptions,
  type NormalizePeaksOptions,
} from './waveform/peaks.js';

// Time formatting & ruler ticks
export {
  formatTime,
  formatSpokenTime,
  getTimeRulerTicks,
  type FormatTimeOptions,
  type TimeRulerTick,
  type TimeRulerTickContext,
} from './utils/formatTime.js';

// Icons
export { renderMediaIcon, type MediaIconName } from './icons.js';

// React components
export * as Media from './components/Media.js';
export {
  useMedia,
  useOptionalMedia,
  useMediaTime,
  type MediaContextValue,
  type MediaRootProps,
} from './components/Media.js';
export {
  Waveform,
  waveformContract,
  type WaveformProps,
  type WaveformRenderVariant,
  type WaveformVariants,
} from './components/Waveform.js';
export * as Transport from './components/Transport.js';
export {
  type TransportRootProps,
  type TransportPlayButtonProps,
  type TransportSkipButtonProps,
  type TransportLoopButtonProps,
  type TransportVolumeProps,
  type TransportPlaybackRateProps,
  type TransportTimeProps,
  type TransportTimeMode,
  type TransportZoomControlsProps,
} from './components/Transport.js';
