import { SetMetadata } from '@nestjs/common';
import type { UserRole } from '../../application/ports/user.gateway';
export const ROLES_METADATA = 'billing:roles';
export const Roles = (...roles: UserRole[]) =>
  SetMetadata(ROLES_METADATA, roles);
