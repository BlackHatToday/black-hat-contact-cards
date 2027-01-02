// Reads and writes a card's data.json in the GitHub repo (no npm dependency).
// Environment variables (set in Vercel): GITHUB_TOKEN, GITHUB_REPO ("owner/repo"),
// optional GITHUB_BRANCH (default "main").
// The leading underscore on this folder keeps Vercel from exposing it as an endpoint.

function cfg() {
  const token = process.env.GITHUB_TOKEN;
  const repo = process.env.GITHUB_REPO;
  if (!token || !repo) throw new Error('GitHub is not configured (missing GITHUB_TOKEN or GITHUB_REPO)');
  return { token, repo, branch: process.env.GITHUB_BRANCH || 'main' };
}

function headers(token) {
  return {
    Authorization: `Bearer ${token}`,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'black-hat-cards-editor',
    'Content-Type': 'application/json'
  };
}

// Returns { data, sha } or null when the file does not exist.
async function getFile(path) {
  const { token, repo, branch } = cfg();
  const res = await fetch(`https://api.github.com/repos/${repo}/contents/${path}?ref=${encodeURIComponent(branch)}`, { headers: headers(token) });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`GitHub read failed (${res.status})`);
  const j = await res.json();
  const text = Buffer.from(j.content || '', 'base64').toString('utf8');
  return { data: JSON.parse(text), sha: j.sha };
}

// Writes data back as pretty JSON (2 spaces, same as the existing files).
// Throws an error with .status = 409/422 when the file changed in the meantime.
async function putFile(path, data, sha, message) {
  const { token, repo, branch } = cfg();
  const res = await fetch(`https://api.github.com/repos/${repo}/contents/${path}`, {
    method: 'PUT',
    headers: headers(token),
    body: JSON.stringify({
      message, branch, sha,
      content: Buffer.from(JSON.stringify(data, null, 2) + '\n', 'utf8').toString('base64')
    })
  });
  if (!res.ok) {
    const e = new Error(`GitHub write failed (${res.status})`);
    e.status = res.status;
    throw e;
  }
  return true;
}

// One call to the GitHub API for this repo. Throws an error with .status on failure.
async function call(method, path, payload) {
  const { token, repo } = cfg();
  const res = await fetch(`https://api.github.com/repos/${repo}/${path}`, {
    method, headers: headers(token), body: payload ? JSON.stringify(payload) : undefined
  });
  if (!res.ok) {
    const e = new Error(`GitHub request failed (${res.status})`);
    e.status = res.status;
    throw e;
  }
  return res.json();
}

// The newest commit on the live branch and the files at the top of the repo.
// -> { commit, tree, entries: [{ path, type, sha }] }
async function readTop() {
  const { branch } = cfg();
  const ref = await call('GET', `git/ref/heads/${encodeURIComponent(branch)}`);
  const commit = await call('GET', `git/commits/${ref.object.sha}`);
  const tree = await call('GET', `git/trees/${commit.tree.sha}`);
  return { commit: ref.object.sha, tree: commit.tree.sha, entries: tree.tree };
}
const listTree = async sha => (await call('GET', `git/trees/${sha}`)).tree;

// Stores one file's contents (base64) without putting it on any page yet.
const storeBlob = async base64 => (await call('POST', 'git/blobs', { content: base64, encoding: 'base64' })).sha;

// Adds files in ONE commit on top of `base` (from readTop). Each file is
// { path, sha } for a stored blob or { path, content } for text.
// Never forces: throws .status 422 if the branch moved since `base` was read.
async function commitFiles(base, files, message) {
  const { branch } = cfg();
  const tree = await call('POST', 'git/trees', {
    base_tree: base.tree,
    tree: files.map(f => Object.assign({ path: f.path, mode: '100644', type: 'blob' }, f.sha ? { sha: f.sha } : { content: f.content }))
  });
  const commit = await call('POST', 'git/commits', { message, tree: tree.sha, parents: [base.commit] });
  await call('PATCH', `git/refs/heads/${encodeURIComponent(branch)}`, { sha: commit.sha, force: false });
  return commit.sha;
}

module.exports = { getFile, putFile, readTop, listTree, storeBlob, commitFiles };
