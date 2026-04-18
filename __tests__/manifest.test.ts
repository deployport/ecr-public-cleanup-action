import { jest } from '@jest/globals'
import { buildManifestUrl, fetchManifestChildren } from '../src/manifest.js'

describe('buildManifestUrl', () => {
  it('constructs the registry manifest URL from image-uri and digest', () => {
    expect(
      buildManifestUrl('public.ecr.aws/o6c5x4x5/gatun/agent', 'sha256:abc')
    ).toBe(
      'https://public.ecr.aws/v2/o6c5x4x5/gatun/agent/manifests/sha256:abc'
    )
  })

  it('strips an https:// prefix if present', () => {
    expect(
      buildManifestUrl('https://public.ecr.aws/foo/bar', 'sha256:xyz')
    ).toBe('https://public.ecr.aws/v2/foo/bar/manifests/sha256:xyz')
  })

  it('throws when image-uri has no path component', () => {
    expect(() => buildManifestUrl('public.ecr.aws', 'sha256:abc')).toThrow(
      /host\/repo-path/
    )
  })
})

const okJson = (body: unknown): Response =>
  ({
    ok: true,
    status: 200,
    json: async () => body
  }) as unknown as Response

const errStatus = (status: number): Response =>
  ({
    ok: false,
    status
  }) as unknown as Response

describe('fetchManifestChildren', () => {
  it('returns child digests from a manifest list', async () => {
    const fetchFn = jest.fn<typeof fetch>().mockResolvedValue(
      okJson({
        mediaType: 'application/vnd.oci.image.index.v1+json',
        manifests: [{ digest: 'sha256:a' }, { digest: 'sha256:b' }]
      })
    )
    const children = await fetchManifestChildren(
      'public.ecr.aws/foo/bar',
      'sha256:parent',
      fetchFn
    )
    expect(children).toEqual(['sha256:a', 'sha256:b'])
    expect(fetchFn).toHaveBeenCalledWith(
      'https://public.ecr.aws/v2/foo/bar/manifests/sha256:parent',
      expect.objectContaining({
        headers: expect.objectContaining({
          Accept: expect.stringContaining('oci.image.index')
        })
      })
    )
  })

  it('returns [] for a single-arch manifest (no manifests field)', async () => {
    const fetchFn = jest.fn<typeof fetch>().mockResolvedValue(
      okJson({
        mediaType: 'application/vnd.oci.image.manifest.v1+json',
        config: { digest: 'sha256:c' }
      })
    )
    const children = await fetchManifestChildren(
      'public.ecr.aws/foo/bar',
      'sha256:single',
      fetchFn
    )
    expect(children).toEqual([])
  })

  it('throws fail-loud on 404 (not silently empty)', async () => {
    const fetchFn = jest.fn<typeof fetch>().mockResolvedValue(errStatus(404))
    await expect(
      fetchManifestChildren('public.ecr.aws/foo/bar', 'sha256:x', fetchFn)
    ).rejects.toThrow('HTTP 404')
  })

  it('throws fail-loud on 500', async () => {
    const fetchFn = jest.fn<typeof fetch>().mockResolvedValue(errStatus(500))
    await expect(
      fetchManifestChildren('public.ecr.aws/foo/bar', 'sha256:x', fetchFn)
    ).rejects.toThrow('HTTP 500')
  })
})
