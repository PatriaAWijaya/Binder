---
name: mobile-release
description: "Use when shipping an iOS or Android app update to the App Store or Google Play — Apple or Google rejected or warned about a build (ITMS-91053 privacy manifest, required reason API, missing usage description, target API level, 16 KB page size, exported activity, SMS or call log permission, Data safety), a readiness check before submitting a release, or whether to pause, halt or widen a phased rollout from crash rate or ANR rate. Checks the project with stdlib scripts."
argument-hint: "[ios project dir | android project dir | rollout.csv]"
license: MIT
metadata:
  version: 1.0.0
  build_pattern: "Three deterministic stdlib scripts (iOS privacy manifest and purpose-string check, Android Play release check, staged-rollout gate) with blocking exit codes; rules cited to Apple's Bundle Resources and App Store Connect documentation, Apple Upcoming Requirements, developer.android.com target-SDK and 16 KB page-size pages and the Android Developers Blog on Play core vitals"
  distinct_from: "app-store-optimization (store listing, keywords, conversion; this gates the binary and the rollout); ship-gate (pre-production audit for web services); release-management advice in senior-devops (CI/CD, not store review)"
---

## Note on inlined files (BINDER)

This skill ships as a single file. Every file the text below names is inlined further down as a section with the same name — read that section when the text says to read the file. Nothing was removed; only the file references were rewritten to point at the sections. To run a command that names an inlined file, save that section to the same relative path first.

Inlined files:
- `references/ios_submission_rules.md`
- `references/play_release_rules.md`
- `references/staged_rollout_gates.md`
- `assets/release_checklist.md`
- `assets/rollout.example.csv`
- `scripts/android_release_check.py`
- `scripts/ios_privacy_manifest_check.py`
- `scripts/rollout_gate.py`

Save the scripts together in one folder before running them.

## Note on excluded files (BINDER)

The following files from the upstream skill were NOT bundled, for the reasons given. References to them in the text below were rewritten to point here.

- `hooks/hooks.json` — EXCLUDED: plugin/group hook harness (router manifest + shared router); BINDER has no Claude Code hook harness.
- `hooks/skill_router.py` — EXCLUDED: plugin/group hook harness (router manifest + shared router); BINDER has no Claude Code hook harness.
- `hooks/skill_routes.json` — EXCLUDED: plugin/group hook harness (router manifest + shared router); BINDER has no Claude Code hook harness.

References to other skills (paths starting with `../` or naming another skill) are left as written; they resolve to that skill's own staged file in the catalog.


# Mobile Release

> **Portability:** 3 stdlib Python scripts. They read project files only. No network, no store API calls.
> **Rules verified 2026-11-17.** Store rules move every year; each script prints the date its table was checked.

Most store rejections and bad rollouts come from a short list of mechanical
misses: an API Apple requires a reason for, a purpose string that was never
added, a targetSdk one level behind, a receiver without `android:exported`,
a crash spike that was widened to 50% because nobody compared it with the last
release. This skill checks each one before it costs a review cycle.

## Workflow

```bash
# 1 - iOS: required-reason APIs vs PrivacyInfo.xcprivacy, purpose strings, SDK manifests
python3 the `scripts/ios_privacy_manifest_check.py` section below --project ios/
# 2 - Android: Play target API level, exported components, declaration permissions, 16 KB pages
python3 the `scripts/android_release_check.py` section below --project android/ --form-factor phone
# 3 - During rollout: compare the new release with the last one, then widen, hold or halt
python3 the `scripts/rollout_gate.py` section below --input rollout.csv
```

**Step 1** finds code that uses a required-reason API category (file
timestamps, system boot time, disk space, active keyboards, UserDefaults) and
checks the app manifest declares it with a reason Apple lists for that
category. It blocks invalid and SDK-only reasons, a framework used without its
`NS...UsageDescription` (Info.plist or `INFOPLIST_KEY_` build setting), and
warns when a vendored SDK ships no manifest of its own. Pick the reason that
is **true**; an upload that passes is not proof the reason is right.

**Step 2** reads targetSdk from Gradle (including Capacitor `variables.gradle`
and version catalogs) and applies Play's dated rule for the form factor. It
blocks debuggable builds and intent-filter components with no
`android:exported`, and lists permissions that need a Play Console declaration
before release (background location, SMS, all-files access, exact alarms,
foreground service types).

**Step 3** needs counts, not percentages: users and crashed users for the
baseline and the new release. It halts on Play's bad-behavior thresholds or a
statistically significant regression, and holds when the regression is not yet
significant or the release has too few users.

## Hard rules

- **Pick the reason code the stated use supports.** When the user says how the API is used, name the one matching code (for example C617.1 for timestamps of files in the app container); ask only when the use is unknown.
- **A BLOCKER means do not submit.** Fix it, re-run, then upload.
- **Never declare a reason code to make the check pass.** Ask what the code does with the API, then pick the reason.
- **The app's manifest cannot cover an SDK.** Update the SDK to a version that ships its own manifest.
- **Never widen a rollout on a percentage alone.** Feed the gate counts for both releases.
- **iOS cannot roll back.** A paused phased release is still downloadable by hand; plan the fix or pull the build.
- **Re-check dates.** If today is past a date in a script's rule table, confirm against the official page in the references.

## Scripts

| Script | Role | Exit codes |
|---|---|---|
| the `scripts/ios_privacy_manifest_check.py` section below | Required-reason APIs, reason codes, purpose strings, SDK manifests, tracking keys | 0 · 2 warnings · 3 bad input · 4 blocked |
| the `scripts/android_release_check.py` section below | Target API level by date and form factor, exported, debuggable, declarations, 16 KB | 0 · 2 warnings · 3 bad input · 4 blocked |
| the `scripts/rollout_gate.py` section below | PROCEED / HOLD / HALT from crash and ANR counts vs baseline | 0 proceed · 2 hold · 3 bad input · 4 halt |

All support `--help`, `--sample` and `--output json`.

## References and assets

- the `references/ios_submission_rules.md` section below: privacy manifests, reason codes, purpose strings, SDK and Xcode minimums (7 sources)
- the `references/play_release_rules.md` section below: target API levels, exported, declarations, Data safety, 16 KB pages (7 sources)
- the `references/staged_rollout_gates.md` section below: phased vs staged rollout, vitals thresholds, the regression test (6 sources)
- the `assets/rollout.example.csv` section below: input format for the gate
- the `assets/release_checklist.md` section below: submission and rollout sign-off

## references/ios_submission_rules.md (inlined)

# iOS submission rules the gate checks

Rules verified 2026-11-17 against the Apple pages below. Confidence: 🟢 read on the official page this session, 🟡 official but not re-read this session, 🔴 practitioner consensus.

## Required-reason APIs and privacy manifests

- 🟢 Since **May 1, 2024**, App Store Connect does not accept apps that use a required-reason API without describing the reason in the privacy manifest. [1]
- 🟢 Each executable or dynamic library that uses one needs its own manifest in its bundle; **an SDK cannot rely on the app's manifest, and the app cannot cover an SDK.** [1]
- 🟢 The declared reasons must be accurate; the data may be used only for the declared reasons and never for tracking. [1]

| Category | APIs (examples) | Reasons | SDK-only |
|---|---|---|---|
| FileTimestamp | `creationDate`, `modificationDate`, `fileModificationDate`, `contentModificationDateKey`, `creationDateKey`, `stat`, `fstat`, `lstat`, `getattrlist*` | DDA9.1 display to user · C617.1 own container · 3B52.1 user-granted files | 0A2A.1 |
| SystemBootTime | `systemUptime`, `mach_absolute_time()` | 35F9.1 elapsed time · 8FFB.1 absolute event timestamps · 3D61.1 user bug report | - |
| DiskSpace | `volumeAvailableCapacityKey` and variants, `volumeTotalCapacityKey`, `systemFreeSize`, `systemSize`, `statfs`, `statvfs` | 85F4.1 display · E174.1 check before writing · 7D9E.1 user bug report · B728.1 health research | - |
| ActiveKeyboards | `activeInputModes` | 3EC4.1 keyboard app · 54BD.1 adapt text-field UI | - |
| UserDefaults | `UserDefaults` | CA92.1 app only · 1C8F.1 App Group · AC6B.1 MDM managed config | C56D.1 |

Source: Apple's `NSPrivacyAccessedAPIType` page [2]. Most reasons forbid sending the derived data off-device; read the full text before choosing.

**Common misreadings the script targets**
- Declaring `E174.1` (a DiskSpace reason) under FileTimestamp: the code is valid only in its own category.
- Copying an SDK's `C56D.1` or `0A2A.1` into the app manifest.
- `@AppStorage` is UserDefaults underneath (🔴 widely reported; the script treats it as usage).
- `PHAsset.creationDate` is not a file timestamp API; the script only matches FileManager/URL resource keys and the C calls.

## Tracking keys

- 🟡 `NSPrivacyTracking` says whether the app or SDK tracks as defined by App Tracking Transparency; `NSPrivacyTrackingDomains` lists the domains it contacts for tracking. Domains with tracking false is a contradiction the script flags. [3]
- 🟡 `NSPrivacyCollectedDataTypes` should agree with the App Store privacy "nutrition label". [3]

## Purpose strings

- 🟡 An app that requests a protected resource without the matching `NS...UsageDescription` key is terminated by the system at the request, and App Review guideline 5.1.1 requires a clear purpose string. [4][5]
- 🟢 Xcode projects that generate Info.plist store these as `INFOPLIST_KEY_<key>` build settings in `project.pbxproj`; the script reads both.

## Platform minimums (Apple Upcoming Requirements) [6]

- 🟢 Since **April 28, 2026**: uploads must be built with **Xcode 26 or later** using an iOS/iPadOS/tvOS/visionOS/watchOS **26 SDK**.
- 🟢 Since **September 9, 2026**: iOS and iPadOS uploads must target **iOS 13 or later**.
- 🟢 Age-rating questions had to be answered by **January 31, 2026** to avoid interruption when submitting updates.
- 🟢 Since **February 17, 2025**: apps without verified DSA trader status are removed from the EU storefronts.

## Sources

1. Apple, "Describing use of required reason API", developer.apple.com/documentation/bundleresources/describing-use-of-required-reason-api
2. Apple, "NSPrivacyAccessedAPIType", developer.apple.com/documentation/bundleresources/app-privacy-configuration/nsprivacyaccessedapitypes/nsprivacyaccessedapitype
3. Apple, "Privacy manifest files", developer.apple.com/documentation/bundleresources/privacy-manifest-files
4. Apple, "Requesting access to protected resources", developer.apple.com/documentation/uikit/requesting-access-to-protected-resources
5. Apple, App Review Guidelines 5.1.1 Data Collection and Storage, developer.apple.com/app-store/review/guidelines/
6. Apple, "Upcoming Requirements", developer.apple.com/news/upcoming-requirements/
7. Apple WWDC23 session 10060, "Get started with privacy manifests"

## references/play_release_rules.md (inlined)

# Google Play release rules the gate checks

Rules verified 2026-11-17. 🟢 read on the official page this session, 🟡 official but not re-read this session, 🔴 practitioner consensus.

## Target API level [1][2]

🟢 From **August 31, 2026**, new apps and app updates must target:

| Form factor | Minimum targetSdk |
|---|---|
| Phone and tablet | 36 (Android 16) |
| Wear OS, Android Automotive OS | 35 |
| Android TV, Android XR | 34 |

- 🟢 Existing apps must target **35 or higher** to stay available to new users on devices running a newer Android version than the app targets.
- 🟢 An extension to **November 1, 2026** could be requested in Play Console.
- 🟢 Permanently private apps for one organisation are exempt.
- The script's rule table starts on 2026-08-31. Before that date, or after the next annual raise (usually announced for late August), re-read [1].

## Manifest

- 🟡 Apps targeting **Android 12 (API 31)** or higher must set `android:exported` on every activity, service and receiver with an intent filter, or the app cannot be installed. [3]
- 🟡 Play does not accept APKs or bundles with `android:debuggable="true"`. [4]
- 🔴 App-wide `usesCleartextTraffic="true"` is a security review flag; scope cleartext per domain with a network security config. [5]

## Permissions that need a declaration [6]

🟡 Play's sensitive-permission policies require a Play Console declaration (sometimes with a demo video) before release for: SMS and Call Log permissions, `ACCESS_BACKGROUND_LOCATION`, `MANAGE_EXTERNAL_STORAGE`, `QUERY_ALL_PACKAGES`, `REQUEST_INSTALL_PACKAGES`, exact alarms, full-screen intents, accessibility and VPN services, photo and video permissions, and each foreground service type. The script lists them; the Console decides.

The Data safety form must describe data the app and its SDKs collect or share; a new location or contacts permission is the usual reason it goes stale. [7]

## 16 KB memory pages [8]

- 🟢 Apps targeting Android 15 (API 35) and higher must support 16 KB page sizes on 64-bit devices. **From February 1, 2027**, updates that do not cannot be released.
- 🟢 AGP **8.5.1+** and NDK **r28+** produce compatible builds by default; verify with `zipalign -c -P 16 -v 4 app.apk`. A prebuilt `.so` is compatible when every `LOAD` segment has `align 2**14`; the script reads the ELF headers of `.so` files in the project and names any below 16384.

## Sources

1. Android Developers, "Meet Google Play's target API level requirement", developer.android.com/google/play/requirements/target-sdk
2. Play Console Help, "Target API level requirements for Google Play apps", support.google.com/googleplay/android-developer/answer/11926878
3. Android Developers, "Behavior changes: apps targeting Android 12", developer.android.com/about/versions/12/behavior-changes-12
4. Android Developers, "Prepare your app for release", developer.android.com/studio/publish/preparing
5. Android Developers, "Network security configuration", developer.android.com/privacy-and-security/security-config
6. Google Play Developer Policy Center, "Permissions and APIs that Access Sensitive Information", play.google/developer-content-policy/
7. Play Console Help, "Provide information for Google Play's Data safety section", support.google.com/googleplay/android-developer/answer/10787469
8. Android Developers, "Support 16 KB page sizes", developer.android.com/guide/practices/page-sizes

## references/staged_rollout_gates.md (inlined)

# Staged and phased rollout gates

Verified 2026-11-17. 🟢 read on the official page this session, 🟡 official not re-read, 🔴 practice.

## The two mechanisms differ

| | iOS phased release [1] | Android staged rollout [2] |
|---|---|---|
| Percentages | 🟢 Fixed: 1, 2, 5, 10, 20, 50, 100% over 7 days | Set by you at each step |
| Stop | 🟢 Pause up to 30 days (any number of times), or release to all | 🟡 Halt; resume or replace with a new version code |
| Who still gets it | 🟢 Anyone can download it manually while paused | 🟡 Users already updated keep it |
| Applies to | Automatic updates only | New and updating users in the chosen fraction |

Neither store rolls a user back. A bad iOS build stays in the hands of everyone who downloaded it, so the gate's job is to stop early.

## Play core vitals [3]

🟢 Bad-behavior thresholds: user-perceived crash rate **1.09%**, user-perceived ANR rate **0.47%** across all devices, and **8%** on any single phone model. Above them an app can lose visibility, and a per-device breach can bring a store-listing warning on that model. The gate halts when the one-sided 95% Wilson lower bound of the release's rate is at or above these values, regardless of baseline; a rate above the line whose bound is below it is a hold, so 1 crash among 40 users does not halt a 1% rollout. The per-device check has no counts, so it halts only once `--min-users` is reached.

Play computes these as daily users who experienced the event over daily active users. Feeding the gate per-release user counts from Play Console Android vitals (or your crash reporter, same definition for both releases) keeps the comparison like for like.

## The regression test

A rate on 800 users means little: 2 crashes is 0.25%, 1 crash is 0.125%. The gate therefore
1. holds below `--min-users` (default 1000), even when the test reports a significant regression, because the normal approximation behind it needs the counts,
2. compares the new release with the baseline using a one-sided two-proportion z-test [4],
3. halts only when the relative worsening is above `--max-regression` (default 25%) **and** p < `--alpha` (default 0.05); holds when it is above but not significant.

Defaults are judgement calls (🔴), state them when you report a decision. Repeated looks at a growing sample inflate false alarms [5]; that is acceptable for a HOLD, which costs a day, but each stage and each metric is another look at the same alpha, so over a six-stage rollout the chance of at least one false HALT is well above 5%; lower `--alpha` where a false HALT is expensive. The staged cohort is also not a random sample (early stages over-represent users on auto-update and recent devices), so treat a borderline regression as a reason to look at the crash clusters, not as proof. Google's SRE canary guidance makes the same trade: compare canary and control on the same metric, over a population large enough to detect the difference you care about [6].

## Sources

1. App Store Connect Help, "Release a version update in phases", developer.apple.com/help/app-store-connect/update-your-app/release-a-version-update-in-phases
2. Play Console Help, "Release app updates with staged rollouts", support.google.com/googleplay/android-developer/answer/6346149
3. Android Developers Blog, "Raising the bar on technical quality on Google Play" (Oct 2022), android-developers.googleblog.com/2022/10/raising-bar-on-technical-quality-on-google-play.html; Android vitals overview, developer.android.com/topic/performance/vitals
4. NIST/SEMATECH e-Handbook of Statistical Methods, 7.3.3 "How can we determine whether two processes produce the same proportion of defectives?"
5. Armitage, McPherson & Rowe (1969), "Repeated significance tests on accumulating data", JRSS A 132(2)
6. Google, The Site Reliability Workbook, ch. 16 "Canarying Releases", sre.google/workbook/canarying-releases/

## assets/release_checklist.md (inlined)

# Mobile release sign-off

Release: ________  Platform: iOS / Android  Owner: ________  Date: ________

## Before upload
- [ ] `ios_privacy_manifest_check.py` exit 0 or 2, every WARN read (iOS)
- [ ] Each declared reason code matches what the code does (named reviewer: ________)
- [ ] Vendored SDKs on versions that ship their own PrivacyInfo.xcprivacy
- [ ] App Store privacy label matches NSPrivacyCollectedDataTypes
- [ ] `android_release_check.py` exit 0 or 2 for the date of submission (Android)
- [ ] Play Console declarations filed for every DECLARATION_REQUIRED permission
- [ ] Data safety form updated for new permissions or SDKs
- [ ] Native libraries 16 KB aligned (`zipalign -c -P 16 -v 4 app.apk`)

## Rollout
- [ ] Baseline release and its crash/ANR counts recorded
- [ ] Gate run at each step; result pasted below
- [ ] Halt owner on call for the first 48 hours: ________

| Step | Date | Users | Crash % | ANR % | Gate | Decision by |
|---|---|---|---|---|---|---|
| | | | | | | |

## assets/rollout.example.csv (inlined)

```csv
release,platform,rollout_pct,users,crashed_users,anr_users,worst_device_crash_pct
baseline 4.11.0,android,100,412000,1480,1050,2.1
4.12.0,android,5,21800,131,49,3.4
```

## scripts/android_release_check.py (inlined — save as android_release_check.py to run)

```python
#!/usr/bin/env python3
"""Check an Android project against Google Play's release rules before upload.

Reads the Gradle build files and AndroidManifest.xml files of a project
(native, React Native, Flutter or Capacitor) and reports what would stop or
delay a Play release.

Findings
  TARGET_SDK_TOO_LOW    targetSdk below Play's level for new apps and updates
                        on the given date and form factor                   BLOCKER
  NOT_DISCOVERABLE      existing app below the level that keeps it visible to
                        new users on newer devices                           WARN
  EXPORTED_MISSING      component with an intent-filter and no
                        android:exported, targetSdk >= 31 (install fails)    BLOCKER
  DEBUGGABLE            android:debuggable="true" in a release manifest      BLOCKER
  CLEARTEXT_TRAFFIC     android:usesCleartextTraffic="true"                  WARN
  EXPORTED_UNPROTECTED  exported service/receiver/provider with no
                        android:permission                                   WARN
  DECLARATION_REQUIRED  permission that needs a Play Console declaration form
                        or policy review before release                      WARN
  PAGE_SIZE_16KB        native code and targetSdk >= 35: must support 16 KB
                        pages; updates without it are refused from
                        2027-02-01                                           WARN
  DATA_SAFETY_REVIEW    sensitive permission: check the Data safety form
                        declares the matching data type                     INFO

targetSdk is read from build.gradle(.kts), gradle.properties,
variables.gradle (Capacitor), libs.versions.toml or the manifest. When it is
set through a variable this script cannot resolve, pass --target-sdk.

Exit codes: 0 clean, 2 warnings only, 3 bad input, 4 blocked.
Rules verified against developer.android.com on 2026-11-17; re-check the Play
Console Help page for dates after that.
Deterministic, stdlib only, no network.
"""
import argparse
import datetime as dt
import json
import os
import re
import sys
import xml.etree.ElementTree as ET

RULES_VERIFIED = "2026-11-17"
EXIT = {"CLEAN": 0, "WARNINGS": 2, "BAD_INPUT": 3, "BLOCKED": 4}
ANDROID_NS = "{http://schemas.android.com/apk/res/android}"
SKIP_DIRS = {".git", "build", "node_modules", ".gradle", ".dart_tool", "Pods", "ios"}

# (effective_from, new_and_updates by form factor, existing apps visible to new users, extension_until)
TARGET_RULES = [
    (dt.date(2026, 8, 31),
     {"phone": 36, "tablet": 36, "wear": 35, "automotive": 35, "tv": 34, "xr": 34},
     35, dt.date(2026, 11, 1)),
]
PAGE_SIZE_DEADLINE = dt.date(2027, 2, 1)

DECLARATION = {
    "android.permission.READ_SMS": "SMS and Call Log permissions policy: declaration form, allowed only for default handlers or listed exceptions",
    "android.permission.SEND_SMS": "SMS and Call Log permissions policy",
    "android.permission.RECEIVE_SMS": "SMS and Call Log permissions policy",
    "android.permission.RECEIVE_MMS": "SMS and Call Log permissions policy",
    "android.permission.READ_CALL_LOG": "SMS and Call Log permissions policy",
    "android.permission.WRITE_CALL_LOG": "SMS and Call Log permissions policy",
    "android.permission.PROCESS_OUTGOING_CALLS": "SMS and Call Log permissions policy",
    "android.permission.ACCESS_BACKGROUND_LOCATION": "location permissions declaration with a video of the feature",
    "android.permission.MANAGE_EXTERNAL_STORAGE": "All files access declaration",
    "android.permission.QUERY_ALL_PACKAGES": "package visibility (broad app visibility) declaration",
    "android.permission.REQUEST_INSTALL_PACKAGES": "request install packages declaration",
    "android.permission.USE_EXACT_ALARM": "exact alarm policy: only for alarm, timer or calendar apps",
    "android.permission.USE_FULL_SCREEN_INTENT": "full-screen intent declaration (calling and alarm apps)",
    "android.permission.BIND_ACCESSIBILITY_SERVICE": "AccessibilityService API declaration",
    "android.permission.BIND_VPN_SERVICE": "VpnService declaration",
    "android.permission.READ_MEDIA_IMAGES": "photo and video permissions policy (use the photo picker unless core)",
    "android.permission.READ_MEDIA_VIDEO": "photo and video permissions policy (use the photo picker unless core)",
}
FGS_PREFIX = "android.permission.FOREGROUND_SERVICE_"
DATA_SAFETY = {
    "android.permission.ACCESS_FINE_LOCATION": "Location: precise location",
    "android.permission.ACCESS_COARSE_LOCATION": "Location: approximate location",
    "android.permission.ACCESS_BACKGROUND_LOCATION": "Location (background)",
    "android.permission.READ_CONTACTS": "Contacts",
    "android.permission.READ_CALENDAR": "Calendar events",
    "android.permission.RECORD_AUDIO": "Audio: voice or sound recordings (if recordings leave the device)",
    "android.permission.CAMERA": "Photos and videos (if captures leave the device)",
    "android.permission.BODY_SENSORS": "Health and fitness",
    "android.permission.ACTIVITY_RECOGNITION": "Health and fitness: fitness info",
    "android.permission.READ_PHONE_STATE": "Device or other IDs",
    "android.permission.GET_ACCOUNTS": "Personal info: email address / user IDs",
}

SAMPLE = {
    "app/build.gradle.kts": 'android {\n  namespace = "com.example.app"\n  defaultConfig {\n    minSdk = 24\n    targetSdk = 35\n  }\n  externalNativeBuild { cmake { path = file("src/main/cpp/CMakeLists.txt") } }\n}\n',
    "app/src/main/AndroidManifest.xml": (
        '<manifest xmlns:android="http://schemas.android.com/apk/res/android">\n'
        '  <uses-permission android:name="android.permission.ACCESS_FINE_LOCATION"/>\n'
        '  <uses-permission android:name="android.permission.ACCESS_BACKGROUND_LOCATION"/>\n'
        '  <uses-permission android:name="android.permission.FOREGROUND_SERVICE_LOCATION"/>\n'
        '  <application android:usesCleartextTraffic="true">\n'
        '    <activity android:name=".MainActivity" android:exported="true">\n'
        '      <intent-filter><action android:name="android.intent.action.MAIN"/></intent-filter>\n'
        '    </activity>\n'
        '    <receiver android:name=".BootReceiver">\n'
        '      <intent-filter><action android:name="android.intent.action.BOOT_COMPLETED"/></intent-filter>\n'
        '    </receiver>\n'
        '  </application>\n'
        '</manifest>\n'),
}


def walk(root):
    for dirpath, dirnames, filenames in os.walk(root):
        dirnames[:] = [d for d in dirnames if d not in SKIP_DIRS]
        for name in filenames:
            yield os.path.join(dirpath, name)


def read(path):
    with open(path, encoding="utf-8", errors="replace") as fh:
        return fh.read()


def find_sdk(files, root):
    """Return {'targetSdk': int|None, 'minSdk': ..., 'source': ...}."""
    found = {}
    gradle = [f for f in files if f.endswith((".gradle", ".gradle.kts"))]
    props = [f for f in files if f.endswith(("gradle.properties", "libs.versions.toml"))]
    var_pat = re.compile(r"\b(targetSdk(?:Version)?|minSdk(?:Version)?|compileSdk(?:Version)?)\b\s*[=:]?\s*\(?\s*([\w.\[\]'\"$]+)")
    variables = {}
    for f in gradle + props:
        for m in re.finditer(r"\b([A-Za-z_][\w.-]*)\s*=\s*['\"]?(\d{2})['\"]?\s*$", read(f), re.M):
            variables[m.group(1)] = int(m.group(2))
    for f in sorted(gradle, key=lambda p: ("app" not in p.split(os.sep), p)):
        for m in var_pat.finditer(read(f)):
            key = m.group(1).replace("Version", "")
            raw = m.group(2).strip("'\"()")
            val = int(raw) if raw.isdigit() else None
            if val is None:
                tail = re.split(r"[.\[]", raw.replace("]", "").replace("'", "").replace('"', ""))[-1]
                val = variables.get(tail) or variables.get(raw)
            if key not in found and val is not None:
                found[key] = (val, os.path.relpath(f, root))
    return found


def elf_min_load_align(path):
    """Smallest p_align of PT_LOAD segments in an ELF file, or None if not ELF."""
    import struct
    try:
        with open(path, "rb") as fh:
            head = fh.read(64)
            if head[:4] != b"\x7fELF":
                return None
            is64 = head[4] == 2
            end = "<" if head[5] == 1 else ">"
            if is64:
                phoff, = struct.unpack(end + "Q", head[32:40])
                phentsize, phnum = struct.unpack(end + "HH", head[54:58])
            else:
                phoff, = struct.unpack(end + "I", head[28:32])
                phentsize, phnum = struct.unpack(end + "HH", head[42:46])
            aligns = []
            for i in range(phnum):
                fh.seek(phoff + i * phentsize)
                ph = fh.read(phentsize)
                ptype, = struct.unpack(end + "I", ph[:4])
                if ptype != 1:
                    continue
                align = struct.unpack(end + "Q", ph[48:56])[0] if is64 else struct.unpack(end + "I", ph[28:32])[0]
                aligns.append(align)
            return min(aligns) if aligns else None
    except (OSError, struct.error):
        return None


def find_manifests(files):
    return [f for f in files if os.path.basename(f) == "AndroidManifest.xml"
            and ("src" + os.sep + "debug") not in f and ("src" + os.sep + "androidTest") not in f]


def rule_for(date):
    rule = None
    for r in TARGET_RULES:
        if date >= r[0]:
            rule = r
    return rule


def check(root, form, on, target_override=None):
    findings = []

    def add(sev, code, msg, where=None):
        findings.append({"severity": sev, "code": code, "message": msg, "where": where})

    files = list(walk(root))
    sdk = find_sdk(files, root)
    manifests = find_manifests(files)
    if not manifests and not sdk:
        raise ValueError("no Gradle files or AndroidManifest.xml found; point --project at the Android project (the folder with settings.gradle)")
    perms = set()
    for mf in manifests:
        rel = os.path.relpath(mf, root)
        try:
            tree = ET.parse(mf).getroot()
        except ET.ParseError as exc:
            raise ValueError(f"cannot parse {rel}: {exc}")
        uses_sdk = tree.find("uses-sdk")
        if uses_sdk is not None and "targetSdk" not in sdk:
            v = uses_sdk.get(ANDROID_NS + "targetSdkVersion")
            if v and v.isdigit():
                sdk["targetSdk"] = (int(v), rel)
        for up in tree.iter("uses-permission"):
            perms.add(up.get(ANDROID_NS + "name", ""))
        for up in tree.iter("uses-permission-sdk-23"):
            perms.add(up.get(ANDROID_NS + "name", ""))
        app = tree.find("application")
        if app is None:
            continue
        if app.get(ANDROID_NS + "debuggable") == "true":
            add("BLOCKER", "DEBUGGABLE", "android:debuggable=\"true\"; Play rejects debuggable release builds", rel)
        if app.get(ANDROID_NS + "usesCleartextTraffic") == "true":
            add("WARN", "CLEARTEXT_TRAFFIC", "cleartext HTTP allowed app-wide; scope it with a network security config instead", rel)
        for kind in ("activity", "activity-alias", "service", "receiver", "provider"):
            for comp in app.iter(kind):
                name = comp.get(ANDROID_NS + "name", "?")
                exported = comp.get(ANDROID_NS + "exported")
                has_filter = comp.find("intent-filter") is not None
                comp_tag = f"<{kind} {name}>"
                if has_filter and exported is None:
                    comp_tag_msg = f"{comp_tag} has an intent-filter and no android:exported"
                    findings.append({"severity": "PENDING_EXPORTED", "code": "EXPORTED_MISSING", "message": comp_tag_msg, "where": rel})
                if exported == "true" and kind in ("service", "receiver", "provider") and not comp.get(ANDROID_NS + "permission"):
                    add("WARN", "EXPORTED_UNPROTECTED", f"{comp_tag} is exported with no android:permission; any app can call it", rel)

    target = target_override if target_override is not None else (sdk.get("targetSdk", (None, None))[0])
    target_src = "--target-sdk" if target_override is not None else sdk.get("targetSdk", (None, None))[1]
    if target is None:
        raise ValueError("targetSdk not found or set through a variable this script cannot resolve; pass --target-sdk N")

    for f in findings:
        if f["severity"] == "PENDING_EXPORTED":
            if target >= 31:
                f["severity"] = "BLOCKER"
                f["message"] += "; required from targetSdk 31, the APK will not install"
            else:
                f["severity"] = "INFO"
                f["message"] += "; set it before raising targetSdk to 31+"

    rule = rule_for(on)
    rule_info = None
    if rule is None:
        add("INFO", "NO_RULE_FOR_DATE", f"this script's rule table starts {TARGET_RULES[0][0]}; check the Play Console Help page for {on}")
    else:
        start, levels, existing, ext = rule
        need = levels[form]
        rule_info = {"effective_from": str(start), "required_for_new_and_updates": need, "existing_visible_to_new_users": existing, "extension_until": str(ext)}
        if target < need:
            note = f" (an extension to {ext} can be requested in Play Console)" if on < ext else ""
            add("BLOCKER", "TARGET_SDK_TOO_LOW", f"targetSdk {target} < {need} required for new apps and updates ({form}) since {start}{note}", target_src)
        if target < existing:
            add("WARN", "NOT_DISCOVERABLE", f"targetSdk {target} < {existing}: the live app is hidden from new users on newer Android versions", target_src)

    for p in sorted(perms):
        if p in DECLARATION:
            add("WARN", "DECLARATION_REQUIRED", f"{p.split('.')[-1]}: {DECLARATION[p]}")
        elif p.startswith(FGS_PREFIX):
            add("WARN", "DECLARATION_REQUIRED", f"{p.split('.')[-1]}: foreground service type must be declared in Play Console (App content) with a use-case and video")
        if p in DATA_SAFETY:
            add("INFO", "DATA_SAFETY_REVIEW", f"{p.split('.')[-1]}: Data safety form should cover '{DATA_SAFETY[p]}' if that data is collected or shared")

    sos = [f for f in files if f.endswith(".so")]
    native = bool(sos) or any(
        f.endswith((".gradle", ".gradle.kts")) and re.search(r"externalNativeBuild|ndkVersion|cmake\s*\{|ndkBuild", read(f)) for f in files)
    if native and target >= 35:
        bad = []
        for so in sos:
            align = elf_min_load_align(so)
            if align is not None and align < 16384:
                bad.append(f"{os.path.relpath(so, root)} (align {align})")
        if bad:
            add("WARN", "PAGE_SIZE_16KB", f"{len(bad)} prebuilt .so not 16 KB aligned: {', '.join(bad[:5])}; get 16 KB builds of these libraries. Updates without 16 KB support cannot be released from {PAGE_SIZE_DEADLINE}")
        else:
            add("WARN", "PAGE_SIZE_16KB", f"native code found: build with AGP 8.5.1+ and NDK r28+ and verify the APK with `zipalign -c -P 16 -v 4 app.apk`; updates without 16 KB support cannot be released from {PAGE_SIZE_DEADLINE}")

    blocked = any(x["severity"] == "BLOCKER" for x in findings)
    warned = any(x["severity"] == "WARN" for x in findings)
    return {
        "verdict": "BLOCKED" if blocked else ("WARNINGS" if warned else "CLEAN"),
        "rules_verified": RULES_VERIFIED,
        "date": str(on),
        "form_factor": form,
        "targetSdk": target,
        "targetSdk_source": target_src,
        "minSdk": sdk.get("minSdk", (None,))[0],
        "rule": rule_info,
        "manifests": [os.path.relpath(m, root) for m in manifests],
        "findings": findings,
    }


def render(res):
    out = [f"Android release check: {res['verdict']}  (rules verified {res['rules_verified']}, evaluated for {res['date']}, {res['form_factor']})",
           f"targetSdk {res['targetSdk']} from {res['targetSdk_source']}; minSdk {res['minSdk']}"]
    if res["rule"]:
        r = res["rule"]
        out.append(f"Play rule since {r['effective_from']}: new apps and updates >= {r['required_for_new_and_updates']}; existing apps >= {r['existing_visible_to_new_users']} to stay visible to new users")
    out.append("")
    order = {"BLOCKER": 0, "WARN": 1, "INFO": 2}
    for f in sorted(res["findings"], key=lambda x: order[x["severity"]]):
        out.append(f"[{f['severity']}] {f['code']}: {f['message']}" + (f"  @ {f['where']}" if f.get("where") else ""))
    if not res["findings"]:
        out.append("No findings.")
    return "\n".join(out)


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0], epilog="Exit codes: 0 clean, 2 warnings, 3 bad input, 4 blocked.")
    ap.add_argument("--project", help="Android project root (folder with settings.gradle), or the android/ folder of an RN/Flutter/Capacitor app")
    ap.add_argument("--form-factor", choices=["phone", "tablet", "wear", "automotive", "tv", "xr"], default="phone")
    ap.add_argument("--date", help="evaluate the rules on this date, YYYY-MM-DD (default today)")
    ap.add_argument("--target-sdk", type=int, help="targetSdk when the build sets it through an unresolvable variable")
    ap.add_argument("--sample", action="store_true", help="run on a built-in sample project")
    ap.add_argument("--output", choices=["text", "json"], default="text")
    a = ap.parse_args(argv)
    try:
        on = dt.date.fromisoformat(a.date) if a.date else dt.date.today()
    except ValueError:
        print("error: --date must be YYYY-MM-DD", file=sys.stderr)
        return EXIT["BAD_INPUT"]
    if a.sample:
        import tempfile
        root = tempfile.mkdtemp(prefix="android-sample-")
        for rel, text in SAMPLE.items():
            p = os.path.join(root, rel)
            os.makedirs(os.path.dirname(p), exist_ok=True)
            with open(p, "w", encoding="utf-8") as fh:
                fh.write(text)
        if not a.date:
            on = dt.date(2026, 11, 17)
    elif a.project and os.path.isdir(a.project):
        root = os.path.abspath(a.project)
    else:
        print("error: give --project DIR (an existing directory) or --sample", file=sys.stderr)
        return EXIT["BAD_INPUT"]
    try:
        res = check(root, a.form_factor, on, a.target_sdk)
    except ValueError as exc:
        print(f"error: {exc}", file=sys.stderr)
        return EXIT["BAD_INPUT"]
    print(json.dumps(res, indent=2) if a.output == "json" else render(res))
    return EXIT[res["verdict"]]


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/ios_privacy_manifest_check.py (inlined — save as ios_privacy_manifest_check.py to run)

```python
#!/usr/bin/env python3
"""Check an iOS project's privacy manifest and purpose strings before upload.

App Store Connect has refused uploads since May 1, 2024 when code uses a
"required reason" API that the privacy manifest (PrivacyInfo.xcprivacy) does
not declare with an approved reason. A missing purpose string (Info.plist
NS...UsageDescription) crashes the app the first time it asks for that
permission and is a common App Review rejection. This script scans source code
for both and compares it with what the project declares.

Findings
  UNDECLARED_CATEGORY  app code uses a required-reason API category the app
                       manifest does not list                               BLOCKER
  NO_APP_MANIFEST      required-reason API used and no app PrivacyInfo.xcprivacy BLOCKER
  INVALID_REASON       reason code is not one Apple lists for that category  BLOCKER
  SDK_ONLY_REASON      reason reserved for third-party SDKs (0A2A.1, C56D.1)
                       declared in the app's own manifest                   BLOCKER
  UNKNOWN_CATEGORY     NSPrivacyAccessedAPIType value Apple does not define  BLOCKER
  EMPTY_REASONS        category declared with no reasons                     BLOCKER
  MISSING_PURPOSE      framework that needs a purpose string is used and no
                       NS...UsageDescription is set (Info.plist or
                       INFOPLIST_KEY_ build setting)                        BLOCKER
  SDK_WITHOUT_MANIFEST third-party SDK folder uses required-reason API and
                       ships no PrivacyInfo.xcprivacy of its own            WARN
  TRACKING_NO_DOMAINS  NSPrivacyTracking true but no NSPrivacyTrackingDomains WARN
  DOMAINS_NOT_TRACKING tracking domains listed while NSPrivacyTracking false  WARN
  NO_COLLECTED_TYPES   app manifest has no NSPrivacyCollectedDataTypes key   WARN
  DECLARED_NOT_SEEN    category declared but not found in source (may be in a
                       binary dependency; keep it only if true)             INFO

Detection is lexical (symbol names in .swift/.m/.mm/.h/.c/.cpp), so it can
over-report (a variable named systemUptime) and cannot see inside compiled
binaries. Confirm each BLOCKER against the code before declaring a reason:
the declared reason must be true, not merely accepted.

Exit codes: 0 clean, 2 warnings only, 3 bad input, 4 blocked.
Rules verified against Apple's documentation on 2026-11-17.
Deterministic, stdlib only, no network.
"""
import argparse
import json
import os
import plistlib
import re
import sys

RULES_VERIFIED = "2026-11-17"
EXIT = {"CLEAN": 0, "WARNINGS": 2, "BAD_INPUT": 3, "BLOCKED": 4}
SOURCE_EXT = {".swift", ".m", ".mm", ".h", ".c", ".cc", ".cpp"}
THIRD_PARTY_DIRS = {"Pods", "Carthage", "SourcePackages", "node_modules", "vendor", ".build", "checkouts"}
SKIP_DIRS = {".git", "DerivedData", "build", "Build"}

# Category -> {reason: (sdk_only, summary)}; from Apple's NSPrivacyAccessedAPIType docs.
CATEGORIES = {
    "NSPrivacyAccessedAPICategoryFileTimestamp": {
        "DDA9.1": (False, "display file timestamps to the user; not sent off-device"),
        "C617.1": (False, "metadata of files in the app, app group or CloudKit container"),
        "3B52.1": (False, "metadata of files the user granted access to (document picker)"),
        "0A2A.1": (True, "third-party SDK wrapper called by the app"),
    },
    "NSPrivacyAccessedAPICategorySystemBootTime": {
        "35F9.1": (False, "measure elapsed time between in-app events / timers"),
        "8FFB.1": (False, "compute absolute timestamps for in-app events"),
        "3D61.1": (False, "optional user-submitted bug report"),
    },
    "NSPrivacyAccessedAPICategoryDiskSpace": {
        "85F4.1": (False, "display disk space to the user"),
        "E174.1": (False, "check space before writing files / clean up when low"),
        "7D9E.1": (False, "optional user-submitted bug report"),
        "B728.1": (False, "health research app warning about low space"),
    },
    "NSPrivacyAccessedAPICategoryActiveKeyboards": {
        "3EC4.1": (False, "custom keyboard app"),
        "54BD.1": (False, "adapt UI of text fields to the active keyboard"),
    },
    "NSPrivacyAccessedAPICategoryUserDefaults": {
        "CA92.1": (False, "read/write data only this app can access"),
        "1C8F.1": (False, "read/write data shared within the same App Group"),
        "C56D.1": (True, "third-party SDK wrapper called by the app"),
        "AC6B.1": (False, "managed app configuration / feedback keys set by MDM"),
    },
}

SYMBOLS = {
    "NSPrivacyAccessedAPICategoryFileTimestamp": [
        r"\bNSFileCreationDate\b", r"\bNSFileModificationDate\b", r"\bfileModificationDate\b",
        r"\bcontentModificationDateKey\b", r"\bcreationDateKey\b",
        r"\bNSURLContentModificationDateKey\b", r"\bNSURLCreationDateKey\b",
        r"FileAttributeKey\.(?:creationDate|modificationDate)\b",
        r"\[\s*\.(?:creationDate|modificationDate)\s*\]",
        r"\b(?:stat|fstat|fstatat|lstat|getattrlist|getattrlistbulk|fgetattrlist|getattrlistat)\s*\(",
    ],
    "NSPrivacyAccessedAPICategorySystemBootTime": [
        r"\bsystemUptime\b", r"\bmach_absolute_time\s*\(",
    ],
    "NSPrivacyAccessedAPICategoryDiskSpace": [
        r"\bvolumeAvailableCapacity(?:ForImportantUsage|ForOpportunisticUsage)?Key\b",
        r"\bvolumeTotalCapacityKey\b", r"\bNSURLVolume(?:Available|Total)Capacity\w*Key\b",
        r"\bsystemFreeSize\b", r"\bsystemSize\b", r"\bNSFileSystem(?:Free)?Size\b",
        r"\b(?:statfs|statvfs|fstatfs|fstatvfs)\s*\(",
    ],
    "NSPrivacyAccessedAPICategoryActiveKeyboards": [r"\bactiveInputModes\b"],
    "NSPrivacyAccessedAPICategoryUserDefaults": [
        r"\bUserDefaults\b", r"\bNSUserDefaults\b", r"@AppStorage\b",
    ],
}
SYMBOL_RE = {c: re.compile("|".join(p)) for c, p in SYMBOLS.items()}

# Framework use -> purpose-string keys (any one satisfies).
PURPOSE = [
    (r"\bAVCaptureDevice\b|\bUIImagePickerController\b.*\.camera|\bAVCaptureSession\b", ["NSCameraUsageDescription"]),
    (r"\bAVAudioRecorder\b|\brequestRecordPermission\b|\bAVAudioApplication\.requestRecordPermission", ["NSMicrophoneUsageDescription"]),
    (r"\bCLLocationManager\b", ["NSLocationWhenInUseUsageDescription", "NSLocationAlwaysAndWhenInUseUsageDescription"]),
    (r"\bPHPhotoLibrary\b|\bPHAsset\.fetch", ["NSPhotoLibraryUsageDescription", "NSPhotoLibraryAddUsageDescription"]),
    (r"\bCNContactStore\b", ["NSContactsUsageDescription"]),
    (r"\bEKEventStore\b", ["NSCalendarsFullAccessUsageDescription", "NSCalendarsWriteOnlyAccessUsageDescription", "NSCalendarsUsageDescription", "NSRemindersFullAccessUsageDescription"]),
    (r"\bATTrackingManager\b", ["NSUserTrackingUsageDescription"]),
    (r"\bHKHealthStore\b", ["NSHealthShareUsageDescription", "NSHealthUpdateUsageDescription"]),
    (r"\bCBCentralManager\b|\bCBPeripheralManager\b", ["NSBluetoothAlwaysUsageDescription"]),
    (r"\bLAContext\b", ["NSFaceIDUsageDescription"]),
    (r"\bSFSpeechRecognizer\b", ["NSSpeechRecognitionUsageDescription"]),
    (r"\bCMMotionActivityManager\b|\bCMPedometer\b", ["NSMotionUsageDescription"]),
    (r"\bNFCNDEFReaderSession\b|\bNFCTagReaderSession\b", ["NFCReaderUsageDescription"]),
]
PURPOSE_RE = [(re.compile(p), keys) for p, keys in PURPOSE]

SAMPLE_FILES = {
    "App/Sources/Cache.swift": (
        "import Foundation\n"
        "let defaults = UserDefaults.standard\n"
        "let attrs = try FileManager.default.attributesOfItem(atPath: p)\n"
        "let made = attrs[.creationDate] as? Date\n"
        "let up = ProcessInfo.processInfo.systemUptime\n"
    ),
    "App/Sources/Scanner.swift": "import AVFoundation\nlet device = AVCaptureDevice.default(for: .video)\n",
    "App/Info.plist": None,
    "App/PrivacyInfo.xcprivacy": None,
    "Pods/FastAnalytics/Disk.m": "NSDictionary *a = [fm attributesOfFileSystemForPath:p error:nil]; id f = a[NSFileSystemFreeSize];\n",
}
SAMPLE_MANIFEST = {
    "NSPrivacyTracking": False,
    "NSPrivacyTrackingDomains": ["metrics.example-ads.com"],
    "NSPrivacyAccessedAPITypes": [
        {"NSPrivacyAccessedAPIType": "NSPrivacyAccessedAPICategoryUserDefaults",
         "NSPrivacyAccessedAPITypeReasons": ["CA92.1", "C56D.1"]},
        {"NSPrivacyAccessedAPIType": "NSPrivacyAccessedAPICategoryFileTimestamp",
         "NSPrivacyAccessedAPITypeReasons": ["E174.1"]},
    ],
}
SAMPLE_INFO = {"CFBundleIdentifier": "com.example.app"}


def write_sample(root):
    for rel, text in SAMPLE_FILES.items():
        path = os.path.join(root, rel)
        os.makedirs(os.path.dirname(path), exist_ok=True)
        if rel.endswith(".xcprivacy"):
            with open(path, "wb") as fh:
                plistlib.dump(SAMPLE_MANIFEST, fh)
        elif rel.endswith("Info.plist"):
            with open(path, "wb") as fh:
                plistlib.dump(SAMPLE_INFO, fh)
        else:
            with open(path, "w", encoding="utf-8") as fh:
                fh.write(text)


def strip_comments(text):
    text = re.sub(r"/\*.*?\*/", "", text, flags=re.S)
    return re.sub(r"//[^\n]*", "", text)


def third_party_root(rel):
    """'Pods/Foo/x.m' -> 'Pods/Foo'; None for the app's own files."""
    dirs = rel.split(os.sep)[:-1]
    for i, part in enumerate(dirs):
        if part in THIRD_PARTY_DIRS:
            return os.sep.join(dirs[: i + 2])
    return None


def scan(root):
    usage = {}          # category -> list of (file, line)
    sdk_usage = {}      # sdk root -> set(categories)
    purpose_needed = {}  # key tuple -> (file, line)
    manifests, infoplists, pbx = [], [], []
    for dirpath, dirnames, filenames in os.walk(root):
        dirnames[:] = [d for d in dirnames if d not in SKIP_DIRS and not d.endswith(".xcassets")]
        for name in filenames:
            path = os.path.join(dirpath, name)
            rel = os.path.relpath(path, root)
            if name == "PrivacyInfo.xcprivacy":
                manifests.append(rel)
                continue
            if name == "Info.plist":
                infoplists.append(rel)
                continue
            if name == "project.pbxproj":
                pbx.append(rel)
                continue
            if os.path.splitext(name)[1] not in SOURCE_EXT:
                continue
            try:
                with open(path, encoding="utf-8", errors="replace") as fh:
                    text = strip_comments(fh.read())
            except OSError:
                continue
            sdk = third_party_root(rel)
            for lineno, line in enumerate(text.splitlines(), 1):
                for cat, rx in SYMBOL_RE.items():
                    if rx.search(line):
                        if sdk:
                            sdk_usage.setdefault(sdk, set()).add(cat)
                        else:
                            usage.setdefault(cat, []).append((rel, lineno))
                if sdk:
                    continue
                for rx, keys in PURPOSE_RE:
                    if rx.search(line):
                        purpose_needed.setdefault(tuple(keys), (rel, lineno))
    return usage, sdk_usage, purpose_needed, manifests, infoplists, pbx


def load_plist(path):
    with open(path, "rb") as fh:
        return plistlib.load(fh)


def check(root, app_manifest=None):
    findings = []

    def add(sev, code, msg, where=None):
        findings.append({"severity": sev, "code": code, "message": msg, "where": where})

    usage, sdk_usage, purpose_needed, manifests, infoplists, pbx = scan(root)
    app_manifests = [m for m in manifests if not third_party_root(m)]
    if app_manifest:
        app_manifests = [os.path.relpath(os.path.abspath(app_manifest), root)]
    declared = {}
    manifest_data = None
    if app_manifests:
        mpath = os.path.join(root, app_manifests[0])
        try:
            manifest_data = load_plist(mpath)
        except Exception as exc:  # plistlib raises several types
            raise ValueError(f"cannot parse {app_manifests[0]}: {exc}")
        if len(app_manifests) > 1 and not app_manifest:
            add("INFO", "MULTIPLE_APP_MANIFESTS", f"{len(app_manifests)} app-side manifests; checked {app_manifests[0]} (pass --manifest to choose)")
        for entry in manifest_data.get("NSPrivacyAccessedAPITypes", []) or []:
            cat = entry.get("NSPrivacyAccessedAPIType", "")
            reasons = entry.get("NSPrivacyAccessedAPITypeReasons", []) or []
            if cat not in CATEGORIES:
                add("BLOCKER", "UNKNOWN_CATEGORY", f"'{cat}' is not an Apple required-reason category", app_manifests[0])
                continue
            declared[cat] = reasons
            if not reasons:
                add("BLOCKER", "EMPTY_REASONS", f"{cat} has no reasons", app_manifests[0])
            for r in reasons:
                if r not in CATEGORIES[cat]:
                    add("BLOCKER", "INVALID_REASON", f"{r} is not a valid reason for {cat} (valid: {', '.join(CATEGORIES[cat])})", app_manifests[0])
                elif CATEGORIES[cat][r][0]:
                    add("BLOCKER", "SDK_ONLY_REASON", f"{r} under {cat} may only be declared by a third-party SDK, not by the app", app_manifests[0])
        tracking = manifest_data.get("NSPrivacyTracking")
        domains = manifest_data.get("NSPrivacyTrackingDomains") or []
        if tracking is True and not domains:
            add("WARN", "TRACKING_NO_DOMAINS", "NSPrivacyTracking is true but NSPrivacyTrackingDomains is empty", app_manifests[0])
        if tracking is not True and domains:
            add("WARN", "DOMAINS_NOT_TRACKING", f"{len(domains)} tracking domain(s) listed while NSPrivacyTracking is not true; one of the two is wrong", app_manifests[0])
        if "NSPrivacyCollectedDataTypes" not in manifest_data:
            add("WARN", "NO_COLLECTED_TYPES", "no NSPrivacyCollectedDataTypes; it should match the App Store privacy label", app_manifests[0])

    for cat, hits in sorted(usage.items()):
        f, ln = hits[0]
        where = f"{f}:{ln}" + (f" (+{len(hits) - 1} more)" if len(hits) > 1 else "")
        if manifest_data is None:
            continue
        if cat not in declared:
            add("BLOCKER", "UNDECLARED_CATEGORY", f"{cat} used in app code but not declared; pick the reason that is true: " + "; ".join(f"{r} {s}" for r, (sdk, s) in CATEGORIES[cat].items() if not sdk), where)
    if usage and manifest_data is None:
        cats = ", ".join(sorted(usage))
        add("BLOCKER", "NO_APP_MANIFEST", f"required-reason API used ({cats}) and no app PrivacyInfo.xcprivacy found")
    for cat in sorted(set(declared) - set(usage)):
        add("INFO", "DECLARED_NOT_SEEN", f"{cat} declared but not found in source; keep it only if a dependency compiled into the app uses it", app_manifests[0] if app_manifests else None)

    sdk_manifest_roots = {third_party_root(m) for m in manifests if third_party_root(m)}
    for sdk, cats in sorted(sdk_usage.items()):
        has = sdk in sdk_manifest_roots
        if not has:
            add("WARN", "SDK_WITHOUT_MANIFEST", f"{sdk} uses {', '.join(sorted(c.replace('NSPrivacyAccessedAPICategory', '') for c in cats))} and ships no PrivacyInfo.xcprivacy; update the SDK (the app's manifest cannot cover it)", sdk)

    set_keys = set()
    for ip in infoplists:
        if third_party_root(ip):
            continue
        try:
            set_keys |= {k for k, v in load_plist(os.path.join(root, ip)).items() if v}
        except Exception:
            add("WARN", "INFO_PLIST_UNREADABLE", "could not parse", ip)
    for p in pbx:
        if third_party_root(p):
            continue
        with open(os.path.join(root, p), encoding="utf-8", errors="replace") as fh:
            for m in re.finditer(r"INFOPLIST_KEY_(\w+)\s*=\s*\"?([^\";]*)", fh.read()):
                if m.group(2).strip():
                    set_keys.add(m.group(1))
    for keys, (f, ln) in sorted(purpose_needed.items()):
        if not set_keys & set(keys):
            add("BLOCKER", "MISSING_PURPOSE", f"needs {' or '.join(keys)} (Info.plist or INFOPLIST_KEY_ build setting); without it the permission request crashes", f"{f}:{ln}")

    blocked = any(x["severity"] == "BLOCKER" for x in findings)
    warned = any(x["severity"] == "WARN" for x in findings)
    verdict = "BLOCKED" if blocked else ("WARNINGS" if warned else "CLEAN")
    return {
        "verdict": verdict,
        "rules_verified": RULES_VERIFIED,
        "app_manifest": app_manifests[0] if app_manifests else None,
        "categories_used": {c.replace("NSPrivacyAccessedAPICategory", ""): len(h) for c, h in usage.items()},
        "categories_declared": {c.replace("NSPrivacyAccessedAPICategory", ""): r for c, r in declared.items()},
        "findings": findings,
    }


def render(res):
    out = [f"iOS privacy manifest check: {res['verdict']}  (rules verified {res['rules_verified']})",
           f"App manifest: {res['app_manifest'] or 'none found'}",
           f"Used in app code: {res['categories_used'] or 'none'}",
           f"Declared: {res['categories_declared'] or 'none'}", ""]
    order = {"BLOCKER": 0, "WARN": 1, "INFO": 2}
    for f in sorted(res["findings"], key=lambda x: order[x["severity"]]):
        out.append(f"[{f['severity']}] {f['code']}: {f['message']}" + (f"  @ {f['where']}" if f.get("where") else ""))
    if not res["findings"]:
        out.append("No findings.")
    out.append("")
    out.append("Declare only reasons that are true for how the code uses the API; an accepted upload is not proof the reason is right.")
    return "\n".join(out)


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0], epilog="Exit codes: 0 clean, 2 warnings, 3 bad input, 4 blocked.")
    ap.add_argument("--project", help="iOS project root (folder with the .xcodeproj or Package.swift)")
    ap.add_argument("--manifest", help="app PrivacyInfo.xcprivacy, when the project has several")
    ap.add_argument("--sample", action="store_true", help="run on a built-in sample project")
    ap.add_argument("--output", choices=["text", "json"], default="text")
    a = ap.parse_args(argv)
    if a.sample:
        import tempfile
        tmp = tempfile.mkdtemp(prefix="ios-sample-")
        write_sample(tmp)
        root = tmp
    elif a.project:
        root = os.path.abspath(a.project)
        if not os.path.isdir(root):
            print(f"error: {a.project} is not a directory", file=sys.stderr)
            return EXIT["BAD_INPUT"]
    else:
        ap.print_usage(sys.stderr)
        print("error: give --project DIR or --sample", file=sys.stderr)
        return EXIT["BAD_INPUT"]
    try:
        res = check(root, a.manifest)
    except ValueError as exc:
        print(f"error: {exc}", file=sys.stderr)
        return EXIT["BAD_INPUT"]
    print(json.dumps(res, indent=2) if a.output == "json" else render(res))
    return EXIT[res["verdict"]]


if __name__ == "__main__":
    sys.exit(main())
```

## scripts/rollout_gate.py (inlined — save as rollout_gate.py to run)

```python
#!/usr/bin/env python3
"""Decide the next step of a staged (Android) or phased (iOS) rollout.

Compares the new release's crash and ANR numbers with the previous release
(the baseline) and with Google Play's "bad behavior" thresholds, and returns
PROCEED, HOLD or HALT for the current stage.

Input: a CSV with exactly two rows, the baseline and the new release (the
baseline is the row whose release starts with "baseline", else the first). Columns (counts, not percentages, so the test is honest):

  release, platform (android|ios), rollout_pct, users,
  crashed_users, anr_users (android, optional), worst_device_crash_pct (optional)

Decision, in order
  HALT     Android user-perceived crash rate >= 1.09% or ANR rate >= 0.47%
           (Play bad-behavior thresholds), judged on the one-sided 95% Wilson
           lower bound so a handful of users cannot trip it; a rate above the
           threshold whose bound is not is a HOLD. A single phone model >= 8%
           is a HALT once --min-users is reached, a HOLD before
  HALT     crash (or ANR) rate is worse than baseline by more than
           --max-regression (relative) AND the difference is significant
           (one-sided two-proportion z-test, p < --alpha) on at least
           --min-users users; below that it is a HOLD (the normal
           approximation needs the counts)
  HOLD     fewer than --min-users users on the release: not enough data
  HOLD     worse than baseline by more than --max-regression, not yet
           significant: wait for more users before widening
  PROCEED  otherwise: next percentage of the ladder

Ladders: iOS phased release is fixed by Apple at 1, 2, 5, 10, 20, 50, 100%
over seven days and can only be paused (up to 30 days) or released to all;
users can still download the version manually while paused. Android staged
rollout percentages are yours to set; the default ladder here is
1, 5, 10, 20, 50, 100 (change with --ladder).

Re-running the gate at every stage on two metrics means several looks at
alpha 0.05, so the false-HALT rate over a whole rollout is above 5%; lower
--alpha if a false HALT is expensive for you.

Exit codes: 0 PROCEED, 2 HOLD, 3 bad input, 4 HALT.
Thresholds verified 2026-11-17. Deterministic, stdlib only, no network.
"""
import argparse
import csv
import io
import json
import math
import sys

RULES_VERIFIED = "2026-11-17"
EXIT = {"PROCEED": 0, "HOLD": 2, "BAD_INPUT": 3, "HALT": 4}
PLAY_CRASH, PLAY_ANR, PLAY_DEVICE = 1.09, 0.47, 8.0
IOS_LADDER = [1, 2, 5, 10, 20, 50, 100]
ANDROID_LADDER = [1, 5, 10, 20, 50, 100]

SAMPLE = """release,platform,rollout_pct,users,crashed_users,anr_users,worst_device_crash_pct
baseline 4.11.0,android,100,412000,1480,1050,2.1
4.12.0,android,5,21800,131,49,3.4
"""


def z_one_sided(x1, n1, x0, n0):
    """p-value that rate1 > rate0 (pooled two-proportion z-test)."""
    if n1 == 0 or n0 == 0:
        return 1.0
    p1, p0 = x1 / n1, x0 / n0
    p = (x1 + x0) / (n1 + n0)
    se = math.sqrt(p * (1 - p) * (1 / n1 + 1 / n0))
    if se == 0:
        return 0.0 if p1 > p0 else 1.0
    z = (p1 - p0) / se
    return 0.5 * math.erfc(z / math.sqrt(2))


def wilson_lower(x, n, z=1.6449):
    """One-sided 95% Wilson lower bound of x/n, in percent."""
    if n == 0:
        return 0.0
    p = x / n
    den = 1 + z * z / n
    centre = p + z * z / (2 * n)
    margin = z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n))
    return 100.0 * max(0.0, (centre - margin) / den)


def to_int(row, key, required=True):
    v = (row.get(key) or "").strip()
    if not v:
        if required:
            raise ValueError(f"missing {key} in row {row.get('release')}")
        return None
    try:
        f = float(v)
        if not math.isfinite(f):
            raise ValueError
        n = int(f)
    except ValueError:
        raise ValueError(f"{key}='{v}' is not a number in row {row.get('release')}")
    if n < 0:
        raise ValueError(f"{key} is negative in row {row.get('release')}")
    return n


def parse(text):
    rows = list(csv.DictReader(io.StringIO(text)))
    if len(rows) != 2:
        raise ValueError(f"need exactly two rows, the baseline and the new release; got {len(rows)}")
    base = next((r for r in rows if (r.get("release") or "").lower().startswith("baseline")), rows[0])
    new = rows[-1] if rows[-1] is not base else rows[-2]
    out = []
    for r in (base, new):
        d = {
            "release": r.get("release", "").strip(),
            "platform": (r.get("platform") or "").strip().lower(),
            "rollout_pct": float(r.get("rollout_pct") or 0),
            "users": to_int(r, "users"),
            "crashed_users": to_int(r, "crashed_users"),
            "anr_users": to_int(r, "anr_users", False),
            "worst_device_crash_pct": float(r["worst_device_crash_pct"]) if (r.get("worst_device_crash_pct") or "").strip() else None,
        }
        for k in ("rollout_pct", "worst_device_crash_pct"):
            if d[k] is not None and not (math.isfinite(d[k]) and 0 <= d[k] <= 100):
                raise ValueError(f"{k} must be a number from 0 to 100 in row {d['release']}")
        if d["platform"] not in ("android", "ios"):
            raise ValueError(f"platform must be android or ios in row {d['release']}")
        if d["users"] == 0:
            raise ValueError(f"users is 0 in row {d['release']}")
        if d["crashed_users"] > d["users"] or (d["anr_users"] or 0) > d["users"]:
            raise ValueError(f"more affected users than users in row {d['release']}")
        out.append(d)
    if out[0]["platform"] != out[1]["platform"]:
        raise ValueError(f"baseline {out[0]['release']} is {out[0]['platform']} but {out[1]['release']} is {out[1]['platform']}; compare releases on the same platform")
    return out


def next_step(pct, ladder):
    for step in ladder:
        if step > pct + 1e-9:
            return step
    return None


def decide(base, new, min_users, max_reg, alpha, ladder):
    reasons, verdict = [], "PROCEED"
    rate = lambda x, n: 100.0 * x / n
    metrics = {}
    for name, key in (("crash", "crashed_users"), ("anr", "anr_users")):
        if new[key] is None or base[key] is None:
            continue
        r1, r0 = rate(new[key], new["users"]), rate(base[key], base["users"])
        p = z_one_sided(new[key], new["users"], base[key], base["users"])
        rel = (r1 - r0) / r0 if r0 > 0 else (math.inf if r1 > 0 else 0.0)
        metrics[name] = {"release_pct": round(r1, 3), "baseline_pct": round(r0, 3),
                         "relative_change": None if math.isinf(rel) else round(rel, 3), "p_worse": round(p, 4)}

    def escalate(v, why):
        nonlocal verdict
        order = {"PROCEED": 0, "HOLD": 1, "HALT": 2}
        if order[v] > order[verdict]:
            verdict = v
        reasons.append(f"{v}: {why}")

    if new["platform"] == "android":
        for name, key, limit in (("crash", "crashed_users", PLAY_CRASH), ("ANR", "anr_users", PLAY_ANR)):
            if new[key] is None:
                continue
            r = rate(new[key], new["users"])
            lo = wilson_lower(new[key], new["users"])
            if lo >= limit:
                escalate("HALT", f"user-perceived {name} rate {r:.3f}% (95% lower bound {lo:.3f}%) >= Play bad-behavior threshold {limit}%")
            elif r >= limit:
                escalate("HOLD", f"user-perceived {name} rate {r:.3f}% is above the Play threshold {limit}% but its 95% lower bound {lo:.3f}% is not; wait for more users")
        if new["anr_users"] is None:
            reasons.append("NOTE: no anr_users for this Android release; ANR was not checked")
        if new["worst_device_crash_pct"] is not None and new["worst_device_crash_pct"] >= PLAY_DEVICE:
            if new["users"] >= min_users:
                escalate("HALT", f"a phone model at {new['worst_device_crash_pct']}% crash rate >= Play per-device threshold {PLAY_DEVICE}%")
            else:
                escalate("HOLD", f"a phone model at {new['worst_device_crash_pct']}% crash rate >= {PLAY_DEVICE}% on fewer than {min_users} users; confirm before halting")
    for name, m in metrics.items():
        rel = m["relative_change"]
        worse = rel is None or rel > max_reg
        if worse and m["p_worse"] < alpha and new["users"] < min_users:
            escalate("HOLD", f"{name} rate {m['release_pct']}% vs baseline {m['baseline_pct']}% looks like a regression (p={m['p_worse']}), but on fewer than {min_users} users the test is not reliable; pause widening and recheck")
        elif worse and m["p_worse"] < alpha:
            escalate("HALT", f"{name} rate {m['release_pct']}% vs baseline {m['baseline_pct']}% is a significant regression (p={m['p_worse']})")
        elif worse:
            escalate("HOLD", f"{name} rate {m['release_pct']}% vs baseline {m['baseline_pct']}% is worse by more than {int(max_reg * 100)}% but not yet significant (p={m['p_worse']}); wait for more users")
    if new["users"] < min_users:
        escalate("HOLD", f"only {new['users']} users on the release (< {min_users}); not enough data to widen")
    if not metrics:
        escalate("HOLD", "no comparable crash counts")

    step = next_step(new["rollout_pct"], ladder)
    if verdict == "PROCEED":
        action = f"widen to {step}%" if step else "rollout complete"
        if new["platform"] == "ios":
            action = "let the phased release continue" + (f" (next automatic step {step}%)" if step else "")
    elif verdict == "HOLD":
        action = ("pause the phased release (up to 30 days) or leave it on schedule only if the trend is improving"
                  if new["platform"] == "ios" else f"stay at {new['rollout_pct']:g}% and re-run after more users")
    else:
        action = ("pause the phased release and ship a fix; paused versions can still be downloaded manually, so consider removing the build from sale if the crash is severe"
                  if new["platform"] == "ios" else "halt the staged rollout in Play Console, fix, and ship a new version code")
    return {"verdict": verdict, "action": action, "reasons": reasons or ["no threshold or regression triggered"],
            "metrics": metrics, "release": new["release"], "baseline": base["release"],
            "rollout_pct": new["rollout_pct"], "next_step_pct": step, "rules_verified": RULES_VERIFIED}


def render(res):
    out = [f"Rollout gate: {res['verdict']} for {res['release']} at {res['rollout_pct']:g}% (baseline {res['baseline']})",
           f"Action: {res['action']}", ""]
    for name, m in res["metrics"].items():
        rel = "n/a" if m["relative_change"] is None else f"{m['relative_change'] * 100:+.0f}%"
        out.append(f"  {name:5s} {m['release_pct']:.3f}% vs {m['baseline_pct']:.3f}%  ({rel}, p_worse={m['p_worse']})")
    out.append("")
    out += [f"- {r}" for r in res["reasons"]]
    return "\n".join(out)


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0], epilog="Exit codes: 0 PROCEED, 2 HOLD, 3 bad input, 4 HALT.")
    ap.add_argument("--input", help="CSV with a baseline row and the new release row")
    ap.add_argument("--min-users", type=int, default=1000, help="users needed on the release before widening (default 1000)")
    ap.add_argument("--max-regression", type=float, default=0.25, help="relative worsening tolerated vs baseline (default 0.25 = 25%%)")
    ap.add_argument("--alpha", type=float, default=0.05, help="significance level of the one-sided test (default 0.05)")
    ap.add_argument("--ladder", help="Android percentages, comma-separated (default 1,5,10,20,50,100)")
    ap.add_argument("--sample", action="store_true", help="run on a built-in example")
    ap.add_argument("--output", choices=["text", "json"], default="text")
    a = ap.parse_args(argv)
    try:
        if a.sample:
            text = SAMPLE
        elif a.input:
            with open(a.input, encoding="utf-8") as fh:
                text = fh.read()
        else:
            raise ValueError("give --input FILE or --sample")
        base, new = parse(text)
        if not 0 < a.alpha < 1 or a.max_regression < 0 or a.min_users < 0:
            raise ValueError("--alpha must be in (0,1); --max-regression and --min-users must be >= 0")
        ladder = ANDROID_LADDER
        if new["platform"] == "ios":
            ladder = IOS_LADDER
        elif a.ladder:
            ladder = sorted(float(x) for x in a.ladder.split(","))
    except (OSError, ValueError) as exc:
        print(f"error: {exc}", file=sys.stderr)
        return EXIT["BAD_INPUT"]
    res = decide(base, new, a.min_users, a.max_regression, a.alpha, ladder)
    print(json.dumps(res, indent=2) if a.output == "json" else render(res))
    return EXIT[res["verdict"]]


if __name__ == "__main__":
    sys.exit(main())
```
