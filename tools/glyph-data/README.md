# Corpus data generator

This build tool generates the language and Unicode data consumed by `src/modules/corpus`. It is separate from the browser module because it needs Python packages and the pinned Unicode source file only at build time.

## Run

Install the pinned Python dependencies, then run the generator from the repository root:

```sh
python3 -m pip install -r tools/glyph-data/requirements.txt
pnpm build:glyph-data
```

Set `PYTHON` to the interpreter containing those packages if it differs from `python3` (or `python` on Windows).

`node tools/glyph-data/build.mjs --from-json` rewrites the existing `script-meta.json` in canonical key order without loading Python data or changing languages, presets, or punctuation. A full build is required after changing any source data or generation logic.

## Files

- `preset-config.mjs`, `language-config.mjs`, and `punctuation.mjs` hold curated ranges, script mappings, and punctuation rules.
- `presets.mjs` stores preset coverage as inclusive codepoint ranges; `languages.mjs` builds the language metadata.
- `gfl_export.py` reads the pinned `gflanguages` release.
- `unicode_index.py` reads `Scripts-18.0.0.txt` and the pinned `unicodedata2` release.
- `glyph-index.mjs` groups adjacent codepoints with identical properties into binary ranges; `glyph-tables.mjs` writes the matching TypeScript names and types.
- `build.mjs` is the command entry point and writes `public/script-meta.json`, `public/glyph-index.bin`, and `src/modules/corpus/glyph-tables.gen.ts`.

The generator intentionally preserves the order of languages, presets, and index tables. Changes to generated output should be reviewed together with source changes.

`build.test.ts` checks the generated data and binary index. It runs with the rest of the suite through `pnpm test`.
