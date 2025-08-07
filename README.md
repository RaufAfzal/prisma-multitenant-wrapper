# Prisma Multi-Tenant Wrapper

This project provides a reusable and secure Prisma wrapper that automatically injects `companyId` into all Prisma queries, enabling multi-tenancy without repeating logic in every query.

## Note

Company Id that i am injecting here is the tenant id which can be different in your case based on the structure of your database.

## Problem

In multi-tenant applications, you often need to add tenant-specific filters (`companyId`) in every Prisma query. This leads to repetitive code and potential security risks if developers forget to add the tenant filter.

## Solution

This wrapper automatically:

- Injects the `companyId` in queries for specific models.
- Ensures tenant isolation.
- Reduces boilerplate and potential for human error.

## Technologies

- [Prisma ORM](https://www.prisma.io/)
- Node.js
- TypeScript/JavaScript

---

## Folder Structure

prisma/
└── extensions/
└── tenant.js # Prisma $extends wrapper

utils/
├── tenant-context.js # AsyncLocalStorage context
└── prisma-client.js # Prisma client instance

controllers/
├── invoiceController.js # Sample usage of wrapper
└── projectController.js # Another example

---

## How It Works

- Uses Prisma's [`$extends`](https://www.prisma.io/docs/orm/prisma-client/extensions) API.
- Uses `AsyncLocalStorage` to track the current tenant.
- Automatically appends `companyId` to Prisma operations like:
  - `findMany`
  - `findUnique`
  - `create`
  - `update`
  - `delete`

Example (inside the wrapper):

```ts
args.where = { ...args.where, companyId: parsedCompanyId };
```
