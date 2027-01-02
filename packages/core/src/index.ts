/**
 * @deprecated Convenience entry only. Import from per-component paths for explicit
 * RSC boundaries and stable CSS ordering, e.g. '@cumulo/core/components/Button'.
 * @module
 */
export type { ElementProps } from './ElementProps.js';

// Contract
export {
  vars,
  type ThemeVars,
  type ThemeBreakpoints,
  type VarPath,
  type VarValue,
} from './contract.js';

// Components
export {
  Surface,
  type SurfaceProps,
  type SurfaceVariants,
  type SurfaceLevel,
  type SurfaceTag,
} from './components/Surface.js';
export {
  Button,
  ButtonAnchor,
  type ButtonBaseProps,
  type ButtonProps,
  type ButtonAnchorProps,
  type ButtonAnchorRenderProps,
  type ButtonVariants,
} from './components/Button.js';
export {
  Progress,
  type ProgressProps,
  type ProgressVariants,
  type ProgressIndicatorVariants,
} from './components/Progress.js';
export { Skeleton, type SkeletonProps, type SkeletonVariants } from './components/Skeleton.js';
export { Shimmer, type ShimmerProps, type ShimmerVariants } from './components/Shimmer.js';
export { Spinner, type SpinnerProps, type SpinnerVariants } from './components/Spinner.js';
export * as Card from './components/Card.js';
export { type CardProps, type CardVariants } from './components/Card.js';
export * as Carousel from './components/Carousel.js';
export {
  carouselContract,
  useCarousel,
  type CarouselContextValue,
  type CarouselLabels,
  type CarouselAnnouncementInfo,
  type CarouselOrientation,
  type CarouselSlidesPerView,
  type CarouselGap,
  type CarouselRootProps,
  type CarouselViewportProps,
  type CarouselSlideProps,
  type CarouselPrevProps,
  type CarouselNextProps,
  type CarouselControlRenderProps,
  type CarouselIndicatorsProps,
  type CarouselRootVariants,
  type CarouselViewportVariants,
  type CarouselSlideVariants,
} from './components/Carousel.js';
export { Input, type InputProps, type InputVariants } from './components/Input.js';
export * as Select from './components/Select.js';
export {
  createSelect,
  type SelectProps,
  type SelectOptionProps,
  type SelectOptGroupProps,
  type SelectVariants,
  type TypedSelect,
} from './components/Select.js';
export { Badge, type BadgeProps, type BadgeVariants } from './components/Badge.js';
export * as Tag from './components/Tag.js';
export {
  useTagGroup,
  type TagGroupContextValue,
  type TagGroupProps,
  type TagGroupNoneProps,
  type TagGroupSingleProps,
  type TagGroupMultipleProps,
  type TagGroupVariants,
  type TagGroupGap,
  type TagItemProps,
  type TagVariants,
  type TagSelectionMode,
  type TagSize,
  type TagVariant,
  type TagIntent,
  type TagColor,
} from './components/Tag.js';
export * as Avatar from './components/Avatar.js';
export {
  AvatarGroup,
  useAvatar,
  useAvatarGroup,
  getInitials,
  type AvatarVariants,
  type AvatarSize,
  type AvatarShape,
  type AvatarColor,
  type AvatarBadgeVariants,
  type AvatarBadgeStatus,
  type AvatarBadgePlacement,
  type AvatarContextValue,
  type AvatarGroupContextValue,
} from './components/Avatar.js';
export { Kbd, type KbdProps, type KbdVariants } from './components/Kbd.js';
export {
  Link,
  type LinkProps,
  type LinkRenderProps,
  type LinkVariants,
} from './components/Link.js';
export * as Alert from './components/Alert.js';
export {
  useAlert,
  type AlertContextValue,
  type AlertVariants,
  type AlertIntent,
  type AlertVariant,
} from './components/Alert.js';
export * as Menu from './components/Menu.js';
export {
  useMenu,
  type MenuContextValue,
  type MenuLevel,
  type MenuSubProps,
  type MenuSubTriggerProps,
  type MenuSubTriggerRenderProps,
  type MenuSubContentProps,
} from './components/Menu.js';
export { ThemeToggle, type ThemeToggleProps } from './components/ThemeToggle.js';
export {
  Icon,
  type IconProps,
  type IconBaseProps,
  type IconNamedProps,
  type IconWrapperProps,
  type IconVariants,
} from './components/Icon.js';

export {
  Stack,
  HStack,
  VStack,
  type StackProps,
  type StackVariants,
  type StackTag,
} from './components/Stack.js';
export * as Grid from './components/Grid.js';
export {
  gridContract,
  type GridProps,
  type GridVariants,
  type GridItemProps,
  type GridItemVariants,
} from './components/Grid.js';

export {
  Bleed,
  bleedContract,
  type BleedProps,
  type BleedVariants,
  type BleedTag,
} from './components/Bleed.js';
export {
  Container,
  containerContract,
  type ContainerProps,
  type ContainerVariants,
} from './components/Container.js';

export {
  Heading,
  type HeadingProps,
  type HeadingVariants,
  type HeadingLevel,
} from './components/Heading.js';

export {
  Text,
  type TextProps,
  type TextVariants,
  type TextSemanticType,
  type TextElement,
} from './components/Text.js';
export { Code, type CodeProps, type CodeVariants } from './components/Code.js';

export { Divider, type DividerProps, type DividerVariants } from './components/Divider.js';

export * as Table from './components/Table.js';
export { tableContract } from './components/Table.js';
export * as List from './components/List.js';
export {
  type ListRootProps,
  type ListItemProps,
  type ListIconProps,
  type ListContentProps,
  type ListVariants,
  type ListItemVariants,
  type ListIconVariants,
  type ListVariant,
} from './components/List.js';
export * as DescriptionList from './components/DescriptionList.js';
export {
  type DescriptionListRootProps,
  type DescriptionListItemProps,
  type DescriptionListTermProps,
  type DescriptionListDescriptionProps,
  type DescriptionListIconProps,
  type DescriptionListVariants,
  type DescriptionListItemVariants,
  type DescriptionListIconVariants,
} from './components/DescriptionList.js';
export { Flow, type FlowProps, type FlowVariants } from './components/Flow.js';

export * as Collapsible from './components/Collapsible.js';
export { useCollapsible, type CollapsibleContextValue } from './components/Collapsible.js';
export {
  Details,
  type DetailsProps,
  type DetailsVariants,
  type DetailsSummaryVariants,
} from './components/Details.js';

export * as Dialog from './components/Dialog.js';
export { useDialog, type DialogContextValue, type DialogPlacement } from './components/Dialog.js';

export * as Popover from './components/Popover.js';
export { usePopover, type PopoverContextValue, type PopoverLevel } from './components/Popover.js';

export * as Tooltip from './components/Tooltip.js';
export { useTooltip, type TooltipContextValue } from './components/Tooltip.js';

export { Checkbox, type CheckboxProps, type CheckboxVariants } from './components/Checkbox.js';

export { Switch, type SwitchProps, type SwitchVariants } from './components/Switch.js';

export { Slider, type SliderProps, type SliderVariants } from './components/Slider.js';

export { Textarea, type TextareaProps, type TextareaVariants } from './components/Textarea.js';

export * as Tabs from './components/Tabs.js';
export {
  createTabs,
  useTabs,
  type TypedTabs,
  type TabsContextValue,
  type TabsProps,
  type TabsListProps,
  type TabsTriggerProps,
  type TabsContentProps,
  type TabsOrientation,
  type TabsVariant,
} from './components/Tabs.js';

export * as ButtonGroup from './components/ButtonGroup.js';
export {
  createButtonGroup,
  useButtonGroup,
  type TypedButtonGroup,
  type ButtonGroupContextValue,
  type ButtonGroupRootProps,
  type ButtonGroupItemProps,
  type ButtonGroupOrientation,
  type ButtonGroupSize,
  type ButtonGroupVariant,
  type ButtonGroupIntent,
} from './components/ButtonGroup.js';

export {
  Radio,
  RadioGroupContext,
  type RadioProps,
  type RadioVariants,
  type RadioGroupOrientation,
  type RadioGroupContextValue,
} from './components/Radio.js';

export * as RadioGroup from './components/RadioGroup.js';
export {
  createRadioGroup,
  useRadioGroup,
  type TypedRadioGroup,
  type RadioGroupRootProps,
  type RadioGroupItemProps,
} from './components/RadioGroup.js';

// Field
export * as Field from './components/Field.js';
export {
  FieldContext,
  useField,
  useOptionalField,
  type FieldContextValue,
} from './components/Field.js';

export { Label, type LabelProps } from './components/Label.js';
export { Header, type HeaderProps } from './components/Header.js';

export { ThemeScript, getThemeScript, type ThemeScriptOptions } from './theme/ThemeScript.js';
export { useTheme, type UseThemeOptions, type UseThemeReturn } from './theme/useTheme.js';
export { setDefaultTheme } from './theme/theme.js';
export {
  registerIcons,
  getIcon,
  renderIcon,
  resetIcons,
  type IconComponentProps,
  type IconComponent,
  type BuiltInIconName,
  type CustomIcons,
  type IconName,
  type IconRegistry,
} from './icons.js';

// Accessibility & Status Primitives
export { VisuallyHidden, type VisuallyHiddenProps } from './components/VisuallyHidden.js';
export {
  LiveAnnouncerProvider,
  useAnnounce,
  useOptionalAnnounce,
  type LiveAnnouncerProviderProps,
  type LiveAnnouncerContextValue,
  type AnnouncePoliteness,
} from './components/LiveAnnouncer.js';

// hooks
export {
  useControllableState,
  type UseControllableStateOptions,
} from './hooks/useControllableState.js';
export { useMergeRefs, mergeRefs, assignRef, type PossibleRef } from './hooks/useMergeRefs.js';
export { useDismissible } from './hooks/useDismissible.js';
export {
  useDrag,
  type DragAxis,
  type DragState,
  type UseDragOptions,
  type UseDragReturn,
} from './hooks/useDrag.js';
export {
  useSwipeDismiss,
  type SwipeDirection,
  type UseSwipeDismissOptions,
  type UseSwipeDismissReturn,
} from './hooks/useSwipeDismiss.js';
export { useFocus } from './hooks/useFocus.js';
export {
  useValueGroup,
  createTypedGroup,
  createTypedCompound,
  type ValueGroupProps,
  type ValueItemProps,
  type ValueGroupContextBase,
  type UseValueGroupReturn,
  type TypedGroup,
} from './hooks/useValueGroup.js';

// App Layout & Frame Primitives
export {
  Panel,
  panelContract,
  type PanelProps,
  type PanelBodyProps,
  type PanelBodyScrollbar,
  type PanelVariants,
  type PanelScrollbar,
  type PanelDividerSide,
  type PanelDividerProp,
  type PanelTag,
} from './components/Panel.js';

export {
  PanelSplitter,
  PanelSplitterContext,
  usePanelSplitter,
  usePanelResize,
  panelSplitterContract,
  type PanelResizeBounds,
  type PanelResizeProps,
  type PanelSplitterProps,
  type PanelSplitterVariants,
  type PanelSplitterEdge,
  type PanelSplitterContextValue,
  type PanelSplitterResizeStartArgs,
  type PanelSplitterResizeEndArgs,
  type UsePanelResizeOptions,
  type UsePanelResizeReturn,
} from './components/PanelSplitter.js';

export * as Sidebar from './components/Sidebar.js';
export {
  sidebarContract,
  useSidebar,
  SidebarContext,
  type SidebarContextValue,
  type SidebarHoverTargetProps,
  type SidebarHoverZoneProps,
} from './components/Sidebar.js';

export * as SideNav from './components/SideNav.js';
export { sideNavContract } from './components/SideNav.js';

export * as TopNav from './components/TopNav.js';
export { topNavContract } from './components/TopNav.js';

export * as SidePanel from './components/SidePanel.js';
export {
  sidePanelContract,
  useSidePanel,
  SidePanelContext,
  type SidePanelContextValue,
  type SidePanelSlot,
  type SidePanelType,
  type SidePanelPosition,
  type SidePanelLevel,
  type SidePanelTag,
} from './components/SidePanel.js';

export * as AppFrame from './components/AppFrame.js';
export {
  appFrameContract,
  AppFrameContext,
  useAppFrame,
  useOptionalAppFrame,
  useRegisterSkipLink,
  type AppFrameContextValue,
  type AppFrameLayout,
  type AppFrameHeight,
  type AppFrameSlot,
  type AppFrameBreakpoint,
  type SkipLinkEntry,
  type SkipLinkTargetProps,
  type UseRegisterSkipLinkOptions,
} from './hooks/useAppFrame.js';
export { type RenderProp } from './hooks/useRender.js';

export * as Timeline from './components/Timeline.js';
export {
  timelineContract,
  useTimeline,
  useOptionalTimeline,
  type TimeSubscriber,
  type HoverTimeSubscriber,
  type TimelineFollowMode,
  type TimelineKeyboardShortcutsMode,
  type TimelineLabels,
  type TimelineContextValue,
  type TimelineRootProps,
  type TimelineViewportProps,
  type TimelineRulerProps,
  type TimelineRulerTick,
  type TimelineRulerTickContext,
  type TimelineTrackProps,
  type TimelineScrubberProps,
  type TimelineSelectionProps,
  type TimelineLoopRangeProps,
  type TimelineLanesProps,
  type TimelinePlayheadProps,
  type TimelineMarkerProps,
  type TimelineMarkerRenderProps,
  type TimelineRegionProps,
  type TimelineRegionVariants,
  type TimelineMinimapProps,
} from './components/Timeline.js';
export {
  useZoomPan,
  clampViewRange,
  type ViewRange,
  type ScrollAlign,
  type WheelZoomMode,
  type UseZoomPanOptions,
  type UseZoomPanReturn,
} from './hooks/useZoomPan.js';
export {
  useTimelineClusters,
  clusterTimelineItems,
  findActiveTimelineItem,
  type TimelineItemLike,
  type TimelineSingleEntry,
  type TimelineClusterEntry,
  type TimelineClusterResult,
  type ClusterTimelineOptions,
} from './hooks/useTimelineClusters.js';
export {
  useTimelineLanes,
  packTimelineLanes,
  type TimelineLaneItem,
  type PackedTimelineLaneItem,
  type TimelineLanesOptions,
  type UseTimelineLanesOptions,
  type TimelineLanesResult,
} from './hooks/useTimelineLanes.js';
