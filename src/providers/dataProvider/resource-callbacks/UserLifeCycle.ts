import {
  type AuditFunctionType,
  withCreatedByAt,
  extendLifeCycle
} from '../dataprovider-utils'
import { R_USERS } from '../../../constants'
import { AuditType } from '../../../utils/activity-types'
import type {
  UpdateResult,
  CreateParams,
  CreateResult,
  ResourceCallbacks,
  UpdateParams
} from 'react-admin'
import { DateTime } from 'luxon'

const lifeCycles = (
  audit: AuditFunctionType
): Omit<ResourceCallbacks, 'resource'> => {
  let passwordAssigned = false
  return {
    beforeCreate: async (record: CreateParams<_Users>) => {
      record.data.departedDate = DateTime.now()
        .plus({ years: 10 })
        .toJSDate()
        .toISOString()
      return withCreatedByAt(record)
    },
    afterCreate: async (result: CreateResult<_Users>) => {
      await audit({
        resource: R_USERS,
        activityType: AuditType.CREATE,
        activityDetail: 'User Created',
        securityRelated: true,
        dataId: result.data.id,
        subjectId: null,
        subjectResource: null
      })
      return result
    },
    beforeUpdate: async (record: UpdateParams<_Users>) => {
      passwordAssigned =
        (record.previousData.hashed_password === null ||
          record.previousData.hashed_password === undefined) &&
        record.data.hashed_password !== null &&
        record.data.hashed_password !== undefined

      return record
    },
    afterUpdate: async (result: UpdateResult<_Users>) => {
      if (passwordAssigned) {
        const { id } = result.data
        const auditObj = {
          resource: R_USERS,
          activityType: AuditType.EDIT,
          activityDetail: 'Password assigned',
          securityRelated: true,
          dataId: id,
          subjectId: null,
          subjectResource: null
        }
        audit(auditObj).catch(console.log)
      }

      return result
    }
  }
}

const securityRelated = (): boolean => true

export default (audit: AuditFunctionType): ResourceCallbacks => {
  return extendLifeCycle(R_USERS, audit, securityRelated, lifeCycles(audit))
}
