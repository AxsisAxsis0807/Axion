# Axion Phase 4/M4: device and performance evidence profiles v1

Status: proposed design only. Extends agent acceptance and game/tool quality design. iPhone Safari is a primary target, desktop browser support is also required. No actual measurements were taken for this draft. Do not infer performance or compatibility from model parameter count, desktop Chromium or an emulated viewport.

## Device profile

Record physical device model where available, OS/browser/version, engine, viewport CSS pixels, DPR, orientation, input method, display refresh target if known, visibility/focus state, power mode and network conditions if relevant and authorized. Record actual local inference backend/version/quantization separately from project runtime. No exact location, advertising identifiers, serial number or unnecessary fingerprint collection.

| Profile | What it proves |
|---|---|
| Desktop Chromium real browser | Actual engine interaction, DOM/layout, Worker/IndexedDB behavior for recorded environment |
| Desktop WebKit real browser engine | WebKit-specific behavior for that environment, not iOS Safari certification |
| Mobile viewport emulation | Layout at synthetic dimensions and synthetic input only |
| Physical iPhone Safari | Actual recorded device/browser/input behavior, lifecycle and resource observations |
| Other physical desktop/mobile devices | Only their recorded profiles; support expanded through explicit review |

Initial iPhone target is iPhone 16e, subject to actual owner device access. Test portrait/landscape and keyboard/safe-area conditions for projects requiring them. No requirement to test an unsupported orientation unless owner specifies support. A mobile viewport may catch clipping but cannot establish physical multi-touch, sound output, thermal behavior or iOS background operation.

## Measurement plan

| Metric | Measurement and interpretation |
|---|---|
| Load time | monotonic timestamps for cold/warm fixture load, readiness criterion, artifact/cache state |
| Frame pacing | distribution of observed requestAnimationFrame intervals during visible representative workload; p50/p95/p99 and max with sample count; not direct hardware-render FPS proof |
| Input processing | event-to-observed-state time, p50/p95/p99 where supported; physical input-to-display latency requires separate measurement |
| Audio timing | declared audio/chart clock drift and event scheduling; actual audible output latency not established by JS timestamps alone |
| Memory | supported browser/runtime measurements and limitations; do not infer device free RAM from heap-only metric |
| Storage | actual synthetic payload size, write/read duration, quota/error handling; no guaranteed persistence after OS eviction |
| Model inference | actual model load, generated tokens, token rate, first-token latency if instrumentation supports, total duration, backend and errors |
| Stability | errors, crashes, stalls, long-task observations where supported, completed duration and cancellation result |
| Thermal/battery | real device observation with consent and available instrumentation; no guessed values or forced stress on resource warning |

Record fixture version, candidate checksum, browser/runtime, workload/seed, warm-up and cache state. Separate cold/warm samples; provisional pilot 3 runs per approved profile, report sample count and variability rather than treating tiny samples as robust percentile estimates. Device workloads must be bounded, foreground and cancellable. Stop on serious resource pressure or user request. No background execution guarantee, paid runner or automatic external fallback.

## Proposed performance acceptance

Set numeric thresholds per project and device after baseline measurement and owner-approved product requirements. Do not impose universal 60 FPS, input latency, model speed or memory targets on all apps. Candidate must meet mandatory correctness first; performance improvement cannot justify data loss, broken input, lower safety or changed gameplay. Compare same fixture and environment; any regression beyond approved tolerance blocks or requires explicit review. Unsupported instrumentation => not measured, not pass. UI evidence includes screenshots or physical inspection for actual overlap/readability/touch behavior; automated geometry checks do not certify usability.

## Test report and gates

Per check: requirement ID, candidate and suite/profile versions, exact command/action, environment, observed values/sample count, pass/fail/blocked/not-run, expected threshold and evidence reference. Separate instrumented synthetic runs from human real-device checks. Store only authorized bounded artifacts. No raw private project captures in external CI.

Before implementation reconcile original game development design references, audited foundation APIs and owner-approved requirements. PR #12 persistence and PR #5 real inference remain independent gates, plus candidate isolation and approvals before executing generated code. This is not a device support claim and adds no runtime code.
