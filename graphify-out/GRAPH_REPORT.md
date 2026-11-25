# Graph Report - bitirme_tezi  (2026-11-25)

## Corpus Check
- 157 files · ~217,935 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 21 file(s) not represented in the graph (top: .db 10, (none) 5, .css 3)

## Summary
- 1653 nodes · 2488 edges · 128 communities (113 shown, 15 thin omitted)
- Extraction: 96% EXTRACTED · 4% INFERRED · 0% AMBIGUOUS · INFERRED: 102 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `4b7ed7f2`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- sloplint.mjs
- refcheck.mjs
- theme.mjs
- package.json
- getAttr
- report
- resolveVars
- parseColor
- ref_node_fs
- api.ts
- page.tsx
- mockData.ts
- macrostructures.md
- sloplint-render.mjs
- capture.mjs
- main.py
- react
- Header.tsx
- compilerOptions
- install.mjs
- add_history
- 4. The gates
- clsLits
- twGroup
- picture.mjs
- run_query
- load_auth
- Craft
- Anatomy
- Flow branches
- Scroll choreography: the one earned pattern
- imagegen.mjs
- Flow
- Interaction and states
- Patterns
- Almanac
- Arcade
- Atelier
- Bloom
- Blueprint
- Broadside
- Brutal
- Carnival
- Cobalt
- Console
- Coral
- Darkroom
- Dose
- Dusk
- Editorial
- Formwork
- Furrow
- Garden
- Grid
- Halftone
- Hedgerow
- Hum
- Ink
- Kiln
- Loom
- Lumen
- Manifesto
- Midnight
- Newsprint
- Overprint
- Paste-up
- Piste
- Refract
- Ribbon
- Rim
- Riso
- Solstice
- Specimen
- Spore
- Sport
- Squeeze
- Sticker
- Studio
- Terminal
- Terrazzo
- Ultraviolet
- Vantage
- Vellum
- Wayfind
- Werkstatt
- checkTailwind
- generate-favicon.py
- Dark mode: parity, never inversion
- Imagery
- Texture and print artifacts: a budgeted vocabulary
- install-hook.mjs
- init_db.py
- Custom: a page of its own
- Fonts
- Layout
- Redesign
- interface
- Comp before build: composing in pixels before composing in CSS
- Responsive
- _read_schema
- Data viz: charts that read as set, not generated
- Export formats
- Writing a theme file
- YBS Lisans Bitirme Tezi: Model Context Protocol (MCP) Destekli ve Self-Healing Text-to-SQL İş Zekası Motoru
- Genre: atmospheric
- Genre: editorial (the default)
- Genre: modern-minimal
- Genre: playful
- Macrostructures
- Brand truth: never theme a real brand from memory
- design.md: the locked system
- Microinteractions
- vercel.json
- Nasıl Çalıştırılır?
- next.config.mjs
- postcss.config.mjs
- 05-workbench.md
- 07-manifesto.md
- 09-quote-led.md
- 11-catalogue.md
- 17-type-specimen.md
- review-finish.md
- review-hero.md
- Feature.vue
- headings
- start.sh
- walk

## God Nodes (most connected - your core abstractions)
1. `report()` - 90 edges
2. `trunc()` - 44 edges
3. `resolveVars()` - 42 edges
4. `getAttr()` - 25 edges
5. `isTokenRule()` - 21 edges
6. `HomePage()` - 21 edges
7. `innerOf()` - 20 edges
8. `photos()` - 20 edges
9. `renderCheck()` - 17 edges
10. `run_query()` - 16 edges

## Surprising Connections (you probably didn't know these)
- `Build` --references--> `check()`  [INFERRED]
  .agents/skills/hallmark/references/redesign.md → .agents/skills/hallmark/scripts/theme.mjs
- `9. Stamp, log and handoff` --references--> `photos()`  [INFERRED]
  .agents/skills/hallmark/references/imagery.md → .agents/skills/hallmark/scripts/theme.mjs
- `6. Build` --references--> `photos()`  [INFERRED]
  .agents/skills/hallmark/SKILL.md → .agents/skills/hallmark/scripts/theme.mjs
- `RootLayout()` --calls--> `AuthProvider()`  [EXTRACTED]
  frontend/app/layout.tsx → frontend/lib/authContext.tsx
- `HomePage()` --calls--> `Header()`  [EXTRACTED]
  frontend/app/page.tsx → frontend/components/Header.tsx

## Import Cycles
- None detected.

## Communities (128 total, 15 thin omitted)

### Community 0 - "sloplint.mjs"
Cohesion: 0.03
Nodes (72): ANSWERED, APP_SKIP, args, BUILD_DIRS, check25(), check62(), check76(), CHECKS (+64 more)

### Community 1 - "refcheck.mjs"
Cohesion: 0.04
Nodes (44): args, AS_JSON, BY_BASE, CANON, catalogFaces, clean, exemplarDir, expectations (+36 more)

### Community 2 - "theme.mjs"
Cohesion: 0.09
Nodes (51): addLog(), ADJUST, args, ASK, BASE_CUSTOM, buildIndex(), check(), contrastOf() (+43 more)

### Community 3 - "package.json"
Cohesion: 0.06
Nodes (41): badge, Hero(), HeroProps, dependencies, clsx@^2.1.1, lucide-react@^0.400.0, next@^14.2.5, react@^18.3.1 (+33 more)

### Community 4 - "getAttr"
Cohesion: 0.11
Nodes (38): accentedHeads(), accentedWordInHero(), ancestorMap(), capsRatio(), check28(), check3(), check30(), check33() (+30 more)

### Community 5 - "report"
Cohesion: 0.08
Nodes (38): applyWaivers(), appSkip(), baseGate(), check10(), check10Motion(), check11(), check15(), check17() (+30 more)

### Community 6 - "resolveVars"
Cohesion: 0.12
Nodes (35): baseSelector(), check11Lift(), check12(), check15Fade(), check23(), check24a(), check40_41(), check55() (+27 more)

### Community 7 - "parseColor"
Cohesion: 0.10
Nodes (34): bannedGradient(), check1(), check2(), check29Glow(), check37(), check48(), check65(), check7() (+26 more)

### Community 8 - "ref_node_fs"
Cohesion: 0.13
Nodes (9): script, png, script, main(), OK(), script, dir, modulePath (+1 more)

### Community 9 - "api.ts"
Cohesion: 0.15
Nodes (24): metadata, RootLayout(), API_BASE, apiClearHistory(), apiDeleteDb(), apiFetch(), ApiHistoryPostBody, apiListDbs() (+16 more)

### Community 10 - "page.tsx"
Cohesion: 0.17
Nodes (22): BootLoader(), HomePage(), LoadingSkeleton(), NoDatabaseHero(), WelcomeHero(), AuthPage(), accentDot(), HistoryEntry (+14 more)

### Community 11 - "mockData.ts"
Cohesion: 0.13
Nodes (22): AnalyticsChart(), AnalyticsChartProps, CustomTooltip(), PALETTE, badgeColor(), DataTable(), DataTableProps, formatCell() (+14 more)

### Community 12 - "macrostructures.md"
Cohesion: 0.08
Nodes (12): 01 · Bento Grid, 03 · Marquee Hero, 06 · Conversational FAQ, 08 · Photographic, 10 · Specimen, 12 · Letter, 13 · Index-First, 15 · Split Studio (+4 more)

### Community 13 - "sloplint-render.mjs"
Cohesion: 0.18
Nodes (21): CHROMES, contrast(), focusRing(), frames(), hideStyles(), inventory(), isUrl(), lineBreaks() (+13 more)

### Community 14 - "capture.mjs"
Cohesion: 0.10
Nodes (16): argv, chrome, CHROMES, globalRoot(), HERE, isUrl, made, out (+8 more)

### Community 16 - "react"
Cohesion: 0.14
Nodes (11): HeroProps, FEATURES, Mode, colorMap, QuickSuggestionsProps, SearchBarProps, SummaryNoteProps, QUICK_SUGGESTIONS (+3 more)

### Community 17 - "Header.tsx"
Cohesion: 0.21
Nodes (14): DatabaseSelector(), DatabaseSelectorProps, DatabaseUploadModal(), DatabaseUploadModalProps, Header(), HeaderProps, UserMenu(), HistoryPanelProps (+6 more)

### Community 18 - "compilerOptions"
Cohesion: 0.11
Nodes (17): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+9 more)

### Community 19 - "install.mjs"
Cohesion: 0.13
Nodes (14): args, copyDir(), DRY, explicit, FLAGS, has(), HERE, HOME (+6 more)

### Community 20 - "add_history"
Cohesion: 0.14
Nodes (9): add_history(), clear_history(), _convert_to_sqlite(), delete_history_entry(), get_history(), _history_path(), _load_history(), _run_sql() (+1 more)

### Community 21 - "4. The gates"
Cohesion: 0.12
Nodes (15): 1. How a gate binds, 2. Waivers and answers, 3. Pre-emit critique, 4. The gates, 5. Finish checks and judged clauses, 6. The reviews, in fresh context, Assets and access, Chrome and copy (+7 more)

### Community 22 - "clsLits"
Cohesion: 0.24
Nodes (16): braceEnd(), classCalls(), clsLits(), cutGlued(), jsxPseudo(), el(), js(), jsScan() (+8 more)

### Community 23 - "twGroup"
Cohesion: 0.15
Nodes (16): buildContext(), buildTokens(), check26(), check27(), check34(), checkF16(), importsOf(), linksOf() (+8 more)

### Community 24 - "picture.mjs"
Cohesion: 0.13
Nodes (11): chrome, CHROMES, cssPath, HERE, out, page, roots, [slug, pageArg, yArg] (+3 more)

### Community 25 - "run_query"
Cohesion: 0.14
Nodes (8): _build_gen_config(), _build_prompt(), _extract_sql(), _generate_content_with_fallback(), _get_gemini_client(), _is_safe_sql(), run_query(), _schema_to_text()

### Community 26 - "load_auth"
Cohesion: 0.27
Nodes (12): _create_session(), delete_db(), _expires_iso(), get_user_from_token(), _hash_password(), load_auth(), login(), logout() (+4 more)

### Community 27 - "Craft"
Cohesion: 0.15
Nodes (11): 1. Type, 2. Colour, 3. Surfaces, 4. The hero's motion, 5. Motion, 6. Copy, 7. Opening a section, 8. Missing facts (+3 more)

### Community 28 - "Anatomy"
Cohesion: 0.17
Nodes (12): Anatomy, attend (an event, a festival, a race, a conference), book (a restaurant, a class, a clinic, a studio), buy (a physical product, a small shop), hire (a studio, a freelancer, an architect), How pages end, join (a club, a community, a membership), listen (a band, a film, a podcast, a publication) (+4 more)

### Community 29 - "Flow branches"
Cohesion: 0.17
Nodes (12): App screens, Comp before build (signal 9), Component scope, Edit-time linting, Fast mode, Flow branches, Framework projects, Harnesses (+4 more)

### Community 30 - "Scroll choreography: the one earned pattern"
Cohesion: 0.17
Nodes (9): 14 · Narrative Workflow, 16 · Feature Stack, 1 · Pinned chapter: steps reveal while the section is pinned, 2 · Scrub-linked headline: one display element, clip wipe, 3 · Progress spine: `scroll(root)` scaling a 2px rule, 4 · Sticky diptych: a two-pane pin, Budget, JS fallback (optional, shared) (+1 more)

### Community 31 - "imagegen.mjs"
Cohesion: 0.17
Nodes (7): args, hash, n, prompt, stem, steps, [w, h]

### Community 32 - "Flow"
Cohesion: 0.17
Nodes (12): 0. Pre-flight, 1. Ask once, 2. Shape, 3. Direction, 4. Load, 5. The Picks block, 6. Build, 7. Sweep (+4 more)

### Community 33 - "Interaction and states"
Cohesion: 0.18
Nodes (10): Focus rings, Forms, Hit targets, Interaction and states, Loading and empty, Modals and overlays, Popovers, menus, tooltips, The eight states (+2 more)

### Community 34 - "Patterns"
Cohesion: 0.18
Nodes (11): A choice between a few, A fact the prompt did not give, A form that posts nowhere yet, A loop that can pause, A photograph in a slot, A rail and a switcher, A way past the nav, Controls, all eight states (+3 more)

### Community 35 - "Almanac"
Cohesion: 0.18
Nodes (10): Almanac, Build hint, Controls, Do-nots, Motion, Range, Surfaces, Tokens (+2 more)

### Community 36 - "Arcade"
Cohesion: 0.18
Nodes (10): Arcade, Build hint, Controls, Do-nots, Motion, Range, Surfaces, Tokens (+2 more)

### Community 37 - "Atelier"
Cohesion: 0.18
Nodes (10): Atelier, Build hint, Controls, Do-nots, Motion, Range, Surfaces, Tokens (+2 more)

### Community 38 - "Bloom"
Cohesion: 0.18
Nodes (10): Bloom, Build hint, Controls, Do-nots, Motion, Range, Surfaces, Tokens (+2 more)

### Community 39 - "Blueprint"
Cohesion: 0.18
Nodes (10): Blueprint, Build hint, Controls, Do-nots, Motion, Range, Surfaces, Tokens (+2 more)

### Community 40 - "Broadside"
Cohesion: 0.18
Nodes (10): Broadside, Build hint, Controls, Do-nots, Motion, Range, Surfaces, Tokens (+2 more)

### Community 41 - "Brutal"
Cohesion: 0.18
Nodes (10): Brutal, Build hint, Controls, Do-nots, Motion, Range, Surfaces, Tokens (+2 more)

### Community 42 - "Carnival"
Cohesion: 0.18
Nodes (10): Build hint, Carnival, Controls, Do-nots, Motion, Range, Surfaces, Tokens (+2 more)

### Community 43 - "Cobalt"
Cohesion: 0.18
Nodes (10): Build hint, Cobalt, Controls, Do-nots, Motion, Range, Surfaces, Tokens (+2 more)

### Community 44 - "Console"
Cohesion: 0.18
Nodes (10): Build hint, Console, Controls, Do-nots, Motion, Range, Surfaces, Tokens (+2 more)

### Community 45 - "Coral"
Cohesion: 0.18
Nodes (10): Build hint, Controls, Coral, Do-nots, Motion, Range, Surfaces, Tokens (+2 more)

### Community 46 - "Darkroom"
Cohesion: 0.18
Nodes (10): Build hint, Controls, Darkroom, Do-nots, Motion, Range, Surfaces, Tokens (+2 more)

### Community 47 - "Dose"
Cohesion: 0.18
Nodes (10): Build hint, Controls, Do-nots, Dose, Motion, Range, Surfaces, Tokens (+2 more)

### Community 48 - "Dusk"
Cohesion: 0.18
Nodes (10): Build hint, Controls, Do-nots, Dusk, Motion, Range, Surfaces, Tokens (+2 more)

### Community 49 - "Editorial"
Cohesion: 0.18
Nodes (10): Build hint, Controls, Do-nots, Editorial, Motion, Range, Surfaces, Tokens (+2 more)

### Community 50 - "Formwork"
Cohesion: 0.18
Nodes (10): Build hint, Controls, Do-nots, Formwork, Motion, Range, Surfaces, Tokens (+2 more)

### Community 51 - "Furrow"
Cohesion: 0.18
Nodes (10): Build hint, Controls, Do-nots, Furrow, Motion, Range, Surfaces, Tokens (+2 more)

### Community 52 - "Garden"
Cohesion: 0.18
Nodes (10): Build hint, Controls, Do-nots, Garden, Motion, Range, Surfaces, Tokens (+2 more)

### Community 53 - "Grid"
Cohesion: 0.18
Nodes (10): Build hint, Controls, Do-nots, Grid, Motion, Range, Surfaces, Tokens (+2 more)

### Community 54 - "Halftone"
Cohesion: 0.18
Nodes (10): Build hint, Controls, Do-nots, Halftone, Motion, Range, Surfaces, Tokens (+2 more)

### Community 55 - "Hedgerow"
Cohesion: 0.18
Nodes (10): Build hint, Controls, Do-nots, Hedgerow, Motion, Range, Surfaces, Tokens (+2 more)

### Community 56 - "Hum"
Cohesion: 0.18
Nodes (10): Build hint, Controls, Do-nots, Hum, Motion, Range, Surfaces, Tokens (+2 more)

### Community 57 - "Ink"
Cohesion: 0.18
Nodes (10): Build hint, Controls, Do-nots, Ink, Motion, Range, Surfaces, Tokens (+2 more)

### Community 58 - "Kiln"
Cohesion: 0.18
Nodes (10): Build hint, Controls, Do-nots, Kiln, Motion, Range, Surfaces, Tokens (+2 more)

### Community 59 - "Loom"
Cohesion: 0.18
Nodes (10): Build hint, Controls, Do-nots, Loom, Motion, Range, Surfaces, Tokens (+2 more)

### Community 60 - "Lumen"
Cohesion: 0.18
Nodes (10): Build hint, Controls, Do-nots, Lumen, Motion, Range, Surfaces, Tokens (+2 more)

### Community 61 - "Manifesto"
Cohesion: 0.18
Nodes (10): Build hint, Controls, Do-nots, Manifesto, Motion, Range, Surfaces, Tokens (+2 more)

### Community 62 - "Midnight"
Cohesion: 0.18
Nodes (10): Build hint, Controls, Do-nots, Midnight, Motion, Range, Surfaces, Tokens (+2 more)

### Community 63 - "Newsprint"
Cohesion: 0.18
Nodes (10): Build hint, Controls, Do-nots, Motion, Newsprint, Range, Surfaces, Tokens (+2 more)

### Community 64 - "Overprint"
Cohesion: 0.18
Nodes (10): Build hint, Controls, Do-nots, Motion, Overprint, Range, Surfaces, Tokens (+2 more)

### Community 65 - "Paste-up"
Cohesion: 0.18
Nodes (10): Build hint, Controls, Do-nots, Motion, Paste-up, Range, Surfaces, Tokens (+2 more)

### Community 66 - "Piste"
Cohesion: 0.18
Nodes (10): Build hint, Controls, Do-nots, Motion, Piste, Range, Surfaces, Tokens (+2 more)

### Community 67 - "Refract"
Cohesion: 0.18
Nodes (10): Build hint, Controls, Do-nots, Motion, Range, Refract, Surfaces, Tokens (+2 more)

### Community 68 - "Ribbon"
Cohesion: 0.18
Nodes (10): Build hint, Controls, Do-nots, Motion, Range, Ribbon, Surfaces, Tokens (+2 more)

### Community 69 - "Rim"
Cohesion: 0.18
Nodes (10): Build hint, Controls, Do-nots, Motion, Range, Rim, Surfaces, Tokens (+2 more)

### Community 70 - "Riso"
Cohesion: 0.18
Nodes (10): Build hint, Controls, Do-nots, Motion, Range, Riso, Surfaces, Tokens (+2 more)

### Community 71 - "Solstice"
Cohesion: 0.18
Nodes (10): Build hint, Controls, Do-nots, Motion, Range, Solstice, Surfaces, Tokens (+2 more)

### Community 72 - "Specimen"
Cohesion: 0.18
Nodes (10): Build hint, Controls, Do-nots, Motion, Range, Specimen, Surfaces, Tokens (+2 more)

### Community 73 - "Spore"
Cohesion: 0.18
Nodes (10): Build hint, Controls, Do-nots, Motion, Range, Spore, Surfaces, Tokens (+2 more)

### Community 74 - "Sport"
Cohesion: 0.18
Nodes (10): Build hint, Controls, Do-nots, Motion, Range, Sport, Surfaces, Tokens (+2 more)

### Community 75 - "Squeeze"
Cohesion: 0.18
Nodes (10): Build hint, Controls, Do-nots, Motion, Range, Squeeze, Surfaces, Tokens (+2 more)

### Community 76 - "Sticker"
Cohesion: 0.18
Nodes (10): Build hint, Controls, Do-nots, Motion, Range, Sticker, Surfaces, Tokens (+2 more)

### Community 77 - "Studio"
Cohesion: 0.18
Nodes (10): Build hint, Controls, Do-nots, Motion, Range, Studio, Surfaces, Tokens (+2 more)

### Community 78 - "Terminal"
Cohesion: 0.18
Nodes (10): Build hint, Controls, Do-nots, Motion, Range, Surfaces, Terminal, Tokens (+2 more)

### Community 79 - "Terrazzo"
Cohesion: 0.18
Nodes (10): Build hint, Controls, Do-nots, Motion, Range, Surfaces, Terrazzo, Tokens (+2 more)

### Community 80 - "Ultraviolet"
Cohesion: 0.18
Nodes (10): Build hint, Controls, Do-nots, Motion, Range, Surfaces, Tokens, Type (+2 more)

### Community 81 - "Vantage"
Cohesion: 0.18
Nodes (10): Build hint, Controls, Do-nots, Motion, Range, Surfaces, Tokens, Type (+2 more)

### Community 82 - "Vellum"
Cohesion: 0.18
Nodes (10): Build hint, Controls, Do-nots, Motion, Range, Surfaces, Tokens, Type (+2 more)

### Community 83 - "Wayfind"
Cohesion: 0.18
Nodes (10): Build hint, Controls, Do-nots, Motion, Range, Surfaces, Tokens, Type (+2 more)

### Community 84 - "Werkstatt"
Cohesion: 0.18
Nodes (10): Build hint, Controls, Do-nots, Motion, Range, Surfaces, Tokens, Type (+2 more)

### Community 85 - "checkTailwind"
Cohesion: 0.25
Nodes (11): checkComponentText(), checkTailwind(), closeIndex(), compInner(), tw54(), tw67(), twDataText(), twPlain() (+3 more)

### Community 86 - "generate-favicon.py"
Cohesion: 0.29
Nodes (5): draw_mark(), lerp(), main(), paint_background(), rounded_mask()

### Community 87 - "Dark mode: parity, never inversion"
Cohesion: 0.20
Nodes (7): Dark discipline (the rules that change), Dark mode: parity, never inversion, Emission, The stance, Token re-derivation (per token, from the light value), Verification, 04 · Stat-Led

### Community 88 - "Imagery"
Cohesion: 0.20
Nodes (10): 1. What fills a page, 2. The library, 3. Slots, 4. The product: captured first, built only when it cannot be, 5. Placing and treating photographs, 6. Generated stills, 7. Never, 8. Icons, logos, video, 3D (+2 more)

### Community 89 - "Texture and print artifacts: a budgeted vocabulary"
Cohesion: 0.20
Nodes (9): 1 · Grain (paper), 2 · Halftone (dot field), 3 · Misregistration (chromatic echo), 4 · Scanline (CRT), 5 · Deckle (paper edge), Affinity: who earns texture, Reduced motion and accessibility, Texture and print artifacts: a budgeted vocabulary (+1 more)

### Community 90 - "install-hook.mjs"
Cohesion: 0.22
Nodes (6): args, HERE, hookEntry, ourHook(), settings, withoutOurs()

### Community 91 - "init_db.py"
Cohesion: 0.40
Nodes (4): init_database(), olustur_email(), olustur_telefon(), rastgele_tarih()

### Community 92 - "Custom: a page of its own"
Cohesion: 0.22
Nodes (8): Before the first line of code, Custom: a page of its own, Mechanics, Pictures, Spent, What still binds, Words, Yours, all of it

### Community 93 - "Fonts"
Cohesion: 0.22
Nodes (8): Banned as a default, Body faces, Display faces the catalog does not use, Fonts, Loading, Sources, The rule, The wordmark

### Community 94 - "Layout"
Cohesion: 0.22
Nodes (9): 1. The canvas, 2. Sizes, 3. Rhythm between sections, 4. A section, 5. Compositions, 6. The hero, 7. The page, 8. Before shipping (+1 more)

### Community 95 - "Redesign"
Cohesion: 0.22
Nodes (8): After, Before, Build, Depth, Redesign, The ask, The plan, What a redesign keeps

### Community 96 - "interface"
Cohesion: 0.25
Nodes (7): dependencies, interface, default_prompts, display_name, short_description, policy, allow_implicit_invocation

### Community 97 - "Comp before build: composing in pixels before composing in CSS"
Cohesion: 0.25
Nodes (7): Comp before build: composing in pixels before composing in CSS, § Generated stills, § Reproduction discipline, § The approval point, § The call, § The medium inventory, § What the comp is, and is not

### Community 98 - "Responsive"
Cohesion: 0.25
Nodes (7): Breakpoints, Clickable text never wraps, Fluid and discrete, Responsive, Tables, images, languages, Units and safe areas, What the script checks and what it cannot

### Community 99 - "_read_schema"
Cohesion: 0.32
Nodes (5): _find_db_record(), get_schema(), list_dbs(), me(), _read_schema()

### Community 101 - "Data viz: charts that read as set, not generated"
Cohesion: 0.29
Nodes (7): Colour, Construction (inline SVG written for the data, no chart library), Dark, Data viz: charts that read as set, not generated, Form first (before any drawing), Honesty (gate 46a binds here hardest), The dashboard bar

### Community 102 - "Export formats"
Cohesion: 0.29
Nodes (6): DTCG `tokens.json`, Export formats, shadcn/ui, Tailwind v4, The token set, `tokens.css` in a project

### Community 103 - "Writing a theme file"
Cohesion: 0.29
Nodes (6): Contradictions to avoid, The body, in order, 3,000 to 8,000 bytes, The header block, The picture, What a theme may not carry, Writing a theme file

### Community 104 - "YBS Lisans Bitirme Tezi: Model Context Protocol (MCP) Destekli ve Self-Healing Text-to-SQL İş Zekası Motoru"
Cohesion: 0.29
Nodes (6): 1. Proje Özeti ve Amacı, 2. Hedef Kitle, 3. Sistem Mimarisi ve Temel Özellikler, 4. Teknoloji Yığını (Tech Stack), 5. Proje Modülleri ve Aşama Planı, YBS Lisans Bitirme Tezi: Model Context Protocol (MCP) Destekli ve Self-Healing Text-to-SQL İş Zekası Motoru

### Community 105 - "Genre: atmospheric"
Cohesion: 0.33
Nodes (5): Allowed here, Chrome that fits, Genre: atmospheric, Refused here, Voice

### Community 106 - "Genre: editorial (the default)"
Cohesion: 0.33
Nodes (5): Allowed here, Chrome that fits, Genre: editorial (the default), Refused here, Voice

### Community 107 - "Genre: modern-minimal"
Cohesion: 0.33
Nodes (5): Allowed here, Chrome that fits, Genre: modern-minimal, Refused here, Voice

### Community 108 - "Genre: playful"
Cohesion: 0.33
Nodes (5): Allowed here, Chrome that fits, Genre: playful, Refused here, Voice

### Community 109 - "Macrostructures"
Cohesion: 0.33
Nodes (6): Domain to trio, when the prompt names no shape, How to pick, Macrostructures, SaaS section deck: deal it, do not sequence it, The 21 macrostructures, index, The fingerprint: six axes

### Community 110 - "Brand truth: never theme a real brand from memory"
Cohesion: 0.40
Nodes (5): Brand truth: never theme a real brand from memory, Caching and staleness, The protocol, What this protocol never does, When fetching is impossible

### Community 111 - "design.md: the locked system"
Cohesion: 0.40
Nodes (4): After the file exists, design.md: the locked system, Format, Triggers

### Community 112 - "Microinteractions"
Cohesion: 0.40
Nodes (4): Microinteractions, Motion character, Principles, Recipes

### Community 113 - "vercel.json"
Cohesion: 0.40
Nodes (4): buildCommand, devCommand, framework, installCommand

### Community 114 - "Nasıl Çalıştırılır?"
Cohesion: 0.50
Nodes (3): Nasıl Çalıştırılır?, Terminal 1 — FastAPI Backend, Terminal 2 — Next.js Frontend

## Knowledge Gaps
- **15 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `photos()` connect `theme.mjs` to `Imagery`, `Flow`?**
  _High betweenness centrality (0.051) - this node is a cross-community bridge._
- **Should `sloplint.mjs` be split into smaller, more focused modules?**
  _Cohesion score 0.03110047846889952 - nodes in this community are weakly interconnected._
- **Why does `Imagery` connect `Imagery` to `SKILL.md`?**
  _High betweenness centrality (0.026) - this node is a cross-community bridge._
- **Should `refcheck.mjs` be split into smaller, more focused modules?**
  _Cohesion score 0.03773584905660377 - nodes in this community are weakly interconnected._
- **Should `theme.mjs` be split into smaller, more focused modules?**
  _Cohesion score 0.0889894419306184 - nodes in this community are weakly interconnected._
- **Should `package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.05603864734299517 - nodes in this community are weakly interconnected._
- **Should `getAttr` be split into smaller, more focused modules?**
  _Cohesion score 0.10668563300142248 - nodes in this community are weakly interconnected._