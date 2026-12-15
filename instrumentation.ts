import type { Instrumentation } from 'next'
import { trackServer } from '@/lib/runtime-errors'

export const onRequestError: Instrumentation.onRequestError = (
  error,
  _request,
  context,
) => {
  trackServer(error, context.routePath)
}
