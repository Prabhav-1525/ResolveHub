import axios from 'axios'

export const auth = axios.create({ baseURL: '/api/auth', timeout: 15000 })

// Check the wire format only. The API verifies the signature and expiry.
export function hasTokenFormat(token) {
  return typeof token === 'string' && /^[\w-]+\.[\w-]+\.[\w-]+$/.test(token)
}

export function createClient(token, onExpired) {
  if (!hasTokenFormat(token)) return null

  const client = axios.create({
    baseURL: '/api',
    timeout: 15000,
    headers: { Authorization: 'Bearer ' + token },
  })

  client.interceptors.response.use(response => response, error => {
    if (error.response?.status === 401) onExpired()
    return Promise.reject(error)
  })
  return client
}

export function messageFor(error) {
  const { data, status } = error.response ?? {}
  if (!status) return 'Cannot reach ResolveHub. Check your connection and try again.'
  if (status >= 500) return 'The support service is unavailable. Please try again.'
  return data?.errors?.[0]?.message || data?.message || 'Please check your details and try again.'
}
