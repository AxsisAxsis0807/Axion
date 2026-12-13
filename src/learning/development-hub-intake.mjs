/**
 * Stage externally supplied Development-Hub repair cases for independent review.
 *
 * This module does not fetch GitHub, authenticate, persist data, train a model,
 * or treat a manifest's "verified" labels as proof. It only stages candidates.
 */
import { ExperienceLibrary } from './experience-library.mjs';

const HUB_REPOSITORY = 'AxsisAxsis0807/Development-Hub';
const SOURCE_COMMIT = /^[a-f0-9]{40}$/i;
const PROJECTS = new Set(['Axion', 'Tools Series', 'Pulse Lane']);
const MAX_BATCH = 50;
const MAX_LIBRARY_SIZE = 10_000;

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/**
 * @param {ExperienceLibrary} library - Target library; never mutated on failed preflight.
 * @param {object} manifest - Supplied by an explicitly authorized caller.
 * @returns {{ stagedIds: string[], reviewRequired: true, claimedSource: object }}
 */
export function stageDevelopmentHubCases(library, manifest) {
  if (!(library instanceof ExperienceLibrary)) {
    throw new TypeError('ExperienceLibrary instance required');
  }
  if (!isObject(manifest) || manifest.schemaVersion !== 1 || !isObject(manifest.source)) {
    throw new TypeError('Invalid Development-Hub manifest');
  }
  const { repository, commit } = manifest.source;
  if (repository !== HUB_REPOSITORY || typeof commit !== 'string' || !SOURCE_COMMIT.test(commit)) {
    throw new TypeError('Invalid Development-Hub source claim');
  }
  if (!Array.isArray(manifest.cases) || manifest.cases.length > MAX_BATCH) {
    throw new TypeError('Invalid Development-Hub case batch');
  }

  // Validate the entire batch against the original case schema before any writes.
  const preflight = new ExperienceLibrary();
  const stagedIds = [];
  for (const record of manifest.cases) {
    if (!isObject(record) || !isObject(record.source) || !PROJECTS.has(record.source.project)) {
      throw new TypeError('Unrecognized source project');
    }
    // Validate and normalize first, then check the actual destination key.
    // addCandidate strips user-supplied status, reviewedBy and rightsApproved.
    const id = preflight.addCandidate(record);
    if (library.get(id)) {
      throw new Error('Case id already exists in destination library');
    }
    stagedIds.push(id);
  }
  if (library.list().length + stagedIds.length > MAX_LIBRARY_SIZE) {
    throw new Error('Knowledge base limit reached');
  }
  for (const candidate of preflight.list()) {
    library.addCandidate(candidate);
  }
  return {
    stagedIds,
    reviewRequired: true,
    // This is a claim from the supplied payload, not authenticated provenance.
    claimedSource: { repository, commit },
  };
}
