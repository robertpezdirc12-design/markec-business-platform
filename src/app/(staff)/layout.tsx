import { redirect } from "next/navigation"
import { auth } from "@/lib/auth/auth"
import { resolveSessionStaffOrg } from "@/lib/auth/guards"
import { StaffSidebar } from "@/components/staff/staff-sidebar"
import { StaffHeader } from "@/components/staff/staff-header"

export default async function StaffLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const session = await auth()

  if (!session?.user?.id) {
    redirect("/login")
  }
  const staffContext = await resolveSessionStaffOrg(session)
  if (!staffContext) {
    redirect("/login")
  }
  const staffUser = { ...session.user, role: staffContext.role }

  return (
    <div className="bg-muted/30 min-h-screen">
      <StaffHeader user={staffUser} />
      <div className="flex">
        <StaffSidebar />
        <main className="flex-1 p-6 lg:p-8">{children}</main>
      </div>
    </div>
  )
}
