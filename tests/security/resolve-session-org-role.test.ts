import { beforeEach, describe, expect, it, vi } from "vitest"

const database = vi.hoisted(() => ({
  findMembership: vi.fn(),
  findCustomRole: vi.fn(),
  findOrganization: vi.fn(),
  resolveActiveOrganizationId: vi.fn(),
}))

vi.mock("@/lib/auth/auth", () => ({ auth: vi.fn() }))
// Complete the prisma mock so the test is hermetic: if the real
// `memberships` resolution path ever executes (module-cache leak across
// test files), its `findMany`/`findFirst` calls hit stubs instead of
// `undefined`. `findMany → []` + `findFirst → null` keep the same-org
// resolution deterministic through the `sessionOrganizationId` fallback.
vi.mock("@/lib/prisma", () => ({
  prisma: {
    organizationMember: {
      findUnique: database.findMembership,
      findMany: () => Promise.resolve([]),
      findFirst: () => Promise.resolve(null),
    },
    customRole: { findFirst: database.findCustomRole },
    organization: { findUnique: database.findOrganization },
  },
}))
vi.mock("@/lib/auth/memberships", () => ({
  resolveActiveOrganizationId: database.resolveActiveOrganizationId,
}))

import {
  resolveSessionOrgRole,
  resolveSessionStaffOrg,
} from "@/lib/auth/guards"

const session = {
  user: {
    id: "user-1",
    role: "ADMIN",
    organizationId: "org-b",
  },
}

describe("resolveSessionOrgRole", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    database.resolveActiveOrganizationId.mockResolvedValue("org-b")
    database.findMembership.mockImplementation(
      (args: { select?: Record<string, unknown> }) =>
        Promise.resolve(
          args.select && !("role" in args.select)
            ? { organization: { status: "ACTIVE" } }
            : {
                role: "STAFF",
                customRoleId: null,
                organization: { status: "ACTIVE" },
              }
        )
    )
    database.findCustomRole.mockResolvedValue(null)
    database.findOrganization.mockResolvedValue({ id: "org-b", status: "ACTIVE" })
  })

  it("returns the live tenant role even when the JWT role is stale", async () => {
    await expect(resolveSessionOrgRole(session)).resolves.toMatchObject({
      org: { id: "org-b" },
      role: "STAFF",
    })
  })

  it("resolves staff access from the active membership, not the JWT", async () => {
    await expect(resolveSessionStaffOrg(session)).resolves.toMatchObject({
      org: { id: "org-b" },
      role: "STAFF",
    })
  })

  it("denies staff access after the active membership becomes CLIENTE", async () => {
    database.findMembership
      .mockImplementationOnce(() =>
        Promise.resolve({ organization: { status: "ACTIVE" } })
      )
      .mockImplementationOnce(() =>
        Promise.resolve({
          role: "CLIENTE",
          customRoleId: null,
          organization: { status: "ACTIVE" },
        })
      )

    await expect(resolveSessionStaffOrg(session)).resolves.toBeNull()
  })

  it("denies staff access when the member has a missing or foreign custom role", async () => {
    database.findMembership
      .mockImplementationOnce(() =>
        Promise.resolve({ organization: { status: "ACTIVE" } })
      )
      .mockImplementationOnce(() =>
        Promise.resolve({
          role: "STAFF",
          customRoleId: "role-from-org-a",
          organization: { status: "ACTIVE" },
        })
      )

    await expect(resolveSessionStaffOrg(session)).resolves.toBeNull()
    expect(database.findCustomRole).toHaveBeenCalledWith({
      where: { id: "role-from-org-a", organizationId: "org-b" },
      select: { id: true },
    })
  })
})
