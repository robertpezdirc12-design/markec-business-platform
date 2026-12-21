import { beforeEach, describe, expect, it, vi } from "vitest"

const database = vi.hoisted(() => ({
  findMembership: vi.fn(),
  findCustomRole: vi.fn(),
  findUser: vi.fn(),
}))

vi.mock("@/lib/prisma", () => ({
  prisma: {
    organizationMember: { findUnique: database.findMembership },
    customRole: { findFirst: database.findCustomRole },
    user: { findUnique: database.findUser },
  },
}))

import { getEffectivePermissions } from "@/lib/permissions/effective"

describe("getEffectivePermissions — CustomRole tenant isolation", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("denies a member whose customRoleId is foreign or no longer resolves", async () => {
    database.findMembership.mockResolvedValue({
      role: "ADMIN",
      customRoleId: "role-a",
    })
    database.findCustomRole.mockResolvedValue(null)

    await expect(getEffectivePermissions("user-b", "org-b")).resolves.toEqual(
      []
    )
  })

  it("denies a legacy member whose custom role belongs to another organization", async () => {
    database.findMembership.mockResolvedValue(null)
    database.findUser.mockResolvedValue({
      role: "ADMIN",
      customRoleId: "role-a",
      customRole: {
        organizationId: "org-a",
        permissions: ["appointments.view"],
      },
      organizationId: "org-b",
      staffs: [],
    })

    await expect(
      getEffectivePermissions("legacy-user", "org-b")
    ).resolves.toEqual([])
  })

  it("denies a legacy member when a stored customRoleId has no role row", async () => {
    database.findMembership.mockResolvedValue(null)
    database.findUser.mockResolvedValue({
      role: "ADMIN",
      customRoleId: "missing-role",
      customRole: null,
      organizationId: "org-b",
      staffs: [],
    })

    await expect(
      getEffectivePermissions("legacy-user", "org-b")
    ).resolves.toEqual([])
  })

  it("preserves a valid same-organization legacy custom role", async () => {
    database.findMembership.mockResolvedValue(null)
    database.findUser.mockResolvedValue({
      role: "ADMIN",
      customRoleId: "role-b",
      customRole: {
        organizationId: "org-b",
        permissions: ["appointments.view"],
      },
      organizationId: "org-b",
      staffs: [],
    })

    await expect(
      getEffectivePermissions("legacy-user", "org-b")
    ).resolves.toEqual(["appointments.view"])
  })
})
