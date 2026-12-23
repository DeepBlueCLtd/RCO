import type { Identifier, UpdateParams } from 'ra-core'
import { DateTime } from 'luxon'
import { AuditType } from '../../utils/activity-types'
import { isSameDate } from '../../utils/date'
import { getUser } from '../authProvider'
import type { R_DESTRUCTION, R_DISPATCH, ResourceTypes } from '../../constants'
import type { ResourceCallbacks, DataProvider } from 'react-admin'
import ReferenceItemLifeCycle from './resource-callbacks/ReferenceItemLifeCycle'
import type { AuditData } from '../../utils/audit'

export const nowDate = (): string => {
  const isoDate = DateTime.utc().toISO()
  return isoDate !== null ? isoDate : 'n/a'
}

export const getDifference = (
  data: Record<string, any>,
  previousData: Record<string, any>
): Record<any, string | null> => {
  const valuesChanged: Record<string, any> = {}
  Object.keys(data).forEach((item) => {
    // null is an object to typeof, but clearing a value is a change
    const isCleared =
      data[item] === null &&
      previousData[item] !== null &&
      previousData[item] !== undefined &&
      previousData[item] !== ''
    const isDateModified =
      data[item] instanceof Date && !isSameDate(data[item], previousData[item])
    if (
      isCleared ||
      isDateModified ||
      (typeof data[item] !== 'object' &&
        data[item] !== previousData[item] &&
        item !== 'password')
    ) {
      valuesChanged[item] = previousData[item]
    }
  })
  return valuesChanged
}

interface AuditDataArgs {
  activityType: AuditType
  securityRelated?: boolean
}

export type AuditFunctionType = ({
  activityType,
  activityDetail,
  securityRelated,
  resource,
  dataId,
  subjectId,
  subjectResource
}: AuditData) => Promise<void>

const getActivityDetail = (
  difference: Record<string, any>,
  editRemarks: Record<string, any>
): string => {
  const stringify = (data: any): string =>
    JSON.stringify(data).replace(/"/g, '\\"')

  const activityDetail = `{"Previous values": ${stringify(difference)}${
    editRemarks ? `, "Remarks": ${stringify(editRemarks)}` : ''
  }}`

  return activityDetail
}

export const auditForUpdatedChanges = async (
  record: UpdateParams<RCOResource>,
  resource: ResourceTypes,
  auditData: AuditDataArgs,
  audit: AuditFunctionType
): Promise<UpdateParams<RCOResource>> => {
  // @ts-expect-error: property not found in type
  const { editRemarks, prevProtectionValues = {}, ...rest } = record.data
  if (editRemarks || prevProtectionValues) {
    record.data = rest
  }
  const { protectionString, ...difference } = getDifference(
    record.data,
    record.previousData
  )

  const keys = Object.keys(difference)
  const testKeys: string[] = [
    'dispatchedAt',
    'reportPrintedAt',
    'lastHastenerSent',
    'receiptReceived'
  ]
  testKeys.forEach((key) => {
    if (keys.includes(key) && !difference?.[key]) {
      difference[key] = 'unset'
    }
  })

  const dataId =
    record.previousData.id !== undefined ? record.previousData.id : null

  if (Object.keys(prevProtectionValues).length > 0) {
    const activityDetail = getActivityDetail(prevProtectionValues, editRemarks)
    await audit({
      activityDetail,
      resource,
      securityRelated: true,
      dataId,
      activityType: AuditType.EDIT,
      subjectId: null,
      subjectResource: null
    })
  }

  if (
    Object.keys(difference).length > 0 ||
    auditData.activityType === AuditType.PASSWORD_RESET
  ) {
    const activityDetail = getActivityDetail(difference, editRemarks)
    await audit({
      activityDetail,
      resource,
      dataId,
      subjectId: null,
      subjectResource: null,
      securityRelated: null,
      ...auditData
    })
  }
  return record
}

export const convertDateToISO = <T>(
  record: Partial<Record<keyof T, any>>,
  keys: Array<keyof T>
): Partial<T> => {
  keys.forEach((key) => {
    if (typeof record[key] !== 'undefined' && record[key] !== null) {
      record[key] = new Date(record[key]).toISOString()
    }
  })
  return record
}
/** utility method to initialise the created by and created at fields */
export const withCreatedByAt = <
  P extends { data: Partial<ResourceWithCreation> }
>(
  record: P
): P => {
  const user = getUser()
  if (user !== undefined) {
    record.data.createdBy = user.id
  }
  record.data.createdAt = nowDate()
  return record
}

export const extendLifeCycle = (
  resource: ResourceTypes,
  audit: AuditFunctionType,
  securityRelated?: (record: UpdateParams<RCOResource>) => boolean,
  callbacks?: Omit<ResourceCallbacks, 'resource'>
): ResourceCallbacks => ({
  ...ReferenceItemLifeCycle(audit, resource, securityRelated),
  ...callbacks
})

// Longer than the time between a record being created and being numbered
const NUMBERING_TIME = 60_000

interface NumberedRecord {
  id: Identifier
  createdAt: string
}

/**
 * The next number for the record with this id, which is already saved, and is
 * one of `records`.
 *
 * Numbers are given just after a record is saved, so when two people create
 * one at once, neither may be numbered yet. Each leaves a number for those
 * saved before it. A record that never got its number is left out after a
 * minute, so that it doesn't hold up the others.
 *
 * `getNumber` gives undefined for a record without a number.
 */
export const nextNumber = <T extends NumberedRecord>(
  records: T[],
  id: Identifier | undefined,
  getNumber: (record: T) => number | undefined
): number => {
  const own = records.find((record) => record.id === id)
  const others = records.filter((record) => record !== own)
  const greatest = Math.max(0, ...others.map((r) => getNumber(r) ?? 0))
  const waiting = others.filter(
    (record) =>
      own !== undefined &&
      getNumber(record) === undefined &&
      record.id < own.id &&
      Math.abs(Date.parse(own.createdAt) - Date.parse(record.createdAt)) <
        NUMBERING_TIME
  )
  return greatest + waiting.length + 1
}

/** The reference for a dispatch or destruction that has just been saved. */
export async function generateReference(
  provider: DataProvider,
  resource: typeof R_DISPATCH | typeof R_DESTRUCTION,
  id: Identifier
): Promise<string> {
  const now = DateTime.now()
  const { data } = await provider.getList<Dispatch | Destruction>(resource, {
    sort: { field: 'id', order: 'DESC' },
    pagination: { page: 1, perPage: 1000 },
    filter: { createdAt_gte: now.startOf('year').toISO() }
  })
  const number = nextNumber(data, id, ({ name }) => {
    if (!name) return undefined
    const [, counter, year] = /\/(\d+)\/(\d{4})$/.exec(name) ?? []
    return Number(year) === now.year ? Number(counter) : 0
  })
  return `VAULT/${number}/${now.year}`
}
