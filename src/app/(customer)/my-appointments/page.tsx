import { redirect } from "next/navigation"
import type { Metadata } from "next"
import { auth } from "@/lib/auth/auth"
import { getUserAppointments } from "@/app/actions/appointments"
import { AppointmentsList } from "@/components/appointments/appointments-list"
import { Button } from "@/components/ui/button"
import { CalendarIcon } from "@/components/icons/calendar-icon"
import Link from "next/link"
import { getPublicOrg } from "@/lib/tenant"
import { customerDiscoveryHref } from "@/lib/customer-discovery"

interface MyAppointmentsPageProps {
  searchParams: Promise<{ new?: string }>
}

// P1 #107: stran je imela naslov platforme ("MARKEC – MY BUSINESS PLATFORM")
// namesto naslova strani — zmedeno v zavihku in pri deljenju povezave.
export const metadata: Metadata = {
  title: "Moji termini | Poslovna platforma",
  description: "Preglejte in upravljajte svoje rezervirane termine.",
}

export default async function MyAppointmentsPage(
  props: MyAppointmentsPageProps
) {
  // Unwrap searchParams Promise
  const searchParams = await props.searchParams
  const newAppointmentId = searchParams.new

  // Check authentication
  const session = await auth()
  if (!session?.user) {
    redirect("/api/auth/signin?callbackUrl=/my-appointments")
  }

  // Keep the CTA inside its tenant when scoped. At platform root, send
  // customers to the marketplace instead of a tenantless /services route.
  const org = await getPublicOrg()

  // Fetch user's appointments
  const appointments = await getUserAppointments()

  // Separate upcoming and past appointments
  const now = new Date()
  const upcomingAppointments = appointments.filter(
    (apt) =>
      new Date(apt.startTime) >= now &&
      apt.status !== "CANCELLED" &&
      apt.status !== "COMPLETED"
  )
  const pastAppointments = appointments.filter(
    (apt) =>
      new Date(apt.startTime) < now ||
      apt.status === "CANCELLED" ||
      apt.status === "COMPLETED"
  )

  // P1 #107: sporočilo o plačilu mora biti resnično — če salon ne more
  // izterjati pologa prek spleta, NE trdimo "dokončajte plačilo".
  const newAppointment = newAppointmentId
    ? appointments.find((apt) => apt.id === newAppointmentId)
    : undefined
  const newNeedsOnlinePayment = newAppointment?.onlinePaymentEnabled === true

  return (
    <div className="from-muted/30 via-background to-muted/20 min-h-screen bg-linear-to-b py-12">
      <div className="container mx-auto max-w-5xl px-4">
        {/* Header */}
        <div className="mb-8">
          <h1 className="from-primary to-accent mb-2 bg-linear-to-r bg-clip-text text-4xl font-bold text-transparent">
            Moji termini
          </h1>
          <p className="text-muted-foreground text-lg">
            Pregledajte in upravljajte svoje termine
          </p>
        </div>

        {/* Success message for new appointment */}
        {newAppointmentId && (
          <div className="mb-6 rounded-lg border-2 border-green-200 bg-green-50 p-4 dark:border-green-900/50 dark:bg-green-950/20">
            <p className="font-semibold text-green-900 dark:text-green-100">
              ✓ Termin uspešno rezerviran!
            </p>
            <p className="mt-1 text-sm text-green-800 dark:text-green-200">
              {newNeedsOnlinePayment
                ? "Vaš termin je bil ustvarjen. Dokončajte plačilo za potrditev rezervacije."
                : "Vaš termin je bil ustvarjen. Znesek poravnate v salonu ob obisku."}
            </p>
          </div>
        )}

        {/* Appointments List */}
        <AppointmentsList
          upcomingAppointments={upcomingAppointments}
          pastAppointments={pastAppointments}
          newAppointmentId={newAppointmentId}
        />

        {/* Book New Appointment Button */}
        <div className="mt-8">
          <Link href={customerDiscoveryHref(org?.slug, "/services")}>
            <Button
              size="lg"
              className="w-full shadow-lg transition hover:scale-105 sm:w-auto"
            >
              <CalendarIcon size={20} className="mr-2" weight="regular" />
              {org ? "Rezerviraj nov termin" : "Poišči podjetje in rezerviraj"}
            </Button>
          </Link>
        </div>
      </div>
    </div>
  )
}
