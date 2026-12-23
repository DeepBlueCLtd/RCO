import {
  type AuditFunctionType,
  withCreatedByAt,
  extendLifeCycle
} from '../dataprovider-utils'
import { R_USERS } from '../../../constants'
import { AuditType } from '../../../utils/activity-types'
import {
  HttpError,
  type DataProvider,
  type UpdateResult,
  type CreateParams,
  type CreateResult,
  type ResourceCallbacks,
  type UpdateParams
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
    beforeUpdate: async (
      record: UpdateParams<_Users>,
      dataProvider: DataProvider
    ) => {
      const { username } = record.data
      if (
        username !== undefined &&
        username !== record.previousData?.username
      ) {
        // the server checks this only when a user is created
        const { data: owners } = await dataProvider.getList<_Users>(R_USERS, {
          filter: { username },
          sort: { field: 'id', order: 'ASC' },
          pagination: { page: 1, perPage: 2 }
        })
        if (owners.some(({ id }) => id !== record.id)) {
          throw new HttpError(
            `The username "${username}" is already taken`,
            409
          )
        }
      }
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
