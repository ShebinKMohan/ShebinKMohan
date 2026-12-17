// Reads public GitHub data for the cards and saves it to profile/data/github.json.
// Needs GITHUB_TOKEN. Without one it says so and exits cleanly (cards fall back to sample data).
// Only public work is counted, the way the public profile counts it, so a run with your own
// token (which can also see private repositories) gives the same numbers as the daily Action.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { publicCommitCount } from './lib/stats.mjs';

const here = (p) => new URL(p, import.meta.url);
const config = JSON.parse(await readFile(here('./config.json'), 'utf8'));
const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;

if (!token) {
  console.log('No GITHUB_TOKEN set, so nothing was fetched. The cards will show sample data.');
  process.exit(0);
}

async function gql(query, variables) {
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { Authorization: `bearer ${token}`, 'Content-Type': 'application/json', 'User-Agent': 'profile-cards' },
    body: JSON.stringify({ query, variables }),
  });
  const json = await res.json();
  if (!res.ok || json.errors) throw new Error(`GitHub API: ${res.status} ${JSON.stringify(json.errors ?? json)}`);
  return json.data;
}

const LEVEL = { NONE: 0, FIRST_QUARTILE: 1, SECOND_QUARTILE: 2, THIRD_QUARTILE: 3, FOURTH_QUARTILE: 4 };

const main = await gql(`query($login: String!, $prs: String!, $issues: String!) {
  prs: search(query: $prs, type: ISSUE) { issueCount }
  issues: search(query: $issues, type: ISSUE) { issueCount }
  user(login: $login) {
    createdAt
    followers { totalCount }
    contributionsCollection {
      contributionCalendar {
        totalContributions
        weeks { contributionDays { date contributionCount contributionLevel } }
      }
    }
    repositories(first: 100, ownerAffiliations: OWNER, privacy: PUBLIC, isFork: false) {
      totalCount
      nodes {
        name
        stargazerCount
        languages(first: 20, orderBy: { field: SIZE, direction: DESC }) { edges { size node { name } } }
      }
    }
  }
}`, {
  login: config.username,
  prs: `author:${config.username} type:pr is:public`,
  issues: `author:${config.username} type:issue is:public`,
});

const user = main.user;
if (!user) throw new Error(`No GitHub user called ${config.username}`);

// All-time commits in public repositories: the API gives one year at a time.
let commits = 0;
const now = new Date();
for (let year = new Date(user.createdAt).getUTCFullYear(); year <= now.getUTCFullYear(); year += 1) {
  const from = new Date(Date.UTC(year, 0, 1));
  const to = year === now.getUTCFullYear() ? now : new Date(Date.UTC(year, 11, 31, 23, 59, 59));
  const d = await gql(`query($login: String!, $from: DateTime!, $to: DateTime!) {
    user(login: $login) { contributionsCollection(from: $from, to: $to) {
      commitContributionsByRepository(maxRepositories: 100) { repository { isPrivate } contributions { totalCount } }
    } }
  }`, { login: config.username, from: from.toISOString(), to: to.toISOString() });
  commits += publicCommitCount(d.user.contributionsCollection.commitContributionsByRepository);
}

const repos = user.repositories.nodes;
const ignoreRepos = new Set((config.languages?.ignoreRepos ?? []).map((r) => r.toLowerCase()));
const ignoreLangs = new Set((config.languages?.ignore ?? []).map((l) => l.toLowerCase()));
const sizes = new Map();
for (const repo of repos) {
  if (ignoreRepos.has(repo.name.toLowerCase())) continue;
  for (const e of repo.languages.edges) {
    if (ignoreLangs.has(e.node.name.toLowerCase())) continue;
    sizes.set(e.node.name, (sizes.get(e.node.name) ?? 0) + e.size);
  }
}

const cal = user.contributionsCollection.contributionCalendar;
const data = {
  fetchedAt: now.toISOString(),
  login: config.username,
  totals: {
    commits,
    prs: main.prs.issueCount,
    issues: main.issues.issueCount,
    stars: repos.reduce((s, r) => s + r.stargazerCount, 0),
    repos: user.repositories.totalCount,
    followers: user.followers.totalCount,
  },
  calendar: {
    total: cal.totalContributions,
    weeks: cal.weeks.map((w) => w.contributionDays.map((d) => ({
      date: d.date, count: d.contributionCount, level: LEVEL[d.contributionLevel] ?? 0,
    }))),
  },
  languages: [...sizes].map(([name, size]) => ({ name, size })),
  repoStars: Object.fromEntries(repos.map((r) => [r.name, r.stargazerCount])),
};

await mkdir(here('./data/'), { recursive: true });
await writeFile(here('./data/github.json'), `${JSON.stringify(data, null, 2)}\n`);
console.log(`Saved profile/data/github.json: ${data.totals.commits} commits, ${data.totals.prs} PRs, `
  + `${data.calendar.total} contributions in the last year, ${sizes.size} languages.`);
