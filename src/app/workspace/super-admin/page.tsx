"use client";

import {
  useSessionUser,
} from "@/features/auth/session";

import {
  demoMode,
} from "@/features/auth/demo";

import AdminDemo from
  "@/features/workspace/AdminDemo";

import LiveAdmin from
  "@/features/workspace/LiveAdmin";

import
  "@/components/workspace/admin.css";

export default function AdminHome() {

  return demoMode
    ? <AdminDemo />
    : <LiveHome />;
}

function LiveHome() {

  const user = useSessionUser();

  return (
    user?.is_active &&
    user.role === "super_admin"
  ) ? (

    <LiveAdmin
      key={user.id}
      user={user}
    />

  ) : null;
}