import React from 'react';
import { AdminCommandCenter } from '../../../components/AdminCommandCenter';

export const dynamic = 'force-dynamic';

export default function AdminSecurityPage() {
  return <AdminCommandCenter initialTab="security" />;
}
