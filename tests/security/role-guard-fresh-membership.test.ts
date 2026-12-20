import { beforeEach, describe, expect, it, vi } from "vitest"

const database = vi.hoisted(() => ({
  auth: vi.fn(),
  findMembership: vi.fn(),
  findCustomRole: vi.fn(),
  findOrganization: vi.fn(),
  resolveActiveOrganizationId: vi.fn(),
  getEffectivePermissions: vi.fn(),
}))

vi.mock("@/lib/auth/auth", () => ({ auth: database.auth }))
vi.mock("@/lib/prisma", () => ({
  prisma: {
    organizationMember: { findUnique: database.findMembership },
    customRole: { findFirst: database.findCustomRole },
    organization: { findUnique: database.findOrganization },
  },
}))
vi.mock("@/lib/auth/memberships", () => ({
  resolveActiveOrganizationId: database.resolveActiveOrganizationId,
}))
vi.mock("@/lib/permissions/effective", () => ({
  getEffectivePermissions: database.getEffectivePermissions,
}))
vi.mock("next/navigation", () => ({ redirect: vi.fn() }))

import {
  requirePermissionOrg,
  requireUnrestrictedAdmin,
  UnauthorizedError,
} from "@/lib/auth/guards"

function session(role: string) {
  return {
    user: {
      id: "user-1",
      role,
      organizationId: "org-b",
      email: "user@example.test",
      name: "Test user",
    },
  }
}

const allPermissions = [
  "appointments.view",
  "appointments.manage",
  "customers.manage",
  "services.manage",
  "products.manage",
  "orders.manage",
  "workorders.manage",
  "inquiries.manage",
  "staff.manage",
  "analytics.view",
  "finances.view",
  "finances.documents.manage",
  "finances.documents.pay",
  "finances.documents.credit",
  "settings.manage",
  "promotions.manage",
]

describe("org admin guards use current membership, not the JWT role", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    database.auth.mockResolvedValue(session("STAFF"))
    database.resolveActiveOrganizationId.mockResolvedValue("org-b")
    database.findOrganization.mockResolvedValue({ id: "org-b", status: "ACTIVE" })
    database.findMembership.mockImplementation(
      (args: { select?: Record<string, unknown> }) =>
        Promise.resolve(
          args.select && "role" in args.select
            ? {
                role: "ADMIN",
                customRoleId: null,
                organization: { status: "ACTIVE" },
              }
            : { organization: { status: "ACTIVE" } }
        )
    )
    database.getEffectivePermissions.mockResolvedValue(allPermissions)
  })

  it("allows promotion to ADMIN immediately without re-login", async () => {
    database.auth.mockResolvedValue(session("STAFF"))

    await expect(requirePermissionOrg("settings.manage")).resolves.toMatchObject({
      org: { id: "org-b" },
    })
    await expect(requireUnrestrictedAdmin()).resolves.toMatchObject({
      org: { id: "org-b" },
    })
  })

  it("denies an old ADMIN JWT immediately after membership downgrade", async () => {
    database.auth.mockResolvedValue(session("ADMIN"))
    database.findMembership.mockImplementation(
      (args: { select?: Record<string, unknown> }) =>
        Promise.resolve(
          args.select && "role" in args.select
            ? {
                role: "STAFF",
                customRoleId: null,
                organization: { status: "ACTIVE" },
              }
            : { organization: { status: "ACTIVE" } }
        )
    )

    await expect(requirePermissionOrg("settings.manage")).rejects.toBeInstanceOf(
      UnauthorizedError
    )
    await expect(requireUnrestrictedAdmin()).rejects.toBeInstanceOf(
      UnauthorizedError
    )
  })
})
