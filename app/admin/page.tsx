import React from 'react';
import { AdminCommandCenter } from '../../components/AdminCommandCenter';

export const dynamic = 'force-dynamic';

export default function AdminPage() {
  return <AdminCommandCenter initialTab="overview" />;
}
