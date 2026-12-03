---
name: i18n-localization
description: Use when adding UI text, adding or shipping a language, reviewing translation files, or building i18n into an app. Checks missing keys, placeholders and CLDR plural forms with locale_sync.py, finds hardcoded strings with hardcoded_strings.py, and builds a pseudo-locale with pseudo_localize.py.
argument-hint: "[locales dir | source dir | release check]"
license: MIT
metadata:
  version: 1.0.0
  build_pattern: "Three deterministic stdlib scripts (translation-file checker with the CLDR 49 plural table embedded, hardcoded-string scanner for React/Vue/Svelte/HTML, pseudo-locale generator) with blocking exit codes; rules cited to Unicode CLDR and UTS #35, ICU MessageFormat, ECMA-402/MDN Intl, i18next, Android and gettext docs, W3C Internationalization and WCAG 3.1"
  distinct_from: "accessibility-audit (WCAG audit; this checks the translation layer and lang/dir only as they affect i18n); email-template-builder (localizes one email template); marketing localization and transcreation skills (copy, not code)"
---

## Note on inlined files (BINDER)

This skill ships as a single file. Every file the text below names is inlined further down as a section with the same name — read that section when the text says to read the file. Nothing was removed; only the file references were rewritten to point at the sections. To run a command that names an inlined file, save that section to the same relative path first.

Inlined files:
- `references/layout_rtl_pseudo.md`
- `references/plurals_and_messages.md`
- `references/string_routing_and_formatting.md`
- `assets/i18n-allow.example`
- `assets/i18n-gate.yml`
- `scripts/hardcoded_strings.py`
- `scripts/locale_sync.py`
- `scripts/pseudo_localize.py`

Save the scripts together in one folder before running them.

## Note on excluded files (BINDER)

The following files from the upstream skill were NOT bundled, for the reasons given. References to them in the text below were rewritten to point here.

- `agents/*.md` — EXCLUDED: not referenced by the skill text; not bundled.
- `commands/*.md` — EXCLUDED: not referenced by the skill text; not bundled.
- `.claude-plugin/` — EXCLUDED: harness manifest; not bundled.
- `README.md (plugin)` — EXCLUDED: not referenced by the skill text; not bundled.


# i18n Localization

> **Portability:** 3 stdlib Python scripts. No network, no translation service.
> They check and generate files; they never translate text or call an API.

A release with a new language usually breaks in the same places: keys added in
English and never synced, a placeholder renamed by a translator, Russian or
Arabic files that copied English's two plural forms, UI text that never went
through `t()`, and dates formatted in the server's locale. This skill makes each
of those a check that fails before the release, not a bug report after it.

## Workflow

```bash
# 1 - Translation files: keys, placeholders, ICU syntax, CLDR plural forms
python3 the `scripts/locale_sync.py` section below locales/ --source-locale en
# 2 - Code: user-facing text that bypasses t(), concatenation, locale-less formatting
python3 the `scripts/hardcoded_strings.py` section below src/
# 3 - Layout: generate a pseudo-locale and click through the app in it
python3 the `scripts/pseudo_localize.py` section below locales/en/common.json -o locales/en-XA/common.json
python3 the `scripts/pseudo_localize.py` section below locales/en/common.json --bidi -o locales/ar-XB/common.json
```

**Step 1** reads JSON/ARB (i18next or ICU), `.properties`, Apple `.strings`,
Android `strings.xml` and gettext `.po`, pairs each target with the source file of
the same namespace, and blocks on missing or empty keys, changed placeholders,
ICU syntax errors, plural/select without `other`, a `zero` branch that can never
match, and plural categories the target locale needs (ru `few`/`many`, ar six
forms), using the embedded CLDR 49 table. Untranslated values, orphan keys,
fuzzy entries and markup drift are warnings.

**Step 2** blocks on literal text between tags and literal user-facing
attributes (`placeholder`, `alt`, `aria-label`, `title`...), and warns on
literals rendered from `{cond ? 'Saving...' : ...}`, `t('a') + x` concatenation,
`toLocaleString()` with no locale, `'$' + amount` and hardcoded date patterns.
It is a text heuristic: read each finding. Use `--warn-only` to adopt it on a
legacy codebase, `i18n-ignore` on a line, and `.i18n-allow` for brand names.

**Step 3** accents, pads (by translation-growth rates) and brackets every string
while keeping placeholders and ICU syntax intact. Plain English on screen is a
hardcoded string; a cut-off `[[...` is truncation; `[[a]] [[b]]` is concatenation.

## Hard rules

- **Never concatenate translated fragments.** One message per sentence, with named placeholders and a plural branch.
- **Plural forms follow CLDR for the target locale**, not English. Never copy `_one`/`_other` into ru, pl, uk, cs, ar, he files and call them done.
- **`=0`, not `zero`,** for an empty-count message in ICU.
- **Pass the locale to every formatter.** Currency comes from the data, not the UI locale.
- **Placeholders are code.** A translator may move them, never rename or drop them; use positional `%1$s` where order can change.
- **Do not machine-translate to make the checker pass.** A missing translation falls back to the source language; a wrong one ships silently. Mark gaps for a translator instead.

## Scripts

| Script | Role | Exit codes |
|---|---|---|
| the `scripts/locale_sync.py` section below | Translation files vs source locale: keys, placeholders, ICU, CLDR plurals, gettext | 0 · 2 warnings · 3 bad input · 4 blocked |
| the `scripts/hardcoded_strings.py` section below | React/Vue/Svelte/HTML: untranslated text, concatenation, locale-less formatting | 0 · 2 · 3 · 4 |
| the `scripts/pseudo_localize.py` section below | `en-XA` (or `--bidi` `ar-XB`) pseudo-locale from JSON/ARB/.properties | 0 · 3 |

All support `--help`, `--sample` and `--output json`.

## References and assets

- the `references/plurals_and_messages.md` section below: CLDR categories per locale, ICU rules, library key shapes, placeholders (8 sources)
- the `references/string_routing_and_formatting.md` section below: what to route through `t()`, Intl formatting, BCP 47 and fallback (7)
- the `references/layout_rtl_pseudo.md` section below: text expansion, pseudo-locales, RTL, release checklist (7)
- the `assets/i18n-gate.yml` section below: CI job example
- the `assets/i18n-allow.example` section below: allowlist format

## references/layout_rtl_pseudo.md (inlined)

# Layout, right-to-left and pseudo-localization

Confidence: 🟢 spec or vendor documentation, 🟡 practice.

## 1. Text grows, and short strings grow most

IBM's globalization guidelines, as republished by the W3C, give the size of
translated text relative to the English source [1]: up to 10 characters 200-300%,
11-20 180-200%, 21-30 160-180%, 31-50 140-160%, over 70 about 130%. (The 51-70 row
reads "151-170%" in the W3C copy, which breaks the pattern; treat it as roughly
135%.) German and Finnish run long, CJK runs short but taller. 🟢

`pseudo_localize.py` pads by the lower bound of that growth: +100% up to 10
characters, +80%, +60%, +40%, +35%, +30% above 70. A "Save" button that survives
the pseudo-locale survives German.

Design consequences 🟡: no fixed-width buttons or tabs around text, allow two
lines in table headers, never truncate without a tooltip or `title`, and leave
room in navigation bars.

## 2. Pseudo-localization

A pseudo-locale is generated, not translated, so it costs nothing and can run
before the first translator is hired [2][3].

| Pseudo-locale | Tests | Convention |
|---|---|---|
| `en-XA` accented + expanded + bracketed | untranslated strings stay plain ASCII; clipping; concatenation shows as `[[a]] [[b]]` | Android pseudolocale [2] |
| `ar-XB` mirrored (RLO-wrapped) | RTL layout, mirrored icons, bidi of embedded numbers | Android pseudolocale [2] |

Microsoft's equivalents are `qps-ploc` and `qps-plocm` [3]. Register the pseudo
locale only in development and QA builds.

Reading a pseudo-localized screen: plain English = hardcoded string; `[[...` with
no closing `]]` = truncation; two bracket pairs in one label = concatenation;
`{{name}}` visible = placeholder broken in the source.

## 3. Right-to-left

- Set `dir="rtl"` and `lang` on `<html>` for ar, he, fa, ur [4]. 🟢
- Use CSS logical properties (`margin-inline-start`, `padding-inline-end`,
  `inset-inline-start`, `text-align: start`) instead of left/right [5]. 🟢
- Mirror directional icons (back/forward arrows, progress), not universal ones
  (play button, checkmark, clock, logos). 🟡
- Wrap user-generated or mixed-direction content in `<bdi>` or `dir="auto"` so a
  Hebrew username does not reorder the punctuation around it [4][6]. 🟢
- Numbers stay left-to-right inside RTL text; phone numbers and code too. 🟢

## 4. Release checklist

1. `locale_sync.py` exits 0, or every remaining warning is accepted by name.
2. `hardcoded_strings.py` exits 0 on the changed folders.
3. The app was clicked through in `en-XA` (and `ar-XB` if an RTL locale ships).
4. Dates, numbers and currency show the target locale's separators.
5. The longest language was checked on the narrowest supported screen.
6. Fallback: a deleted key renders the source text, not the key name.

## Sources

1. W3C Internationalization, *Text size in translation* (IBM table). https://www.w3.org/International/articles/article-text-size/
2. Android Developers, *Test your app with pseudolocales*. https://developer.android.com/guide/topics/resources/pseudolocales
3. Microsoft Learn, *Pseudo-localization* (globalization testing). https://learn.microsoft.com/en-us/globalization/methodology/pseudolocalization
4. W3C Internationalization, *Structural markup and right-to-left text in HTML*. https://www.w3.org/International/questions/qa-html-dir
5. MDN Web Docs, *CSS logical properties and values*. https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_logical_properties_and_values
6. W3C Internationalization, *Inline markup and bidirectional text in HTML*. https://www.w3.org/International/articles/inline-bidi-markup/
7. Material Design, *Bidirectionality*. https://m2.material.io/design/usability/bidirectionality.html

## references/plurals_and_messages.md (inlined)

# Plurals and message syntax

What `locale_sync.py` checks, and why each check exists. Confidence: 🟢 normative
spec or vendor documentation, 🟡 widely observed practice.

## 1. Plural categories come from CLDR, not from English

Every locale picks from at most six categories: `zero`, `one`, `two`, `few`,
`many`, `other`. Which ones a locale uses, and which numbers select them, is
defined by Unicode CLDR [1][2] and exposed at runtime by `Intl.PluralRules` [7],
ICU [3] and i18next v21+ [4]. 🟢

| Locale | Categories (whole numbers) | Example |
|---|---|---|
| en, de, nl, sv | one (1), other | 1 file, 2 files |
| fr, pt (Brazil) | one (0 and 1), many (1,000,000+), other | 0 fichier, 1 fichier |
| es, it, ca, pt-PT | one (1), many (1,000,000+), other | 1 millón de |
| ru, uk, be | one (1, 21, 31), few (2-4, 22-24), many (0, 5-20, 25-30) | 1 файл, 2 файла, 5 файлов |
| pl | one (1 only), few (2-4, 22-24), many (0, 5-21) | 1 plik, 2 pliki, 5 plików |
| cs, sk | one (1), few (2-4), other; `many` is decimals only | 1 soubor, 2 soubory, 5 souborů |
| ar | zero, one, two, few (3-10), many (11-99), other (100+) | six forms |
| he | one, two, other | |
| ja, zh, ko, th, id, ms | other only | no plural inflection |

The script embeds the CLDR 49 table for all 225 locales and reports a missing
category only when a whole-number count can select it. Categories that only
apply to decimals (`many` in cs, `other` in ru) are not demanded. Categories that
only start at 1,000,000 (`many` in fr/es/it/pt) are a warning, not a blocker.

**Most common release defect 🟡:** a Russian, Polish, Ukrainian or Arabic file
created by copying the English `_one`/`_other` pair. It passes every key-count
check and prints "5 файла" (wrong case) for every count above 4.

## 2. ICU MessageFormat rules [3]

- `plural` and `select` must have an `other` branch. ICU treats a missing
  `other` as a syntax error; some runtimes fail only at format time. 🟢
- `zero {...}` is a **category**, not "the number 0". In English, `zero` is never
  selected, so `{n, plural, zero {No files} other {# files}}` prints "0 files".
  Write `=0 {No files}`. `=N` exact matches are checked before categories. 🟢
- `#` inside a plural branch is the formatted number (after `offset`). 🟢
- Apostrophes: ICU uses `DOUBLE_OPTIONAL` mode. A lone `'` is literal unless it
  precedes `{`, `}`, `#` (in plurals) or `|`; `''` is one apostrophe. 🟢
- `selectordinal` uses ordinal rules ("1st, 2nd, 3rd"), which differ from cardinal
  rules. The script parses it but does not check ordinal coverage.

**Java exception [6] 🟢:** `java.text.MessageFormat` (Java `.properties` with
`{0}` arguments) treats every single `'` as a quote. `Don't delete {0}` renders as
`Dont delete {0}`. Write `Don''t`. The script warns (`JAVA_APOSTROPHE`) only in
`.properties` files that contain `{n}` arguments.

## 3. Library-specific plural keys

| Stack | Shape | Notes |
|---|---|---|
| i18next v21+ (JSON v4) [4] | `items_one`, `items_few`, `items_other` | `_zero` is optional and used for count 0 in any language; `_ordinal_*` for ordinals |
| Android [5] | `<plurals><item quantity="few">` | `quantity` values are the CLDR categories; `zero` is ignored in English even if present |
| gettext [8] | `msgid_plural` + `msgstr[0..n-1]`, `Plural-Forms: nplurals=N; plural=...` | Form count and order come from the header formula, not from CLDR names |
| ICU / FormatJS / ARB | inline `{n, plural, ...}` | as in section 2 |

For gettext the script checks that every plural entry has `nplurals` non-empty
forms and warns when the header's `nplurals` differs from the number of CLDR
whole-number categories (ru 3, pl 3, ar 6, ja 1). Fuzzy entries are warned: GNU
`msgfmt` excludes them from the compiled catalogue unless `--use-fuzzy` is set [8].

## 4. Placeholder integrity

A translation must keep every placeholder of its source, by name: `{{name}}`
(i18next), `{name}` (ICU), `%(name)s` (Python), `%{name}` (Ruby/Rails),
`%1$s` (positional printf, Android/Java). Unnumbered printf (`%s ... %d`) must keep
the same order, because translators cannot reorder them; the fix is positional
`%1$s ... %2$d`, which Android and Apple both support [5]. 🟢

A plural variant may drop the number when the language writes it as a word
(Russian `one` → "один файл"), so a missing `{{count}}` in a non-`other` variant is
not reported; an unknown placeholder still is.

## Sources

1. Unicode CLDR, *Language Plural Rules* chart. https://www.unicode.org/cldr/charts/latest/supplemental/language_plural_rules.html
2. Unicode Technical Standard #35, Part 3 Numbers, *Language Plural Rules*. https://www.unicode.org/reports/tr35/tr35-numbers.html#Language_Plural_Rules
3. ICU User Guide, *Formatting Messages* (MessageFormat, apostrophe mode). https://unicode-org.github.io/icu/userguide/format_parse/messages/
4. i18next documentation, *Plurals*. https://www.i18next.com/translation-function/plurals
5. Android Developers, *String resources: Quantity strings (plurals)* and *Formatting strings*. https://developer.android.com/guide/topics/resources/string-resource
6. Oracle Java SE API, `java.text.MessageFormat` (quoting rules). https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/text/MessageFormat.html
7. MDN Web Docs, `Intl.PluralRules`. https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/PluralRules
8. GNU gettext manual, *Plural forms* and *Fuzzy Entries*. https://www.gnu.org/software/gettext/manual/html_node/Plural-forms.html

## references/string_routing_and_formatting.md (inlined)

# String routing and locale-aware formatting

The rules `hardcoded_strings.py` enforces, plus the ones it cannot see. Confidence:
🟢 spec or vendor documentation, 🟡 established practice.

## 1. Every user-facing string goes through the translation function

Text nodes, `placeholder`, `title`, `alt`, `aria-label` and toast/error messages
are all user-facing. `aria-label` and `alt` matter twice: screen-reader users hear
them, so an untranslated label fails WCAG 3.1.2 *Language of Parts* for that user
unless it is marked with its own `lang` [6]. 🟢

Not user-facing, never translate: CSS classes, test ids, event names, analytics
keys, log messages read by engineers, enum values compared in code, URLs.

**Adoption order 🟡:** run the scanner with `--warn-only` on a legacy codebase,
fix one feature folder at a time, then switch to blocking mode in CI so the count
can only go down.

## 2. Never build a sentence by concatenation

`t('deleted') + ' ' + count + ' ' + t('files')` assumes English word order and
English plural rules. German puts the verb last, Japanese has no plural, Russian
needs three forms. Use one message with named placeholders and a plural branch:
`t('files_deleted', { count })`. 🟢 [1][2]

Also flagged by the scanner: `${t('a')} ${name}` template literals mixing
translated and raw parts. A label plus a keyboard shortcut ("Bold — Ctrl+B") is a
common legitimate case; keep it, but put the separator inside the message.

## 3. Format with the user's locale, explicitly

| Value | Do | Don't |
|---|---|---|
| Date/time | `new Intl.DateTimeFormat(locale, { dateStyle: 'medium' })` | `date.toLocaleDateString()` (runtime default locale), `'MM/dd/yyyy'` |
| Number | `new Intl.NumberFormat(locale).format(n)` | `n.toFixed(2)` (always `.` decimal) |
| Currency | `new Intl.NumberFormat(locale, { style: 'currency', currency })` | `'$' + amount` (symbol position, spacing and decimals vary: `1.234,56 €`) |
| Relative time | `Intl.RelativeTimeFormat` | hand-built "3 days ago" |
| Lists | `Intl.ListFormat` | `items.join(', ')` + "and" |
| Sorting | `Intl.Collator(locale).compare` | `a < b` (code-point order) |

`toLocaleString()` with no argument uses the browser's or server's locale, not
the language the user picked in your app, and gives different output in SSR and
the client (hydration mismatch). Pass the app locale every time. 🟢 [1][2]

The currency **code** belongs to the data (what the customer pays), never derived
from the UI locale: a German user looking at a USD invoice must see `1.234,56 $`,
not euros. 🟢 [1]

## 4. Locale identifiers and fallback

- Use BCP 47 tags (`pt-BR`, `zh-Hant-TW`, `sr-Latn`) [3]. Android directories use
  `values-pt-rBR` / `values-b+sr+Latn`; Apple uses `pt-BR.lproj`.
- Negotiate with a fallback chain (`de-AT` → `de` → source), RFC 4647 *lookup* [4].
  A missing key must fall back to the source language, never render the key name.
- `zh` alone is ambiguous between Simplified and Traditional: ship script subtags.
- Set `<html lang>` from the active locale (hyphenation, font selection, screen
  reader voice) [5][6].

## 5. What the scanner cannot see

- Strings built on the server (emails, PDFs, push notifications) and stored in the
  database (category names, plan names): they need their own translation path.
- Images containing text, and icons whose meaning is cultural.
- Case mapping: Turkish dotted/dotless i (`"i".toUpperCase()` is `İ` in `tr`).
  Use `toLocaleUpperCase(locale)` [2].
- Text truncated with fixed widths: use the pseudo-locale (see `layout_rtl_pseudo.md`).

## Sources

1. MDN Web Docs, `Intl` (DateTimeFormat, NumberFormat, RelativeTimeFormat, ListFormat, Collator). https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl
2. ECMA-402, *ECMAScript Internationalization API Specification*. https://tc39.es/ecma402/
3. IETF RFC 5646 (BCP 47), *Tags for Identifying Languages*. https://www.rfc-editor.org/rfc/rfc5646
4. IETF RFC 4647, *Matching of Language Tags* (lookup and filtering). https://www.rfc-editor.org/rfc/rfc4647
5. W3C Internationalization, *Language tags in HTML and XML*. https://www.w3.org/International/articles/language-tags/
6. W3C, WCAG 2.2 Success Criteria 3.1.1 *Language of Page* and 3.1.2 *Language of Parts*. https://www.w3.org/TR/WCAG22/#language-of-page
7. Unicode CLDR project (locale data behind Intl and ICU). https://cldr.unicode.org/

## assets/i18n-allow.example (inlined)

```text
# Copy to .i18n-allow at the repo root. One entry per line; # starts a comment.
# Words listed here are never reported by hardcoded_strings.py when a text run
# consists only of allowed words. Keep it to names that are never translated.
GitHub
YouTube
Acme        # product name
API
```

## assets/i18n-gate.yml (inlined)

```yaml
# Example GitHub Actions job: block a PR that breaks translations.
# Copy the three scripts into tools/i18n/ (or reference the installed plugin path).
name: i18n gate
on: [pull_request]
jobs:
  i18n:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-python@v5
        with: { python-version: "3.12" }
      # Missing keys, placeholders, ICU syntax, CLDR plural categories (exit 4 blocks)
      - run: python tools/i18n/locale_sync.py public/locales --source-locale en
      # Hardcoded UI strings; start with --warn-only on a legacy codebase
      - run: python tools/i18n/hardcoded_strings.py src --warn-only
```

## scripts/hardcoded_strings.py (inlined — save as hardcoded_strings.py to run)

```python
#!/usr/bin/env python3
"""hardcoded_strings.py - find user-facing text that bypasses the translation layer.

Scans React (.jsx/.tsx/.js/.ts), Vue (.vue), Svelte (.svelte) and HTML templates:

  TEXT              literal text between tags: <button>Save</button>          (error)
  ATTR              user-facing attribute literal: placeholder="Search..."   (error)
  EXPR_LITERAL      string literal rendered from a {...} child expression:
                    {busy ? 'Saving...' : 'Save'}                             (warning)
  CONCAT            translated string glued with + or a template literal;
                    word order differs by language, use interpolation         (warning)
  LOCALE_DEFAULT    toLocaleString()/Intl.*Format() with no locale: formats in
                    the runtime's locale, not the one the user picked         (warning)
  CURRENCY_LITERAL  '$' + amount or `$${x}` instead of Intl.NumberFormat      (warning)
  DATE_PATTERN      hardcoded 'MM/dd/yyyy'-style pattern                       (warning)

Text inside <Trans>, <FormattedMessage>, <code>, <pre>, <script>, <style>, <svg>
is skipped, as are test/story files and lines carrying `i18n-ignore`.
Single tokens listed in .i18n-allow (one per line: brand names, units) are skipped.

Exit codes: 0 clean · 2 warnings only · 3 bad input · 4 errors. Stdlib only. Heuristic:
it reads source text, not a parsed AST, so check each finding before acting on it.
"""
import argparse
import json
import os
import re
import signal
import sys
import tempfile

EXTS = {'.jsx', '.tsx', '.js', '.ts', '.vue', '.svelte', '.html', '.htm'}
SKIP_DIRS = {'public', 'static', 'node_modules', '.git', 'dist', 'build', '.next', 'coverage', 'out', '.nuxt', 'vendor', 'storybook-static'}
SKIP_FILE = re.compile(r'(\.test\.|\.spec\.|\.stories\.|\.story\.|\.d\.ts$|__tests__|__mocks__|/e2e/|/cypress/|/playwright/)')
SKIP_TAGS = {'trans', 'formattedmessage', 'formattedhtmlmessage', 'code', 'pre', 'script', 'style', 'svg', 'kbd', 'samp',
             'i18n-t', 'translate', 'formattednumber', 'formatteddate'}
USER_ATTRS = ('placeholder', 'title', 'alt', 'aria-label', 'aria-description', 'aria-placeholder', 'label', 'helperText',
              'helper-text', 'tooltip', 'description', 'heading', 'caption', 'emptyText', 'empty-text', 'confirmText',
              'cancelText', 'okText', 'submitText', 'subtitle', 'header', 'errorMessage', 'error-message', 'hint', 'text')
_ATTR_RE = re.compile(r'(?<![\w:@.-])(' + '|'.join(re.escape(a) for a in USER_ATTRS) +
                      r')\s*=\s*(?:"([^"]*)"|\'([^\']*)\'|\{\s*"([^"]*)"\s*\}|\{\s*\'([^\']*)\'\s*\}|\{\s*`([^`$]*)`\s*\})')
_WORDY = re.compile(r'[^\W\d_]{2,}')
_JS_KEYWORDS_BEFORE_JSX = {'return', 'yield', 'default', 'case', 'await', 'in', 'of', 'else', 'do'}
_TFUNC = r'(?:\$?t|i18n\.t|t\$|translate|intl\.formatMessage|formatMessage|\$tc|\$te)\('
_CONCAT = [re.compile(_TFUNC + r'[^()]*(?:\([^()]*\)[^()]*)*\)\s*\+\s*[\w\'"`]'),
           re.compile(r'[\w\'"`)\]]\s*\+\s*' + _TFUNC),
           re.compile(r'`[^`]*\$\{\s*' + _TFUNC + r'[^`]*\$\{(?!\s*' + _TFUNC + r')[^`]*`'),
           re.compile(r'`[^`]*\$\{(?!\s*' + _TFUNC + r')[^}]*\}[^`]*\$\{\s*' + _TFUNC + r'[^`]*`')]
_LOCALE_DEFAULT = re.compile(r'\.toLocale(?:Date|Time)?String\(\s*\)|new\s+Intl\.(?:NumberFormat|DateTimeFormat|RelativeTimeFormat|PluralRules|ListFormat)\(\s*\)')
_CURRENCY = re.compile(r'([\'"][$€£¥₹]\s*[\'"]\s*\+)|(\+\s*[\'"]\s*[$€£¥₹][\'"])|(`[^`]*[$€£¥₹]\$\{)|(\.toFixed\(\d\)\s*\+\s*[\'"]\s*[$€£¥₹])')
_DATE_PAT = re.compile(r'[\'"`](?:MM[/.-]dd[/.-]yy(?:yy)?|MM[/.-]DD[/.-]YY(?:YY)?|dd[/.-]MM[/.-]yyyy|DD[/.-]MM[/.-]YYYY|M/d/yyyy|yyyy-MM-dd HH:mm|h:mm a|hh:mm A)[\'"`]')


def strip_comments(src, html=False):
    """Blank out comments, keeping offsets and newlines. Respects quotes and template literals."""
    out = list(src)
    i, n = 0, len(src)
    quote = None
    while i < n:
        c = src[i]
        if quote:
            if c == '\\':
                i += 2
                continue
            if c == quote:
                quote = None
            i += 1
            continue
        if html and src.startswith('<!--', i):
            j = src.find('-->', i + 4)
            j = n if j < 0 else j + 3
            for k in range(i, j):
                if out[k] != '\n':
                    out[k] = ' '
            i = j
            continue
        if not html and c in '\'"`':
            quote = c
        elif not html and src.startswith('//', i) and (i == 0 or src[i - 1] != ':'):
            j = src.find('\n', i)
            j = n if j < 0 else j
            for k in range(i, j):
                out[k] = ' '
            i = j
            continue
        elif not html and src.startswith('/*', i):
            j = src.find('*/', i + 2)
            j = n if j < 0 else j + 2
            for k in range(i, j):
                if out[k] != '\n':
                    out[k] = ' '
            i = j
            continue
        elif not html and src.startswith('{/*', i):
            pass
        i += 1
    return ''.join(out)


def _prev_token(src, i):
    j = i - 1
    while j >= 0 and src[j] in ' \t\r\n':
        j -= 1
    if j < 0:
        return ''
    if src[j].isalnum() or src[j] in '_$':
        k = j
        while k >= 0 and (src[k].isalnum() or src[k] in '_$'):
            k -= 1
        return src[k + 1:j + 1]
    return src[j]


def _scan_tag(src, i):
    """src[i] == '<'. Return (end_index_after_>, name, closing, selfclosing, tagtext) or None."""
    n = len(src)
    m = re.compile(r'<(/?)\s*([A-Za-z][\w.:-]*)').match(src, i)
    if not m:
        if src.startswith('<>', i) or src.startswith('</>', i):
            return (i + (2 if src[i + 1] == '>' else 3), '', src[i + 1] == '/', False, '')
        return None
    j, depth, quote = m.end(), 0, None
    while j < n:
        c = src[j]
        if quote:
            if c == '\\':
                j += 2
                continue
            if c == quote:
                quote = None
        elif c in '"\'`':
            quote = c
        elif c == '{':
            depth += 1
        elif c == '}':
            depth -= 1
        elif c == '>' and depth <= 0:
            text = src[i:j + 1]
            return (j + 1, m.group(2), m.group(1) == '/', text.rstrip('>').rstrip().endswith('/'), text)
        elif c == '<' and depth <= 0 and quote is None and j > m.end():
            return None  # not a tag (comparison/generic)
        j += 1
    return None


def _skip_braces(src, i):
    """src[i] == '{'. Return index after the matching '}'."""
    depth, quote, n = 0, None, len(src)
    j = i
    while j < n:
        c = src[j]
        if quote:
            if c == '\\':
                j += 2
                continue
            if c == quote:
                quote = None
        elif c in '"\'`':
            quote = c
        elif c == '{':
            depth += 1
        elif c == '}':
            depth -= 1
            if depth == 0:
                return j + 1
        j += 1
    return n


_STR_LIT = re.compile(r'(?<![\w$.])([\'"])((?:\\.|(?!\1).)*)\1')


def scan_markup(src, kind, allow):
    """Yield (offset, code, detail). kind: 'jsx' | 'vue' | 'svelte' | 'html'."""
    n = len(src)
    i = 0
    stack = []
    in_markup_depth = 0  # for jsx: only scan text after we have seen a tag
    while i < n:
        c = src[i]
        if c == '<':
            if kind == 'jsx':
                prev = _prev_token(src, i)
                if prev and (prev[-1].isalnum() or prev[-1] in '_$)]') and prev not in _JS_KEYWORDS_BEFORE_JSX:
                    i += 1
                    continue
            t = _scan_tag(src, i)
            if not t:
                i += 1
                continue
            end, name, closing, selfclosing, text = t
            lname = name.lower()
            if kind == 'jsx' and not closing and not selfclosing:
                k = end
                while k < n and src[k] in ' \t':
                    k += 1
                if k < n and src[k] in '>,)[];=|&(':  # TS generic such as Record<string, Array<Foo>>
                    i += 1
                    continue
            if closing:
                while stack:
                    if stack.pop() == lname:
                        break
                if kind == 'jsx' and not stack:
                    in_markup_depth = 0
            else:
                skip = any(s in SKIP_TAGS for s in stack) or lname in SKIP_TAGS
                if not skip:
                    for m in _ATTR_RE.finditer(text):
                        val = next(g for g in m.groups()[1:] if g is not None)
                        if _user_text(val, allow):
                            yield (i + m.start(), 'ATTR', f'{m.group(1)}="{val.strip()[:60]}"')
                if not selfclosing and name:
                    stack.append(lname)
                    in_markup_depth = 1
            i = end
            if kind in ('jsx', 'svelte', 'vue', 'html') and (stack or kind != 'jsx'):
                # text run until next '<' or '{'
                j = i
                while j < n and src[j] not in '<' and not (src[j] == '{' and kind in ('jsx', 'svelte')):
                    if kind == 'vue' and src.startswith('{{', j):
                        break
                    j += 1
                run = src[i:j]
                if not any(s in SKIP_TAGS for s in stack) and _user_text(_strip_entities(run), allow):
                    lead = len(run) - len(run.lstrip())
                    yield (i + lead, 'TEXT', run.strip()[:60])
                i = j
            continue
        if c == '{' and kind in ('jsx', 'svelte') and stack:
            end = _skip_braces(src, i)
            expr = src[i + 1:end - 1]
            if not any(s in SKIP_TAGS for s in stack) and not expr.lstrip().startswith(('/*', '#', ':', '/', '@')):
                if 'className' not in expr:
                    bare = _blank_calls(expr)
                    bare = re.sub(r'<[A-Za-z][^<>]*>', lambda m: ' ' * len(m.group(0)), bare)
                    for m in _STR_LIT.finditer(bare):
                        val = m.group(2)
                        if re.search(r'[\w$\]]\s*[:=]\s*$', bare[:m.start()]) or re.search(r'\.(?:includes|startsWith|endsWith|indexOf|get|has|match|test|replace|split|join|push|set|find|with|when|case|eq|is|equals)\(\s*$|(?:===|!==|==|!=)\s*$', bare[:m.start()]):
                            continue
                        if _user_text(val, allow) and (' ' in val.strip() or val[:1].isupper()) and not re.search(r'[/\\:#=]|^\w+-\w+|\w\.\w', val):
                            yield (i + 1 + m.start(), 'EXPR_LITERAL', val[:60])
            i = end
            # text continuing after the expression
            j = i
            while j < n and src[j] != '<' and src[j] != '{':
                j += 1
            run = src[i:j]
            if not any(s in SKIP_TAGS for s in stack) and _user_text(_strip_entities(run), allow):
                lead = len(run) - len(run.lstrip())
                yield (i + lead, 'TEXT', run.strip()[:60])
            i = j
            continue
        if kind == 'vue' and src.startswith('{{', i):
            j = src.find('}}', i)
            i = n if j < 0 else j + 2
            j = i
            while j < n and src[j] != '<' and not src.startswith('{{', j):
                j += 1
            run = src[i:j]
            if stack and not any(s in SKIP_TAGS for s in stack) and _user_text(_strip_entities(run), allow):
                yield (i + len(run) - len(run.lstrip()), 'TEXT', run.strip()[:60])
            i = j
            continue
        i += 1


def _blank_calls(expr):
    """Blank every t(...) / formatMessage(...) call, balancing nested parentheses."""
    out = list(expr)
    for m in re.finditer(_TFUNC, expr):
        depth, j, quote = 0, m.end() - 1, None
        while j < len(expr):
            c = expr[j]
            if quote:
                if c == '\\':
                    j += 2
                    continue
                if c == quote:
                    quote = None
            elif c in '"\'`':
                quote = c
            elif c == '(':
                depth += 1
            elif c == ')':
                depth -= 1
                if depth == 0:
                    break
            j += 1
        for k in range(m.start(), min(j + 1, len(expr))):
            out[k] = ' '
    return ''.join(out)


def _strip_entities(s):
    return re.sub(r'&[#\w]+;', ' ', s)


def _user_text(s, allow):
    s = s.strip()
    if not s or not _WORDY.search(s):
        return False
    if re.fullmatch(r'[\w.-]+\.(?:png|svg|jpg|jpeg|gif|webp|css|js|ts|json)', s) or re.match(r'^(https?:|mailto:|/|#|\.)', s):
        return False
    if re.fullmatch(r'[a-z]+(?:[A-Z][a-z]+)+|[a-z]+(?:[-_][a-z0-9]+)+|[A-Z0-9_]{2,}', s):  # identifiers, kebab keys, CONSTANTS
        return False
    if re.search(r'[;=]|=>|\(\)|&&|\|\|', s):  # code leaked into a text run (generics, comparisons)
        return False
    if re.search(r'^[,:)\]}]|\b(?:export|const|let|var|function|private|public|protected|import|interface|readonly|async)\s+[\w{]|\w\(\s*$|\w\(\s*\n|\w\??\s*:\s*[\w{(\[]+\s*[,;)\n]|^\w+\.\w+\(', s):
        return False  # TypeScript or JS code, not UI text
    if re.fullmatch(r'[\w.+-]+@[\w-]+\.[\w.]+', s):
        return False
    words = _WORDY.findall(s)
    if all(w in allow for w in words):
        return False
    return True


def scan_code(src):
    for rx, code in ((_LOCALE_DEFAULT, 'LOCALE_DEFAULT'), (_CURRENCY, 'CURRENCY_LITERAL'), (_DATE_PAT, 'DATE_PATTERN')):
        for m in rx.finditer(src):
            yield (m.start(), code, m.group(0).strip()[:60])
    seen = set()
    for rx in _CONCAT:
        for m in rx.finditer(src):
            line_start = src.rfind('\n', 0, m.start())
            if line_start in seen:
                continue
            seen.add(line_start)
            yield (m.start(), 'CONCAT', m.group(0).strip()[:60])


SEVERITY = {'TEXT': 'error', 'ATTR': 'error', 'EXPR_LITERAL': 'warning', 'CONCAT': 'warning', 'LOCALE_DEFAULT': 'warning',
            'CURRENCY_LITERAL': 'warning', 'DATE_PATTERN': 'warning'}


def scan_file(path, allow):
    ext = os.path.splitext(path)[1].lower()
    with open(path, encoding='utf-8', errors='replace') as f:
        raw = f.read()
    findings = []
    if ext in ('.html', '.htm'):
        kinds = [('html', strip_comments(raw, html=True), 0)]
    elif ext == '.vue':
        src = strip_comments(raw, html=True)
        kinds = []
        m = re.search(r'<template[^>]*>(.*)</template>', src, re.S)
        if m:
            kinds.append(('vue', m.group(1), m.start(1)))
        for s in re.finditer(r'<script[^>]*>(.*?)</script>', raw, re.S):
            kinds.append(('code', strip_comments(s.group(1)), s.start(1)))
    elif ext == '.svelte':
        src = strip_comments(raw, html=True)
        body = re.sub(r'<(script|style)[^>]*>.*?</\1>', lambda m: ' ' * len(m.group(0)), src, flags=re.S)
        kinds = [('svelte', body, 0)]
        for s in re.finditer(r'<script[^>]*>(.*?)</script>', raw, re.S):
            kinds.append(('code', strip_comments(s.group(1)), s.start(1)))
    else:
        src = strip_comments(raw)
        kinds = [('jsx', src, 0)] if ext in ('.jsx', '.tsx') or re.search(r'return\s*\(?\s*<[A-Za-z]', src) else []
        kinds.append(('code', src, 0))
    lines = raw.splitlines()
    for kind, text, base in kinds:
        it = scan_code(text) if kind == 'code' else scan_markup(text, kind, allow)
        for off, code, detail in it:
            line = raw.count('\n', 0, base + off) + 1
            ltxt = lines[line - 1] if line - 1 < len(lines) else ''
            prev = lines[line - 2] if line >= 2 else ''
            if 'i18n-ignore' in ltxt or 'i18n-ignore-next-line' in prev:
                continue
            findings.append({'file': path, 'line': line, 'code': code, 'severity': SEVERITY[code], 'text': detail})
    return findings


def walk(paths):
    for p in paths:
        if os.path.isfile(p):
            yield p
            continue
        if not os.path.isdir(p):
            raise FileNotFoundError(p)
        for root, dirs, files in os.walk(p):
            dirs[:] = sorted(d for d in dirs if d not in SKIP_DIRS and not d.startswith('.'))
            for f in sorted(files):
                fp = os.path.join(root, f)
                if os.path.splitext(f)[1].lower() in EXTS and not SKIP_FILE.search(fp.replace(os.sep, '/')):
                    yield fp


def load_allow(path):
    words = set()
    if path and os.path.isfile(path):
        for line in open(path, encoding='utf-8'):
            line = line.split('#', 1)[0].strip()
            if line:
                words.update(_WORDY.findall(line))
    return words


SAMPLE = {
    'src/Cart.tsx': '''import { useTranslation } from 'react-i18next';
export function Cart({ items, total, busy }: Props) {
  const { t } = useTranslation();
  const label = t('cart.count') + ' ' + items.length;   // CONCAT
  const list = useState<string[]>([]);                  // generic, not JSX
  return (
    <section aria-label="Shopping cart">
      <h2>{t('cart.title')}</h2>
      <p>Your cart is empty</p>
      <input placeholder={t('cart.search')} />
      <button disabled={busy} onClick={() => checkout()}>{busy ? 'Saving...' : t('cart.checkout')}</button>
      <span>{'$' + total.toFixed(2)}</span>
      <time>{new Date().toLocaleDateString()}</time>
      <Trans i18nKey="cart.terms">By paying you accept the <a href="/terms">terms</a>.</Trans>
      <code>npm run build</code>
    </section>
  );
}
''',
}


def main(argv=None):
    ap = argparse.ArgumentParser(description='Find user-facing strings that bypass the translation layer '
                                 '(React, Vue, Svelte, HTML).')
    ap.add_argument('paths', nargs='*', default=['src'], help='files or directories (default: src)')
    ap.add_argument('--allow-file', default='.i18n-allow', help='words to ignore, one per line (default: .i18n-allow)')
    ap.add_argument('--warn-only', action='store_true', help='report TEXT/ATTR as warnings (adoption mode)')
    ap.add_argument('--output', choices=('text', 'json'), default='text')
    ap.add_argument('--sample', action='store_true', help='scan a built-in component with planted defects')
    ap.add_argument('--max', type=int, default=200)
    a = ap.parse_args(argv)
    tmp = None
    if a.sample:
        tmp = tempfile.mkdtemp(prefix='hardcoded_')
        for rel, body in SAMPLE.items():
            p = os.path.join(tmp, rel)
            os.makedirs(os.path.dirname(p), exist_ok=True)
            open(p, 'w', encoding='utf-8').write(body)
        a.paths = [os.path.join(tmp, 'src')]
    allow = load_allow(a.allow_file)
    try:
        files = list(walk(a.paths))
    except FileNotFoundError as e:
        print(f'error: {e} not found', file=sys.stderr)
        return 3
    findings = []
    for f in files:
        findings += scan_file(f, allow)
    if a.warn_only:
        for f in findings:
            f['severity'] = 'warning'
    if tmp:
        for f in findings:
            f['file'] = os.path.relpath(f['file'], tmp)
    errs = sum(f['severity'] == 'error' for f in findings)
    warns = len(findings) - errs
    verdict = 'BLOCKED' if errs else ('WARN' if warns else 'PASS')
    counts = {}
    for f in findings:
        counts[f['code']] = counts.get(f['code'], 0) + 1
    if a.output == 'json':
        print(json.dumps({'verdict': verdict, 'files_scanned': len(files), 'errors': errs, 'warnings': warns,
                          'by_code': counts, 'findings': findings}, ensure_ascii=False, indent=2))
    else:
        print(f'{verdict}: {errs} errors, {warns} warnings in {len(files)} file(s) '
              + (' '.join(f'{k}={v}' for k, v in sorted(counts.items())) if counts else ''))
        for f in sorted(findings, key=lambda x: (x['severity'] != 'error', x['file'], x['line']))[:a.max]:
            print(f"  {f['severity'][:4].upper()} {f['code']:<16} {f['file']}:{f['line']}  {f['text']}")
        if len(findings) > a.max:
            print(f'  ... {len(findings) - a.max} more (use --output json)')
    return 4 if errs else (2 if warns else 0)


if __name__ == '__main__':
    if hasattr(signal, 'SIGPIPE'):
        signal.signal(signal.SIGPIPE, signal.SIG_DFL)
    sys.exit(main())
```

## scripts/locale_sync.py (inlined — save as locale_sync.py to run)

```python
#!/usr/bin/env python3
"""locale_sync.py - check translation files against the source locale before a release.

Reads JSON / ARB (nested or flat, i18next or ICU), Java .properties, Apple
.strings, Android strings.xml and gettext .po files. For every target locale it
reports, against the source locale file of the same namespace:

  MISSING_KEY           key in source, absent in target                     (error)
  EMPTY_VALUE           key present, value empty                            (error)
  PLACEHOLDER_MISMATCH  {{name}} / {name} / %s / %1$s / %{name} differ      (error)
  ICU_SYNTAX            unbalanced braces, bad plural/select                (error)
  ICU_NO_OTHER          plural/select without the mandatory `other` branch  (error)
  PLURAL_MISSING        a CLDR plural category this locale needs for whole
                        numbers is missing (ru `few`/`many`, ar `zero`..)  (error;
                        warning when it only applies from 1,000,000 up)
  ZERO_NEVER_MATCHES    ICU `zero {...}` in a locale with no `zero` category;
                        it never fires, use `=0`                            (error)
  FUZZY                 gettext entry flagged fuzzy                         (warning)
  PLURAL_DEAD           category this locale never selects (`few` in de)    (warning)
  EXTRA_KEY             key only in target (orphan, or a renamed source key)(warning)
  UNTRANSLATED          target value identical to source                    (warning)
  TAG_MISMATCH          <b>, <0>, <link> markup differs                     (warning)
  JAVA_APOSTROPHE       lone ' in a Java MessageFormat string with {0} args
                        is swallowed (`Don't` renders `Dont`)               (warning)

Plural categories come from Unicode CLDR 49 (embedded; no network).

Exit codes: 0 clean · 2 warnings only · 3 bad input · 4 errors (block the release).
Stdlib only.
"""
import argparse
import json
import os
import re
import signal
import sys
import tempfile
import xml.etree.ElementTree as ET

# --------------------------------------------------------------------------- CLDR
# Cardinal plural categories per locale, CLDR 49 (cldr-json plurals.json).
# "cat:N" = smallest whole number that selects it, "!" = it selects only N,
# bare "cat" = decimals only (never chosen for an integer count).
_CLDR = {
    'one:1! other:0': 'af an asa ast az bal bem bez bg brx ce cgg chr ckb da de dv ee el en eo et eu fi fo fur fy gsw ha haw hu ia ie io jgo jmc ka kaj kcg kk kkj kl ks ksb ku ky lb lg lij mas mgo ml mn mr nah nb nd ne nl nn nnh no nr ny nyn om or os pap ps rm rof rwk saq sc sd sdh seh sn so sq ss ssy st sv sw syr ta te teo tig tk tn tr ts ug ur uz ve vo vun wae xh xog yi',
    'other:0': 'bm bo dz hnj id ig ii ja jbo jv jw kde kea km ko lkt lo ms my nqo osa sah ses sg su th to tpi und wo yo yue zh',
    'one:0 other:2': 'ak am as bho bn csw doi fa ff gu guw hi hy kab kn kok kok-Latn ln mg nso pa pcm si tg ti tzm vi wa zu',
    'one:1! two:2! other:0': 'he iu naq sat se sma smi smj smn sms',
    'one:1! many:1000000 other:0': 'ca es gl it lld pt-PT scn vec',
    'zero:0! one:1! other:2': 'blo cv ksh lag',
    'one:1 few:2 other:0': 'bs hr sh sr',
    'one:1 two:2 few:3 other:0': 'dsb gd hsb sl',
    'one:1 few:2 many:0 other': 'be ru uk',
    'one:0 other:4': 'ceb fil tl',
    'zero:0! one:1! two:2! few:3 many:11 other:100': 'ar ars',
    'one:1! few:2 many other:0': 'cs sk',
    'one:0 many:1000000 other:2': 'fr pt',
    'one:1 other:0': 'is mk',
    'zero:0 one:1 other:2': 'lv prg',
    'one:1! few:0 other:20': 'mo ro',
    'one:1 two:2 few:3 many:1000000 other:0': 'br',
    'zero:0! one:1! two:2! few:3! many:6! other:4': 'cy',
    'one:1! two:2! few:3 many:7 other:0': 'ga',
    'one:1 two:2 few:0 many other:3': 'gv',
    'zero:0! one:1! two:2 few:3 many:21 other:4': 'kw',
    'one:1 few:2 many other:0': 'lt',
    'one:1! two:2! few:0 many:11 other:20': 'mt',
    'one:1! few:2 many:0 other': 'pl',
    'one:1 two:2! few:3 many other:0': 'sgs',
    'one:0 few:2 other:11': 'shi',
}
CATEGORIES = ('zero', 'one', 'two', 'few', 'many', 'other')
PLURAL_RULES = {}
for _sig, _locs in _CLDR.items():
    _rule = {}
    for _part in _sig.split():
        _cat, _, _n = _part.partition(':')
        _rule[_cat] = None if not _n else (int(_n.rstrip('!')), _n.endswith('!'))
    for _loc in _locs.split():
        PLURAL_RULES[_loc] = _rule


def plural_rule(locale):
    """Return {category: (min_int, single) | None} for a BCP 47-ish tag, or None if unknown."""
    if not locale:
        return None
    tag = locale.replace('_', '-')
    parts = tag.split('-')
    for cand in (tag, '-'.join(parts[:2]), parts[0]):
        for key in (cand, cand.lower(), parts[0].lower() + ('-' + parts[1] if len(parts) > 1 and cand != parts[0] else '')):
            if key in PLURAL_RULES:
                return PLURAL_RULES[key]
    return None


# ---------------------------------------------------------------- locale from path
_LOC_RE = re.compile(r'^([a-z]{2,3})(?:[-_]([A-Za-z]{4}))?(?:[-_]r?([A-Z]{2}|\d{3}))?$')


def _as_locale(token):
    m = _LOC_RE.match(token)
    if not m:
        return None
    lang, script, region = m.groups()
    if lang not in {k.split('-')[0] for k in PLURAL_RULES} and lang not in ('en', 'pt'):
        return None
    return '-'.join(x for x in (lang, script, region) if x)


def locale_of(path):
    """Infer (locale, namespace) from a path: en.json, de/common.json, values-ru/strings.xml,
    fr.lproj/Localizable.strings, messages_de.properties, app_pt_BR.arb, locale/de/LC_MESSAGES/x.po."""
    parts = os.path.normpath(path).split(os.sep)
    name = parts[-1]
    stem, ext = os.path.splitext(name)
    loc = _as_locale(stem)
    if loc:
        return loc, ext
    for sep in ('_', '-', '.'):  # messages_de, app_pt_BR, strings.de
        bits = stem.split(sep)
        for i in range(1, len(bits)):
            cand = _as_locale(sep.join(bits[i:])) if sep != '.' else _as_locale(bits[i])
            if cand:
                return cand, sep.join(bits[:i]) + ext
    for d in reversed(parts[:-1]):
        tok = d
        if tok.startswith('values-'):
            tok = tok[7:]
        if tok.endswith('.lproj'):
            tok = tok[:-6]
        if tok == 'values':
            return None, name  # Android default resources: no locale in the path
        cand = _as_locale(tok)
        if cand:
            return cand, name
        if tok == 'LC_MESSAGES':
            continue
    return None, name


# ----------------------------------------------------------------------- readers
class Entry:
    __slots__ = ('value', 'fuzzy', 'msgid', 'line')

    def __init__(self, value, fuzzy=False, msgid=None, line=None):
        self.value, self.fuzzy, self.msgid, self.line = value, fuzzy, msgid, line


def _flatten(obj, prefix, out, arb):
    if isinstance(obj, dict):
        for k, v in obj.items():
            if arb and k.startswith('@'):
                continue
            _flatten(v, f'{prefix}.{k}' if prefix else k, out, arb)
    elif isinstance(obj, list):
        for i, v in enumerate(obj):
            _flatten(v, f'{prefix}[{i}]', out, arb)
    elif isinstance(obj, str):
        out[prefix] = Entry(obj)
    elif obj is not None:
        out[prefix] = Entry(str(obj))


def read_json(path, arb=False):
    with open(path, encoding='utf-8-sig') as f:
        data = json.load(f)
    out = {}
    _flatten(data, '', out, arb)
    return out


def read_properties(path):
    out, buf, start = {}, '', None
    with open(path, encoding='utf-8', errors='replace') as f:
        lines = f.read().splitlines()
    for no, raw in enumerate(lines, 1):
        line = raw.lstrip() if not buf else raw.lstrip()
        if not buf and (not line or line[0] in '#!'):
            continue
        if not buf:
            start = no
        if re.search(r'(?<!\\)(\\\\)*\\$', line):
            buf += line[:-1]
            continue
        buf += line
        m = re.match(r'((?:\\.|[^=:\s])+)\s*[=:\s]\s*(.*)$', buf)
        if m:
            key = m.group(1).replace('\\', '')
            val = re.sub(r'\\u([0-9a-fA-F]{4})', lambda x: chr(int(x.group(1), 16)), m.group(2))
            val = val.replace('\\n', '\n').replace('\\t', '\t').replace('\\:', ':').replace('\\=', '=')
            out[key] = Entry(val, line=start)
        buf = ''
    return out


def read_strings(path):
    raw = open(path, 'rb').read()
    text = raw.decode('utf-16') if raw[:2] in (b'\xff\xfe', b'\xfe\xff') else raw.decode('utf-8-sig')
    text = re.sub(r'/\*.*?\*/', lambda m: '\n' * m.group(0).count('\n'), text, flags=re.S)
    out = {}
    for m in re.finditer(r'"((?:\\.|[^"\\])*)"\s*=\s*"((?:\\.|[^"\\])*)"\s*;', text):
        line = text.count('\n', 0, m.start()) + 1
        val = m.group(2).replace('\\"', '"').replace('\\n', '\n')
        out[m.group(1).replace('\\"', '"')] = Entry(val, line=line)
    return out


def read_android(path):
    out = {}
    root = ET.parse(path).getroot()
    for el in root:
        name = el.get('name')
        if not name or el.get('translatable') == 'false':
            continue
        if el.tag == 'string':
            out[name] = Entry(''.join(el.itertext()).strip().strip('"'))
        elif el.tag == 'plurals':
            for item in el.findall('item'):
                out[f"{name}_{item.get('quantity')}"] = Entry(''.join(item.itertext()).strip().strip('"'))
        elif el.tag == 'string-array':
            for i, item in enumerate(el.findall('item')):
                out[f'{name}[{i}]'] = Entry(''.join(item.itertext()).strip().strip('"'))
    return out


def _po_unquote(s):
    s = s.strip()
    if s.startswith('"') and s.endswith('"'):
        s = s[1:-1]
    return s.replace('\\"', '"').replace('\\n', '\n').replace('\\t', '\t').replace('\\\\', '\\')


def read_po(path):
    """Key = msgctxt\\x04msgid; plural forms become key[0], key[1] ... ."""
    out, cur, field, fuzzy, start = {}, {}, None, False, None

    def flush():
        if 'msgid' in cur and cur['msgid'] != '':
            key = (cur.get('msgctxt', '') + '\x04' if 'msgctxt' in cur else '') + cur['msgid']
            if 'msgid_plural' in cur:
                for k in sorted(x for x in cur if x.startswith('msgstr[')):
                    out[f'{key}{k[6:]}'] = Entry(cur[k], fuzzy, cur['msgid'] if k == 'msgstr[0]' else cur['msgid_plural'], start)
            else:
                out[key] = Entry(cur.get('msgstr', ''), fuzzy, cur['msgid'], start)

    with open(path, encoding='utf-8', errors='replace') as f:
        for no, line in enumerate(f, 1):
            line = line.rstrip('\n')
            if not line.strip():
                continue
            if line.startswith('#,') and 'fuzzy' in line:
                if 'msgstr' in ''.join(cur) or 'msgid' in cur:
                    flush()
                    cur = {}
                fuzzy = True
                continue
            if line.startswith('#'):
                continue
            m = re.match(r'(msgctxt|msgid_plural|msgid|msgstr\[\d+\]|msgstr)\s+(".*")\s*$', line)
            if m:
                kw = m.group(1)
                if kw in ('msgctxt', 'msgid') and any(k.startswith('msgstr') for k in cur):
                    flush()
                    cur, fuzzy = {}, fuzzy if kw == 'msgid' and False else False
                if kw in ('msgctxt', 'msgid') and not cur:
                    start = no
                field = kw
                cur[kw] = _po_unquote(m.group(2))
            elif line.startswith('"') and field:
                cur[field] += _po_unquote(line)
    flush()
    return out


READERS = {'.pot': read_po, '.json': read_json, '.arb': lambda p: read_json(p, arb=True), '.properties': read_properties,
           '.strings': read_strings, '.xml': read_android, '.po': read_po}


# ------------------------------------------------------------------ ICU parsing
class ICUError(Exception):
    pass


class Plural:
    __slots__ = ('arg', 'kind', 'selectors', 'pos')

    def __init__(self, arg, kind, selectors, pos):
        self.arg, self.kind, self.selectors, self.pos = arg, kind, selectors, pos


def parse_icu(msg):
    """Parse an ICU MessageFormat string (apostrophe mode DOUBLE_OPTIONAL).
    Returns (arg_names:set, plural_nodes:list). Raises ICUError."""
    args, plurals = set(), []
    n = len(msg)

    def ws(i):
        while i < n and msg[i].isspace():
            i += 1
        return i

    def message(i, in_plural):
        while i < n:
            c = msg[i]
            if c == "'":
                nxt = msg[i + 1] if i + 1 < n else ''
                if nxt == "'":
                    i += 2
                elif nxt in '{}|' or (in_plural and nxt == '#'):
                    j = i + 1
                    while True:
                        j = msg.find("'", j)
                        if j < 0:
                            return n  # quoted to the end: literal, ICU tolerates it
                        if j + 1 < n and msg[j + 1] == "'":
                            j += 2
                            continue
                        break
                    i = j + 1
                else:
                    i += 1
            elif c == '{':
                i = argument(i)
            elif c == '}':
                return i
            else:
                i += 1
        return i

    def argument(i):
        start = i
        i = ws(i + 1)
        m = re.compile(r'[^\s,{}]+').match(msg, i)
        if not m:
            raise ICUError(f'empty argument at {start}')
        name = m.group(0)
        args.add(name)
        i = ws(m.end())
        if i >= n:
            raise ICUError(f'unclosed {{ at {start}')
        if msg[i] == '}':
            return i + 1
        if msg[i] != ',':
            raise ICUError(f'expected , or }} after "{name}" at {i}')
        i = ws(i + 1)
        m = re.compile(r'[A-Za-z]+').match(msg, i)
        if not m:
            raise ICUError(f'missing argument type for "{name}" at {i}')
        kind = m.group(0)
        i = ws(m.end())
        if kind in ('plural', 'select', 'selectordinal'):
            if i >= n or msg[i] != ',':
                raise ICUError(f'{kind} "{name}" needs options at {i}')
            i = ws(i + 1)
            if kind == 'plural':
                mo = re.compile(r'offset:\s*\d+').match(msg, i)
                if mo:
                    i = ws(mo.end())
            selectors = []
            while i < n and msg[i] != '}':
                ms = re.compile(r'[^\s{}]+').match(msg, i)
                if not ms:
                    raise ICUError(f'bad selector in "{name}" at {i}')
                sel = ms.group(0)
                if sel in selectors:
                    raise ICUError(f'duplicate selector "{sel}" in "{name}"')
                selectors.append(sel)
                i = ws(ms.end())
                if i >= n or msg[i] != '{':
                    raise ICUError(f'selector "{sel}" in "{name}" has no {{message}} at {i}')
                i = message(i + 1, kind != 'select')
                if i >= n or msg[i] != '}':
                    raise ICUError(f'unclosed branch "{sel}" in "{name}"')
                i = ws(i + 1)
            if i >= n:
                raise ICUError(f'unclosed {kind} "{name}" at {start}')
            plurals.append(Plural(name, kind, selectors, start))
            return i + 1
        depth = 0  # number/date/time with a style or skeleton
        while i < n:
            if msg[i] == '{':
                depth += 1
            elif msg[i] == '}':
                if depth == 0:
                    return i + 1
                depth -= 1
            i += 1
        raise ICUError(f'unclosed {{ at {start}')

    end = message(0, False)
    if end < n:
        raise ICUError(f'unmatched }} at {end}')
    return args, plurals


# --------------------------------------------------------------- placeholders
_I18NEXT = re.compile(r'\{\{\s*-?\s*([\w.\-$]+)\s*(?:,[^}]*)?\}\}')
_PRINTF = re.compile(r'%(?:(\d+)\$)?[-+ 0#]*\d*(?:\.\d+)?(?:hh|h|ll|l|q|z|t|j|L)?([sdifuxXeEgGcpo@])')
_PYNAMED = re.compile(r'%\(([\w.]+)\)[-+ 0#]*\d*(?:\.\d+)?[sdifr]')
_RUBY = re.compile(r'%\{([\w.]+)\}')
_WORDS = re.compile(r'[^\W\d_]{2,}')
_TAG = re.compile(r'</?([A-Za-z][\w-]*|\d+)\s*/?>')


_ICU_COMPLEX = re.compile(r'\{\s*[\w.]+\s*,\s*(?:plural|select|selectordinal)\s*,')


def placeholders(value):
    """Return (named:set, printf_seq:tuple, icu_args:set|None, plurals, icu_error)."""
    icu_mode = bool(_ICU_COMPLEX.search(value))
    named = set() if icu_mode else {('{{}}', m.group(1)) for m in _I18NEXT.finditer(value)}
    named |= {('%()', m.group(1)) for m in _PYNAMED.finditer(value)}
    named |= {('%{}', m.group(1)) for m in _RUBY.finditer(value)}
    stripped = _PYNAMED.sub('', _RUBY.sub('', value.replace('%%', '')))
    seq = []
    for m in _PRINTF.finditer(stripped):
        t = m.group(2)
        t = 'd' if t in 'diu' else t
        seq.append(f'%{m.group(1)}${t}' if m.group(1) else f'%{t}')
    icu, plurals, err = None, [], None
    body = _RUBY.sub('', value) if icu_mode else _I18NEXT.sub('', _RUBY.sub('', value))
    if '{' in body or '}' in body:
        try:
            icu, plurals = parse_icu(body)
        except ICUError as e:
            err = str(e)
    return named, tuple(seq), icu, plurals, err


def _printf_equal(a, b):
    if all('$' in x for x in a + b):  # positional: order free
        return sorted(a) == sorted(b)
    return a == b


# ------------------------------------------------------------------- checking
SEVERITY = {'MISSING_KEY': 'error', 'EMPTY_VALUE': 'error', 'PLACEHOLDER_MISMATCH': 'error', 'ICU_SYNTAX': 'error',
            'ICU_NO_OTHER': 'error', 'PLURAL_MISSING': 'error', 'ZERO_NEVER_MATCHES': 'error', 'FUZZY': 'warning',
            'PLURAL_DEAD': 'warning', 'EXTRA_KEY': 'warning', 'UNTRANSLATED': 'warning', 'TAG_MISMATCH': 'warning',
            'JAVA_APOSTROPHE': 'warning', 'UNKNOWN_LOCALE': 'warning', 'PLURAL_MILLIONS': 'warning'}


def collapse_millions(findings):
    """One warning per file for categories that only apply from 1,000,000 (fr/es/it/pt `many`)."""
    out, groups = [], {}
    for f in findings:
        if f['code'] == 'PLURAL_MILLIONS':
            groups.setdefault((f['file'], f['locale'], f['detail']), []).append(f['key'])
        else:
            out.append(f)
    for (file, loc, cat), keys in groups.items():
        out.append({'code': 'PLURAL_MISSING', 'severity': 'warning', 'locale': loc, 'file': file, 'key': f'{len(keys)} plural message(s)',
                    'line': None, 'detail': f'no `{cat}` branch; {loc} selects it only from 1,000,000 ("1 000 000 de ..."), '
                    f'otherwise `other` is used. Add it if such counts occur. First: {", ".join(sorted(keys)[:3])}'})
    return out
_PSUFFIX = re.compile(r'^(.*?)(_ordinal)?_(zero|one|two|few|many|other)$')


def _needed(rule):
    """Categories a whole-number count can select: {cat: min_int}."""
    return {c: v[0] for c, v in rule.items() if v is not None}


def check_icu_plurals(plurals, rule, locale, finding, key):
    for p in plurals:
        sels = p.selectors
        if 'other' not in sels:
            finding('ICU_NO_OTHER', key, f'{p.kind} "{p.arg}" has no `other` branch (required by ICU)')
        if p.kind != 'plural' or rule is None:
            continue
        exact = {int(s[1:]) for s in sels if re.fullmatch(r'=\d+', s)}
        for s in sels:
            if s in CATEGORIES and s not in rule:
                if s == 'zero':
                    finding('ZERO_NEVER_MATCHES', key, f'`zero` never matches in {locale}; use `=0 {{...}}` for an empty-count message')
                else:
                    finding('PLURAL_DEAD', key, f'`{s}` is never selected in {locale} (CLDR categories: {", ".join(rule)})')
        for cat, (low, single) in sorted(((c, v) for c, v in rule.items() if v), key=lambda x: x[1][0]):
            if cat == 'other' or cat in sels or (single and low in exact):
                continue
            if low >= 1000000:
                finding('PLURAL_MILLIONS', key, cat)
                continue
            finding('PLURAL_MISSING', key, f'{p.kind} "{p.arg}" lacks `{cat}` (e.g. {low}) needed in {locale}')


def compare(src, tgt, src_loc, tgt_loc, fmt, tgt_path):
    findings = []

    def finding(code, key, detail, severity=None):
        e = tgt.get(key) or src.get(key)
        findings.append({'code': code, 'severity': severity or SEVERITY[code], 'locale': tgt_loc, 'file': tgt_path,
                         'key': key.replace('\x04', ' | '), 'line': e.line if e else None, 'detail': detail})

    rule = plural_rule(tgt_loc)
    if rule is None:
        finding('UNKNOWN_LOCALE', '', f'no CLDR plural data for "{tgt_loc}"; plural checks skipped')

    # plural groups (i18next _one/_other, Android quantity items)
    def groups(d):
        g = {}
        for k in d:
            m = _PSUFFIX.match(k)
            if m:
                g.setdefault((m.group(1), bool(m.group(2))), set()).add(m.group(3))
        return {b: c for b, c in g.items() if 'other' in c or len(c) > 1}

    sg, tg = groups(src), groups(tgt)
    plural_keys = {f'{b}{"_ordinal" if o else ""}_{c}' for (b, o), cs in list(sg.items()) + list(tg.items()) for c in cs}

    for (base, ordinal), scats in sg.items():
        if ordinal:
            continue  # ordinal plural rules differ; not checked
        tcats = tg.get((base, ordinal))
        label = f'{base}_*'
        if not tcats:
            finding('MISSING_KEY', base, f'plural group {label} missing entirely')
            continue
        if rule:
            for cat, low in sorted(_needed(rule).items(), key=lambda x: x[1]):
                if cat not in tcats:
                    if low >= 1000000:
                        finding('PLURAL_MILLIONS', f'{base}_{cat}', cat)
                        continue
                    finding('PLURAL_MISSING', f'{base}_{cat}', f'{label} needs `_{cat}` in {tgt_loc} (e.g. count={low})')
            for cat in tcats:
                if cat not in rule and not (cat == 'zero' and fmt in ('.json', '.arb')):
                    finding('PLURAL_DEAD', f'{base}_{cat}', f'`_{cat}` is never selected in {tgt_loc}')

    po = fmt == '.po'
    for key, se in src.items():
        if key in plural_keys and not po:
            continue
        sval = se.value if not (po and not se.value) else (se.msgid or '')
        te = tgt.get(key)
        if te is None:
            finding('MISSING_KEY', key, f'source: "{_short(sval)}"')
            continue
        if te.value.strip() == '':
            finding('MISSING_KEY' if po else 'EMPTY_VALUE', key, f'source: "{_short(sval)}"' + (' (msgstr empty)' if po else ''))
            continue
        if te.fuzzy:
            finding('FUZZY', key, 'gettext marks this translation fuzzy; it is not used at runtime')
    for key, te in tgt.items():
        if key not in src and key not in plural_keys:
            finding('EXTRA_KEY', key, 'not in the source locale (orphan, or the source key was renamed)')

    # per-value checks: placeholders, ICU, tags, untranslated
    same_lang = (src_loc or '').split('-')[0] == (tgt_loc or '').split('-')[0]
    for key, te in tgt.items():
        if not te.value.strip():
            continue
        m = _PSUFFIX.match(key)
        if key in src:
            se = src[key]
        elif m and key in plural_keys:  # compare a plural variant with the source's `other`
            se = src.get(f'{m.group(1)}{m.group(2) or ""}_other') or src.get(f'{m.group(1)}{m.group(2) or ""}_one')
        else:
            se = None
        tn, tp, ticu, tplur, terr = placeholders(te.value)
        if terr:
            finding('ICU_SYNTAX', key, terr)
            continue
        else:
            check_icu_plurals(tplur, rule, tgt_loc, finding, key)
        if fmt == '.properties' and ticu and re.search(r"(?<!')'(?![{}'])", te.value):
            finding('JAVA_APOSTROPHE', key, "lone ' before text in a {0}-style message; java.text.MessageFormat drops it. Write ''")
        if se is None:
            continue
        sval = se.value if se.value or not po else (se.msgid or '')
        sn, sp, sicu, _, serr = placeholders(sval)
        if serr:
            continue
        problems = []
        if sn != tn:
            miss = sorted(f'{{{{{x[1]}}}}}' if x[0] == '{{}}' else x[1] for x in sn - tn)
            extra = sorted(f'{{{{{x[1]}}}}}' if x[0] == '{{}}' else x[1] for x in tn - sn)
            problems.append(f'missing {", ".join(miss)}' if miss else '')
            problems.append(f'unknown {", ".join(extra)}' if extra else '')
        if not _printf_equal(sp, tp):
            problems.append(f'printf {list(sp)} vs {list(tp)}')
        if (sicu or set()) != (ticu or set()) and (sicu or ticu):
            miss = sorted((sicu or set()) - (ticu or set()))
            extra = sorted((ticu or set()) - (sicu or set()))
            if m and key in plural_keys and not extra:
                miss = []  # a plural variant may drop {count}, e.g. ru "one" written as a word
            if miss:
                problems.append('missing {' + '}, {'.join(miss) + '}')
            if extra:
                problems.append('unknown {' + '}, {'.join(extra) + '}')
        problems = [p for p in problems if p]
        if problems:
            finding('PLACEHOLDER_MISMATCH', key, '; '.join(problems) + f' (source: "{_short(sval)}")')
        stags = sorted(t.lower() for t in _TAG.findall(sval))
        ttags = sorted(t.lower() for t in _TAG.findall(te.value))
        if stags != ttags:
            finding('TAG_MISMATCH', key, f'markup {stags} vs {ttags}')
        if (not same_lang and te.value == sval and len(re.findall(r'[^\W\d_]', sval)) >= 4
                and len(_WORDS.findall(sval)) >= 2 and not re.match(r'^(https?://|[\w.+-]+@)', sval)):
            finding('UNTRANSLATED', key, f'identical to source: "{_short(sval)}"')
    return findings


def lint_source(src, src_loc, fmt, path):
    """ICU syntax and plural coverage of the source locale itself."""
    findings = []
    rule = plural_rule(src_loc)

    def finding(code, key, detail, severity=None):
        e = src.get(key)
        findings.append({'code': code, 'severity': severity or SEVERITY[code], 'locale': src_loc, 'file': path,
                         'key': key.replace('\x04', ' | '), 'line': e.line if e else None, 'detail': detail})

    for key, e in src.items():
        val = e.value or (e.msgid or '')
        _, _, _, plur, err = placeholders(val)
        if err:
            finding('ICU_SYNTAX', key, err)
        else:
            check_icu_plurals(plur, rule, src_loc, finding, key)
    return findings


def _po_nplurals(path):
    with open(path, encoding='utf-8', errors='replace') as f:
        m = re.search(r'nplurals\s*=\s*(\d+)', f.read(4000))
    return int(m.group(1)) if m else None


def check_po(path, loc, pot, source_locale):
    """gettext: msgid is the source text; msgstr is checked against it."""
    tgt = read_po(path)
    src = {k: Entry(e.msgid or '', line=e.line) for k, e in tgt.items()}
    if pot:
        for k, e in read_po(pot).items():
            src.setdefault(k, Entry(e.msgid or '', line=e.line))
    findings = compare(src, tgt, source_locale, loc, '.po', path)
    rule = plural_rule(loc)
    want = sum(1 for v in (rule or {}).values() if v and v[0] < 1000000) if rule else None
    have = _po_nplurals(path)
    if want and have and have != want:
        findings.append({'code': 'PLURAL_MISSING', 'severity': 'warning', 'locale': loc, 'file': path, 'key': 'Plural-Forms',
                         'line': None, 'detail': f'header nplurals={have}, but {loc} has {want} whole-number plural forms in CLDR'})
    if have:
        bases = {}
        for k in tgt:
            m = re.match(r'(.*)\[(\d+)\]$', k, re.S)
            if m:
                bases.setdefault(m.group(1), set()).add(int(m.group(2)))
        for b, idx in bases.items():
            if len(idx) < have or any(not tgt[f'{b}[{i}]'].value.strip() for i in idx):
                findings.append({'code': 'PLURAL_MISSING', 'severity': 'error', 'locale': loc, 'file': path,
                                 'key': b.replace('\x04', ' | '), 'line': tgt[f'{b}[{min(idx)}]'].line,
                                 'detail': f'{len(idx)} msgstr forms (some may be empty), header needs {have}'})
    return findings, len(tgt)


def _short(s, n=60):
    s = s.replace('\n', '\\n')
    return s if len(s) <= n else s[:n - 1] + '…'


# ------------------------------------------------------------------------- CLI
def discover(paths):
    files = []
    for p in paths:
        if os.path.isdir(p):
            for root, dirs, names in os.walk(p):
                dirs[:] = [d for d in dirs if d not in ('node_modules', '.git', 'build', 'dist', '.next')]
                for nm in names:
                    ext = os.path.splitext(nm)[1]
                    if ext in READERS and nm not in ('package.json', 'tsconfig.json', 'package-lock.json', 'AndroidManifest.xml'):
                        if ext == '.xml' and not os.path.basename(root).startswith('values'):
                            continue
                        files.append(os.path.join(root, nm))
        elif os.path.isfile(p):
            files.append(p)
        else:
            raise SystemExit(f'error: {p} not found')
    return sorted(set(files))


def run(paths, source_locale, source_file=None):
    files = discover(paths)
    if source_file and source_file not in files:
        files.append(source_file)
    if not files:
        raise ValueError('no translation files found (json, arb, properties, strings, strings.xml, po)')
    by_ns = {}
    for f in files:
        loc, ns = locale_of(f)
        ext = os.path.splitext(f)[1]
        if f == source_file:
            loc = source_locale
        if loc is None and ext == '.xml':
            loc = source_locale  # Android values/ holds the default (source) strings
        if loc is None and ext == '.po' and f.endswith('.pot'):
            loc = source_locale
        if loc is None:
            continue
        by_ns.setdefault((ns, ext), {})[f] = loc
    findings, compared, skipped = [], [], []
    po_files = [f for f in files if f.endswith('.po')]
    for f in po_files:
        loc = locale_of(f)[0]
        if loc is None:
            skipped.append(f)
            continue
        pots = [p for p in files if p.endswith('.pot') and locale_of(p)[1].replace('.pot', '') == locale_of(f)[1].replace('.po', '')]
        findings_f, n = check_po(f, loc, pots[0] if pots else None, source_locale)
        findings += findings_f
        compared.append({'file': f, 'locale': loc, 'source': pots[0] if pots else '(msgids)', 'keys': n, 'source_keys': n})
    for (ns, ext), members in sorted(by_ns.items()):
        if ext in ('.po', '.pot'):
            continue
        srcs = [f for f, l in members.items() if l == source_locale or f == source_file]
        if not srcs:
            srcs = [f for f, l in members.items() if l.split('-')[0] == source_locale.split('-')[0]]
        if not srcs:
            skipped.extend(members)
            continue
        sfile = srcs[0]
        try:
            src = READERS[ext](sfile)
        except (ValueError, ET.ParseError, UnicodeDecodeError) as e:
            raise ValueError(f'{sfile}: {e}')
        findings += lint_source(src, source_locale, ext, sfile)
        for f, loc in sorted(members.items()):
            if f == sfile:
                continue
            try:
                tgt = READERS[ext](f)
            except (ValueError, ET.ParseError, UnicodeDecodeError) as e:
                findings.append({'code': 'ICU_SYNTAX', 'severity': 'error', 'locale': loc, 'file': f, 'key': '',
                                 'line': None, 'detail': f'cannot parse file: {e}'})
                continue
            findings += compare(src, tgt, source_locale, loc, ext, f)
            compared.append({'file': f, 'locale': loc, 'source': sfile, 'keys': len(tgt), 'source_keys': len(src)})
    findings = collapse_millions(findings)
    return {'source_locale': source_locale, 'compared': compared, 'unmatched_files': skipped, 'findings': findings}


SAMPLE = {
    'locales/en/common.json': {'cart': {'title': 'Your cart', 'items_one': '{{count}} item', 'items_other': '{{count}} items',
                                        'checkout': 'Check out', 'welcome': 'Welcome back, {{name}}!'},
                               'inbox': '{n, plural, zero {No messages} one {# message} other {# messages}}'},
    'locales/de/common.json': {'cart': {'title': 'Dein Warenkorb', 'items_one': '{{count}} Artikel', 'items_other': '{{count}} Artikel',
                                        'welcome': 'Willkommen zurück, {{vorname}}!'},
                               'inbox': '{n, plural, one {# Nachricht} other {# Nachrichten}}'},
    'locales/ru/common.json': {'cart': {'title': 'Ваша корзина', 'items_one': '{{count}} товар', 'items_other': '{{count}} товара',
                                        'checkout': 'Check out', 'welcome': 'С возвращением, {{name}}!'},
                               'inbox': '{n, plural, one {# сообщение} other {# сообщений}}'},
}


def main(argv=None):
    ap = argparse.ArgumentParser(description='Check translation files against the source locale: missing keys, '
                                 'placeholders, ICU syntax and CLDR plural categories.')
    ap.add_argument('paths', nargs='*', help='locale files or directories (default: ./locales if present)')
    ap.add_argument('--source-locale', default='en', help='source language tag (default: en)')
    ap.add_argument('--source-file', help='explicit source file when the locale is not in its path')
    ap.add_argument('--output', choices=('text', 'json'), default='text')
    ap.add_argument('--sample', action='store_true', help='run on a built-in example with planted defects')
    ap.add_argument('--max', type=int, default=200, help='max findings printed in text mode')
    a = ap.parse_args(argv)
    tmp = None
    if a.sample:
        tmp = tempfile.mkdtemp(prefix='locale_sync_')
        for rel, data in SAMPLE.items():
            p = os.path.join(tmp, rel)
            os.makedirs(os.path.dirname(p), exist_ok=True)
            with open(p, 'w', encoding='utf-8') as f:
                json.dump(data, f, ensure_ascii=False, indent=2)
        a.paths = [os.path.join(tmp, 'locales')]
    if not a.paths:
        guess = [d for d in ('locales', 'public/locales', 'src/locales', 'src/i18n', 'i18n', 'translations', 'lang', 'l10n') if os.path.isdir(d)]
        if not guess:
            print('error: no paths given and no locales/ directory found', file=sys.stderr)
            return 3
        a.paths = guess[:1]
    try:
        res = run(a.paths, a.source_locale, a.source_file)
    except (ValueError, OSError) as e:
        print(f'error: {e}', file=sys.stderr)
        return 3
    errs = [f for f in res['findings'] if f['severity'] == 'error']
    warns = [f for f in res['findings'] if f['severity'] == 'warning']
    verdict = 'BLOCKED' if errs else ('WARN' if warns else 'PASS')
    res['verdict'] = verdict
    res['errors'], res['warnings'] = len(errs), len(warns)
    if not res['compared'] and not res['findings']:
        print(f'error: no target locale matched source locale "{a.source_locale}" (use --source-locale / --source-file)', file=sys.stderr)
        return 3
    if a.output == 'json':
        if tmp:
            for f in res['findings']:
                f['file'] = os.path.relpath(f['file'], tmp)
            for c in res['compared']:
                c['file'], c['source'] = os.path.relpath(c['file'], tmp), os.path.relpath(c['source'], tmp)
        print(json.dumps(res, ensure_ascii=False, indent=2))
    else:
        locs = sorted({c['locale'] for c in res['compared']})
        print(f'{verdict}: {len(errs)} errors, {len(warns)} warnings across {len(locs)} target locale(s) '
              f'[{", ".join(locs)}] vs source "{a.source_locale}"')
        order = {'error': 0, 'warning': 1}
        shown = sorted(res['findings'], key=lambda f: (order[f['severity']], f['file'], f['key']))[:a.max]
        for f in shown:
            where = os.path.relpath(f['file'], tmp) if tmp else f['file']
            line = f':{f["line"]}' if f['line'] else ''
            print(f"  {f['severity'][:4].upper()} {f['code']:<20} {where}{line}  {f['key']}  - {f['detail']}")
        if len(res['findings']) > a.max:
            print(f'  ... {len(res["findings"]) - a.max} more (use --output json)')
        if res['unmatched_files']:
            print(f'  note: {len(res["unmatched_files"])} file(s) had no source-locale counterpart: '
                  + ', '.join(res['unmatched_files'][:5]))
    return 4 if errs else (2 if warns else 0)


if __name__ == '__main__':
    if hasattr(signal, 'SIGPIPE'):
        signal.signal(signal.SIGPIPE, signal.SIG_DFL)
    sys.exit(main())
```

## scripts/pseudo_localize.py (inlined — save as pseudo_localize.py to run)

```python
#!/usr/bin/env python3
"""pseudo_localize.py - generate a pseudo-locale from the source strings.

Load the output as an extra locale (en-XA by convention, ar-XB for --bidi) and
click through the UI before any translator is paid:

  * every translatable character is accented   -> text that stays plain ASCII
    on screen was never routed through the translation layer
  * strings are padded by the length-based expansion rates that translation
    typically needs (short labels grow most)    -> clipping, overflow, fixed widths
  * each string is wrapped in [[ ]]            -> a cut-off bracket shows truncation;
    two bracket pairs in one label show runtime concatenation
  * --bidi wraps text in RIGHT-TO-LEFT OVERRIDE -> mirrored layout and bidi bugs

Placeholders ({{name}}, {name}, %s, %1$s, %(name)s, %{name}), HTML/JSX tags and
ICU plural/select syntax are left untouched; only literal text inside them is
transformed. Reads and writes JSON or ARB (nested or flat) and Java .properties.

Exit codes: 0 written · 3 bad input. Stdlib only.
"""
import argparse
import json
import os
import re
import signal
import sys

ACCENTS = dict(zip('abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ',
                   'ȧƀƈḓḗƒɠħīĵķŀḿƞǿƥɋřşŧŭṽẇẋẏẑȦƁƇḒḖƑƓĦĪĴĶĿḾȠǾƤɊŘŞŦŬṼẆẊẎẐ'))
PROTECT = re.compile(r'\{\{[^{}]*\}\}|%(?:\d+\$)?[-+ 0#]*\d*(?:\.\d+)?[sdifuxXeEgGc@]|%\([\w.]+\)[sdif]|%\{[\w.]+\}'
                     r'|</?[A-Za-z0-9][^<>]*>|&[#\w]+;|\$t\([^)]*\)|@:[\w.]+|\\[nt]|https?://\S+')
PAD = '~·'
RLO, PDF = '‮', '‬'


def expansion(n):
    """Extra characters for a source string of n characters (length-based rates, short strings grow most)."""
    if n <= 10:
        rate = 1.0
    elif n <= 20:
        rate = 0.8
    elif n <= 30:
        rate = 0.6
    elif n <= 50:
        rate = 0.4
    elif n <= 70:
        rate = 0.35
    else:
        rate = 0.3
    return int(round(n * rate))


def _text(seg, bidi):
    parts, last = [], 0
    for m in PROTECT.finditer(seg):
        parts.append(_accent(seg[last:m.start()], bidi))
        parts.append(m.group(0))
        last = m.end()
    parts.append(_accent(seg[last:], bidi))
    return ''.join(parts)


def _accent(s, bidi):
    if not s:
        return s
    out = ''.join(ACCENTS.get(c, c) for c in s)
    return f'{RLO}{out}{PDF}' if bidi and out.strip() else out


def transform(msg, bidi=False):
    """Accent literal text, keep ICU structure and placeholders. Returns (text, literal_length)."""
    out, i, n = [], 0, len(msg)
    lit = [0]

    def text_until(i, in_branch):
        start = i
        buf = []
        while i < n:
            c = msg[i]
            if c == "'" and i + 1 < n and msg[i + 1] in "{}'#|":  # ICU quoting: copy verbatim
                j = msg.find("'", i + 1) if msg[i + 1] != "'" else i + 1
                j = n - 1 if j < 0 else j
                buf.append(msg[i:j + 1])
                i = j + 1
                continue
            if c == '{' and not msg.startswith('{{', i):
                break
            if c == '{' and msg.startswith('{{', i):
                j = msg.find('}}', i)
                j = n - 2 if j < 0 else j
                buf.append(msg[i:j + 2])
                i = j + 2
                continue
            if c == '}' and in_branch:
                break
            if c == '#' and in_branch:
                buf.append('\x00')
                i += 1
                continue
            buf.append(c)
            i += 1
        raw = ''.join(buf)
        lit[0] += len(PROTECT.sub('', raw.replace('\x00', '')))
        segs = raw.split('\x00')
        return '#'.join(_text(s, bidi) for s in segs), i

    def message(i, in_branch):
        res = []
        while i < n:
            t, i = text_until(i, in_branch)
            res.append(t)
            if i >= n or msg[i] == '}':
                break
            frag, i = argument(i)
            res.append(frag)
        return ''.join(res), i

    def argument(i):
        m = re.compile(r'\{\s*[^\s,{}]+\s*').match(msg, i)
        if not m:
            return msg[i], i + 1
        j = m.end()
        if j < n and msg[j] == '}':
            return msg[i:j + 1], j + 1
        mt = re.compile(r',\s*(plural|selectordinal|select)\s*,\s*(?:offset:\s*\d+\s*)?').match(msg, j)
        if not mt:  # number/date/time: copy to matching brace
            depth, k = 0, i
            while k < n:
                if msg[k] == '{':
                    depth += 1
                elif msg[k] == '}':
                    depth -= 1
                    if depth == 0:
                        return msg[i:k + 1], k + 1
                k += 1
            return msg[i:], n
        res = [msg[i:mt.end()]]
        k = mt.end()
        while k < n and msg[k] != '}':
            ms = re.compile(r'([^\s{}]+)(\s*)\{').match(msg, k)
            if not ms:
                res.append(msg[k])
                k += 1
                continue
            res.append(ms.group(0))
            body, k = message(ms.end(), True)
            res.append(body)
            if k < n:
                res.append('}')
                k += 1
            sp = re.compile(r'\s*').match(msg, k)
            res.append(sp.group(0))
            k = sp.end()
        res.append('}')
        return ''.join(res), k + 1

    body, _ = message(0, False)
    out.append(body)
    return ''.join(out), lit[0]


def pseudo(value, bidi=False, expand=True, brackets=True):
    if not isinstance(value, str) or not value.strip():
        return value
    body, n = transform(value, bidi)
    if expand and n:
        extra = expansion(n)
        body = body + ' ' + (PAD * extra)[:extra] if extra else body
    return f'[[{body}]]' if brackets else body


def walk(obj, fn, arb=False):
    if isinstance(obj, dict):
        return {k: (v if arb and k.startswith('@') else walk(v, fn, arb)) for k, v in obj.items()}
    if isinstance(obj, list):
        return [walk(v, fn, arb) for v in obj]
    if isinstance(obj, str):
        return fn(obj)
    return obj


def run_properties(text, fn):
    out = []
    for line in text.splitlines():
        m = re.match(r'(\s*(?:\\.|[^=:\s#!])+\s*[=:]\s*)(.*)$', line)
        if m and not line.lstrip().startswith(('#', '!')):
            val = fn(m.group(2))
            val = ''.join(c if ord(c) < 128 else f'\\u{ord(c):04x}' for c in val)
            out.append(m.group(1) + val)
        else:
            out.append(line)
    return '\n'.join(out) + '\n'


SAMPLE = {'cart': {'title': 'Your cart', 'items_one': '{{count}} item', 'items_other': '{{count}} items',
                   'welcome': 'Welcome back, <b>{{name}}</b>!'},
          'inbox': '{n, plural, =0 {No messages} one {# message} other {# messages}}',
          'save': 'Save'}


def main(argv=None):
    ap = argparse.ArgumentParser(description='Generate a pseudo-locale (accented, expanded, bracketed) from source strings.')
    ap.add_argument('source', nargs='?', help='source locale file (.json, .arb, .properties)')
    ap.add_argument('-o', '--out', help='output file (default: stdout)')
    ap.add_argument('--bidi', action='store_true', help='wrap text in RIGHT-TO-LEFT OVERRIDE (ar-XB style)')
    ap.add_argument('--no-expand', action='store_true', help='do not pad strings')
    ap.add_argument('--no-brackets', action='store_true', help='do not wrap strings in [[ ]]')
    ap.add_argument('--output', choices=('text', 'json'), default='text', help='json prints a summary object')
    ap.add_argument('--sample', action='store_true', help='pseudo-localize a built-in example')
    a = ap.parse_args(argv)

    def fn(v):
        return pseudo(v, a.bidi, not a.no_expand, not a.no_brackets)

    if a.sample:
        result = walk(SAMPLE, fn)
        if a.output == 'json':
            print(json.dumps({'source': 'sample', 'strings': 6, 'result': result}, ensure_ascii=False, indent=2))
        else:
            print(json.dumps(result, ensure_ascii=False, indent=2))
        return 0
    if not a.source or not os.path.isfile(a.source):
        print('error: give a source locale file (or --sample)', file=sys.stderr)
        return 3
    ext = os.path.splitext(a.source)[1].lower()
    try:
        if ext in ('.json', '.arb'):
            data = json.load(open(a.source, encoding='utf-8-sig'))
            result = walk(data, fn, arb=ext == '.arb')
            if ext == '.arb' and isinstance(result, dict) and '@@locale' in result:
                result['@@locale'] = 'ar_XB' if a.bidi else 'en_XA'
            text = json.dumps(result, ensure_ascii=False, indent=2) + '\n'
        elif ext == '.properties':
            text = run_properties(open(a.source, encoding='utf-8').read(), fn)
        else:
            print(f'error: unsupported format {ext} (json, arb, properties)', file=sys.stderr)
            return 3
    except ValueError as e:
        print(f'error: {a.source}: {e}', file=sys.stderr)
        return 3
    if a.out:
        os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True)
        open(a.out, 'w', encoding='utf-8').write(text)
        if a.output == 'json':
            print(json.dumps({'source': a.source, 'out': a.out, 'bytes': len(text.encode())}))
        else:
            print(f'wrote {a.out} ({"ar-XB bidi" if a.bidi else "en-XA"} pseudo-locale)')
    else:
        sys.stdout.write(text)
    return 0


if __name__ == '__main__':
    if hasattr(signal, 'SIGPIPE'):
        signal.signal(signal.SIGPIPE, signal.SIG_DFL)
    sys.exit(main())
```
