import { beforeEach, describe, expect, it, vi } from "vitest"

const dependencies = vi.hoisted(() => ({
  requireSessionOrg: vi.fn(),
  findMembership: vi.fn(),
  findCustomRole: vi.fn(),
}))

vi.mock("server-only", () => ({}))
vi.mock("react", () => ({ cache: (fn: unknown) => fn }))
vi.mock("next/headers", () => ({ headers: vi.fn() }))
vi.mock("@/lib/auth/auth", () => ({ auth: vi.fn() }))
vi.mock("@/lib/prisma", () => ({
  prisma: {
    organizationMember: { findUnique: dependencies.findMembership },
    customRole: { findFirst: dependencies.findCustomRole },
    organization: { findUnique: vi.fn() },
    customDomain: { findFirst: vi.fn() },
    salonConfig: { findUnique: vi.fn() },
  },
}))
vi.mock("@/lib/auth/guards", () => ({
  requireSessionOrg: dependencies.requireSessionOrg,
  resolveSessionOrganization: vi.fn(),
  hasActiveMembershipInOrg: vi.fn(),
  UnauthorizedError: class UnauthorizedError extends Error {
    constructor(message = "Unauthorized") {
      super(message)
      this.name = "UnauthorizedError"
    }
  },
}))
vi.mock("@/lib/booking-time", () => ({
  DEFAULT_SALON_TIMEZONE: "Europe/Ljubljana",
  safeTimezone: vi.fn(),
}))
vi.mock("@/lib/domains/normalize", () => ({
  hostFromHostHeader: vi.fn(),
  isPlatformHost: vi.fn(),
}))
vi.mock("@/lib/domains/provider", () => ({ getPlatformHosts: vi.fn() }))
vi.mock("@/lib/tenant-proof", () => ({
  ORG_PROOF_HEADER: "x-org-slug-proof",
  verifyOrgSlug: vi.fn(),
}))

import { requireAdminOrg } from "@/lib/tenant"
import { UnauthorizedError } from "@/lib/auth/guards"

describe("requireAdminOrg uses current membership role", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    dependencies.requireSessionOrg.mockResolvedValue({
      session: { user: { id: "user-1", role: "ADMIN" } },
      org: { id: "org-b" },
    })
  })

  it("denies a stale ADMIN JWT when the active org membership is STAFF", async () => {
    dependencies.findMembership.mockResolvedValue({
      role: "STAFF",
      customRoleId: null,
    })

    await expect(requireAdminOrg()).rejects.toBeInstanceOf(UnauthorizedError)
  })

  it("allows an ADMIN membership", async () => {
    dependencies.findMembership.mockResolvedValue({
      role: "ADMIN",
      customRoleId: null,
    })

    await expect(requireAdminOrg()).resolves.toMatchObject({
      org: { id: "org-b" },
      session: { user: { id: "user-1" } },
    })
  })

  it("denies an ADMIN whose assigned custom role is missing or foreign", async () => {
    dependencies.findMembership.mockResolvedValue({
      role: "ADMIN",
      customRoleId: "role-from-org-a",
    })
    dependencies.findCustomRole.mockResolvedValue(null)

    await expect(requireAdminOrg()).rejects.toBeInstanceOf(UnauthorizedError)
    expect(dependencies.findCustomRole).toHaveBeenCalledWith({
      where: { id: "role-from-org-a", organizationId: "org-b" },
      select: { id: true },
    })
  })
})
