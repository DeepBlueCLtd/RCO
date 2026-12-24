import type React from 'react'
import { useEffect, useState } from 'react'
import {
  useRecordContext,
  SimpleForm,
  TextInput,
  DateTimeInput,
  SaveButton,
  useCreate,
  useGetList,
  SaveContextProvider,
  useRedirect,
  useNotify,
  HttpError
} from 'react-admin'
import { yupResolver } from '@hookform/resolvers/yup'
import * as yup from 'yup'

import {
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  Typography
} from '@mui/material'
import FlexBox from '../../components/FlexBox'
import { DateTime } from 'luxon'
import axios from 'axios'

import {
  R_ITEMS,
  R_USERS,
  PASSWORD_INSTRUCTION_TITLE,
  PASSWORD_VALIDATION_CRITERIA
} from '../../constants'
import { common } from '../../utils/password-validation.schema'
import { getUser } from '../../providers/authProvider'
import { isSuperuser } from '../../utils/superuser'

const createSchema = yup.object({
  name: yup.string().required(),
  username: yup.string().required(),
  password: common
})

interface EditedUser {
  name: string
  username: string
  departedDate?: Date | null
}

// The password is not on this form. A user who holds items can't be marked as
// departed, as on their page.
const editSchema = (holdsItems: boolean): yup.ObjectSchema<EditedUser> =>
  yup.object({
    name: yup.string().required(),
    username: yup.string().required(),
    departedDate: yup
      .date()
      .nullable()
      .test(
        'holds-items',
        "This user still has items on loan, so they can't have left yet",
        (date) => !holdsItems || !date || date > new Date()
      )
  })

type UpdateUserRoleFunction = () => Promise<void>
interface UserDetails {
  name: string
  id: number
  hashed_password?: string
  is_superuser: boolean
  username: string
  departedDate: string | null
  lastUpdatedAt: string | null
  lockoutAttempts: number
  updateBefore: string
}

const BASE_URL =
  process.env.NODE_ENV === 'development' ? 'http://localhost:8000' : ''

const ROLE_OPTIONS = [
  { value: '1', label: 'None' },
  { value: '2', label: 'RCO User' },
  { value: '3', label: 'RCO Power User' }
]

// Superusers outrank every role
const SUPERUSER_LEVEL = ROLE_OPTIONS.length + 1

// The highest role the logged-in user may assign: their own
const currentUserLevel = (): number => {
  const user = getUser()
  if (user === undefined) return 0
  if (isSuperuser(user.is_superuser)) return SUPERUSER_LEVEL
  if (user.userRole === 'rco-power-user') return 3
  if (user.userRole === 'rco-user') return 2
  return 1
}

// The server checks the caller may assign this role to this user
const setUserRole = async (userId: number, roleId: string): Promise<void> => {
  await axios.post(`${BASE_URL}/api/set-user-role`, {
    fields: { userId, roleId: Number(roleId) }
  })
}

const SaveButtonContext: React.FC<any> = (
  props: Readonly<{
    selectUser: string
    children: React.ReactNode
  }>
) => {
  const [create, { isPending: saving }] = useCreate<_Users>()
  const redirect = useRedirect()
  const notify = useNotify()

  const assignRole = async (user: _Users): Promise<void> => {
    try {
      // mock mode has no server, so no roles
      if (!process.env.MOCK) {
        await setUserRole(Number(user.id), props.selectUser)
      }
    } catch (error) {
      console.error('Error setting the new user role:', error)
      notify('The user was created, but without the chosen role', {
        type: 'error'
      })
    }
    redirect(`/${R_USERS}/${user.id}/show`)
  }

  // The role goes to the user that was created, by id. Never look it up by
  // username: when that is taken, it belongs to somebody else.
  const save = async (val: UserDetails): Promise<void> => {
    await create(
      R_USERS,
      { data: { ...val } },
      {
        onSuccess: (user) => {
          void assignRole(user)
        },
        onError: (error: unknown) => {
          const status = error instanceof HttpError ? error.status : undefined
          notify(
            status === 409
              ? `The username "${val.username}" is already taken`
              : error instanceof Error
              ? error.message
              : 'The user could not be created',
            { type: 'error' }
          )
        }
      }
    )
  }
  const mutationMode = 'pessimistic'

  return (
    <SaveContextProvider value={{ save, saving, mutationMode }}>
      {props.children}
    </SaveContextProvider>
  )
}

const CustomSaveButton: React.FC<
  Readonly<{
    updateUserRole: UpdateUserRoleFunction
    selectUser: string
    isEdit: boolean
    touched: boolean
  }>
> = ({ updateUserRole, selectUser, touched, isEdit }) => {
  const notify = useNotify()
  return (
    <div style={{ padding: '10px 15px' }}>
      <SaveButtonContext selectUser={selectUser}>
        <SaveButton
          type={isEdit ? undefined : 'button'}
          alwaysEnable={touched}
          onClick={() => {
            if (isEdit) {
              updateUserRole().catch(() => {
                notify('The user role could not be changed', {
                  type: 'error'
                })
              })
            }
          }}
        />
      </SaveButtonContext>
    </div>
  )
}

const valueWithTenYears = DateTime.now()
  .plus({ years: 10 })
  .toJSDate()
  .toISOString()
const now = new Date()
const futureTime = new Date(now.getTime() + 60 * 60000)
const futureTimeString = futureTime.toISOString()

const defaultValues: Omit<
  _Users,
  | 'id'
  | 'createdAt'
  | 'createdBy'
  | 'hashed_password'
  | 'username'
  | 'lastUpdatedAt'
  | 'lockoutAttempts'
> = {
  name: '',

  departedDate: valueWithTenYears,
  is_superuser: false,
  updateBefore: futureTimeString
}
interface FormProps {
  isEdit: boolean
}
export default function UserForm({
  isEdit
}: Readonly<FormProps>): React.ReactElement {
  // also the create form, which has no edit context
  const record = useRecordContext<_Users>()

  const pageTitle = isEdit ? 'Edit User' : 'Add new User'
  const passwordText =
    'Note: the new user will need to login using this temporary password within 60 minutes. If they fail to do that, they will need to be provided with a new temporary password.'
  const [selectUser, setSelectUser] = useState<string>('1')
  const [touched, setTouched] = useState(false)
  const [originalRole, setOriginalRole] = useState<string>('')
  const { total: itemsHeld = 0 } = useGetList<Item>(
    R_ITEMS,
    {
      filter: { loanedTo: record?.id },
      pagination: { page: 1, perPage: 1 }
    },
    { enabled: isEdit && record !== undefined }
  )
  const level = currentUserLevel()
  const roleOptions = ROLE_OPTIONS.filter(
    (option) => Number(option.value) <= level
  )
  // users above your own level keep their role
  const roleLocked =
    isEdit &&
    ((isSuperuser(record?.is_superuser) && level < SUPERUSER_LEVEL) ||
      Number(originalRole || 0) > level)

  const fetchData = async (): Promise<void> => {
    if (record === undefined) return
    try {
      const response = await axios.get(
        `${BASE_URL}/api/tables/_users_roles/rows?_filters=user_id:${record.id}`
      )
      const roleId = String(response.data.data[0]?.role_id ?? '')
      setSelectUser(roleId)
      setOriginalRole(roleId)
    } catch (error) {
      console.error('Error fetching data:', error)
    }
  }

  useEffect(() => {
    if (isEdit) {
      fetchData().catch((error) => {
        console.error('Error in fetchData:', error)
      })
    }
  }, [isEdit])

  const updateUserRole: UpdateUserRoleFunction = async (): Promise<void> => {
    if (
      record === undefined ||
      roleLocked ||
      selectUser === '' ||
      selectUser === originalRole
    )
      return
    try {
      await setUserRole(Number(record.id), selectUser)
      setOriginalRole(selectUser)
    } catch (error) {
      console.error('Error updating user role:', error)
      throw error
    }
  }

  return (
    <SimpleForm
      record={{ ...record }}
      toolbar={
        <CustomSaveButton
          updateUserRole={updateUserRole}
          selectUser={selectUser}
          isEdit={isEdit}
          touched={touched}
        />
      }
      defaultValues={defaultValues}
      resolver={yupResolver(isEdit ? editSchema(itemsHeld > 0) : createSchema)}>
      <Typography
        variant='h5'
        sx={{
          fontWeight: 'bold'
        }}>
        {pageTitle}
      </Typography>
      <TextInput source='name' variant='outlined' sx={{ width: '100%' }} />
      <FlexBox>
        <TextInput source='username' label='Username' sx={{ flex: 1 }} />
        <DateTimeInput
          source='departedDate'
          label='Departure Date'
          sx={{ width: '50%' }}
        />
      </FlexBox>
      {!isEdit ? (
        <>
          <TextInput
            source='password'
            label='Password'
            sx={{ width: '100%' }}
          />
          <Typography
            sx={{
              color: 'red',
              fontSize: '14px'
            }}>
            {passwordText}
          </Typography>
        </>
      ) : null}

      <FormControl variant='filled' sx={{ width: '50%' }}>
        <InputLabel id='demo-simple-select-filled-label'>User Role</InputLabel>
        <Select
          labelId='demo-simple-select-filled-label'
          id='demo-simple-select-filled'
          value={selectUser}
          disabled={roleLocked}
          onChange={(e) => {
            if (e.target.value !== originalRole) setTouched((prev) => !prev)
            setSelectUser(e.target.value)
          }}>
          {(roleLocked ? ROLE_OPTIONS : roleOptions).map((option) => (
            <MenuItem key={option.value} value={option.value}>
              {option.value === '1' ? <em>{option.label}</em> : option.label}
            </MenuItem>
          ))}
        </Select>
      </FormControl>
      <Typography
        component={'div'}
        sx={{
          marginTop: '30px',
          marginBottom: '-20px',
          fontSize: '14px'
        }}>
        <span
          style={{
            fontWeight: '600',
            fontSize: '18px'
          }}>
          Departure Date
        </span>{' '}
        This is the date when the user will no longer be able to log into VAL.
        If the user needs to be reactivated, this date can be updated.
        <br />
        <span
          style={{
            fontWeight: '600',
            fontSize: '18px'
          }}>
          Password
        </span>{' '}
        {PASSWORD_INSTRUCTION_TITLE}
        <ul>
          {PASSWORD_VALIDATION_CRITERIA.map((criteria, index) => (
            <li key={index}>{criteria}</li>
          ))}
        </ul>
        <span
          style={{
            fontWeight: '600',
            fontSize: '18px'
          }}>
          User Role
        </span>{' '}
        The above user roles have these permissions in VAL:
        <ul>
          <li>
            <b>None</b> this user can log into VAL, but cannot make any changes
            to any data
          </li>
          <li>
            <b>RCO-User</b> can perform all VAL processes (including setting
            temporary passwords), with the exception of editing some rarely
            changing drop-down lists
          </li>
          <li>
            <b>RCO-Power-User</b> can perform all processes of RCO-User, plus
            can modify drop-down lists (such as media-type or vault-location)
          </li>
        </ul>
      </Typography>
    </SimpleForm>
  )
}
