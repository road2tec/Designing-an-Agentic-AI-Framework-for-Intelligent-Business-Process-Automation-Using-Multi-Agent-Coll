import { UserRole } from '@/types';

export function getHomeRouteForRole(role: UserRole): string {
  switch (role) {
    case 'staff':
      return '/(staff)/home';
    case 'manager':
      return '/(manager)/dashboard';
    case 'customer':
      return '/(customer)/home';
    case 'owner':
      return '/(owner)/insights';
  }
}

export function getRoleLabel(role: UserRole): string {
  switch (role) {
    case 'staff':
      return 'Staff';
    case 'manager':
      return 'Manager';
    case 'customer':
      return 'Customer';
    case 'owner':
      return 'Owner';
  }
}
