import { useEffect } from 'react'

/** The page's own document title while it is mounted; the previous title comes back when it unmounts. */
export function usePageTitle(title: string) {
  useEffect(() => {
    const before = document.title
    document.title = title
    return () => void (document.title = before)
  }, [title])
}
