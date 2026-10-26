# Typeline

Typeline subsets and optimizes web fonts in the browser. Drop in a TTF, OTF, or WOFF2 file, choose the characters, OpenType features, and variable axes the site uses, then export a smaller WOFF2 with CSS.

- **Live WOFF2 output.** After each edit, Typeline rebuilds the actual WOFF2 in a background thread and shows its size.
- **Character selection.** Click or drag across the glyph grid, or start from a preset (Latin, Cyrillic Extended) or the characters a language needs. Paste a `unicode-range` for an exact set, and save any selection as a custom preset.
- **Variable axes.** Preview axes and named instances, then narrow a range or pin an axis to a single value.
- **Export for production.** Download the WOFF2, then copy the CSS or a FontTools command. Both reflect the selected characters and axis limits.
- **Local processing.** Analysis and subsetting stay in the browser. Font bytes are never uploaded.

[Open Typeline](https://typeline.lotva.ru/)

<a href="https://typeline.lotva.ru/">
	<img width="3648" height="2156" alt="Typeline interface" src="./.github/assets/preview.webp">
</a>

## Why subset fonts

On the median mobile home page, the 2025 Web Almanac [measured 122 KB of fonts](https://almanac.httparchive.org/en/2025/page-weight), compared with 77 KB of CSS.

Web font loading can [delay text rendering](https://web.dev/articles/font-best-practices/) and slow [FCP (First Contentful Paint)](https://web.dev/articles/fcp). If text is the largest visible element, the delay can also affect [LCP (Largest Contentful Paint)](https://web.dev/articles/lcp). A late font swap can shift the layout and contribute to [CLS (Cumulative Layout Shift)](https://web.dev/articles/cls).

A production site needs only the characters, OpenType features, and axis ranges it uses. Removing the rest can shrink the font files. For example, Zach Leatherman cut the combined size of two web fonts on a site [from roughly 90 KB to 11 KB](https://www.zachleat.com/web/23-minutes/) by subsetting them and serving them as WOFF2.

A small critical subset is more likely to arrive before first paint, especially when preloaded. This reduces the chance of a late font swap.

## After export

### Load each file by character range

Copy the generated `@font-face` rules into the site's CSS.

Typeline generates a separate `@font-face` rule and `unicode-range` for each exported file. The browser downloads a file only if the page uses a character in its range. For example, it skips the Cyrillic Extended subset when the page has no characters from that block:

```css
@font-face {
	font-family: 'PT Sans';
	font-weight: 400;
	src: url('/fonts/pt-sans-cyrillic-ext.woff2') format('woff2');
	unicode-range: U+0460-052F, U+1C80-1C88, U+20B4, U+2DE0-2DFF, U+A640-A69F, U+FE2E-FE2F;
}
```

### Reduce the layout shift from a font swap

If the browser swaps in the web font after rendering the fallback, [`font-size-adjust`](https://web.dev/blog/font-size-adjust/) can scale the fallback to match a chosen metric of the web font and limit the shift.

Typeline measures the subset's x-height, cap height, and character width and generates a `font-size-adjust` declaration for each metric. Copy the declaration for the metric that best matches your design into the rule that sets `font-family`. In CSS, `ex-height` selects the x-height ratio:

```css
html {
	font-family: 'PT Sans', sans-serif;
	font-size-adjust: ex-height 0.5; /* copied from Typeline */
}
```

### Check the subset before shipping

Test the subset against text from the site. On 11ty.dev, the subset of the title font [was missing characters](https://www.zachleat.com/web/unicode-range-interchange/). The fix was to add them to the font and update its CSS `unicode-range`.

## Privacy

Font files stay in the browser, and font bytes are never uploaded. Production builds may send visitor and usage events through [Umami](https://umami.is/), including font format, character count, and file sizes.

## Credits

Typeline uses:

- **[HarfBuzz](https://harfbuzz.github.io/)** and **[harfbuzzjs](https://github.com/harfbuzz/harfbuzzjs):** subset fonts in a Web Worker.
- **[google/woff2](https://github.com/google/woff2)** and **[Brotli](https://github.com/google/brotli):** encode and decode WOFF2 in a standalone WebAssembly module built with [Emscripten](https://emscripten.org/).
- **[gflanguages](https://github.com/googlefonts/lang):** language exemplar data for language-based selection.
- **[lib-font](https://github.com/Pomax/lib-font):** parse font tables and character coverage in the browser.
- **[Richard Rutter’s font-size-adjust calculator](https://github.com/clagnut/font-size-adjust-calculator/):** the basis for measuring x-height, cap height, and character width to reduce layout shifts.

The presets take cues from [Google Fonts](https://fonts.google.com/) subsets. The glyph inspector interface is inspired by [Wakamai Fondue](https://wakamaifondue.com/).

## Other font optimization tools

Typeline is a visual editor. These tools run from the command line or in a build step:

- **[subfont](https://github.com/Munter/subfont).** Crawls built pages and subsets fonts to the Unicode characters they use. Works with static sites and SSR output.
- **[glyphhanger](https://github.com/zachleat/glyphhanger).** Crawls a live site or local files to find the characters in use, then subsets the font to those characters.
- **[pyftsubset](https://fonttools.readthedocs.io/en/latest/subset/index.html).** FontTools' low-level command-line subsetter for custom pipelines.

## Development

Requires Node.js 26 or later and pnpm 12.2.1.

```sh
npm install -g pnpm@12.2.1
git clone https://github.com/lotva/typeline.git
cd typeline

pnpm install
pnpm dev
```

Open the local URL printed by Astro. Run `pnpm test` for the test suite or `pnpm build` for a production build.
