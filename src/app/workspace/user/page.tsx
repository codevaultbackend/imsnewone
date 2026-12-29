import { redirect } from "next/navigation";
import { featureNames } from "@/features/auth/routes";
export default async function UserPage({searchParams}: {searchParams: Promise<{view?: string | string[]}>}) {
  const {view} = await searchParams;
  redirect(typeof view === "string" && Object.hasOwn(featureNames,view) ? "/workspace/user/" + view : "/workspace/user/dashboard");
}
