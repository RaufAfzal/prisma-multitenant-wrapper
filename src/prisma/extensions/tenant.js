import { getTenantContext } from "../../utils/tenant-context.js";
import prismaClient from "../../utils/prisma-client.js";

const modelsWithCompanyRelation = ["Client", "Invoice"];

export function createTenantPrismaClient() {
  return prismaClient.$extends({
    query: {
      $allModels: {
        async findMany({ model, operation, args, query }) {
          if (modelsWithCompanyRelation.includes(model)) {
            const { companyId } = getTenantContext();
            const parsedCompanyId = parseInt(companyId, 10);
            if (isNaN(parsedCompanyId)) {
              throw new Error(`Invalid companyId: ${companyId}`);
            }
            args.where = { ...args.where, companyId: parsedCompanyId };
          }
          return query(args);
        },
        async findUnique({ model, operation, args, query }) {
          if (modelsWithCompanyRelation.includes(model)) {
            const { companyId } = getTenantContext();
            const parsedCompanyId = parseInt(companyId, 10);
            if (isNaN(parsedCompanyId)) {
              throw new Error(`Invalid companyId: ${companyId}`);
            }
            args.where = { ...args.where, companyId: parsedCompanyId };
          }
          return query(args);
        },
        async create({ model, operation, args, query }) {
          if (modelsWithCompanyRelation.includes(model)) {
            const { companyId } = getTenantContext();
            const parsedCompanyId = parseInt(companyId, 10);
            if (isNaN(parsedCompanyId)) {
              throw new Error(`Invalid companyId: ${companyId}`);
            }
            args.data = {
              ...args.data,
              company: { connect: { id: parsedCompanyId } },
            };
            delete args.data.companyId;
          }
          return query(args);
        },
        async update({ model, operation, args, query }) {
          if (modelsWithCompanyRelation.includes(model)) {
            const { companyId } = getTenantContext();
            const parsedCompanyId = parseInt(companyId, 10);
            if (isNaN(parsedCompanyId)) {
              throw new Error(`Invalid companyId: ${companyId}`);
            }
            args.where = { ...args.where, companyId: parsedCompanyId };
          }
          return query(args);
        },
        async delete({ model, operation, args, query }) {
          if (modelsWithCompanyRelation.includes(model)) {
            const { companyId } = getTenantContext();
            const parsedCompanyId = parseInt(companyId, 10);
            if (isNaN(parsedCompanyId)) {
              throw new Error(`Invalid companyId: ${companyId}`);
            }
            args.where = { ...args.where, companyId: parsedCompanyId };
          }
          return query(args);
        },
        async findFirst({ model, operation, args, query }) {
          if (modelsWithCompanyRelation.includes(model)) {
            const { companyId } = getTenantContext();
            const parsedCompanyId = parseInt(companyId, 10);
            if (isNaN(parsedCompanyId)) {
              throw new Error(`Invalid companyId: ${companyId}`);
            }
            args.where = { ...args.where, companyId: parsedCompanyId };
          }
          return query(args);
        },
      },
    },
  });
}
