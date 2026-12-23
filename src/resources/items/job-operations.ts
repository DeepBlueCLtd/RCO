import type { AuditData } from '../../utils/audit'
import { AuditType } from '../../utils/activity-types'
import * as constants from '../../constants'

// A "job" is a dispatch or a destruction: a set of items that leave the vault
// together, with a printed document that lists them.

type JobResource = typeof constants.R_DISPATCH | typeof constants.R_DESTRUCTION

interface Job {
  id: number
  reportPrintedAt: string | null
  dispatchedAt?: string | null
  finalisedAt?: string | null
}

export interface JobDataProvider {
  getOne: (resource: string, params: { id: number }) => Promise<{ data: any }>
  getList: (
    resource: string,
    params: {
      filter: Record<string, unknown>
      sort: { field: string; order: 'ASC' | 'DESC' }
      pagination: { page: number; perPage: number }
    }
  ) => Promise<{ data: any[]; total?: number }>
  updateMany: (
    resource?: string,
    params?: { ids?: number[]; data?: unknown }
  ) => Promise<unknown>
}

type Notify = (
  message: string,
  options?: { type?: 'success' | 'error' | 'warning' | 'info' }
) => void

const JOBS = {
  [constants.R_DISPATCH]: {
    name: 'dispatch',
    itemField: 'dispatchJob',
    document: 'receipt note',
    completed: 'This dispatch has already been sent'
  },
  [constants.R_DESTRUCTION]: {
    name: 'destruction',
    itemField: 'destruction',
    document: 'certificate',
    completed: 'This destruction has already been finalised'
  }
}

/** The most items that one job can complete */
export const MAX_JOB_ITEMS = 1000

/** Sent or destroyed. Mock mode stores the string 'null' until then. */
const isComplete = (job: Job): boolean => {
  const date = job.dispatchedAt ?? job.finalisedAt ?? 'null'
  return date !== 'null'
}

/**
 * Call before adding items to a job, or removing them. The printed document no
 * longer lists the right items, so it has to be printed again.
 *
 * @returns false if the job is already complete: its items must not change
 */
export const prepareToChangeItems = async (
  resource: JobResource,
  jobId: number,
  dataProvider: Pick<JobDataProvider, 'getOne' | 'updateMany'>,
  audit: (data: AuditData) => Promise<void>,
  notify: Notify
): Promise<boolean> => {
  const { data: job }: { data: Job } = await dataProvider.getOne(resource, {
    id: jobId
  })
  if (isComplete(job)) {
    notify(JOBS[resource].completed, { type: 'error' })
    return false
  }
  if (job.reportPrintedAt) {
    await dataProvider.updateMany(resource, {
      ids: [jobId],
      data: { reportPrintedAt: null }
    })
    // updateMany skips the audit in the update callbacks
    await audit({
      activityType: AuditType.EDIT,
      activityDetail: `Items changed, so the ${JOBS[resource].document} must be printed again`,
      securityRelated: false,
      resource,
      dataId: jobId,
      subjectId: null,
      subjectResource: null
    })
  }
  return true
}

/**
 * The items to send or destroy, read from the server now: a colleague may have
 * changed them since the page was opened.
 *
 * @returns undefined, after saying why, if the job can't be completed
 */
export const getItemsToComplete = async (
  resource: JobResource,
  jobId: number,
  dataProvider: Pick<JobDataProvider, 'getOne' | 'getList'>,
  notify: Notify
): Promise<Item[] | undefined> => {
  const { name, itemField, document, completed } = JOBS[resource]
  const refuse = (message: string): undefined => {
    notify(message, { type: 'error' })
    return undefined
  }

  const { data: job }: { data: Job } = await dataProvider.getOne(resource, {
    id: jobId
  })
  if (isComplete(job)) {
    refuse(completed)
    return
  }

  const { data: items, total = items.length } = await dataProvider.getList(
    constants.R_ITEMS,
    {
      filter: { [itemField]: jobId },
      sort: { field: 'id', order: 'ASC' },
      pagination: { page: 1, perPage: MAX_JOB_ITEMS }
    }
  )
  if (items.length === 0) {
    refuse(`There are no items in this ${name}`)
    return
  }
  if (total > MAX_JOB_ITEMS) {
    refuse(`A ${name} can have at most ${MAX_JOB_ITEMS} items`)
    return
  }
  if (!job.reportPrintedAt) {
    refuse(
      `The items have changed since the ${document} was printed. Please print it again`
    )
    return
  }
  return items
}
