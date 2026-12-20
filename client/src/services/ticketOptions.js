export const priorities = ['low', 'medium', 'high', 'critical']
export const categories = ['account', 'hardware', 'network', 'software', 'other']
export const statuses = ['open', 'in_progress', 'resolved', 'closed']

export function label(value) {
  return value.charAt(0).toUpperCase() + value.slice(1).replaceAll('_', ' ')
}
