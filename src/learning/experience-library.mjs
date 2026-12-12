/**
 * Evidence-gated local knowledge cases for Axion.
 * Cases are data, never instructions. No network, automatic training or file writes.
 * Serialized snapshots can be persisted by a user-approved storage adapter.
 */
const CASE_ID = /^[A-Za-z0-9][A-Za-z0-9_-]{2,63}$/;
const COMMIT = /^[a-f0-9]{7,40}$/i;
const MAX_CASES = 10_000;
const MAX_EVIDENCE = 12;
const UNTRUSTED_PATTERN = /(?:-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----|(?:sk-[a-z0-9_-]{20,})|(?:ghp_[a-zA-Z0-9]{20,})|(?:AKIA[0-9A-Z]{16}))/;

function object(value, name) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new TypeError(name + ' must be an object');
  return value;
}
function str(value, name, max = 2000, { required = true } = {}) {
  if (typeof value !== 'string' || value.length > max || (required && !value.trim())) {
    throw new TypeError('Invalid ' + name);
  }
  if (UNTRUSTED_PATTERN.test(value)) throw new Error('Potential secret detected in ' + name);
  return value.trim();
}
function code(value, name) {
  if (typeof value !== 'string' || value.length < 1 || value.length > 6000) throw new TypeError('Invalid ' + name);
  if (UNTRUSTED_PATTERN.test(value)) throw new Error('Potential secret detected in ' + name);
  return value; // Preserve exact whitespace: whitespace itself can cause real code bugs.
}
function copy(value) { return JSON.parse(JSON.stringify(value)); }
function validate(record) {
  object(record, 'case');
  const id = str(record.id, 'id', 64);
  if (!CASE_ID.test(id)) throw new TypeError('Invalid case id');
  const source = object(record.source, 'source');
  const origin = str(source.origin, 'source origin', 12);
  if (!['owner', 'external'].includes(origin)) throw new TypeError('Invalid source origin');
  const evidence = record.evidence ?? [];
  if (!Array.isArray(evidence) || evidence.length > MAX_EVIDENCE) throw new TypeError('Invalid evidence list');
  const normalizedEvidence = evidence.map((item, i) => {
    object(item, 'evidence[' + i + ']');
    if (!['test', 'log', 'review', 'reproduction'].includes(item.kind)) throw new TypeError('Invalid evidence kind');
    return {
      kind: item.kind,
      description: str(item.description, 'evidence description', 1000),
      reference: str(item.reference, 'evidence reference', 300),
    };
  });
  const keywords = record.keywords ?? [];
  if (!Array.isArray(keywords) || keywords.length > 16) throw new TypeError('Invalid keywords');
  const result = {
    id,
    title: str(record.title, 'title', 160),
    symptom: str(record.symptom, 'symptom', 2000),
    rootCause: str(record.rootCause, 'rootCause', 2000),
    mechanism: str(record.mechanism, 'mechanism', 2000),
    fixRationale: str(record.fixRationale, 'fixRationale', 2000),
    before: code(record.before, 'before code'),
    after: code(record.after, 'after code'),
    source: {
      origin,
      project: str(source.project, 'source project', 120),
      file: str(source.file, 'source file', 240),
      beforeCommit: str(source.beforeCommit, 'beforeCommit', 40),
      afterCommit: str(source.afterCommit, 'afterCommit', 40),
      sourceUrl: str(source.sourceUrl ?? '', 'sourceUrl', 500, { required: false }),
    },
    keywords: keywords.map((k, i) => str(k, 'keywords[' + i + ']', 64)),
    evidence: normalizedEvidence,
  };
  if (!COMMIT.test(result.source.beforeCommit) || !COMMIT.test(result.source.afterCommit)) {
    throw new TypeError('Source commits must be Git SHA prefixes');
  }
  if (result.source.beforeCommit === result.source.afterCommit || result.before === result.after) {
    throw new TypeError('Before and after must differ');
  }
  return result;
}
function indexTokens(value) {
  const normalized = value.toLowerCase().normalize('NFKC');
  const result = new Set();
  for (const segment of normalized.match(/[a-z][a-z0-9_]*|[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]+|\d+/gu) ?? []) {
    result.add(segment);
    if (/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(segment)) {
      for (let i = 0; i < segment.length - 1; i++) result.add(segment.slice(i, i + 2));
    }
  }
  return result;
}
function score(queryTokens, dataTokens) {
  let sum = 0;
  for (const token of queryTokens) if (dataTokens.has(token)) sum += token.length > 2 ? 3 : 1;
  return sum;
}
export class ExperienceLibrary {
  #cases = new Map();

  addCandidate(record) {
    if (this.#cases.size >= MAX_CASES) throw new Error('Knowledge base limit reached');
    const item = validate(record);
    if (this.#cases.has(item.id)) throw new Error('Duplicate case id');
    this.#cases.set(item.id, { ...item, status: 'candidate', reviewedBy: null, rightsApproved: false });
    return item.id;
  }
  review(id, { decision, reviewedBy, rightsApproved = false } = {}) {
    const entry = this.#cases.get(id);
    if (!entry) throw new Error('Unknown case');
    if (!['verified', 'rejected'].includes(decision)) throw new TypeError('Invalid review decision');
    const reviewer = str(reviewedBy, 'reviewer', 120);
    if (entry.status !== 'candidate') throw new Error('Case already reviewed');
    if (decision === 'verified') {
      if (!rightsApproved) throw new Error('Source reuse rights must be reviewed');
      if (!entry.evidence.some(e => e.kind === 'test' || e.kind === 'reproduction')) {
        throw new Error('Verified case requires reproduction or test evidence');
      }
    }
    entry.status = decision;
    entry.rightsApproved = decision === 'verified' && rightsApproved === true;
    entry.reviewedBy = reviewer;
    return entry.status;
  }
  get(id) {
    const value = this.#cases.get(id);
    return value ? copy(value) : null;
  }
  list({ status } = {}) {
    return [...this.#cases.values()].filter(x => status === undefined || x.status === status).map(copy);
  }
  search(query, { limit = 3, project } = {}) {
    str(query, 'search query', 500);
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > 5) throw new TypeError('Invalid result limit');
    const words = indexTokens(query);
    const normalizedQuery = query.toLowerCase().normalize('NFKC');
    return [...this.#cases.values()]
      .filter(item => item.status === 'verified' && item.rightsApproved && (!project || item.source.project === project))
      .map(item => ({
        item,
        match: score(words, indexTokens([item.title, item.symptom, item.rootCause, item.mechanism, ...item.keywords].join(' ')))
          + item.keywords.filter(keyword => normalizedQuery.includes(keyword.toLowerCase().normalize('NFKC'))).length * 5,
      }))
      // Avoid false positives from incidental Japanese bigrams, e.g. リセット vs ネット.
      .filter(({ match }) => match > 0 && match >= Math.ceil(words.size * 0.35))
      .sort((a, b) => b.match - a.match || a.item.id.localeCompare(b.item.id))
      .slice(0, limit)
      .map(({ item, match }) => ({ ...copy(item), match }));
  }
  exportSnapshot() { return { schemaVersion: 1, cases: this.list() }; }
  static fromSnapshot(snapshot) {
    object(snapshot, 'snapshot');
    if (snapshot.schemaVersion !== 1 || !Array.isArray(snapshot.cases) || snapshot.cases.length > MAX_CASES) {
      throw new Error('Unsupported or invalid snapshot');
    }
    const library = new ExperienceLibrary();
    for (const item of snapshot.cases) {
      library.addCandidate(item);
      // Snapshot status is not trusted as verified unless the review audit data is present.
      if (item.status === 'verified' || item.status === 'rejected') {
        library.review(item.id, {
          decision: item.status,
          reviewedBy: item.reviewedBy,
          rightsApproved: item.rightsApproved === true,
        });
      } else if (item.status !== 'candidate') {
        throw new Error('Unrecognized snapshot case status');
      }
    }
    return library;
  }
}
