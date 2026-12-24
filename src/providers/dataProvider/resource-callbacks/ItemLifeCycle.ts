import type { CreateResult, DataProvider, ResourceCallbacks } from 'ra-core'

import {
  convertDateToISO,
  withCreatedByAt,
  type AuditFunctionType,
  extendLifeCycle
} from '../dataprovider-utils'
import { AuditType } from '../../../utils/activity-types'
import { withVaultLetter } from '../../../utils/reference'
import { auditMoves } from '../../../utils/location-audit'
import { R_BATCHES, R_ITEMS, SAVE_EVENT } from '../../../constants'
import type { CreateParams, ResourceCallback, UpdateParams } from 'react-admin'
import { emitter } from '../../../resources/items/ItemForm/ItemFormToolbar'
import { generateRichItems } from '../../../utils/generateData'

const lifeCycles = (
  audit: AuditFunctionType
): Omit<ResourceCallbacks, 'resource'> => ({
  afterUpdate: async (result, dataProvider) => {
    if (process.env.MOCK) await generateRichItems(dataProvider)
    return result
  },
  afterUpdateMany: async (result, dataProvider) => {
    if (process.env.MOCK) await generateRichItems(dataProvider)
    return result
  },
  beforeCreate: async (
    record: CreateParams<Item>
    // dataProvider: DataProvider
  ) => {
    const fields: Array<keyof Item> = ['startDate', 'endDate']
    convertDateToISO<Item>(record.data, fields)
    // TODO: This feature is only necessary for mock backend. It should be deleted for SQL backend.
    // const {
    //   data: { project, platform }
    // } = await dataProvider.getOne<Batch>(R_BATCHES, {
    //   id: record.data.batch
    // })
    // record.data.project = project
    // record.data.platform = platform
    return withCreatedByAt(record)
  },
  afterCreate: async (
    record: CreateResult<Item>,
    dataProvider: DataProvider
  ) => {
    const { data } = record
    const { batch, id } = data
    const { data: batchObj } = await dataProvider.getOne<Batch>(R_BATCHES, {
      id: batch
    })

    // up to this one: a colleague may be adding to the same batch
    const items = await dataProvider.getList<Item>(R_ITEMS, {
      filter: { batch, id_lte: id },
      sort: { field: 'id', order: 'ASC' },
      pagination: { page: 1, perPage: 1000 }
    })
    const idVal: string = (
      items.total !== undefined ? items.total : 1
    ).toLocaleString('en-US', {
      useGrouping: false
    })
    const batchNumber: string = batchObj.batchNumber
    const itemNumber = `${batchNumber}/${idVal}`
    const withItemRef = await dataProvider.update<Item>(R_ITEMS, {
      id,
      previousData: data,
      data: {
        itemNumber
      }
    })
    await audit({
      activityType: AuditType.CREATE,
      resource: R_ITEMS,
      dataId: id,
      subjectId: null,
      subjectResource: null,
      securityRelated: null,
      activityDetail: null
    })
    emitter.emit(SAVE_EVENT, withVaultLetter(batchObj.vault, itemNumber))
    return { data: { ...record.data, ...withItemRef.data } }
  }
})

const securityRelated: (record: UpdateParams) => boolean = (record) => {
  return record.previousData.protectiveMarking !== record.data.protectiveMarking
}

/** Audits a change of location made on the item's form. */
const auditMove =
  (audit: AuditFunctionType) =>
  async (
    record: UpdateParams<Item>,
    dataProvider: DataProvider
  ): Promise<UpdateParams<Item>> => {
    const { vaultLocation, editRemarks } = record.data as Partial<Item> & {
      editRemarks?: string
    }
    if (vaultLocation) {
      await auditMoves(
        dataProvider,
        audit,
        [record.previousData],
        vaultLocation,
        { editRemarks }
      )
    }
    return record
  }

export default (audit: AuditFunctionType): ResourceCallbacks => {
  const { beforeUpdate, ...callbacks } = extendLifeCycle(
    R_ITEMS,
    audit,
    securityRelated,
    lifeCycles(audit)
  )
  return {
    ...callbacks,
    // the move first: auditing the values takes the remarks off the record
    beforeUpdate: [auditMove(audit), beforeUpdate].flat() as Array<
      ResourceCallback<UpdateParams<Item>>
    >
  }
}
