
"use client";

import { useSessionUser } from "@/features/auth/session";
import Inventory from "@/features/inventory/Inventory";

export default function InventoryPage() {
  const user = useSessionUser();

  if (!user) {
    return null;
  }

  if (
    !user.is_active ||
    user.role !== "user" ||
    user.permissions?.inventory !== true
  ) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <div className="w-full max-w-md rounded-xl border border-gray-200 bg-white p-8 text-center">
          <h2 className="text-xl font-semibold text-gray-900">
            Access Denied
          </h2>

          <p className="mt-3 text-sm text-gray-500">
            You do not have permission to access Inventory.
            Please contact your administrator.
          </p>
        </div>
      </div>
    );
  }

  return (
    <Inventory
      key={`${user.id}-${user.company_id}-${user.branch_id}`}
      user={user}
    />
  );
}
