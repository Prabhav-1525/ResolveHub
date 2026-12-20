import { useEffect, useState } from 'react'
import { messageFor } from '../services/api'

// The caller supplies a stable function. Cancel obsolete requests on navigation.
export default function useRequest(load) {
  const [result, setResult] = useState(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    load(signal).then(data => {
      if (!signal.aborted) setResult({ load, data })
    }).catch(error => {
      if (!signal.aborted) setResult({ load, error: messageFor(error) })
    })
    return () => controller.abort()
  }, [load, attempt])

  function retry() {
    setResult(null)
    setAttempt(n => n + 1)
  }

  return { ...(result?.load === load ? result : {}), retry }
}
