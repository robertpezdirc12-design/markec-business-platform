import { orgPath } from "./org-path"

/**
 * Destination for a customer CTA that needs a tenant catalog. At platform
 * root there is intentionally no implicit tenant, so discover businesses
 * through the public marketplace instead of linking to a tenantless route.
 */
export function customerDiscoveryHref(
  tenantSlug: string | null | undefined,
  tenantPath: "/shop" | "/services"
): string {
  return tenantSlug ? orgPath(tenantSlug, tenantPath) : "/podjetja"
}
