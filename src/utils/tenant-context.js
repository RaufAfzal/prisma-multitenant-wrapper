import { AsyncLocalStorage } from "async_hooks";

const tenantStorage = new AsyncLocalStorage();

export function setTenantContext(context) {
  tenantStorage.enterWith(context);
}

export function getTenantContext() {
  const context = tenantStorage.getStore();
  if (!context) {
    throw new Error("Tenant context not initialized");
  }
  return context;
}
