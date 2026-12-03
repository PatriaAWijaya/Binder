---
name: "browser-automation"
description: "Automate a browser: scrape websites, fill forms, pull structured data from web pages. Use whenever the user wants to grab data from a site, fill a web form or extract a table. Browser testing: playwright-pro."
---

## Note on inlined files (BINDER)

This skill ships as a single file. Every file the text below names is inlined further down as a section with the same name — read that section when the text says to read the file. Nothing was removed; only the file references were rewritten to point at the sections. To run a command that names an inlined file, save that section to the same relative path first.

Inlined files:
- `references/anti_detection_patterns.md`
- `references/data_extraction_recipes.md`
- `references/playwright_browser_api.md`
- `scripts/anti_detection_checker.py`
- `scripts/form_automation_builder.py`
- `scripts/scraping_toolkit.py`

Some scripts import sibling modules from this skill (playwright) — save the scripts together in one folder before running them.

## Note on excluded files (BINDER)

The following files from the upstream skill were NOT bundled, for the reasons given. References to them in the text below were rewritten to point here.

- `hooks/hooks.json` — EXCLUDED: plugin/group hook harness (router manifest + shared router); BINDER has no Claude Code hook harness.
- `hooks/skill_router.py` — EXCLUDED: plugin/group hook harness (router manifest + shared router); BINDER has no Claude Code hook harness.
- `hooks/skill_routes.json` — EXCLUDED: plugin/group hook harness (router manifest + shared router); BINDER has no Claude Code hook harness.

References to other skills (paths starting with `../` or naming another skill) are left as written; they resolve to that skill's own staged file in the catalog.


# Browser Automation - POWERFUL

## Overview

The Browser Automation skill provides comprehensive tools and knowledge for building production-grade web automation workflows using Playwright. This skill covers data extraction, form filling, screenshot capture, session management, and anti-detection patterns for reliable browser automation at scale.

**When to use this skill:**
- Scraping structured data from websites (tables, listings, search results)
- Automating multi-step browser workflows (login, fill forms, download files)
- Capturing screenshots or PDFs of web pages
- Extracting data from SPAs and JavaScript-heavy sites
- Building repeatable browser-based data pipelines

**When NOT to use this skill:**
- Writing browser tests or E2E test suites — use **playwright-pro** instead
- Testing API endpoints — use **api-test-suite-builder** instead
- Load testing or performance benchmarking — use **performance-profiler** instead

**Why Playwright over Selenium or Puppeteer:**
- **Auto-wait built in** — no explicit `sleep()` or `waitForElement()` needed for most actions
- **Multi-browser from one API** — Chromium, Firefox, WebKit with zero config changes
- **Network interception** — block ads, mock responses, capture API calls natively
- **Browser contexts** — isolated sessions without spinning up new browser instances
- **Codegen** — `playwright codegen` records your actions and generates scripts
- **Async-first** — Python async/await for high-throughput scraping

## Core Competencies

### 1. Web Scraping Patterns

**Selector priority (most to least reliable):**
1. `data-testid`, `data-id`, or custom data attributes — stable across redesigns
2. `#id` selectors — unique but may change between deploys
3. Semantic selectors: `article`, `nav`, `main`, `section` — resilient to CSS changes
4. Class-based: `.product-card`, `.price` — brittle if classes are generated (e.g., CSS modules)
5. Positional: `nth-child()`, `nth-of-type()` — last resort, breaks on layout changes

Use XPath only when CSS cannot express the relationship (e.g., ancestor traversal, text-based selection).

**Pagination strategies:** next-button, URL-based (`?page=N`), infinite scroll, load-more button. See the `references/data_extraction_recipes.md` section below for complete pagination handlers and scroll patterns.

### 2. Form Filling & Multi-Step Workflows

Break multi-step forms into discrete functions per step. Each function fills fields, clicks "Next"/"Continue", and waits for the next step to load (URL change or DOM element).

Key patterns: login flows, multi-page forms, file uploads (including drag-and-drop zones), native and custom dropdown handling. See the `references/playwright_browser_api.md` section below for complete API reference on `fill()`, `select_option()`, `set_input_files()`, and `expect_file_chooser()`.

### 3. Screenshot & PDF Capture

- **Full page:** `await page.screenshot(path="full.png", full_page=True)`
- **Element:** `await page.locator("div.chart").screenshot(path="chart.png")`
- **PDF (Chromium only):** `await page.pdf(path="out.pdf", format="A4", print_background=True)`
- **Visual regression:** Take screenshots at known states, store baselines in version control with naming: `{page}_{viewport}_{state}.png`

See the `references/playwright_browser_api.md` section below for full screenshot/PDF options.

### 4. Structured Data Extraction

Core extraction patterns:
- **Tables to JSON** — Extract `<thead>` headers and `<tbody>` rows into dictionaries
- **Listings to arrays** — Map repeating card elements using a field-selector map (supports `::attr()` for attributes)
- **Nested/threaded data** — Recursive extraction for comments with replies, category trees

See the `references/data_extraction_recipes.md` section below for complete extraction functions, price parsing, data cleaning utilities, and output format helpers (JSON, CSV, JSONL).

### 5. Cookie & Session Management

- **Save/restore cookies:** `context.cookies()` and `context.add_cookies()`
- **Full storage state** (cookies + localStorage): `context.storage_state(path="state.json")` to save, `browser.new_context(storage_state="state.json")` to restore

**Best practice:** Save state after login, reuse across scraping sessions. Check session validity before starting a long job — make a lightweight request to a protected page and verify you are not redirected to login. See the `references/playwright_browser_api.md` section below for cookie and storage state API details.

### 6. Anti-Detection Patterns

Modern websites detect automation through multiple vectors. Apply these in priority order:

1. **WebDriver flag removal** — Remove `navigator.webdriver = true` via init script (critical)
2. **Custom user agent** — Rotate through real browser UAs; never use the default headless UA
3. **Realistic viewport** — Set 1920x1080 or similar real-world dimensions (default 800x600 is a red flag)
4. **Request throttling** — Add `random.uniform()` delays between actions
5. **Proxy support** — Per-browser or per-context proxy configuration

See the `references/anti_detection_patterns.md` section below for the complete stealth stack: navigator property hardening, WebGL/canvas fingerprint evasion, behavioral simulation (mouse movement, typing speed, scroll patterns), proxy rotation strategies, and detection self-test URLs.

### 7. Dynamic Content Handling

- **SPA rendering:** Wait for content selectors (`wait_for_selector`), not the page load event
- **AJAX/Fetch waiting:** Use `page.expect_response("**/api/data*")` to intercept and wait for specific API calls
- **Shadow DOM:** Playwright pierces open Shadow DOM with `>>` operator: `page.locator("custom-element >> .inner-class")`
- **Lazy-loaded images:** Scroll elements into view with `scroll_into_view_if_needed()` to trigger loading

See the `references/playwright_browser_api.md` section below for wait strategies, network interception, and Shadow DOM details.

### 8. Error Handling & Retry Logic

- **Retry with backoff:** Wrap page interactions in retry logic with exponential backoff (e.g., 1s, 2s, 4s)
- **Fallback selectors:** On `TimeoutError`, try alternative selectors before failing
- **Error-state screenshots:** Capture `page.screenshot(path="error-state.png")` on unexpected failures for debugging
- **Rate limit detection:** Check for HTTP 429 responses and respect `Retry-After` headers

See the `references/anti_detection_patterns.md` section below for the complete exponential backoff implementation and rate limiter class.

## Workflows

### Workflow 1: Single-Page Data Extraction

**Scenario:** Extract product data from a single page with JavaScript-rendered content.

**Steps:**
1. Launch browser in headed mode during development (`headless=False`), switch to headless for production
2. Navigate to URL and wait for content selector
3. Extract data using `query_selector_all` with field mapping
4. Validate extracted data (check for nulls, expected types)
5. Output as JSON

```python
async def extract_single_page(url, selectors):
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        context = await browser.new_context(
            viewport={"width": 1920, "height": 1080},
            user_agent="Mozilla/5.0 ..."
        )
        page = await context.new_page()
        await page.goto(url, wait_until="networkidle")
        data = await extract_listings(page, selectors["container"], selectors["fields"])
        await browser.close()
    return data
```

### Workflow 2: Multi-Page Scraping with Pagination

**Scenario:** Scrape search results across 50+ pages.

**Steps:**
1. Launch browser with anti-detection settings
2. Navigate to first page
3. Extract data from current page
4. Check if "Next" button exists and is enabled
5. Click next, wait for new content to load (not just navigation)
6. Repeat until no next page or max pages reached
7. Deduplicate results by unique key
8. Write output incrementally (don't hold everything in memory)

```python
async def scrape_paginated(base_url, selectors, max_pages=100):
    all_data = []
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        page = await (await browser.new_context()).new_page()
        await page.goto(base_url)

        for page_num in range(max_pages):
            items = await extract_listings(page, selectors["container"], selectors["fields"])
            all_data.extend(items)

            next_btn = page.locator(selectors["next_button"])
            if await next_btn.count() == 0 or await next_btn.is_disabled():
                break

            await next_btn.click()
            await page.wait_for_selector(selectors["container"])
            await human_delay(800, 2000)

        await browser.close()
    return all_data
```

### Workflow 3: Authenticated Workflow Automation

**Scenario:** Log into a portal, navigate a multi-step form, download a report.

**Steps:**
1. Check for existing session state file
2. If no session, perform login and save state
3. Navigate to target page using saved session
4. Fill multi-step form with provided data
5. Wait for download to trigger
6. Save downloaded file to target directory

```python
async def authenticated_workflow(credentials, form_data, download_dir):
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        state_file = "session_state.json"

        # Restore or create session
        if os.path.exists(state_file):
            context = await browser.new_context(storage_state=state_file)
        else:
            context = await browser.new_context()
            page = await context.new_page()
            await login(page, credentials["url"], credentials["user"], credentials["pass"])
            await context.storage_state(path=state_file)

        page = await context.new_page()
        await page.goto(form_data["target_url"])

        # Fill form steps
        for step_fn in [fill_step_1, fill_step_2]:
            await step_fn(page, form_data)

        # Handle download
        async with page.expect_download() as dl_info:
            await page.click("button:has-text('Download Report')")
        download = await dl_info.value
        await download.save_as(os.path.join(download_dir, download.suggested_filename))

        await browser.close()
```

## Tools Reference

| Script | Purpose | Key Flags | Output |
|--------|---------|-----------|--------|
| the `scripts/scraping_toolkit.py` section below | Generate Playwright scraping script skeleton | `--url`, `--selectors`, `--paginate`, `--output` | Python script or JSON config |
| the `scripts/form_automation_builder.py` section below | Generate form-fill automation script from field spec | `--fields`, `--url`, `--output` | Python automation script |
| the `scripts/anti_detection_checker.py` section below | Audit a Playwright script for detection vectors | `--file`, `--verbose` | Risk report with score |

All scripts are stdlib-only. Run `python3 <script> --help` for full usage.

## Anti-Patterns

### Hardcoded Waits
**Bad:** `await page.wait_for_timeout(5000)` before every action.
**Good:** Use `wait_for_selector`, `wait_for_url`, `expect_response`, or `wait_for_load_state`. Hardcoded waits are flaky and slow.

### No Error Recovery
**Bad:** Linear script that crashes on first failure.
**Good:** Wrap each page interaction in try/except. Take error-state screenshots. Implement retry with exponential backoff.

### Ignoring robots.txt
**Bad:** Scraping without checking robots.txt directives.
**Good:** Fetch and parse robots.txt before scraping. Respect `Crawl-delay`. Skip disallowed paths. Add your bot name to User-Agent if running at scale.

### Storing Credentials in Scripts
**Bad:** Hardcoding usernames and passwords in Python files.
**Good:** Use environment variables, `.env` files (gitignored), or a secrets manager. Pass credentials via CLI arguments.

### No Rate Limiting
**Bad:** Hammering a site with 100 requests/second.
**Good:** Add random delays between requests (1-3s for polite scraping). Monitor for 429 responses. Implement exponential backoff.

### Selector Fragility
**Bad:** Relying on auto-generated class names (`.css-1a2b3c`) or deep nesting (`div > div > div > span:nth-child(3)`).
**Good:** Use data attributes, semantic HTML, or text-based locators. Test selectors in browser DevTools first.

### Not Cleaning Up Browser Instances
**Bad:** Launching browsers without closing them, leading to resource leaks.
**Good:** Always use `try/finally` or async context managers to ensure `browser.close()` is called.

### Running Headed in Production
**Bad:** Using `headless=False` in production/CI.
**Good:** Develop with headed mode for debugging, deploy with `headless=True`. Use environment variable to toggle: `headless = os.environ.get("HEADLESS", "true") == "true"`.

## Cross-References

- **playwright-pro** — Browser testing skill. Use for E2E tests, test assertions, test fixtures. Browser Automation is for data extraction and workflow automation, not testing.
- **api-test-suite-builder** — When the website has a public API, hit the API directly instead of scraping the rendered page. Faster, more reliable, less detectable.
- **performance-profiler** — If your automation scripts are slow, profile the bottlenecks before adding concurrency.
- **secrets-vault-manager** — For securely managing credentials used in authenticated automation workflows.

## references/anti_detection_patterns.md (inlined)

# Anti-Detection Patterns for Browser Automation

This reference covers techniques to make Playwright automation less detectable by anti-bot services. These are defense-in-depth measures — no single technique is sufficient, but combining them significantly reduces detection risk.

## Detection Vectors

Anti-bot systems detect automation through multiple signals. Understanding what they check helps you counter effectively.

### Tier 1: Trivial Detection (Every Site Checks These)
1. **navigator.webdriver** — Set to `true` by all automation frameworks
2. **User-Agent string** — Default headless UA contains "HeadlessChrome"
3. **WebGL renderer** — Headless Chrome reports "SwiftShader" or "Google SwiftShader"

### Tier 2: Common Detection (Most Anti-Bot Services)
4. **Viewport/screen dimensions** — Unusual sizes flag automation
5. **Plugins array** — Empty in headless mode, populated in real browsers
6. **Languages** — Missing or mismatched locale
7. **Request timing** — Machine-speed interactions
8. **Mouse movement** — No mouse events between clicks

### Tier 3: Advanced Detection (Cloudflare, DataDome, PerimeterX)
9. **Canvas fingerprint** — Headless renders differently
10. **WebGL fingerprint** — GPU-specific rendering variations
11. **Audio fingerprint** — AudioContext processing differences
12. **Font enumeration** — Different available fonts in headless
13. **Behavioral analysis** — Scroll patterns, click patterns, reading time

## Stealth Techniques

### 1. WebDriver Flag Removal

The most critical fix. Every anti-bot check starts here.

```python
await page.add_init_script("""
    // Remove webdriver flag
    Object.defineProperty(navigator, 'webdriver', {
        get: () => undefined,
    });

    // Remove Playwright-specific properties
    delete window.__playwright;
    delete window.__pw_manual;
""")
```

### 2. User Agent Configuration

Match the user agent to the browser you are launching. A Chrome UA with Firefox-specific headers is a red flag.

```python
# Chrome 120 on Windows 10 (most common configuration globally)
CHROME_WIN = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"

# Chrome 120 on macOS
CHROME_MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"

# Chrome 120 on Linux
CHROME_LINUX = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"

# Firefox 121 on Windows
FIREFOX_WIN = "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:121.0) Gecko/20100101 Firefox/121.0"
```

**Rules:**
- Update UAs every 2-3 months as browser versions increment
- Match UA platform to `navigator.platform` override
- If using Chromium, use Chrome UAs. If Firefox, use Firefox UAs.
- Never use obviously fake or ancient UAs

### 3. Viewport and Screen Properties

Common real-world screen resolutions (from analytics data):

| Resolution | Market Share | Use For |
|-----------|-------------|---------|
| 1920x1080 | ~23% | Default choice |
| 1366x768 | ~14% | Laptop simulation |
| 1536x864 | ~9% | Scaled laptop |
| 1440x900 | ~7% | MacBook |
| 2560x1440 | ~5% | High-end desktop |

```python
import random

VIEWPORTS = [
    {"width": 1920, "height": 1080},
    {"width": 1366, "height": 768},
    {"width": 1536, "height": 864},
    {"width": 1440, "height": 900},
]

viewport = random.choice(VIEWPORTS)
context = await browser.new_context(
    viewport=viewport,
    screen=viewport,  # screen should match viewport
)
```

### 4. Navigator Properties Hardening

```python
STEALTH_INIT = """
    // Plugins (headless Chrome has 0 plugins, real Chrome has 3-5)
    Object.defineProperty(navigator, 'plugins', {
        get: () => {
            const plugins = [
                { name: 'Chrome PDF Plugin', filename: 'internal-pdf-viewer' },
                { name: 'Chrome PDF Viewer', filename: 'mhjfbmdgcfjbbpaeojofohoefgiehjai' },
                { name: 'Native Client', filename: 'internal-nacl-plugin' },
            ];
            plugins.length = 3;
            return plugins;
        },
    });

    // Languages
    Object.defineProperty(navigator, 'languages', {
        get: () => ['en-US', 'en'],
    });

    // Platform (match to user agent)
    Object.defineProperty(navigator, 'platform', {
        get: () => 'Win32',  // or 'MacIntel' for macOS UA
    });

    // Hardware concurrency (real browsers report CPU cores)
    Object.defineProperty(navigator, 'hardwareConcurrency', {
        get: () => 8,
    });

    // Device memory (Chrome-specific)
    Object.defineProperty(navigator, 'deviceMemory', {
        get: () => 8,
    });

    // Connection info
    Object.defineProperty(navigator, 'connection', {
        get: () => ({
            effectiveType: '4g',
            rtt: 50,
            downlink: 10,
            saveData: false,
        }),
    });
"""

await context.add_init_script(STEALTH_INIT)
```

### 5. WebGL Fingerprint Evasion

Headless Chrome uses SwiftShader for WebGL, which anti-bot services detect.

```python
# Option A: Launch with a real GPU (headed mode on a machine with GPU)
browser = await p.chromium.launch(headless=False)

# Option B: Override WebGL renderer info
await page.add_init_script("""
    const getParameter = WebGLRenderingContext.prototype.getParameter;
    WebGLRenderingContext.prototype.getParameter = function(parameter) {
        if (parameter === 37445) {
            return 'Intel Inc.';  // UNMASKED_VENDOR_WEBGL
        }
        if (parameter === 37446) {
            return 'Intel(R) Iris(TM) Plus Graphics 640';  // UNMASKED_RENDERER_WEBGL
        }
        return getParameter.call(this, parameter);
    };
""")
```

### 6. Canvas Fingerprint Noise

Anti-bot services render text/shapes to a canvas and hash the output. Headless Chrome produces a different hash.

```python
await page.add_init_script("""
    const originalToDataURL = HTMLCanvasElement.prototype.toDataURL;
    HTMLCanvasElement.prototype.toDataURL = function(type) {
        if (type === 'image/png' || type === undefined) {
            // Add minimal noise to the canvas to change fingerprint
            const ctx = this.getContext('2d');
            if (ctx) {
                const imageData = ctx.getImageData(0, 0, this.width, this.height);
                for (let i = 0; i < imageData.data.length; i += 4) {
                    // Shift one channel by +/- 1 (imperceptible)
                    imageData.data[i] = imageData.data[i] ^ 1;
                }
                ctx.putImageData(imageData, 0, 0);
            }
        }
        return originalToDataURL.apply(this, arguments);
    };
""")
```

## Request Throttling Patterns

### Human-Like Delays

Real users do not click at machine speed. Add realistic delays between actions.

```python
import random
import asyncio

async def human_delay(action_type="browse"):
    """Add realistic delay based on action type."""
    delays = {
        "browse": (1.0, 3.0),      # Browsing between pages
        "read": (2.0, 8.0),        # Reading content
        "fill": (0.3, 0.8),        # Between form fields
        "click": (0.1, 0.5),       # Before clicking
        "scroll": (0.5, 1.5),      # Between scroll actions
    }
    min_s, max_s = delays.get(action_type, (0.5, 2.0))
    await asyncio.sleep(random.uniform(min_s, max_s))
```

### Request Rate Limiting

```python
import time

class RateLimiter:
    """Enforce minimum delay between requests."""

    def __init__(self, min_interval_seconds=1.0):
        self.min_interval = min_interval_seconds
        self.last_request_time = 0

    async def wait(self):
        elapsed = time.time() - self.last_request_time
        if elapsed < self.min_interval:
            await asyncio.sleep(self.min_interval - elapsed)
        self.last_request_time = time.time()

# Usage
limiter = RateLimiter(min_interval_seconds=2.0)
for url in urls:
    await limiter.wait()
    await page.goto(url)
```

### Exponential Backoff on Errors

```python
async def with_backoff(coro_factory, max_retries=5, base_delay=1.0):
    for attempt in range(max_retries):
        try:
            return await coro_factory()
        except Exception as e:
            if attempt == max_retries - 1:
                raise
            delay = base_delay * (2 ** attempt) + random.uniform(0, 1)
            print(f"Attempt {attempt + 1} failed: {e}. Retrying in {delay:.1f}s...")
            await asyncio.sleep(delay)
```

## Proxy Rotation Strategies

### Single Proxy

```python
browser = await p.chromium.launch(
    proxy={"server": "http://proxy.example.com:8080"}
)
```

### Authenticated Proxy

```python
context = await browser.new_context(
    proxy={
        "server": "http://proxy.example.com:8080",
        "username": "user",
        "password": "pass",
    }
)
```

### Rotating Proxy Pool

```python
PROXIES = [
    "http://proxy1.example.com:8080",
    "http://proxy2.example.com:8080",
    "http://proxy3.example.com:8080",
]

async def create_context_with_proxy(browser):
    proxy = random.choice(PROXIES)
    return await browser.new_context(
        proxy={"server": proxy}
    )
```

### Per-Request Proxy (via Context Rotation)

Playwright does not support per-request proxy switching. Achieve it by creating a new context for each request or batch:

```python
async def scrape_url(browser, url, proxy):
    context = await browser.new_context(proxy={"server": proxy})
    page = await context.new_page()
    try:
        await page.goto(url)
        data = await extract_data(page)
        return data
    finally:
        await context.close()
```

### SOCKS5 Proxy

```python
browser = await p.chromium.launch(
    proxy={"server": "socks5://proxy.example.com:1080"}
)
```

## Headless Detection Avoidance

### Running Chrome Channel Instead of Chromium

The bundled Chromium binary has different properties than a real Chrome install. Using the Chrome channel makes the browser indistinguishable from a normal install.

```python
# Use installed Chrome instead of bundled Chromium
browser = await p.chromium.launch(channel="chrome", headless=True)
```

**Requirements:** Chrome must be installed on the system.

### New Headless Mode (Chrome 112+)

Chrome's "new headless" mode is harder to detect than the old one:

```python
browser = await p.chromium.launch(
    args=["--headless=new"],
)
```

### Avoiding Common Flags

Do NOT pass these flags — they are headless-detection signals:
- `--disable-gpu` (old headless workaround, not needed)
- `--no-sandbox` (security risk, detectable)
- `--disable-setuid-sandbox` (same as above)

## Behavioral Evasion

### Mouse Movement Simulation

Anti-bot services track mouse events. A click without preceding mouse movement is suspicious.

```python
async def human_click(page, selector):
    """Click with preceding mouse movement."""
    element = await page.query_selector(selector)
    box = await element.bounding_box()
    if box:
        # Move to element with slight offset
        x = box["x"] + box["width"] / 2 + random.uniform(-5, 5)
        y = box["y"] + box["height"] / 2 + random.uniform(-5, 5)
        await page.mouse.move(x, y, steps=random.randint(5, 15))
        await asyncio.sleep(random.uniform(0.05, 0.2))
        await page.mouse.click(x, y)
```

### Typing Speed Variation

```python
async def human_type(page, selector, text):
    """Type with variable speed like a human."""
    await page.click(selector)
    for char in text:
        await page.keyboard.type(char)
        # Faster for common keys, slower for special characters
        if char in "aeiou tnrs":
            await asyncio.sleep(random.uniform(0.03, 0.08))
        else:
            await asyncio.sleep(random.uniform(0.08, 0.20))
```

### Scroll Behavior

Real users scroll gradually, not in instant jumps.

```python
async def human_scroll(page, distance=None):
    """Scroll down gradually like a human."""
    if distance is None:
        distance = random.randint(300, 800)

    current = 0
    while current < distance:
        step = random.randint(50, 150)
        await page.mouse.wheel(0, step)
        current += step
        await asyncio.sleep(random.uniform(0.05, 0.15))
```

## Detection Testing

### Self-Check Script

Navigate to these URLs to test your stealth configuration:

- `https://bot.sannysoft.com/` — Comprehensive bot detection test
- `https://abrahamjuliot.github.io/creepjs/` — Advanced fingerprint analysis
- `https://browserleaks.com/webgl` — WebGL fingerprint details
- `https://browserleaks.com/canvas` — Canvas fingerprint details

### Quick Test Pattern

```python
async def test_stealth(page):
    """Navigate to detection test page and report results."""
    await page.goto("https://bot.sannysoft.com/")
    await page.wait_for_timeout(3000)

    # Check for failed tests
    failed = await page.eval_on_selector_all(
        "td.failed",
        "els => els.map(e => e.parentElement.querySelector('td').textContent)"
    )

    if failed:
        print(f"FAILED checks: {failed}")
    else:
        print("All checks passed.")

    await page.screenshot(path="stealth_test.png", full_page=True)
```

## Recommended Stealth Stack

For most automation tasks, apply these in order of priority:

1. **WebDriver flag removal** — Critical, takes 2 lines
2. **Custom user agent** — Critical, takes 1 line
3. **Viewport configuration** — High priority, takes 1 line
4. **Request delays** — High priority, add random.uniform() calls
5. **Navigator properties** — Medium priority, init script block
6. **Chrome channel** — Medium priority, one launch option
7. **WebGL override** — Low priority unless hitting advanced anti-bot
8. **Canvas noise** — Low priority unless hitting advanced anti-bot
9. **Proxy rotation** — Only for high-volume or repeated scraping
10. **Behavioral simulation** — Only for sites with behavioral analysis

## references/data_extraction_recipes.md (inlined)

# Data Extraction Recipes

Practical patterns for extracting structured data from web pages using Playwright. Each recipe is a self-contained pattern you can adapt to your target site.

## CSS Selector Patterns for Common Structures

### E-Commerce Product Listings

```python
PRODUCT_SELECTORS = {
    "container": "div.product-card, article.product, li.product-item",
    "fields": {
        "title": "h2.product-title, h3.product-name, [data-testid='product-title']",
        "price": "span.price, .product-price, [data-testid='price']",
        "original_price": "span.original-price, .was-price, del",
        "rating": "span.rating, .star-rating, [data-rating]",
        "review_count": "span.review-count, .num-reviews",
        "image_url": "img.product-image::attr(src), img::attr(data-src)",
        "product_url": "a.product-link::attr(href), h2 a::attr(href)",
        "availability": "span.stock-status, .availability",
    }
}
```

### News/Blog Article Listings

```python
ARTICLE_SELECTORS = {
    "container": "article, div.post, div.article-card",
    "fields": {
        "headline": "h2 a, h3 a, .article-title",
        "summary": "p.excerpt, .article-summary, .post-excerpt",
        "author": "span.author, .byline, [rel='author']",
        "date": "time, span.date, .published-date",
        "category": "span.category, a.tag, .article-category",
        "url": "h2 a::attr(href), .article-title a::attr(href)",
        "image_url": "img.thumbnail::attr(src), .article-image img::attr(src)",
    }
}
```

### Job Listings

```python
JOB_SELECTORS = {
    "container": "div.job-card, li.job-listing, article.job",
    "fields": {
        "title": "h2.job-title, a.job-link, [data-testid='job-title']",
        "company": "span.company-name, .employer, [data-testid='company']",
        "location": "span.location, .job-location, [data-testid='location']",
        "salary": "span.salary, .compensation, [data-testid='salary']",
        "job_type": "span.job-type, .employment-type",
        "posted_date": "time, span.posted, .date-posted",
        "url": "a.job-link::attr(href), h2 a::attr(href)",
    }
}
```

### Search Engine Results

```python
SERP_SELECTORS = {
    "container": "div.g, .search-result, li.result",
    "fields": {
        "title": "h3, .result-title",
        "url": "a::attr(href), cite",
        "snippet": "div.VwiC3b, .result-snippet, .search-description",
        "displayed_url": "cite, .result-url",
    }
}
```

## Table Extraction Recipes

### Simple HTML Table to JSON

The most common extraction pattern. Works for any standard `<table>` with `<thead>` and `<tbody>`.

```python
async def extract_table(page, table_selector="table"):
    """Extract an HTML table into a list of dictionaries."""
    data = await page.evaluate(f"""
        (selector) => {{
            const table = document.querySelector(selector);
            if (!table) return null;

            // Get headers
            const headers = Array.from(table.querySelectorAll('thead th, thead td'))
                .map(th => th.textContent.trim());

            // If no thead, use first row as headers
            if (headers.length === 0) {{
                const firstRow = table.querySelector('tr');
                if (firstRow) {{
                    headers.push(...Array.from(firstRow.querySelectorAll('th, td'))
                        .map(cell => cell.textContent.trim()));
                }}
            }}

            // Get data rows
            const rows = Array.from(table.querySelectorAll('tbody tr'));
            return rows.map(row => {{
                const cells = Array.from(row.querySelectorAll('td'));
                const obj = {{}};
                cells.forEach((cell, i) => {{
                    if (i < headers.length) {{
                        obj[headers[i]] = cell.textContent.trim();
                    }}
                }});
                return obj;
            }});
        }}
    """, table_selector)
    return data or []
```

### Table with Links and Attributes

When table cells contain links or data attributes, not just text:

```python
async def extract_rich_table(page, table_selector="table"):
    """Extract table including links and data attributes."""
    return await page.evaluate(f"""
        (selector) => {{
            const table = document.querySelector(selector);
            if (!table) return [];

            const headers = Array.from(table.querySelectorAll('thead th'))
                .map(th => th.textContent.trim());

            return Array.from(table.querySelectorAll('tbody tr')).map(row => {{
                const obj = {{}};
                Array.from(row.querySelectorAll('td')).forEach((cell, i) => {{
                    const key = headers[i] || `col_${{i}}`;
                    obj[key] = cell.textContent.trim();

                    // Extract link if present
                    const link = cell.querySelector('a');
                    if (link) {{
                        obj[key + '_url'] = link.href;
                    }}

                    // Extract data attributes
                    for (const attr of cell.attributes) {{
                        if (attr.name.startsWith('data-')) {{
                            obj[key + '_' + attr.name] = attr.value;
                        }}
                    }}
                }});
                return obj;
            }});
        }}
    """, table_selector)
```

### Multi-Page Table (Paginated)

```python
async def extract_paginated_table(page, table_selector, next_selector, max_pages=50):
    """Extract data from a table that spans multiple pages."""
    all_rows = []
    headers = None

    for page_num in range(max_pages):
        # Extract current page
        page_data = await page.evaluate(f"""
            (selector) => {{
                const table = document.querySelector(selector);
                if (!table) return {{ headers: [], rows: [] }};

                const hs = Array.from(table.querySelectorAll('thead th'))
                    .map(th => th.textContent.trim());

                const rs = Array.from(table.querySelectorAll('tbody tr')).map(row =>
                    Array.from(row.querySelectorAll('td')).map(td => td.textContent.trim())
                );

                return {{ headers: hs, rows: rs }};
            }}
        """, table_selector)

        if headers is None and page_data["headers"]:
            headers = page_data["headers"]

        for row in page_data["rows"]:
            all_rows.append(dict(zip(headers or [], row)))

        # Check for next page
        next_btn = page.locator(next_selector)
        if await next_btn.count() == 0 or await next_btn.is_disabled():
            break

        await next_btn.click()
        await page.wait_for_load_state("networkidle")
        await page.wait_for_timeout(random.randint(800, 2000))

    return all_rows
```

## Product Listing Extraction

### Generic Listing Extractor

Works for any repeating card/list pattern:

```python
async def extract_listings(page, container_sel, field_map):
    """
    Extract data from repeating elements.

    field_map: dict mapping field names to CSS selectors.
    Special suffixes:
        ::attr(name)  — extract attribute instead of text
        ::html        — extract innerHTML
    """
    items = []
    cards = await page.query_selector_all(container_sel)

    for card in cards:
        item = {}
        for field_name, selector in field_map.items():
            try:
                if "::attr(" in selector:
                    sel, attr = selector.split("::attr(")
                    attr = attr.rstrip(")")
                    el = await card.query_selector(sel)
                    item[field_name] = await el.get_attribute(attr) if el else None
                elif selector.endswith("::html"):
                    sel = selector.replace("::html", "")
                    el = await card.query_selector(sel)
                    item[field_name] = await el.inner_html() if el else None
                else:
                    el = await card.query_selector(selector)
                    item[field_name] = (await el.text_content()).strip() if el else None
            except Exception:
                item[field_name] = None
        items.append(item)

    return items
```

### With Price Parsing

```python
import re

def parse_price(text):
    """Extract numeric price from text like '$1,234.56' or '1.234,56 EUR'."""
    if not text:
        return None
    # Remove currency symbols and whitespace
    cleaned = re.sub(r'[^\d.,]', '', text.strip())
    if not cleaned:
        return None
    # Handle European format (1.234,56)
    if ',' in cleaned and '.' in cleaned:
        if cleaned.rindex(',') > cleaned.rindex('.'):
            cleaned = cleaned.replace('.', '').replace(',', '.')
        else:
            cleaned = cleaned.replace(',', '')
    elif ',' in cleaned:
        # Could be 1,234 or 1,23 — check decimal places
        parts = cleaned.split(',')
        if len(parts[-1]) <= 2:
            cleaned = cleaned.replace(',', '.')
        else:
            cleaned = cleaned.replace(',', '')
    try:
        return float(cleaned)
    except ValueError:
        return None

async def extract_products_with_prices(page, container_sel, field_map, price_field="price"):
    """Extract listings and parse prices into floats."""
    items = await extract_listings(page, container_sel, field_map)
    for item in items:
        if price_field in item and item[price_field]:
            item[f"{price_field}_raw"] = item[price_field]
            item[price_field] = parse_price(item[price_field])
    return items
```

## Pagination Handling

### Next-Button Pagination

The most common pattern. Click "Next" until the button disappears or is disabled.

```python
async def paginate_via_next_button(page, next_selector, content_selector, max_pages=100):
    """
    Yield page objects as you paginate through results.

    next_selector: CSS selector for the "Next" button/link
    content_selector: CSS selector to wait for after navigation (confirms new page loaded)
    """
    pages_scraped = 0

    while pages_scraped < max_pages:
        yield page  # Caller extracts data from current page
        pages_scraped += 1

        next_btn = page.locator(next_selector)
        if await next_btn.count() == 0:
            break

        try:
            is_disabled = await next_btn.is_disabled()
        except Exception:
            is_disabled = True

        if is_disabled:
            break

        await next_btn.click()
        await page.wait_for_selector(content_selector, state="attached")
        await page.wait_for_timeout(random.randint(500, 1500))
```

### URL-Based Pagination

When pages follow a predictable URL pattern:

```python
async def paginate_via_url(page, url_template, start=1, max_pages=100):
    """
    Navigate through pages using URL parameters.

    url_template: URL with {page} placeholder, e.g., "https://example.com/search?page={page}"
    """
    for page_num in range(start, start + max_pages):
        url = url_template.format(page=page_num)
        response = await page.goto(url, wait_until="networkidle")

        if response and response.status == 404:
            break

        yield page, page_num
        await page.wait_for_timeout(random.randint(800, 2500))
```

### Infinite Scroll

For sites that load content as you scroll:

```python
async def paginate_via_scroll(page, item_selector, max_scrolls=100, no_change_limit=3):
    """
    Scroll to load more content until no new items appear.

    item_selector: CSS selector for individual items (used to count progress)
    no_change_limit: Stop after N scrolls with no new items
    """
    previous_count = 0
    no_change_streak = 0

    for scroll_num in range(max_scrolls):
        # Count current items
        current_count = await page.locator(item_selector).count()

        if current_count == previous_count:
            no_change_streak += 1
            if no_change_streak >= no_change_limit:
                break
        else:
            no_change_streak = 0

        previous_count = current_count

        # Scroll to bottom
        await page.evaluate("window.scrollTo(0, document.body.scrollHeight)")
        await page.wait_for_timeout(random.randint(1000, 2500))

        # Check for "Load More" button that might appear
        load_more = page.locator("button:has-text('Load More'), button:has-text('Show More')")
        if await load_more.count() > 0 and await load_more.is_visible():
            await load_more.click()
            await page.wait_for_timeout(random.randint(1000, 2000))

    return current_count
```

### Load-More Button

Simpler variant of infinite scroll where content loads via a button:

```python
async def paginate_via_load_more(page, button_selector, item_selector, max_clicks=50):
    """Click a 'Load More' button repeatedly until it disappears."""
    for click_num in range(max_clicks):
        btn = page.locator(button_selector)
        if await btn.count() == 0 or not await btn.is_visible():
            break

        count_before = await page.locator(item_selector).count()
        await btn.click()

        # Wait for new items to appear
        try:
            await page.wait_for_function(
                f"document.querySelectorAll('{item_selector}').length > {count_before}",
                timeout=10000,
            )
        except Exception:
            break  # No new items loaded

        await page.wait_for_timeout(random.randint(500, 1500))

    return await page.locator(item_selector).count()
```

## Nested Data Extraction

### Comments with Replies (Threaded)

```python
async def extract_threaded_comments(page, parent_selector=".comments"):
    """Recursively extract threaded comments."""
    return await page.evaluate(f"""
        (parentSelector) => {{
            function extractThread(container) {{
                const comments = [];
                const directChildren = container.querySelectorAll(':scope > .comment');

                for (const comment of directChildren) {{
                    const authorEl = comment.querySelector('.author, .username');
                    const textEl = comment.querySelector('.comment-text, .comment-body');
                    const dateEl = comment.querySelector('time, .date');
                    const repliesContainer = comment.querySelector('.replies, .children');

                    comments.push({{
                        author: authorEl ? authorEl.textContent.trim() : null,
                        text: textEl ? textEl.textContent.trim() : null,
                        date: dateEl ? (dateEl.getAttribute('datetime') || dateEl.textContent.trim()) : null,
                        replies: repliesContainer ? extractThread(repliesContainer) : [],
                    }});
                }}

                return comments;
            }}

            const root = document.querySelector(parentSelector);
            return root ? extractThread(root) : [];
        }}
    """, parent_selector)
```

### Nested Categories (Sidebar/Menu)

```python
async def extract_category_tree(page, root_selector="nav.categories"):
    """Extract nested category structure from a sidebar or menu."""
    return await page.evaluate(f"""
        (rootSelector) => {{
            function extractLevel(container) {{
                const items = [];
                const directItems = container.querySelectorAll(':scope > li, :scope > div.category');

                for (const item of directItems) {{
                    const link = item.querySelector(':scope > a');
                    const subMenu = item.querySelector(':scope > ul, :scope > div.sub-categories');

                    items.push({{
                        name: link ? link.textContent.trim() : item.textContent.trim().split('\\n')[0],
                        url: link ? link.href : null,
                        children: subMenu ? extractLevel(subMenu) : [],
                    }});
                }}

                return items;
            }}

            const root = document.querySelector(rootSelector);
            return root ? extractLevel(root.querySelector('ul') || root) : [];
        }}
    """, root_selector)
```

### Accordion/Expandable Content

Some content is hidden behind accordion/expand toggles. Click to reveal, then extract.

```python
async def extract_accordion(page, toggle_selector, content_selector):
    """Expand all accordion items and extract their content."""
    items = []
    toggles = await page.query_selector_all(toggle_selector)

    for toggle in toggles:
        title = (await toggle.text_content()).strip()

        # Click to expand
        await toggle.click()
        await page.wait_for_timeout(300)

        # Find the associated content panel
        content = await toggle.evaluate_handle(
            f"el => el.closest('.accordion-item, .faq-item')?.querySelector('{content_selector}')"
        )

        body = None
        if content:
            body = (await content.text_content())
            if body:
                body = body.strip()

        items.append({"title": title, "content": body})

    return items
```

## Data Cleaning Utilities

### Post-Extraction Cleaning

```python
import re

def clean_text(text):
    """Normalize whitespace, remove zero-width characters."""
    if not text:
        return None
    # Remove zero-width characters
    text = re.sub(r'[\u200b\u200c\u200d\ufeff]', '', text)
    # Normalize whitespace
    text = re.sub(r'\s+', ' ', text).strip()
    return text if text else None

def clean_url(url, base_url=None):
    """Convert relative URLs to absolute."""
    if not url:
        return None
    url = url.strip()
    if url.startswith("//"):
        return "https:" + url
    if url.startswith("/") and base_url:
        return base_url.rstrip("/") + url
    return url

def deduplicate(items, key_field):
    """Remove duplicate items based on a key field."""
    seen = set()
    unique = []
    for item in items:
        key = item.get(key_field)
        if key and key not in seen:
            seen.add(key)
            unique.append(item)
    return unique
```

### Output Formats

```python
import json
import csv
import io

def to_jsonl(items, file_path):
    """Write items as JSON Lines (one JSON object per line)."""
    with open(file_path, "w") as f:
        for item in items:
            f.write(json.dumps(item, ensure_ascii=False) + "\n")

def to_csv(items, file_path):
    """Write items as CSV."""
    if not items:
        return
    headers = list(items[0].keys())
    with open(file_path, "w", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=headers)
        writer.writeheader()
        writer.writerows(items)

def to_json(items, file_path, indent=2):
    """Write items as a JSON array."""
    with open(file_path, "w") as f:
        json.dump(items, f, indent=indent, ensure_ascii=False)
```

## references/playwright_browser_api.md (inlined)

# Playwright Browser API Reference (Automation Focus)

This reference covers Playwright's Python async API for browser automation tasks — NOT testing. For test-specific APIs (assertions, fixtures, test runners), see playwright-pro.

## Browser Launch & Context

### Launching the Browser

```python
from playwright.async_api import async_playwright

async with async_playwright() as p:
    # Chromium (recommended for most automation)
    browser = await p.chromium.launch(headless=True)

    # Firefox (better for some anti-detection scenarios)
    browser = await p.firefox.launch(headless=True)

    # WebKit (Safari engine — useful for Apple-specific sites)
    browser = await p.webkit.launch(headless=True)
```

**Launch options:**
| Option | Type | Default | Purpose |
|--------|------|---------|---------|
| `headless` | bool | True | Run without visible window |
| `slow_mo` | int | 0 | Milliseconds to slow each operation (debugging) |
| `proxy` | dict | None | Proxy server configuration |
| `args` | list | [] | Additional Chromium flags |
| `downloads_path` | str | None | Directory for downloads |
| `channel` | str | None | Browser channel: "chrome", "msedge" |

### Browser Contexts (Session Isolation)

Browser contexts are isolated environments within a single browser instance. Each context has its own cookies, localStorage, and cache. Use them instead of launching multiple browsers.

```python
# Create isolated context
context = await browser.new_context(
    viewport={"width": 1920, "height": 1080},
    user_agent="Mozilla/5.0 ...",
    locale="en-US",
    timezone_id="America/New_York",
    geolocation={"latitude": 40.7128, "longitude": -74.0060},
    permissions=["geolocation"],
)

# Multiple contexts share one browser (resource efficient)
context_a = await browser.new_context()  # User A session
context_b = await browser.new_context()  # User B session
```

### Storage State (Session Persistence)

```python
# Save state after login (cookies + localStorage)
await context.storage_state(path="auth_state.json")

# Restore state in new context
context = await browser.new_context(storage_state="auth_state.json")
```

## Page Navigation

### Basic Navigation

```python
page = await context.new_page()

# Navigate with different wait strategies
await page.goto("https://example.com")                          # Default: "load"
await page.goto("https://example.com", wait_until="domcontentloaded")  # Faster
await page.goto("https://example.com", wait_until="networkidle")       # Wait for network quiet
await page.goto("https://example.com", timeout=30000)                  # Custom timeout (ms)
```

**`wait_until` options:**
- `"load"` — wait for the `load` event (all resources loaded)
- `"domcontentloaded"` — DOM is ready, images/styles may still load
- `"networkidle"` — no network requests for 500ms (best for SPAs)
- `"commit"` — response received, before any rendering

### Wait Strategies

```python
# Wait for a specific element to appear
await page.wait_for_selector("div.content", state="visible")
await page.wait_for_selector("div.loading", state="hidden")     # Wait for loading to finish
await page.wait_for_selector("table tbody tr", state="attached") # In DOM but maybe not visible

# Wait for URL change
await page.wait_for_url("**/dashboard**")
await page.wait_for_url(re.compile(r"/dashboard/\d+"))

# Wait for specific network response
async with page.expect_response("**/api/data*") as resp_info:
    await page.click("button.load")
response = await resp_info.value
json_data = await response.json()

# Wait for page load state
await page.wait_for_load_state("networkidle")

# Fixed wait (use sparingly — prefer the methods above)
await page.wait_for_timeout(1000)  # milliseconds
```

### Navigation History

```python
await page.go_back()
await page.go_forward()
await page.reload()
```

## Element Interaction

### Finding Elements

```python
# Single element (returns first match)
element = await page.query_selector("css=div.product")
element = await page.query_selector("xpath=//div[@class='product']")

# Multiple elements
elements = await page.query_selector_all("div.product")

# Locator API (recommended — auto-waits, re-queries on each action)
locator = page.locator("div.product")
count = await locator.count()
first = locator.first
nth = locator.nth(2)
```

**Locator vs query_selector:**
- `query_selector` — returns an ElementHandle at a point in time. Can go stale if DOM changes.
- `locator` — returns a Locator that re-queries each time you interact with it. Preferred for reliability.

### Clicking

```python
await page.click("button.submit")
await page.click("a:has-text('Next')")
await page.dblclick("div.editable")
await page.click("button", position={"x": 10, "y": 10})  # Click at offset
await page.click("button", force=True)  # Skip actionability checks
await page.click("button", modifiers=["Shift"])  # With modifier key
```

### Text Input

```python
# Fill (clears existing content first)
await page.fill("input#email", "user@example.com")

# Type (simulates keystroke-by-keystroke input — slower, more realistic)
await page.type("input#search", "query text", delay=50)  # 50ms between keys

# Press specific keys
await page.press("input#search", "Enter")
await page.press("body", "Control+a")
```

### Dropdowns & Select

```python
# Native <select> element
await page.select_option("select#country", value="US")
await page.select_option("select#country", label="United States")
await page.select_option("select#tags", value=["tag1", "tag2"])  # Multi-select

# Custom dropdown (non-native)
await page.click("div.dropdown-trigger")
await page.click("li.option:has-text('United States')")
```

### Checkboxes & Radio Buttons

```python
await page.check("input#agree")
await page.uncheck("input#newsletter")
is_checked = await page.is_checked("input#agree")
```

### File Upload

```python
# Standard file input
await page.set_input_files("input[type='file']", "/path/to/file.pdf")
await page.set_input_files("input[type='file']", ["/path/a.pdf", "/path/b.pdf"])

# Clear file selection
await page.set_input_files("input[type='file']", [])

# Non-standard upload (drag-and-drop zones)
async with page.expect_file_chooser() as fc_info:
    await page.click("div.upload-zone")
file_chooser = await fc_info.value
await file_chooser.set_files("/path/to/file.pdf")
```

### Hover & Focus

```python
await page.hover("div.menu-item")
await page.focus("input#search")
```

## Data Extraction

### Text Content

```python
# Get text content of an element
text = await page.text_content("h1.title")
inner_text = await page.inner_text("div.description")  # Visible text only
inner_html = await page.inner_html("div.content")       # HTML markup

# Get attribute
href = await page.get_attribute("a.link", "href")
src = await page.get_attribute("img.photo", "src")
```

### JavaScript Evaluation

```python
# Evaluate in page context
title = await page.evaluate("document.title")
scroll_height = await page.evaluate("document.body.scrollHeight")

# Evaluate on a specific element
text = await page.eval_on_selector("h1", "el => el.textContent")
texts = await page.eval_on_selector_all("li", "els => els.map(e => e.textContent.trim())")

# Complex extraction
data = await page.evaluate("""
    () => {
        const rows = document.querySelectorAll('table tbody tr');
        return Array.from(rows).map(row => {
            const cells = row.querySelectorAll('td');
            return {
                name: cells[0]?.textContent.trim(),
                value: cells[1]?.textContent.trim(),
            };
        });
    }
""")
```

### Screenshots & PDF

```python
# Full page screenshot
await page.screenshot(path="page.png", full_page=True)

# Viewport screenshot
await page.screenshot(path="viewport.png")

# Element screenshot
await page.locator("div.chart").screenshot(path="chart.png")

# PDF (Chromium only)
await page.pdf(path="page.pdf", format="A4", print_background=True)

# Screenshot as bytes (for processing without saving)
buffer = await page.screenshot()
```

## Network Interception

### Monitoring Requests

```python
# Listen for all responses
page.on("response", lambda response: print(f"{response.status} {response.url}"))

# Wait for a specific API call
async with page.expect_response("**/api/products*") as resp:
    await page.click("button.load")
response = await resp.value
data = await response.json()
```

### Blocking Resources (Speed Up Scraping)

```python
# Block images, fonts, and CSS to speed up scraping
await page.route("**/*.{png,jpg,jpeg,gif,svg,woff,woff2,ttf}", lambda route: route.abort())
await page.route("**/*.css", lambda route: route.abort())

# Block specific domains (ads, analytics)
await page.route("**/google-analytics.com/**", lambda route: route.abort())
await page.route("**/facebook.com/**", lambda route: route.abort())
```

### Modifying Requests

```python
# Add custom headers
await page.route("**/*", lambda route: route.continue_(headers={
    **route.request.headers,
    "X-Custom-Header": "value"
}))

# Mock API responses
await page.route("**/api/data", lambda route: route.fulfill(
    status=200,
    content_type="application/json",
    body=json.dumps({"items": []}),
))
```

## Dialog Handling

```python
# Auto-accept all dialogs
page.on("dialog", lambda dialog: dialog.accept())

# Handle specific dialog types
async def handle_dialog(dialog):
    if dialog.type == "confirm":
        await dialog.accept()
    elif dialog.type == "prompt":
        await dialog.accept("my input")
    elif dialog.type == "alert":
        await dialog.dismiss()

page.on("dialog", handle_dialog)
```

## File Downloads

```python
# Wait for download to start
async with page.expect_download() as dl_info:
    await page.click("a.download-link")
download = await dl_info.value

# Save to specific path
await download.save_as("/path/to/downloads/" + download.suggested_filename)

# Get download as bytes
path = await download.path()  # Temp file path

# Set download behavior at context level
context = await browser.new_context(accept_downloads=True)
```

## Frames & Iframes

```python
# Access iframe by selector
frame = page.frame_locator("iframe#content")
await frame.locator("button.submit").click()

# Access frame by name
frame = page.frame(name="editor")

# Access all frames
for frame in page.frames:
    print(frame.url)
```

## Cookie Management

```python
# Get all cookies
cookies = await context.cookies()

# Get cookies for specific URL
cookies = await context.cookies(["https://example.com"])

# Add cookies
await context.add_cookies([{
    "name": "session",
    "value": "abc123",
    "domain": "example.com",
    "path": "/",
    "httpOnly": True,
    "secure": True,
}])

# Clear cookies
await context.clear_cookies()
```

## Concurrency Patterns

### Multiple Pages in One Context

```python
# Open multiple tabs in the same session
pages = []
for url in urls:
    page = await context.new_page()
    await page.goto(url)
    pages.append(page)

# Process all pages
for page in pages:
    data = await extract_data(page)
    await page.close()
```

### Multiple Contexts for Parallel Sessions

```python
import asyncio

async def scrape_with_context(browser, url):
    context = await browser.new_context(user_agent=random.choice(USER_AGENTS))
    page = await context.new_page()
    await page.goto(url)
    data = await extract_data(page)
    await context.close()
    return data

# Run 5 concurrent scraping tasks
tasks = [scrape_with_context(browser, url) for url in urls[:5]]
results = await asyncio.gather(*tasks)
```

## Init Scripts (Stealth)

Init scripts run before any page script, in every new page/context.

```python
# Remove webdriver flag
await context.add_init_script("""
    Object.defineProperty(navigator, 'webdriver', {get: () => undefined});
""")

# Override plugins (headless Chrome has empty plugins)
await context.add_init_script("""
    Object.defineProperty(navigator, 'plugins', {
        get: () => [1, 2, 3, 4, 5],
    });
""")

# Override languages
await context.add_init_script("""
    Object.defineProperty(navigator, 'languages', {
        get: () => ['en-US', 'en'],
    });
""")

# From file
await context.add_init_script(path="stealth.js")
```

## Common Automation Patterns

### Scrolling

```python
# Scroll to bottom
await page.evaluate("window.scrollTo(0, document.body.scrollHeight)")

# Scroll element into view
await page.locator("div.target").scroll_into_view_if_needed()

# Smooth scroll simulation
await page.evaluate("""
    async () => {
        const delay = ms => new Promise(r => setTimeout(r, ms));
        for (let i = 0; i < document.body.scrollHeight; i += 300) {
            window.scrollTo(0, i);
            await delay(100);
        }
    }
""")
```

### Clipboard Operations

```python
# Copy text
await page.evaluate("navigator.clipboard.writeText('hello')")

# Paste via keyboard
await page.keyboard.press("Control+v")
```

### Shadow DOM

```python
# Playwright pierces open shadow DOM with >> operator
await page.locator("my-component >> .inner-button").click()

# Or use the css= engine with >> for chained piercing
await page.locator("css=host-element >> css=.shadow-child").click()
```

## scripts/anti_detection_checker.py (inlined — save as anti_detection_checker.py to run)

```python
#!/usr/bin/env python3
"""
Anti-Detection Checker - Audits Playwright scripts for common bot detection vectors.

Analyzes a Playwright automation script and identifies patterns that make the
browser detectable as a bot. Produces a risk score (0-100) with specific
recommendations for each issue found.

Detection vectors checked:
- Headless mode usage
- Default/missing user agent configuration
- Viewport size (default 800x600 is a red flag)
- WebDriver flag (navigator.webdriver)
- Navigator property overrides
- Request throttling / human-like delays
- Cookie/session management
- Proxy configuration
- Error handling patterns

No external dependencies - uses only Python standard library.
"""

import argparse
import json
import os
import re
import sys
from dataclasses import dataclass, asdict
from typing import List, Optional


@dataclass
class Finding:
    """A single detection risk finding."""
    category: str
    severity: str  # "critical", "high", "medium", "low", "info"
    description: str
    line: Optional[int]
    recommendation: str
    weight: int  # Points added to risk score (0-15)


SEVERITY_WEIGHTS = {
    "critical": 15,
    "high": 10,
    "medium": 5,
    "low": 2,
    "info": 0,
}


class AntiDetectionChecker:
    """Analyzes Playwright scripts for bot detection vulnerabilities."""

    def __init__(self, script_content: str, file_path: str = "<stdin>"):
        self.content = script_content
        self.lines = script_content.split("\n")
        self.file_path = file_path
        self.findings: List[Finding] = []

    def check_all(self) -> List[Finding]:
        """Run all detection checks."""
        self._check_headless_mode()
        self._check_user_agent()
        self._check_viewport()
        self._check_webdriver_flag()
        self._check_navigator_properties()
        self._check_request_delays()
        self._check_error_handling()
        self._check_proxy()
        self._check_session_management()
        self._check_browser_close()
        self._check_stealth_imports()
        return self.findings

    def _find_line(self, pattern: str) -> Optional[int]:
        """Find the first line number matching a regex pattern."""
        for i, line in enumerate(self.lines, 1):
            if re.search(pattern, line):
                return i
        return None

    def _has_pattern(self, pattern: str) -> bool:
        """Check if pattern exists anywhere in the script."""
        return bool(re.search(pattern, self.content))

    def _check_headless_mode(self):
        """Check if headless mode is properly configured."""
        if self._has_pattern(r"headless\s*=\s*False"):
            self.findings.append(Finding(
                category="Headless Mode",
                severity="high",
                description="Browser launched in headed mode (headless=False). This is fine for development but should be headless=True in production.",
                line=self._find_line(r"headless\s*=\s*False"),
                recommendation="Use headless=True for production. Toggle via environment variable: headless=os.environ.get('HEADLESS', 'true') == 'true'",
                weight=SEVERITY_WEIGHTS["high"],
            ))
        elif not self._has_pattern(r"headless"):
            # Default is headless=True in Playwright, which is correct
            self.findings.append(Finding(
                category="Headless Mode",
                severity="info",
                description="Using default headless mode (True). Good for production.",
                line=None,
                recommendation="No action needed. Default headless=True is correct.",
                weight=SEVERITY_WEIGHTS["info"],
            ))

    def _check_user_agent(self):
        """Check if a custom user agent is set."""
        has_ua = self._has_pattern(r"user_agent\s*=") or self._has_pattern(r"userAgent")
        has_ua_list = self._has_pattern(r"USER_AGENTS?\s*=\s*\[")
        has_random_ua = self._has_pattern(r"random\.choice.*(?:USER_AGENT|user_agent|ua)")

        if not has_ua:
            self.findings.append(Finding(
                category="User Agent",
                severity="critical",
                description="No custom user agent configured. Playwright's default user agent contains 'HeadlessChrome' which is trivially detected.",
                line=None,
                recommendation="Set a realistic user agent: context = await browser.new_context(user_agent='Mozilla/5.0 ...')",
                weight=SEVERITY_WEIGHTS["critical"],
            ))
        elif has_ua_list and has_random_ua:
            self.findings.append(Finding(
                category="User Agent",
                severity="info",
                description="User agent rotation detected. Good anti-detection practice.",
                line=self._find_line(r"USER_AGENTS?\s*=\s*\["),
                recommendation="Ensure user agents are recent and match the browser being launched (e.g., Chrome UA for Chromium).",
                weight=SEVERITY_WEIGHTS["info"],
            ))
        elif has_ua:
            self.findings.append(Finding(
                category="User Agent",
                severity="low",
                description="Custom user agent set but no rotation detected. Single user agent is fingerprint-able at scale.",
                line=self._find_line(r"user_agent\s*="),
                recommendation="Rotate through 5-10 recent user agents using random.choice().",
                weight=SEVERITY_WEIGHTS["low"],
            ))

    def _check_viewport(self):
        """Check viewport configuration."""
        has_viewport = self._has_pattern(r"viewport\s*=\s*\{") or self._has_pattern(r"viewport.*width")

        if not has_viewport:
            self.findings.append(Finding(
                category="Viewport Size",
                severity="high",
                description="No viewport configured. Default Playwright viewport (1280x720) is common among bots. Sites may flag unusual viewport distributions.",
                line=None,
                recommendation="Set a common desktop viewport: viewport={'width': 1920, 'height': 1080}. Vary across runs.",
                weight=SEVERITY_WEIGHTS["high"],
            ))
        else:
            # Check for suspiciously small viewports
            match = re.search(r"width['\"]?\s*[:=]\s*(\d+)", self.content)
            if match:
                width = int(match.group(1))
                if width < 1024:
                    self.findings.append(Finding(
                        category="Viewport Size",
                        severity="medium",
                        description=f"Viewport width {width}px is unusually small. Most desktop browsers are 1366px+ wide.",
                        line=self._find_line(r"width.*" + str(width)),
                        recommendation="Use 1366x768 (most common) or 1920x1080. Avoid unusual sizes like 800x600.",
                        weight=SEVERITY_WEIGHTS["medium"],
                    ))
                else:
                    self.findings.append(Finding(
                        category="Viewport Size",
                        severity="info",
                        description=f"Viewport width {width}px is reasonable.",
                        line=self._find_line(r"width.*" + str(width)),
                        recommendation="No action needed.",
                        weight=SEVERITY_WEIGHTS["info"],
                    ))

    def _check_webdriver_flag(self):
        """Check if navigator.webdriver is being removed."""
        has_webdriver_override = (
            self._has_pattern(r"navigator.*webdriver") or
            self._has_pattern(r"webdriver.*undefined") or
            self._has_pattern(r"add_init_script.*webdriver")
        )

        if not has_webdriver_override:
            self.findings.append(Finding(
                category="WebDriver Flag",
                severity="critical",
                description="navigator.webdriver is not overridden. This is the most common bot detection check. Every major anti-bot service tests this property.",
                line=None,
                recommendation=(
                    "Add init script to remove the flag:\n"
                    "  await page.add_init_script(\"Object.defineProperty(navigator, 'webdriver', {get: () => undefined});\")"
                ),
                weight=SEVERITY_WEIGHTS["critical"],
            ))
        else:
            self.findings.append(Finding(
                category="WebDriver Flag",
                severity="info",
                description="navigator.webdriver override detected.",
                line=self._find_line(r"webdriver"),
                recommendation="No action needed.",
                weight=SEVERITY_WEIGHTS["info"],
            ))

    def _check_navigator_properties(self):
        """Check for additional navigator property hardening."""
        checks = {
            "plugins": (r"navigator.*plugins", "navigator.plugins is empty in headless mode. Real browsers report installed plugins."),
            "languages": (r"navigator.*languages", "navigator.languages should be set to match the user agent locale."),
            "platform": (r"navigator.*platform", "navigator.platform should match the user agent OS."),
        }

        overridden_count = 0
        for prop, (pattern, desc) in checks.items():
            if self._has_pattern(pattern):
                overridden_count += 1

        if overridden_count == 0:
            self.findings.append(Finding(
                category="Navigator Properties",
                severity="medium",
                description="No navigator property hardening detected. Advanced anti-bot services check plugins, languages, and platform properties.",
                line=None,
                recommendation="Override navigator.plugins, navigator.languages, and navigator.platform via add_init_script() to match realistic browser fingerprints.",
                weight=SEVERITY_WEIGHTS["medium"],
            ))
        elif overridden_count < 3:
            self.findings.append(Finding(
                category="Navigator Properties",
                severity="low",
                description=f"Partial navigator hardening ({overridden_count}/3 properties). Consider covering all three: plugins, languages, platform.",
                line=None,
                recommendation="Add overrides for any missing properties among: plugins, languages, platform.",
                weight=SEVERITY_WEIGHTS["low"],
            ))

    def _check_request_delays(self):
        """Check for human-like request delays."""
        has_sleep = self._has_pattern(r"asyncio\.sleep") or self._has_pattern(r"wait_for_timeout")
        has_random_delay = (
            self._has_pattern(r"random\.(uniform|randint|random)") and has_sleep
        )

        if not has_sleep:
            self.findings.append(Finding(
                category="Request Timing",
                severity="high",
                description="No delays between actions detected. Machine-speed interactions are the easiest behavior-based detection signal.",
                line=None,
                recommendation="Add random delays between page interactions: await asyncio.sleep(random.uniform(0.5, 2.0))",
                weight=SEVERITY_WEIGHTS["high"],
            ))
        elif not has_random_delay:
            self.findings.append(Finding(
                category="Request Timing",
                severity="medium",
                description="Fixed delays detected but no randomization. Constant timing intervals are detectable patterns.",
                line=self._find_line(r"(asyncio\.sleep|wait_for_timeout)"),
                recommendation="Use random delays: random.uniform(min_seconds, max_seconds) instead of fixed values.",
                weight=SEVERITY_WEIGHTS["medium"],
            ))
        else:
            self.findings.append(Finding(
                category="Request Timing",
                severity="info",
                description="Randomized delays detected between actions.",
                line=self._find_line(r"random\.(uniform|randint)"),
                recommendation="No action needed. Ensure delays are realistic (0.5-3s for browsing, 1-5s for reading).",
                weight=SEVERITY_WEIGHTS["info"],
            ))

    def _check_error_handling(self):
        """Check for error handling patterns."""
        has_try_except = self._has_pattern(r"try\s*:") and self._has_pattern(r"except")
        has_retry = self._has_pattern(r"retr(y|ies)") or self._has_pattern(r"max_retries|max_attempts")

        if not has_try_except:
            self.findings.append(Finding(
                category="Error Handling",
                severity="medium",
                description="No try/except blocks found. Unhandled errors will crash the automation and leave browser instances running.",
                line=None,
                recommendation="Wrap page interactions in try/except. Handle TimeoutError, network errors, and element-not-found gracefully.",
                weight=SEVERITY_WEIGHTS["medium"],
            ))
        elif not has_retry:
            self.findings.append(Finding(
                category="Error Handling",
                severity="low",
                description="Error handling present but no retry logic detected. Transient failures (network blips, slow loads) will cause data loss.",
                line=None,
                recommendation="Add retry with exponential backoff for network operations and element interactions.",
                weight=SEVERITY_WEIGHTS["low"],
            ))

    def _check_proxy(self):
        """Check for proxy configuration."""
        has_proxy = self._has_pattern(r"proxy\s*=\s*\{") or self._has_pattern(r"proxy.*server")

        if not has_proxy:
            self.findings.append(Finding(
                category="Proxy",
                severity="low",
                description="No proxy configuration detected. Running from a single IP address is fine for small jobs but will trigger rate limits at scale.",
                line=None,
                recommendation="For high-volume scraping, use rotating proxies: proxy={'server': 'http://proxy:port'}",
                weight=SEVERITY_WEIGHTS["low"],
            ))

    def _check_session_management(self):
        """Check for session/cookie management."""
        has_storage_state = self._has_pattern(r"storage_state")
        has_cookies = self._has_pattern(r"cookies\(\)") or self._has_pattern(r"add_cookies")

        if not has_storage_state and not has_cookies:
            self.findings.append(Finding(
                category="Session Management",
                severity="low",
                description="No session persistence detected. Each run will start fresh, requiring re-authentication.",
                line=None,
                recommendation="Use storage_state() to save/restore sessions across runs. This avoids repeated logins that may trigger security alerts.",
                weight=SEVERITY_WEIGHTS["low"],
            ))

    def _check_browser_close(self):
        """Check if browser is properly closed."""
        has_close = self._has_pattern(r"browser\.close\(\)") or self._has_pattern(r"await.*close")
        has_context_manager = self._has_pattern(r"async\s+with\s+async_playwright")

        if not has_close and not has_context_manager:
            self.findings.append(Finding(
                category="Resource Cleanup",
                severity="medium",
                description="No browser.close() or context manager detected. Browser processes will leak on failure.",
                line=None,
                recommendation="Use 'async with async_playwright() as p:' or ensure browser.close() is in a finally block.",
                weight=SEVERITY_WEIGHTS["medium"],
            ))

    def _check_stealth_imports(self):
        """Check for stealth/anti-detection library usage."""
        has_stealth = self._has_pattern(r"playwright_stealth|stealth_async|undetected")
        if has_stealth:
            self.findings.append(Finding(
                category="Stealth Library",
                severity="info",
                description="Third-party stealth library detected. These provide additional fingerprint evasion but add dependencies.",
                line=self._find_line(r"playwright_stealth|stealth_async|undetected"),
                recommendation="Stealth libraries are helpful but not a silver bullet. Still implement manual checks for user agent, viewport, and timing.",
                weight=SEVERITY_WEIGHTS["info"],
            ))

    def get_risk_score(self) -> int:
        """Calculate overall risk score (0-100). Higher = more detectable."""
        raw_score = sum(f.weight for f in self.findings)
        # Cap at 100
        return min(raw_score, 100)

    def get_risk_level(self) -> str:
        """Get human-readable risk level."""
        score = self.get_risk_score()
        if score <= 10:
            return "LOW"
        elif score <= 30:
            return "MODERATE"
        elif score <= 50:
            return "HIGH"
        else:
            return "CRITICAL"

    def get_summary(self) -> dict:
        """Get a summary of the analysis."""
        severity_counts = {"critical": 0, "high": 0, "medium": 0, "low": 0, "info": 0}
        for f in self.findings:
            severity_counts[f.severity] += 1

        return {
            "file": self.file_path,
            "risk_score": self.get_risk_score(),
            "risk_level": self.get_risk_level(),
            "total_findings": len(self.findings),
            "severity_counts": severity_counts,
            "actionable_findings": len([f for f in self.findings if f.severity != "info"]),
        }


def format_text_report(checker: AntiDetectionChecker, verbose: bool = False) -> str:
    """Format findings as human-readable text."""
    lines = []
    summary = checker.get_summary()

    lines.append("=" * 60)
    lines.append("  ANTI-DETECTION AUDIT REPORT")
    lines.append("=" * 60)
    lines.append(f"File:          {summary['file']}")
    lines.append(f"Risk Score:    {summary['risk_score']}/100 ({summary['risk_level']})")
    lines.append(f"Total Issues:  {summary['actionable_findings']} actionable, {summary['severity_counts']['info']} info")
    lines.append("")

    # Severity breakdown
    for sev in ["critical", "high", "medium", "low"]:
        count = summary["severity_counts"][sev]
        if count > 0:
            lines.append(f"  {sev.upper():10s} {count}")
    lines.append("")

    # Findings grouped by severity
    severity_order = ["critical", "high", "medium", "low"]
    if verbose:
        severity_order.append("info")

    for sev in severity_order:
        sev_findings = [f for f in checker.findings if f.severity == sev]
        if not sev_findings:
            continue

        lines.append(f"--- {sev.upper()} ---")
        for f in sev_findings:
            line_info = f" (line {f.line})" if f.line else ""
            lines.append(f"  [{f.category}]{line_info}")
            lines.append(f"    {f.description}")
            lines.append(f"    Fix: {f.recommendation}")
            lines.append("")

    # Exit code guidance
    lines.append("-" * 60)
    score = summary["risk_score"]
    if score <= 10:
        lines.append("Result: PASS - Low detection risk.")
    elif score <= 30:
        lines.append("Result: PASS with warnings - Address medium/high issues for production use.")
    else:
        lines.append("Result: FAIL - High detection risk. Fix critical and high issues before deploying.")
    lines.append("")

    return "\n".join(lines)


def main():
    parser = argparse.ArgumentParser(
        description="Audit a Playwright script for common bot detection vectors.",
        epilog=(
            "Examples:\n"
            "  %(prog)s --file scraper.py\n"
            "  %(prog)s --file scraper.py --verbose\n"
            "  %(prog)s --file scraper.py --json\n"
            "\n"
            "Exit codes:\n"
            "  0 - Low risk (score 0-10)\n"
            "  1 - Moderate to high risk (score 11-50)\n"
            "  2 - Critical risk (score 51+)\n"
        ),
        formatter_class=argparse.RawDescriptionHelpFormatter,
    )
    parser.add_argument(
        "--file",
        required=True,
        help="Path to the Playwright script to audit",
    )
    parser.add_argument(
        "--json",
        action="store_true",
        dest="json_output",
        default=False,
        help="Output results as JSON",
    )
    parser.add_argument(
        "--verbose",
        action="store_true",
        default=False,
        help="Include informational (non-actionable) findings in output",
    )

    args = parser.parse_args()

    file_path = os.path.abspath(args.file)
    if not os.path.isfile(file_path):
        print(f"Error: File not found: {file_path}", file=sys.stderr)
        sys.exit(2)

    try:
        with open(file_path, "r", encoding="utf-8") as f:
            content = f.read()
    except Exception as e:
        print(f"Error reading file: {e}", file=sys.stderr)
        sys.exit(2)

    if not content.strip():
        print("Error: File is empty.", file=sys.stderr)
        sys.exit(2)

    checker = AntiDetectionChecker(content, file_path)
    checker.check_all()

    if args.json_output:
        output = checker.get_summary()
        output["findings"] = [asdict(f) for f in checker.findings]
        if not args.verbose:
            output["findings"] = [f for f in output["findings"] if f["severity"] != "info"]
        print(json.dumps(output, indent=2))
    else:
        print(format_text_report(checker, verbose=args.verbose))

    # Exit code based on risk
    score = checker.get_risk_score()
    if score <= 10:
        sys.exit(0)
    elif score <= 50:
        sys.exit(1)
    else:
        sys.exit(2)


if __name__ == "__main__":
    main()
```

## scripts/form_automation_builder.py (inlined — save as form_automation_builder.py to run)

```python
#!/usr/bin/env python3
"""
Form Automation Builder - Generates Playwright form-fill automation scripts.

Takes a JSON field specification and target URL, then produces a ready-to-run
Playwright script that fills forms, handles multi-step flows, and manages
file uploads.

No external dependencies - uses only Python standard library.
"""

import argparse
import json
import os
import sys
import textwrap
from datetime import datetime


SUPPORTED_FIELD_TYPES = {
    "text": "page.fill('{selector}', '{value}')",
    "password": "page.fill('{selector}', '{value}')",
    "email": "page.fill('{selector}', '{value}')",
    "textarea": "page.fill('{selector}', '{value}')",
    "select": "page.select_option('{selector}', value='{value}')",
    "checkbox": "page.check('{selector}')" if True else "page.uncheck('{selector}')",
    "radio": "page.check('{selector}')",
    "file": "page.set_input_files('{selector}', '{value}')",
    "click": "page.click('{selector}')",
}


def validate_fields(fields):
    """Validate the field specification format. Returns list of issues."""
    issues = []
    if not isinstance(fields, list):
        issues.append("Top-level structure must be a JSON array of field objects.")
        return issues

    for i, field in enumerate(fields):
        if not isinstance(field, dict):
            issues.append(f"Field {i}: must be a JSON object.")
            continue
        if "selector" not in field:
            issues.append(f"Field {i}: missing required 'selector' key.")
        if "type" not in field:
            issues.append(f"Field {i}: missing required 'type' key.")
        elif field["type"] not in SUPPORTED_FIELD_TYPES:
            issues.append(
                f"Field {i}: unsupported type '{field['type']}'. "
                f"Supported: {', '.join(sorted(SUPPORTED_FIELD_TYPES.keys()))}"
            )
        if field.get("type") not in ("checkbox", "radio", "click") and "value" not in field:
            issues.append(f"Field {i}: missing 'value' for type '{field.get('type', '?')}'.")

    return issues


def generate_field_action(field, indent=8):
    """Generate the Playwright action line for a single field."""
    ftype = field["type"]
    selector = field["selector"]
    value = field.get("value", "")
    label = field.get("label", selector)
    prefix = " " * indent

    lines = []
    lines.append(f'{prefix}# {label}')

    if ftype == "checkbox":
        if field.get("value", "true").lower() in ("true", "yes", "1", "on"):
            lines.append(f'{prefix}await page.check("{selector}")')
        else:
            lines.append(f'{prefix}await page.uncheck("{selector}")')
    elif ftype == "radio":
        lines.append(f'{prefix}await page.check("{selector}")')
    elif ftype == "click":
        lines.append(f'{prefix}await page.click("{selector}")')
    elif ftype == "select":
        lines.append(f'{prefix}await page.select_option("{selector}", value="{value}")')
    elif ftype == "file":
        lines.append(f'{prefix}await page.set_input_files("{selector}", "{value}")')
    else:
        # text, password, email, textarea
        lines.append(f'{prefix}await page.fill("{selector}", "{value}")')

    # Add optional wait_after
    wait_after = field.get("wait_after")
    if wait_after:
        lines.append(f'{prefix}await page.wait_for_selector("{wait_after}")')

    return "\n".join(lines)


def build_form_script(url, fields, output_format="script"):
    """Build a Playwright form automation script from the field specification."""

    issues = validate_fields(fields)
    if issues:
        return None, issues

    if output_format == "json":
        config = {
            "url": url,
            "fields": fields,
            "field_count": len(fields),
            "field_types": list(set(f["type"] for f in fields)),
            "has_file_upload": any(f["type"] == "file" for f in fields),
            "generated_at": datetime.now().isoformat(),
        }
        return config, None

    # Group fields into steps if step markers are present
    steps = {}
    for field in fields:
        step = field.get("step", 1)
        if step not in steps:
            steps[step] = []
        steps[step].append(field)

    multi_step = len(steps) > 1

    # Generate step functions
    step_functions = []
    for step_num in sorted(steps.keys()):
        step_fields = steps[step_num]
        actions = "\n".join(generate_field_action(f) for f in step_fields)

        if multi_step:
            fn = textwrap.dedent(f"""\
async def fill_step_{step_num}(page):
    \"\"\"Fill form step {step_num} ({len(step_fields)} fields).\"\"\"
    print(f"Filling step {step_num}...")
{actions}
    print(f"Step {step_num} complete.")
""")
        else:
            fn = textwrap.dedent(f"""\
async def fill_form(page):
    \"\"\"Fill form ({len(step_fields)} fields).\"\"\"
    print("Filling form...")
{actions}
    print("Form filled.")
""")
        step_functions.append(fn)

    step_functions_str = "\n\n".join(step_functions)

    # Generate main() call sequence
    if multi_step:
        step_calls = "\n".join(
            f"        await fill_step_{n}(page)" for n in sorted(steps.keys())
        )
    else:
        step_calls = "        await fill_form(page)"

    submit_selector = None
    for field in fields:
        if field.get("type") == "click" and field.get("is_submit"):
            submit_selector = field["selector"]
            break

    submit_block = ""
    if submit_selector:
        submit_block = textwrap.dedent(f"""\

        # Submit
        await page.click("{submit_selector}")
        await page.wait_for_load_state("networkidle")
        print("Form submitted.")
""")

    # auditor:ignore-start (requirements note in the generated script's docstring)
    script = textwrap.dedent(f'''\
#!/usr/bin/env python3
"""
Auto-generated Playwright form automation script.
Target: {url}
Fields: {len(fields)}
Steps: {len(steps)}
Generated: {datetime.now().isoformat()}

Requirements:
    pip install playwright
    playwright install chromium
"""

import asyncio
import random
from playwright.async_api import async_playwright

URL = "{url}"

USER_AGENTS = [
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
]


{step_functions_str}

async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        context = await browser.new_context(
            viewport={{"width": 1920, "height": 1080}},
            user_agent=random.choice(USER_AGENTS),
        )
        page = await context.new_page()

        await page.add_init_script(
            "Object.defineProperty(navigator, \'webdriver\', {{get: () => undefined}});"
        )

        print(f"Navigating to {{URL}}...")
        await page.goto(URL, wait_until="networkidle")

{step_calls}
{submit_block}
        print("Automation complete.")
        await browser.close()


if __name__ == "__main__":
    asyncio.run(main())
''')
    # auditor:ignore-end

    return script, None


def main():
    parser = argparse.ArgumentParser(
        description="Generate Playwright form-fill automation scripts from a JSON field specification.",
        epilog=textwrap.dedent("""\
Examples:
  %(prog)s --url https://example.com/signup --fields fields.json
  %(prog)s --url https://example.com/signup --fields fields.json --output fill_form.py
  %(prog)s --url https://example.com/signup --fields fields.json --json

Field specification format (fields.json):
  [
    {"selector": "#email", "type": "email", "value": "user@example.com", "label": "Email"},
    {"selector": "#password", "type": "password", "value": "s3cret"},
    {"selector": "#country", "type": "select", "value": "US"},
    {"selector": "#terms", "type": "checkbox", "value": "true"},
    {"selector": "#avatar", "type": "file", "value": "/path/to/photo.jpg"},
    {"selector": "button[type='submit']", "type": "click", "is_submit": true}
  ]

Supported field types: text, password, email, textarea, select, checkbox, radio, file, click

Multi-step forms: Add "step": N to each field to group into steps.
        """),
        formatter_class=argparse.RawDescriptionHelpFormatter,
    )
    parser.add_argument(
        "--url",
        required=True,
        help="Target form URL",
    )
    parser.add_argument(
        "--fields",
        required=True,
        help="Path to JSON file containing field specifications",
    )
    parser.add_argument(
        "--output",
        help="Output file path (default: stdout)",
    )
    parser.add_argument(
        "--json",
        action="store_true",
        dest="json_output",
        default=False,
        help="Output JSON configuration instead of Python script",
    )

    args = parser.parse_args()

    # Load fields
    fields_path = os.path.abspath(args.fields)
    if not os.path.isfile(fields_path):
        print(f"Error: Fields file not found: {fields_path}", file=sys.stderr)
        sys.exit(2)

    try:
        with open(fields_path, "r") as f:
            fields = json.load(f)
    except json.JSONDecodeError as e:
        print(f"Error: Invalid JSON in {fields_path}: {e}", file=sys.stderr)
        sys.exit(2)

    output_format = "json" if args.json_output else "script"
    result, errors = build_form_script(
        url=args.url,
        fields=fields,
        output_format=output_format,
    )

    if errors:
        print("Validation errors:", file=sys.stderr)
        for err in errors:
            print(f"  - {err}", file=sys.stderr)
        sys.exit(2)

    if args.json_output:
        output_text = json.dumps(result, indent=2)
    else:
        output_text = result

    if args.output:
        output_path = os.path.abspath(args.output)
        with open(output_path, "w") as f:
            f.write(output_text)
        if not args.json_output:
            os.chmod(output_path, 0o755)
        print(f"Written to {output_path}", file=sys.stderr)
        sys.exit(0)
    else:
        print(output_text)
        sys.exit(0)


if __name__ == "__main__":
    main()
```

## scripts/scraping_toolkit.py (inlined — save as scraping_toolkit.py to run)

```python
#!/usr/bin/env python3
"""
Scraping Toolkit - Generates Playwright scraping script skeletons.

Takes a URL pattern and CSS selectors as input and produces a ready-to-run
Playwright scraping script with pagination support, error handling, and
anti-detection patterns baked in.

No external dependencies - uses only Python standard library.
"""

import argparse
import json
import os
import sys
import textwrap
from datetime import datetime


def build_scraping_script(url, selectors, paginate=False, output_format="script"):
    """Build a Playwright scraping script from the given parameters."""

    selector_list = [s.strip() for s in selectors.split(",") if s.strip()]
    if not selector_list:
        return None, "No valid selectors provided."

    field_names = []
    for sel in selector_list:
        # Derive field name from selector: .product-title -> product_title
        name = sel.strip("#.[]()>:+~ ")
        name = name.replace("-", "_").replace(" ", "_").replace(".", "_")
        # Remove non-alphanumeric
        name = "".join(c if c.isalnum() or c == "_" else "" for c in name)
        if not name:
            name = f"field_{len(field_names)}"
        field_names.append(name)

    field_map = dict(zip(field_names, selector_list))

    if output_format == "json":
        config = {
            "url": url,
            "selectors": field_map,
            "pagination": {
                "enabled": paginate,
                "next_selector": "a:has-text('Next'), button:has-text('Next')",
                "max_pages": 50,
            },
            "anti_detection": {
                "random_delay_ms": [800, 2500],
                "user_agent_rotation": True,
                "viewport": {"width": 1920, "height": 1080},
            },
            "output": {
                "format": "jsonl",
                "deduplicate_by": field_names[0] if field_names else None,
            },
            "generated_at": datetime.now().isoformat(),
        }
        return config, None

    # Build Python script
    fields_dict_str = "{\n"
    for name, sel in field_map.items():
        fields_dict_str += f'        "{name}": "{sel}",\n'
    fields_dict_str += "    }"

    pagination_block = ""
    if paginate:
        pagination_block = textwrap.dedent("""\

        # --- Pagination ---
        async def scrape_all_pages(page, container, fields, next_sel, max_pages=50):
            all_items = []
            for page_num in range(max_pages):
                print(f"Scraping page {page_num + 1}...")
                items = await extract_items(page, container, fields)
                all_items.extend(items)

                next_btn = page.locator(next_sel)
                if await next_btn.count() == 0:
                    break
                try:
                    is_disabled = await next_btn.is_disabled()
                except Exception:
                    is_disabled = True
                if is_disabled:
                    break

                await next_btn.click()
                await page.wait_for_load_state("networkidle")
                await asyncio.sleep(random.uniform(0.8, 2.5))

            return all_items
""")

    main_call = "scrape_all_pages(page, CONTAINER, FIELDS, NEXT_SELECTOR)" if paginate else "extract_items(page, CONTAINER, FIELDS)"

    # auditor:ignore-start (requirements note in the generated script's docstring)
    script = textwrap.dedent(f'''\
#!/usr/bin/env python3
"""
Auto-generated Playwright scraping script.
Target: {url}
Generated: {datetime.now().isoformat()}

Requirements:
    pip install playwright
    playwright install chromium
"""

import asyncio
import json
import random
from playwright.async_api import async_playwright

# --- Configuration ---
URL = "{url}"
CONTAINER = "body"  # Adjust to the repeating item container selector
FIELDS = {fields_dict_str}
NEXT_SELECTOR = "a:has-text('Next'), button:has-text('Next')"

USER_AGENTS = [
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
]


async def extract_items(page, container_selector, field_map):
    """Extract structured data from repeating elements."""
    items = []
    cards = await page.query_selector_all(container_selector)
    for card in cards:
        item = {{}}
        for name, selector in field_map.items():
            el = await card.query_selector(selector)
            if el:
                item[name] = (await el.text_content() or "").strip()
            else:
                item[name] = None
        items.append(item)
    return items

{pagination_block}
async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        context = await browser.new_context(
            viewport={{"width": 1920, "height": 1080}},
            user_agent=random.choice(USER_AGENTS),
        )
        page = await context.new_page()

        # Remove WebDriver flag
        await page.add_init_script(
            "Object.defineProperty(navigator, \'webdriver\', {{get: () => undefined}});"
        )

        print(f"Navigating to {{URL}}...")
        await page.goto(URL, wait_until="networkidle")

        data = await {main_call}
        print(json.dumps(data, indent=2, ensure_ascii=False))

        await browser.close()


if __name__ == "__main__":
    asyncio.run(main())
''')
    # auditor:ignore-end

    return script, None


def main():
    parser = argparse.ArgumentParser(
        description="Generate Playwright scraping script skeletons from URL and selectors.",
        epilog=(
            "Examples:\n"
            "  %(prog)s --url https://example.com/products --selectors '.title,.price,.rating'\n"
            "  %(prog)s --url https://example.com/search --selectors '.name,.desc' --paginate\n"
            "  %(prog)s --url https://example.com --selectors '.item' --json\n"
            "  %(prog)s --url https://example.com --selectors '.item' --output scraper.py\n"
        ),
        formatter_class=argparse.RawDescriptionHelpFormatter,
    )
    parser.add_argument(
        "--url",
        required=True,
        help="Target URL to scrape",
    )
    parser.add_argument(
        "--selectors",
        required=True,
        help="Comma-separated CSS selectors for data fields (e.g. '.title,.price,.rating')",
    )
    parser.add_argument(
        "--paginate",
        action="store_true",
        default=False,
        help="Include pagination handling in generated script",
    )
    parser.add_argument(
        "--output",
        help="Output file path (default: stdout)",
    )
    parser.add_argument(
        "--json",
        action="store_true",
        dest="json_output",
        default=False,
        help="Output JSON configuration instead of Python script",
    )

    args = parser.parse_args()

    output_format = "json" if args.json_output else "script"
    result, error = build_scraping_script(
        url=args.url,
        selectors=args.selectors,
        paginate=args.paginate,
        output_format=output_format,
    )

    if error:
        print(f"Error: {error}", file=sys.stderr)
        sys.exit(2)

    if args.json_output:
        output_text = json.dumps(result, indent=2)
    else:
        output_text = result

    if args.output:
        output_path = os.path.abspath(args.output)
        with open(output_path, "w") as f:
            f.write(output_text)
        if not args.json_output:
            os.chmod(output_path, 0o755)
        print(f"Written to {output_path}", file=sys.stderr)
        sys.exit(0)
    else:
        print(output_text)
        sys.exit(0)


if __name__ == "__main__":
    main()
```
