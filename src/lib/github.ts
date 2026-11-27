import { useEffect, useState } from 'react'

export type GithubData = {
  login: string
  name: string | null
  followers: number
  repos: number
  stars: number
  contributions: number
  days: { date: string; contributionCount: number }[]
}

export async function fetchGithub(user?: string): Promise<GithubData> {
  const url = user ? `/api/github?user=${encodeURIComponent(user)}` : '/api/github'
  const res = await fetch(url)
  const json = await res.json()
  if (!res.ok) throw new Error(json.error ?? 'request failed')
  return json
}

export function useGithub() {
  const [data, setData] = useState<GithubData | null>(null)
  useEffect(() => {
    fetchGithub().then(setData).catch(() => setData(null))
  }, [])
  return data
}