# Changelog

## Unreleased

## [2.7.0](https://github.com/lint-md/lint-md/compare/v2.6.1...v2.7.0) - 2026-12-17

### Features

- Add the opt-in `space-around-inline-code` rule (#334).
- Add the opt-in `no-space-around-full-width-punctuation` rule (#335).

### Bug Fixes

- Preserve Markdown link syntax and support reference links in `no-space-in-link` (#333).

### Performance

- Detect raw autolink terminators in linear time (#337).

### Refactoring

- Reuse inline boundary logic across spacing rules (#339).
- Simplify link spacing checks and range handling (#340).

### Chores

- Move to ESLint 10 flat config and remove the old config dependency (#341).
- Update `@lint-md/parser` to 0.6.0.

## [2.6.1](https://github.com/lint-md/lint-md/compare/v2.6.0...v2.6.1) - 2026-11-18

### Bug Fixes

- **no-multiple-blank-lines**: scan trailing blank lines in linear time (#326)
- **core**: preserve the legacy `lintMarkdown` API declarations (#328)

### Tests

- **core**: distinguish legacy and options-based `lintMarkdown` calls (#327)

## [2.6.0](https://github.com/lint-md/lint-md/compare/v2.5.3...v2.6.0) - 2026-10-26

### Features

- **core**: add opt-in MDX lint and fix APIs (#320)
- **source-code**: expose code block source structure through `LintSourceCode.getCodeSourceInfo()` (#312)

### Bug Fixes

- **no-multiple-blank-lines**: preserve MDX code and JSX source (#322)
- **no-multiple-blank-lines**: preserve one blank line in CRLF documents
- **core**: reject fix ranges outside the source (#316)
- **core**: reject invalid rule severity values (#314)
- **no-empty-code-lang**: fix only fenced code blocks at the end of the opening line (#310)

### Performance

- **space-around-link**: read adjacent text boundaries directly (#318)

### Tests

- **mdx**: verify source ranges, fix convergence, compilation, and package entries

### Refactoring

- **no-long-code**: map code lines through the parser source map (#309)
- **no-empty-code-lang**: use parser-recorded code block structure instead of scanning Markdown fence syntax (#312)

### Chores

- **parser**: update `@lint-md/parser` to 0.4.0 (#312)
- **parser**: update `@lint-md/parser` to 0.5.0 (#320)

## [2.5.3](https://github.com/lint-md/lint-md/compare/v2.5.2...v2.5.3) - 2026-09-26

### Performance

- **space-around-link**: index adjacent sibling lookups (#296)
- **source-code**: build the line-start index on first use (#298)
- **no-long-code**: scan source without line copies (#300)
- **result**: avoid intermediate diagnostic projections (#302)
- **fix**: avoid temporary arrays in `getAllFixes()` (#304)

### Chores

- **parser**: update `@lint-md/parser` to 0.3.1

## [2.5.2](https://github.com/lint-md/lint-md/compare/v2.5.1...v2.5.2) - 2026-09-13

### Performance

- **no-multiple-blank-lines**: index protected ranges (#290)

### Refactoring

- **api**: make root exports explicit (#292)

## [2.5.1](https://github.com/lint-md/lint-md/compare/v2.5.0...v2.5.1) - 2026-09-13

### Performance

- **text-scanner**: avoid unused match locations in `findAllMatches` (#279)
- **report**: reuse normalized range locations in source-code context (#281)
- **rules**: share text node classification across space-around-alphabet, space-around-number, no-special-characters, and no-full-width-number (#286)
- **use-standard-ellipsis**: scan ellipsis candidates once and skip mapping for valid `……` sequences (#288)

## [2.5.0](https://github.com/lint-md/lint-md/compare/v2.4.0...v2.5.0) - 2026-09-12

### Features

- **core**: add an options-based `lintMarkdown()` API with explicit lint-only behavior (#272)
- **fix**: expose diagnostics and summaries for the original input and final fixed output (#273)
- **core**: expose diagnostic completeness on the new lint and fix result types (#274)

### Performance

- **run-lint**: store report severity during lint execution (#269)
- **text-scanner**: remove per-character position allocations from Unicode scanning (#271)

### Refactoring

- **core**: separate execution reports from public diagnostics while preserving legacy locations (#275)

## [2.4.0](https://github.com/lint-md/lint-md/compare/v2.3.2...v2.4.0) - 2026-08-22

### Features

- **diagnostics**: expose complete source ranges on `LintDiagnostic` (#261)
- **diagnostics**: expose diagnostic fixability (#262)
- **diagnostics**: add `LintSummary` derived from canonical diagnostics (#263)

### Bug Fixes

- **package**: make ESM build natively importable in Node.js (#260)
- **benchmark**: alias legacy core baseline dependency so the old-version comparison keeps working after exports were added (#266)

### Refactoring

- **api**: deprecate legacy lint result fields in favor of diagnostics and summary (#264)

## [2.3.2](https://github.com/lint-md/lint-md/compare/v2.3.1...v2.3.2) - 2026-08-10

### Bug Fixes

- **fix-mode**: clear obsolete unapplied fixes after a clean fix round (#255)

## [2.3.1](https://github.com/lint-md/lint-md/compare/v2.3.0...v2.3.1) - 2026-08-10

### Chores

- **parser**: update `@lint-md/parser` to 0.2.1

### Refactoring

- **run-lint**: return reports, fixes, execution errors, and fallback metrics as one round result
- **rule-registry**: normalize configured rules into one record for each rule ID
- **source-code**: centralize report offsets, location fallback, and context extraction
- **run-lint**: replace the generic event emitter with typed selector dispatch

## [2.3.0](https://github.com/lint-md/lint-md/compare/v2.2.1...v2.3.0) - 2026-07-30

### Features

- **api**: add the explicit `fixMarkdown()` API (#235)
- **no-multiple-blank-lines**: limit block gaps to one blank line (#228)
- **space-around-link**: add spaces between links and adjacent text (#227)
- **require-trailing-spaces**: add trailing spaces for soft line breaks (#226)

### Refactoring

- **source-code**: require source maps for text ranges and export range error classes (#225)

## [2.2.1](https://github.com/lint-md/lint-md/compare/v2.1.6...v2.2.1) - 2026-07-29

### Features

- **source-code**: add `LintSourceCode` service on `context.sourceCode`, exposing `getRaw()`, `getTextRange()`, `getPosition()`, and `getLocation()` through parser source maps (#203, #204)
- **report**: add `range` option to `context.report()` — rules pass absolute source offsets, core derives `loc` via `sourceCode.getLocation()` (#206)
- **api-extractor**: add API Extractor baseline, committed report in `etc/core.api.md`, and CI check (#202)
- **fix-mode**: expose reasons for fixes that the engine does not apply (#214)

### Refactoring

- **text-scanner**: inject `LintSourceCode` through constructor instead of module-level `WeakMap`; remove `registerTextNodeSourceMap()` (#205)

### Bug Fixes

- **space-around-alphabet**: use `codePointAt` for supplementary Han characters; preserve Markdown syntax when inserting spaces (#199)
- **space-around-number**: use `codePointAt` for supplementary Han characters and percent-suffix boundaries (#201)
- **rule-manager**: preserve CR offset fallback for rule reports (#215)

### Type Changes

- **TextRange**: narrowed from `number[]` to `[number, number]` (#211)

### Chore

- **package**: use the complete GitHub repository URL in npm metadata (#210)
- **lint**: check source files, tests, and maintenance scripts (#212)

## [2.1.6](https://github.com/lint-md/lint-md/compare/v2.1.5...v2.1.6) - 2026-07-19

### Bug Fixes

- **text-scanner**: use parser source maps for inline-code value ranges, correctly handling padding normalization and multi-backtick delimiters (#198)
- **deps**: bump `@lint-md/parser` to `~0.2.0` (#198)

## [2.1.5](https://github.com/lint-md/lint-md/compare/v2.1.4...v2.1.5) - 2026-07-13

### Features

- **override-default-rules**: alias third-party rules by `rule.meta.name`; throw on invalid config; detect option conflicts (#181)
- **handle-fix-mode**: track convergence state, rounds, and fix-loop cycle detection (#182)
- **rule-manager**: observable `fallbackHits` statistics and parser-offset contract tests (#183)
- **run-lint**: structured root-level rule execution errors with collect/strict policy and `RuleExecutionFailure` public export (#185, #179)
- **text-scanner**: observable index-build diagnostics and reproducible #176 profile script (#184)

### Performance

- **text-scanner**: pre-compute line-break indices, `positionAt` from O(n) to O(log n) binary search (#174)

## [2.1.4](https://github.com/lint-md/lint-md/compare/v2.1.3...v2.1.4) - 2026-07-10

### Bug Fixes

- **no-long-code**: compute real offset to stop content degrading to whole doc (#170)
- **lint-markdown**: add function overloads for fixedResult return type, correct README description (#172)
- **handle-fix-mode**: align autofix semantics with ESLint, support cascading fixes (#173)
- **handle-fix-mode**: preserve last-round notAppliedFixes instead of resetting to empty, expose via public API (#175)

### Performance

- **text-scanner**: lazy pre-compute line break indices, positionAt from O(n) to O(log n) via binary search (#174)

## [2.1.3](https://github.com/lint-md/lint-md/compare/v2.1.2...v2.1.3) - 2026-07-06

### Performance

- **space-around-alphabet**: scan original string directly, eliminate markText split/map/join temporary allocation, RSS -79.7% on 1 MiB long-paragraph (#160, #165)

### Chore

- add memory benchmark infrastructure and analysis scripts (#163, #164)

## [2.1.2](https://github.com/lint-md/lint-md/compare/v2.1.1...v2.1.2) - 2026-07-03

### Chore

- bump @lint-md/parser to ~0.1.2 (#159)

## [2.1.1](https://github.com/lint-md/lint-md/compare/v2.0.0...v2.1.1) - 2026-06-30

### Features

- **diagnostics**: add LintDiagnostic standard format and toALEOutput converter (#137)
- add no-half-width-punctuation rule to detect half-width punctuation (#129)

### Bug Fixes

- **build**: replace npm-run-all with npm-run-all2 (#147)
- **build**: replace yarn with npm and add push trigger (#134)
- **run-lint**: replace console.log with console.error to surface rule execution failures (#141)
- **B2**: 消除 @ts-expect-error、as any、隐式 any，提升类型安全 (#139)
- detect percent suffix of number in space-around-number (#129)
- no-space-in-inline-code backtick handling & correct-title-trailing (#127)
- replace while(true) with clean exec() loop, fix premature break (#126)
- wrong boolean operator in no-space-in-link guard (#117)

### Performance

- remove lodash dependency (50KB → 0) (#121)
- hoist regex literals to module-level constants in char-helper (#122)
- eliminate intermediate nodeQueue in runLint (#115)

### Refactoring

- introduce TextScanner to deduplicate text rule boilerplate (#151)
- lint-markdown: replace require() with static import for type safety (#136)

### Documentation

- add missing no-half-width-punctuation rule to table (#135)
- restructure README for scannable product overview (#130)
- Revise README for clarity and consistency

### Chore

- add lint, typecheck, prepublishOnly scripts and fix lint errors (#149)
- update checkout action to v6 (#125)

## [2.0.0](https://github.com/lint-md/lint-md/releases/tag/v2.0.0) - 2024-01-01

### Breaking Changes

- Complete rewrite with TypeScript support
- New rule configuration system
- ESM + CJS dual module output
