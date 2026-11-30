import axios from 'axios'

export const api = axios.create({baseURL: import.meta.env.VITE_API_URL || '/api', timeout: 20000})
api.interceptors.request.use(config => {
  const token = sessionStorage.getItem('smartspend-token')
  if (token) config.headers.Authorization = 'Bearer ' + token
  return config
})
api.interceptors.response.use(response => response.data, error => {
  if (error.response?.status === 401 && !error.config?.url?.startsWith('/auth/login')) {
    sessionStorage.removeItem('smartspend-token')
    window.dispatchEvent(new Event('smartspend-session-ended'))
  }
  throw error
})
export const message = error => error.response?.data?.message ||
  (error.response?.status === 401 ? 'Please sign in again.' : 'Could not complete the request. Please try again.')
export const rupees = value => value == null ? '—' : new Intl.NumberFormat('en-IN', {
  style: 'currency', currency: 'INR', minimumFractionDigits: 0, maximumFractionDigits: 2
}).format(value)
export const displayDate = (value, options = {day: 'numeric', month: 'short'}) =>
  value ? new Date(value + (value.length === 7 ? '-01T12:00:00' : 'T12:00:00')).toLocaleDateString('en-IN', options) : '—'
export const methods = [['UPI','UPI'], ['CASH','Cash'], ['CARD','Card'], ['BANK','Bank transfer'], ['OTHER','Other']]
