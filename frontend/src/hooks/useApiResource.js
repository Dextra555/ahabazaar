import { useEffect, useState } from 'react'
import { apiGet } from '../services/api.js'

function useApiResource(path) {
  const [attempt, setAttempt] = useState(0)
  const [state, setState] = useState({
    data: [],
    pagination: null,
    loading: true,
    error: null,
  })

  useEffect(() => {
    const controller = new AbortController()
    if (!path) {
      setState({ data: [], pagination: null, loading: false, error: null })
      return () => controller.abort()
    }

    async function loadResource() {
      setState({ data: [], pagination: null, loading: true, error: null })

      try {
        const result = await apiGet(path, { signal: controller.signal })
        if (!Array.isArray(result.data)) {
          throw new Error('The server returned an invalid catalog response.')
        }

        setState({
          data: result.data,
          pagination: result.pagination || null,
          loading: false,
          error: null,
        })
      } catch (error) {
        if (controller.signal.aborted) return

        setState({
          data: [],
          pagination: null,
          loading: false,
          error:
            error instanceof Error
              ? error.message
              : 'Unable to load this catalog section.',
        })
      }
    }

    loadResource()
    return () => controller.abort()
  }, [path, attempt])

  return {
    ...state,
    retry: () => setAttempt((currentAttempt) => currentAttempt + 1),
  }
}

export default useApiResource
