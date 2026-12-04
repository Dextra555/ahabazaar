import { useEffect, useState } from 'react'
import { apiGet } from '../services/api.js'

function useApiRecord(path) {
  const [attempt, setAttempt] = useState(0)
  const [state, setState] = useState({ data: null, loading: true, error: null })

  useEffect(() => {
    const controller = new AbortController()
    if (!path) {
      setState({ data: null, loading: false, error: null })
      return () => controller.abort()
    }
    setState({ data: null, loading: true, error: null })

    apiGet(path, { signal: controller.signal })
      .then((result) => {
        if (!result.data || Array.isArray(result.data)) {
          throw new Error('The server returned an invalid response.')
        }
        setState({ data: result.data, loading: false, error: null })
      })
      .catch((error) => {
        if (controller.signal.aborted) return
        setState({
          data: null,
          loading: false,
          error: error instanceof Error ? error.message : 'Unable to load this page.',
        })
      })
    return () => controller.abort()
  }, [path, attempt])

  return {
    ...state,
    retry: () => setAttempt((current) => current + 1),
  }
}

export default useApiRecord
