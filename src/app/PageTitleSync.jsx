import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { brand } from '../branding/brand'
import { getDocumentTitle } from '../lib/pageTitles'
import { getPublicMeta, publicCanonical } from '../publicSite/metadata'

function setMeta(key, value) {
  const attribute = key.startsWith('og:') ? 'property' : 'name'
  const existing = document.head.querySelector(`meta[${attribute}="${key}"]`)
  if (!value) {
    existing?.remove()
    return
  }
  const element = existing || document.createElement('meta')
  element.setAttribute(attribute, key)
  element.content = value
  if (!existing) document.head.append(element)
}

/** Keeps the browser tab title in sync with the current route. */
export default function PageTitleSync() {
  const { pathname } = useLocation()

  useEffect(() => {
    const isHome = /^\/(?:home\/?)?$/.test(pathname)
    const data = isHome ? { ...brand.metadata, indexable: true } : getPublicMeta(pathname)
    document.title = data?.title ?? getDocumentTitle(pathname)
    setMeta('robots', data?.indexable ? '' : 'noindex, follow')
    if (!data) return

    const url = publicCanonical(isHome ? '/' : pathname)
    const canonical = document.querySelector('link[rel="canonical"]') || document.createElement('link')
    canonical.rel = 'canonical'
    canonical.href = url
    if (!canonical.isConnected) document.head.append(canonical)
    setMeta('description', data.description)
    setMeta('og:title', data.title)
    setMeta('og:description', data.description)
    setMeta('og:url', url)
    setMeta('twitter:title', data.title)
    setMeta('twitter:description', data.description)
  }, [pathname])

  return null
}
