import { describe, expect, it } from "vitest"
import { customerDiscoveryHref } from "../src/lib/customer-discovery"

describe("customerDiscoveryHref", () => {
  it("keeps customers inside their current tenant", () => {
    expect(customerDiscoveryHref("salon-luna", "/shop")).toBe(
      "/s/salon-luna/shop"
    )
    expect(customerDiscoveryHref("salon-luna", "/services")).toBe(
      "/s/salon-luna/services"
    )
  })

  it("sends platform-root customers to the marketplace, not a tenantless route", () => {
    expect(customerDiscoveryHref(null, "/shop")).toBe("/podjetja")
    expect(customerDiscoveryHref(undefined, "/services")).toBe("/podjetja")
  })
})
