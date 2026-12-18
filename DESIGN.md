# Design System — Moto Locker Retail Banner Hero Sliders

## Surface Mode
**Persuade (Retail E-Commerce Campaign Hero & Banner Carousel)** — Modeled on high-converting retail flagship layouts (Foot Locker, RevZilla, Motoworld, Honda BigWing) where a crisp white e-commerce navigation header frames a bold, full-width crimson promotional banner slider (`#C8102E` / `#DC2626`) and an edge-to-edge 4-column category tile strip.

## Typography
- **Campaign Display (`Space Grotesk` & `Oswald`)**: Heavy condensed display numerals and campaign lockups (`11.11`, `PHP 15,000`, `PHP 25,000`) with high-impact weight contrast and outlined stroke treatments (`-webkit-text-stroke`) on bottom category tiles.
- **Retail UI & Navigation (`Plus Jakarta Sans`)**: Clean, high-legibility geometric sans-serif for utility bars, search inputs, category links, and offer conditions.
- **Tabular Rebate Figures (`JetBrains Mono`)**: Used for currency codes, voucher tiers, and fitment years (`tabular-nums`).

## Color Architecture
- **Utility Strip**: `#111111` background with `#FFFFFF` text.
- **Main Retail Header & Category Nav**: `#FFFFFF` background, `#111111` ink, `#E5E7EB` hairline borders, `#DC2626` sale highlight.
- **Hero Banner Primary ("The Big Red")**:
  - Deep Ribbed Crimson Base: `#990A1C` to `#DC1F26` with subtle horizontal ribbed scanline texture and dark floating product silhouettes.
  - Promo Callout Box: `#C9141E` translucent fill with `1.5px solid rgba(255, 255, 255, 0.75)` rounded border (`20px` radius).
  - Primary Banner CTA: Solid `#FFFFFF` button with `#111111` bold text.
- **Bottom 4-Tile Strip**: Full-bleed dark photographic tiles (`#141414`, `#1F1F1F`) with bold white and outlined display typography.

## Hero Slide Dimensions & Asset Specifications

| Parameter | Specification | Notes |
| :--- | :--- | :--- |
| **Storefront Carousel Height** | **`470px`** (fixed) | Set via `h-[470px] min-h-[470px] max-h-[470px]` on the `<section>` |
| **Storefront Carousel Width** | **`100%`** (`w-full`) | Spans full viewport width with responsive edge-to-edge layout |
| **Aspect Ratio** | **`1440 : 470`** (~**`3.064 : 1`**) | Enforced in `HeroImageCropper.tsx` (`HERO_ASPECT_RATIO`) |
| **Recommended Image Size** | **`1440 × 470 px`** | Standard 1x desktop export format |
| **High-DPI / Retina Size** | **`1920 × 626 px`** | Max crop canvas export width is `1920px` (`MAX_OUTPUT_WIDTH`) |
| **Display Modes** | `cover` (Wide Banner Fill) / `contain` (Studio Center Stage) | `cover` fills full 470px; `contain` displays full uncropped subject on ambient backdrop |
| **Bottom Brand Promo Strip** | **`170px`** (Mobile) / **`220px`** (Tablet/Desktop) | 2 cols (`grid-cols-2`) on mobile, 4 cols (`lg:grid-cols-4`) on desktop |
