import * as constants from '../../../constants'
import { describe, it, beforeAll } from '@jest/globals'
import { getDataProvider } from '..'
import type { DataProvider } from 'react-admin'
import { generateBatchId } from '../resource-callbacks/BatchLifeCycle'
interface BatchType {
  data: Batch[]
}

const batches: Record<string, BatchType> = {
  [constants.R_BATCHES]: { data: [] }
}
const year = 2025

const mockProvider = {
  async getList(resource: string, filter: any) {
    const { yearOfReceipt, ...rest } = filter.filter
    // batchNumber__contains, or batchNumber_q in mock mode
    const [text] = Object.values<string>(rest)
    const data = batches[resource].data.filter((d) =>
      text === undefined
        ? d.yearOfReceipt === yearOfReceipt
        : d.batchNumber.includes(text)
    )
    return { data, total: data.length }
  },

  async create(resource: string, params: { data: Batch }) {
    batches[resource].data.push({ ...params.data })
    return batches
  },

  async clear(resource: string) {
    batches[resource].data = []
  },

  async deleteMany(resource: string, toDelete: { ids: number[] }) {
    batches[resource].data = batches[resource].data.filter(
      (b) => !toDelete.ids.includes(b.id)
    )
  }
}

jest.mock('..', () => {
  const originalModule = jest.requireActual('..')
  return {
    ...originalModule,
    async getDataProvider() {
      return mockProvider
    }
  }
})

const generateBatch = async (
  id: number,
  provider: DataProvider,
  year: number,
  batchNumber: string | undefined,
  user: number
): Promise<void> => {
  const isNull = (): boolean => {
    if (Math.random() > 0.3) {
      return false
    }
    return true
  }

  const obj: Batch = {
    id,
    createdAt: Date.now().toString(),
    batchNumber: `${batchNumber ?? id}/${year}`,
    yearOfReceipt: year,
    department: `${id}-department`,
    project: isNull() ? null : id,
    platform: isNull() ? null : id,
    organisation: `${id}-organisation`,
    remarks: `remarks-batch-${year}`,
    receiptNotes: `Reference-${id}`,
    createdBy: user,
    vault: Math.random() > 0.5 ? 'VAULT' : 'LEGACY'
  }

  await provider.create(constants.R_BATCHES, { data: { ...obj } })
  id++
}

describe('generateBatchId', () => {
  let provider: DataProvider
  let id: number

  beforeAll(async () => {
    provider = await getDataProvider(false, true)
  })

  beforeEach(() => {
    id = 1
    provider.clear(constants.R_BATCHES)
  })

  describe('when there are no batches in the specified year', () => {
    it('should return 00', async () => {
      const result = await generateBatchId(provider, year)
      expect(result).toBe('0')
    })
  })

  describe('when there is one batch in the specified year', () => {
    it('should return 01', async () => {
      await generateBatch(id, provider, year, undefined, 1)
      const result = await generateBatchId(provider, year)
      expect(result).toBe('1')
    })
  })

  describe('when there are multiple batches in the specified year', () => {
    it('should return 03', async () => {
      await generateBatch(id++, provider, year, undefined, 1)
      await generateBatch(id, provider, year, undefined, 1)
      const result = await generateBatchId(provider, year)
      expect(result).toBe('3')
    })
  })

  describe("when a batch's year has been changed", () => {
    it('should not reuse its number', async () => {
      await generateBatch(id++, provider, year, undefined, 1)
      await generateBatch(id++, provider, year, undefined, 1)
      await generateBatch(id, provider, year, undefined, 1)
      const { data } = await provider.getList(constants.R_BATCHES, {
        filter: { yearOfReceipt: year }
      })
      data[2].yearOfReceipt = year - 1
      expect(await generateBatchId(provider, year)).toBe('4')
    })
  })

  describe('when batches have no number yet', () => {
    it('should return 1', async () => {
      await generateBatch(id++, provider, year, undefined, 1)
      await generateBatch(id, provider, year, undefined, 1)
      const { data } = await provider.getList(constants.R_BATCHES, {
        filter: { yearOfReceipt: year }
      })
      data.forEach((batch) => {
        batch.batchNumber = ''
      })
      expect(await generateBatchId(provider, year)).toBe('1')
    })
  })

  // No longer required as the type of year is changed from string to number and the ts is enforcing the type

  // describe('when an invalid value is provided for year (non-integer)', () => {
  //   it('should throw a TypeError', async () => {
  //     const year = 'aaa'
  //     await expect(
  //       async () => await generateBatchId(provider, year)
  //     ).rejects.toThrow(TypeError)
  //   })
  // })
})

describe('generateBatchId for values greater than 9', () => {
  let provider: DataProvider

  beforeAll(async () => {
    provider = await getDataProvider(false, false)
    provider.clear(constants.R_BATCHES)
    for (let i = 0; i < 20; i++) {
      await generateBatch(
        i,
        provider,
        year,
        await generateBatchId(provider, year),
        1
      )
    }
  })

  describe('validate batch numbers', () => {
    it('should validate first 20 batchNumber and delete first 10 entries', async () => {
      const batchData = await provider.getList(constants.R_BATCHES, {
        sort: { field: 'id', order: 'ASC' },
        pagination: { page: 1, perPage: 1000 },
        filter: { yearOfReceipt: year }
      })
      for (let i = 0; i < batchData.data.length; i++) {
        expect(batchData.data[i].batchNumber).toBe(
          `${i.toLocaleString('en-US', {
            useGrouping: false
          })}/${year}`
        )
      }
      // deleting first 10 entries
      const ids = Array(10)
        .fill(null)
        .map((_, i) => i)
      await provider.deleteMany(constants.R_BATCHES, { ids })

      // inserting new 10 entries
      for (let i = 0; i < 10; i++) {
        await generateBatch(
          i,
          provider,
          year,
          await generateBatchId(provider, year),
          1
        )
      }

      const batchData1 = await provider.getList(constants.R_BATCHES, {
        sort: { field: 'id', order: 'ASC' },
        pagination: { page: 1, perPage: 1000 },
        filter: { yearOfReceipt: year }
      })

      for (let i = 20; i < batchData1.data.length; i++) {
        expect(batchData1.data[i].batchNumber).toBe(
          `${i.toLocaleString('en-US', {
            useGrouping: false
          })}/${year}`
        )
      }
    })
  })
})
