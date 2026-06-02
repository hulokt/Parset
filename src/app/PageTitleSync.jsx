import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { getDocumentTitle } from '../lib/pageTitles'

/** Keeps the browser tab title in sync with the current route. */
export default function PageTitleSync() {
  const { pathname } = useLocation()

  useEffect(() => {
    document.title = getDocumentTitle(pathname)
  }, [pathname])

  return null
}
