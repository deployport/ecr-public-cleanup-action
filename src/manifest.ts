const MANIFEST_ACCEPT = [
  'application/vnd.oci.image.index.v1+json',
  'application/vnd.docker.distribution.manifest.list.v2+json',
  'application/vnd.oci.image.manifest.v1+json',
  'application/vnd.docker.distribution.manifest.v2+json'
].join(', ')

interface ManifestResponse {
  manifests?: Array<{ digest: string }>
}

export function buildManifestUrl(imageUri: string, digest: string): string {
  const clean = imageUri.replace(/^https?:\/\//, '')
  const slash = clean.indexOf('/')
  if (slash < 0) {
    throw new Error(
      `image-uri must be of the form host/repo-path, got: ${imageUri}`
    )
  }
  const host = clean.slice(0, slash)
  const path = clean.slice(slash + 1)
  return `https://${host}/v2/${path}/manifests/${digest}`
}

export async function fetchManifestChildren(
  imageUri: string,
  digest: string,
  fetchFn: typeof fetch = fetch
): Promise<string[]> {
  const url = buildManifestUrl(imageUri, digest)
  const res = await fetchFn(url, { headers: { Accept: MANIFEST_ACCEPT } })
  if (!res.ok) {
    throw new Error(`manifest fetch for ${digest} failed: HTTP ${res.status}`)
  }
  const body = (await res.json()) as ManifestResponse
  return body.manifests?.map((m) => m.digest) ?? []
}
