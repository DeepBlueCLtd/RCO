import { useResourceContext } from 'react-admin'

/**
 * The resource of the surrounding ResourceContext. react-admin 5 types it as
 * optional; for components that only make sense inside a resource, a
 * missing one is a programming error.
 */
export default function useRequiredResource(): string {
  const resource = useResourceContext()
  if (resource === undefined) {
    throw new Error('This component must be used inside a resource')
  }
  return resource
}
