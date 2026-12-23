import {
  type AuditFunctionType,
  withCreatedByAt,
  extendLifeCycle
} from '../dataprovider-utils'
import type { CreateResult, DataProvider } from 'ra-core'
import { AuditType } from '../../../utils/activity-types'
import { R_BATCHES } from '../../../constants'
import type { UpdateParams, ResourceCallbacks, CreateParams } from 'react-admin'
import { isNumber } from '../../../utils/number'

export const generateBatchId = async (
  provider: DataProvider,
  year: number
): Promise<string> => {
  if (!isNumber(year)) throw new TypeError('Year invalid')
  const getBatches = async (filter: object): Promise<Batch[]> => {
    const { data } = await provider.getList<Batch>(R_BATCHES, {
      sort: { field: 'id', order: 'DESC' },
      pagination: { page: 1, perPage: 1000 },
      filter
    })
    return data
  }
  const suffix = `/${year}`
  const received = await getBatches({ yearOfReceipt: year })
  // a batch keeps its number when its year is changed, so 3/2026 may now
  // belong to another year, but the number is still taken
  const numbered = await getBatches({
    [process.env.MOCK ? 'batchNumber_q' : 'batchNumber__contains']: suffix
  })

  const batches = [
    ...received,
    ...numbered.filter(
      ({ id, batchNumber }) =>
        batchNumber.endsWith(suffix) && !received.some((b) => b.id === id)
    )
  ]

  // the new batch is already saved, so it is one of these
  if (batches.length <= 1) return String(batches.length)

  const greatest = batches.reduce((max, { batchNumber }) => {
    // get the first number in the sequence, taken from here:
    // https://stackoverflow.com/a/609588/92441
    const match = /\d+/.exec(batchNumber ?? '')
    return match === null ? max : Math.max(max, parseInt(match[0], 10))
  }, 0)
  return String(greatest + 1)
}

const lifeCycles = (
  provider: DataProvider,
  audit: AuditFunctionType
): Omit<ResourceCallbacks, 'resource'> => ({
  beforeCreate: async (record: CreateParams<Batch>) => {
    const createdByAt = withCreatedByAt(record)
    return createdByAt
  },
  afterCreate: async (
    record: CreateResult<Batch>,
    dataProvider: DataProvider
  ) => {
    const { data } = record
    const { id, yearOfReceipt: year } = data
    const yearVal = year
    const idVal: string = await generateBatchId(provider, year)
    const batchNumber = `${idVal}/${yearVal}`
    const withRef = await dataProvider.update<Batch>(R_BATCHES, {
      id,
      previousData: data,
      data: {
        batchNumber
      }
    })

    await audit({
      activityType: AuditType.CREATE,
      resource: R_BATCHES,
      dataId: record.data.id,
      subjectId: null,
      subjectResource: null,
      securityRelated: null,
      activityDetail: null
    })
    return { ...record, data: withRef.data }
  }
})

const securityRelated = (record: UpdateParams): boolean =>
  record.previousData.protectiveMarking !== record.data.protectiveMarking

export default (
  audit: AuditFunctionType,
  provider: DataProvider
): ResourceCallbacks => {
  return extendLifeCycle(
    R_BATCHES,
    audit,
    securityRelated,
    lifeCycles(provider, audit)
  )
}
