const QUERY = `
  query ($login: String!) {
    user(login: $login) {
      name
      followers { totalCount }
      repositories(ownerAffiliations: OWNER, privacy: PUBLIC, first: 100) {
        totalCount
        nodes { stargazerCount }
      }
      contributionsCollection {
        contributionCalendar {
          totalContributions
          weeks { contributionDays { date contributionCount } }
        }
      }
    }
  }
`

type Day = { date: string; contributionCount: number }
type GhUser = {
  name: string | null
  followers: { totalCount: number }
  repositories: { totalCount: number; nodes: { stargazerCount: number }[] }
  contributionsCollection: {
    contributionCalendar: { totalContributions: number; weeks: { contributionDays: Day[] }[] }
  }
}
// simple per-IP rate limit: 20 requests / minute
const hits = new Map<string, { n: number; t: number }>()
function limited(ip: string) {
  const now = Date.now()
  const h = hits.get(ip)
  if (!h || now - h.t > 60_000) {
    hits.set(ip, { n: 1, t: now })
    return false
  }
  h.n++
  return h.n > 20
}
export async function GET(request: Request) {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown'
  if (limited(ip)) return Response.json({ error: 'too many requests' }, { status: 429 })
  const token = process.env.GITHUB_TOKEN
  if (!token) return Response.json({ error: 'GITHUB_TOKEN missing' }, { status: 500 })

  const login = new URL(request.url).searchParams.get('user') || 'LIKITHSJ'
  if (!/^[a-zA-Z0-9-]{1,39}$/.test(login)) {
    return Response.json({ error: 'invalid username' }, { status: 400 })
  }

  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': 'likhith-portfolio',
    },
    body: JSON.stringify({ query: QUERY, variables: { login } }),
  })

  const json = (await res.json()) as { data?: { user: GhUser | null }; errors?: { message: string }[] }
  const u = json.data?.user
  if (!u) {
    return Response.json({ error: json.errors?.[0]?.message ?? 'user not found' }, { status: 404 })
  }

  const cal = u.contributionsCollection.contributionCalendar
  return Response.json(
    {
      login,
      name: u.name?.trim() ?? null,
      followers: u.followers.totalCount,
      repos: u.repositories.totalCount,
      stars: u.repositories.nodes.reduce((sum, r) => sum + r.stargazerCount, 0),
      contributions: cal.totalContributions,
      days: cal.weeks.flatMap((w) => w.contributionDays),
    },
    { headers: { 'Cache-Control': 's-maxage=3600, stale-while-revalidate=86400' } },
  )
}