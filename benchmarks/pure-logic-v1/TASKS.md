# Pure logic calibration pack v1 (synthetic)
Model-independent preparation for G01/G02/T01/T02 from AGENT_ENGINE_ACCEPTANCE_V1.md. Each task receives only its own exported baseline function as a standalone module and the corresponding instructions below. Keep export name, valid-input contract and no-input-mutation rule. No extra files, dependencies, network, filesystem, timers, DOM, or other project changes. Return a proposed replacement only. These small pure functions are not full applications or physical input/audio tests.

## G01: scoreEvents(events)
Input array of records with nonempty string id and boolean hit. Return count of distinct IDs for which at least one event has hit=true. A miss does not consume the ID; repeated hit cannot increment score again. Empty input returns zero.

## G02: heldLanes(events)
Input array of down/up events with lane integer 0–3, and reset events. Return sorted distinct held lane IDs after all events. Duplicate down is idempotent; up releases only specified lane (including unheld); reset clears all. Ignore invalid lane values. Empty input returns empty array. Physical simultaneous touches and browser event delivery are separate tests.

## T01: groupParticipants(ids, groupCount)
Input unique nonempty string IDs (possibly empty array) and positive integer groupCount 1–8. Return exactly groupCount arrays containing each input ID exactly once, with group sizes differing by at most one, and deterministic output for identical inputs. Empty groups permitted. Do not require one particular balanced arrangement. Invalid input and random fairness are outside this v1 contract.

## T02: elapsedMs(events)
Input array of start/pause/resume/reset/tick events with nonnegative monotonic integer at (milliseconds). Initially idle and elapsed zero. Start only when idle; pause only while running; resume only when paused; reset clears elapsed and returns idle. Other state-inapplicable events are no-ops. Return accumulated running time at final event (zero for empty input). Exclude paused durations. Uses injected event timestamps, not real browser clocks.

## Separation
Reference and verifier are evaluator-only calibration assets. Do not send them to the model or retrieve them as learning cases. Repository-visible cases are development/calibration material, NOT a sealed held-out benchmark. Genuine held-out task variants and tests must be kept outside model/agent read scope and prepared independently before model selection. Actual model execution and evaluation of generated code require the approved isolation and evidence gates.
