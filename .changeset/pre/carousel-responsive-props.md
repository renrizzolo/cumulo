---
'@cumulo/core': minor
---

Support responsive breakpoint objects on `Carousel.Root` for `slidesPerView` (`ResponsiveValue<CarouselSlidesPerView>`) and `gap` (`ResponsiveValue<CarouselGap>`) via `responsiveVariants` on `carouselSlideRecipe` and `carouselRootRecipe`, precompute `slideClassName` with stable responsive keys to avoid unnecessary slide re-renders or `ResizeObserver` re-subscriptions, use the `initial` breakpoint for pre-effect snap counts, and infer visible slide counts from measured layout for `announceSlide`.
