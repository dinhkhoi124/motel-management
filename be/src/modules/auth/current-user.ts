import type { Role } from '../../database/entities/property-member.entity'

/** Who is asking. Services take the property from here, never from the request. */
export interface CurrentUser {
  sessionId: string
  userId: string
  propertyId: string
  propertyName: string
  role: Role
  name: string
  mustChangePassword: boolean
}
