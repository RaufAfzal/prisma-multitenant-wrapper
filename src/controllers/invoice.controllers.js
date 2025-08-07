import { createTenantPrismaClient } from "../prisma/extensions/tenant.js";
import { successResponse, errorResponse } from "../utils/apiResponse.js";
const prisma = createTenantPrismaClient();

export const createInvoice = async (req, res) => {
  const {
    clientId,
    projectId,
    invoiceNo,
    description,
    issueDate,
    dueDate,
    status,
    discountType,
    discount,
    shippingCharges,
    adjustment,
    items,
    subTotal,
    totalTax,
    total,
  } = req.body;

  const { companyId } = req.user;

  if (
    !clientId ||
    !projectId ||
    !invoiceNo ||
    !issueDate ||
    !dueDate ||
    !items ||
    !items.length ||
    !subTotal ||
    !totalTax ||
    !total
  ) {
    return errorResponse(
      res,
      "clientId, projectId, invoiceNo, issueDate, dueDate, items, subTotal, totalTax and total are required.",
      400
    );
  }

  if (!["DRAFT", "SENT"].includes(status)) {
    return errorResponse(res, "Initial status must be DRAFT or SENT.", 400);
  }

  try {
    const activeTaxes = await prisma.tax.findMany({
      where: { status: 1 },
    });

    const taxMap = activeTaxes.reduce((map, tax) => {
      map[tax.name] = tax.rate / 100;
      return map;
    }, {});

    items.forEach((item) => {
      if (item.taxName && !taxMap[item.taxName]) {
        return errorResponse(
          res,
          `Tax ${item.taxName} for item ${item.description} is invalid or inactive.`,
          400
        );
      }
    });

    const calculatedSubTotal = items.reduce(
      (sum, item) => sum + item.quantity * item.unitPrice,
      0
    );
    if (Math.abs(calculatedSubTotal - subTotal) > 0.01) {
      return errorResponse(
        res,
        "Provided subTotal does not match calculated subTotal.",
        400
      );
    }

    const calculatedTotalTax = items.reduce(
      (sum, item) => sum + (item.totalTax || 0),
      0
    );
    if (Math.abs(calculatedTotalTax - totalTax) > 0.01) {
      return errorResponse(
        res,
        "Provided totalTax does not match calculated totalTax.",
        400
      );
    }

    items.forEach((item) => {
      const expectedTotalTax = item.taxName
        ? item.quantity * item.unitPrice * taxMap[item.taxName]
        : 0;
      if (
        item.totalTax !== undefined &&
        Math.abs(item.totalTax - expectedTotalTax) > 0.01
      ) {
        return errorResponse(
          res,
          `Item totalTax for ${item.description} does not match the selected tax rate.`,
          400
        );
      }
    });

    let calculatedDiscount = 0;
    if (discount) {
      if (discountType === "PERCENT" && discount.endsWith("%")) {
        calculatedDiscount =
          subTotal * (parseFloat(discount.replace("%", "")) / 100);
      } else if (discountType === "FIXED") {
        calculatedDiscount = parseFloat(discount) || 0;
      } else {
        return errorResponse(
          res,
          "Invalid discountType or format. Use 'PERCENT' with '%' or 'FIXED' with amount.",
          400
        );
      }
    }

    const effectiveShippingCharges = shippingCharges || 0;
    const effectiveAdjustment = adjustment || 0;
    const calculatedTotal =
      subTotal -
      calculatedDiscount +
      effectiveShippingCharges +
      effectiveAdjustment;
    if (Math.abs(calculatedTotal - total) > 0.01) {
      return errorResponse(
        res,
        "Provided total does not match calculated total.",
        400
      );
    }

    const invoice = await prisma.$transaction(async (tx) => {
      const newInvoice = await tx.invoice.create({
        data: {
          client: { connect: { id: clientId } },
          project: { connect: { id: projectId } },
          invoiceNo,
          description,
          issueDate: new Date(issueDate),
          dueDate: new Date(dueDate),
          status,
          subTotal,
          discountType,
          discount: calculatedDiscount,
          shippingCharges: effectiveShippingCharges,
          totalTax,
          adjustment: effectiveAdjustment,
          total,
        },
      });

      const invoiceItems = items.map((item) => {
        return {
          invoiceId: newInvoice.id,
          description: item.description,
          itemType: item.itemType,
          itemId: item.itemId,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          totalTax:
            item.totalTax ||
            (item.taxName
              ? item.quantity * item.unitPrice * taxMap[item.taxName]
              : 0),
          subTotal: item.quantity * item.unitPrice,
          total:
            item.quantity * item.unitPrice +
            (item.totalTax ||
              (item.taxName
                ? item.quantity * item.unitPrice * taxMap[item.taxName]
                : 0)),
          createdAt: new Date(),
        };
      });

      await tx.invoiceItem.createMany({ data: invoiceItems });

      return newInvoice;
    });

    return successResponse(res, invoice, "Invoice created successfully", 201);
  } catch (error) {
    console.error(error);
    errorResponse(res, "Failed to create invoice.", 500);
  }
};

export const updateInvoice = async (req, res) => {
  const { id } = req.params;
  const { status, toProjectAccountId } = req.body;

  if (!id || !status) {
    return errorResponse(res, "Invoice ID and status are required.", 400);
  }

  const validStatuses = ["DRAFT", "SENT", "PAID", "OVERDUE", "CANCELLED"];
  if (!validStatuses.includes(status)) {
    return errorResponse(res, "Invalid status value.", 400);
  }

  try {
    const invoice = await prisma.invoice.findUnique({
      where: { id: Number(id), deletedAt: null },
      include: { project: true },
    });

    if (!invoice) {
      return errorResponse(res, "Invoice not found.", 404);
    }

    if (invoice.status === status) {
      return errorResponse(
        res,
        `Invoice is already ${status.toLowerCase()}.`,
        400
      );
    }

    const totalAmount = invoice.total;
    const project = invoice.project;

    let projectAccount = null;
    if (status === "PAID" && !toProjectAccountId) {
      return errorResponse(
        res,
        "toProjectAccountId is required for PAID status.",
        400
      );
    }
    if (status === "PAID") {
      projectAccount = await prisma.projectAccount.findUnique({
        where: { id: Number(toProjectAccountId), companyId, status: "Active" },
      });
      if (!projectAccount) {
        return errorResponse(res, "Invalid or inactive project account.", 404);
      }
      if (projectAccount.projectId !== invoice.projectId) {
        return errorResponse(
          res,
          `ProjectAccount (ID: ${toProjectAccountId}) does not belong to the invoice's project (ID: ${invoice.projectId}).`,
          400
        );
      }
    }

    await prisma.$transaction(async (tx) => {
      const updatedInvoice = await tx.invoice.update({
        where: { id: Number(id) },
        data: {
          status,
          updatedAt: new Date(),
        },
      });

      let logDetails = {
        invoice: {
          id: updatedInvoice.id,
          invoiceNo: updatedInvoice.invoiceNo,
          total: updatedInvoice.total,
          status: updatedInvoice.status,
          projectId: updatedInvoice.projectId,
          projectName: project.name,
        },
      };

      if (status === "PAID") {
        const projectTransactionNo = "PA-" + new Date().getTime();
        const projectTransaction = await tx.projectAccountTransaction.create({
          data: {
            projectAccountId: Number(toProjectAccountId),
            transactionNo: projectTransactionNo,
            transactionType: "CREDIT",
            amount: totalAmount,
            description: `Invoice ${invoice.invoiceNo} payment received to ${projectAccount.name} (${projectAccount.accountType}) for project ${project.name}`,
            transactionDate: new Date(),
            status: "COMPLETED",
            companyAccountTransactionId: 4,
            createdAt: new Date(),
            updatedAt: new Date(),
          },
        });

        const projectAccountTransactions =
          await tx.projectAccountTransaction.aggregate({
            _sum: { amount: true },
            where: { projectAccountId: Number(toProjectAccountId) },
          });
        const newProjectAccountBalance =
          projectAccountTransactions._sum.amount || 0;

        await tx.projectAccount.update({
          where: { id: Number(toProjectAccountId) },
          data: {
            balance: newProjectAccountBalance,
            updatedAt: new Date(),
          },
        });

        const projectAccounts = await tx.projectAccount.findMany({
          where: { projectId: invoice.projectId, status: "Active" },
        });
        const projectAccountBalances = await Promise.all(
          projectAccounts.map(async (acc) => {
            const accTransactions =
              await tx.projectAccountTransaction.aggregate({
                _sum: { amount: true },
                where: { projectAccountId: acc.id },
              });
            return accTransactions._sum.amount || 0;
          })
        );
        const newProjectBalance = projectAccountBalances.reduce(
          (sum, bal) => sum + bal,
          0
        );

        await tx.project.update({
          where: { id: invoice.projectId },
          data: {
            balance: newProjectBalance,
            updatedAt: new Date(),
          },
        });

        logDetails.projectAccount = {
          id: projectAccount.id,
          name: projectAccount.name,
          accountType: projectAccount.accountType,
          balance: newProjectAccountBalance,
          transaction: {
            id: projectTransaction.id,
            transactionNo: projectTransactionNo,
            amount: projectTransaction.amount,
            transactionType: projectTransaction.transactionType,
            description: projectTransaction.description,
            companyAccountTransactionId:
              projectTransaction.companyAccountTransactionId,
          },
        };
      }

      return successResponse(
        res,
        { ...updatedInvoice, logDetails },
        "Invoice status updated successfully",
        200
      );
    });
  } catch (error) {
    console.error("Error details:", error);
    return errorResponse(
      res,
      `Failed to update invoice status: ${error.message}`,
      500
    );
  }
};

export const getInvoice = async (req, res) => {
  try {
    const invoices = await prisma.invoice.findMany({
      include: {
        client: {
          select: {
            id: true,
            name: true,
            phone: true,
          },
        },
        project: {
          select: {
            id: true,
            name: true,
            status: true,
          },
        },
        items: {
          select: {
            id: true,
            description: true,
            itemType: true,
            itemId: true,
            quantity: true,
            unitPrice: true,
            totalTax: true,
            subTotal: true,
            total: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    return successResponse(
      res,
      invoices,
      "Invoices retrieved successfully",
      200
    );
  } catch (error) {
    console.error("Error retrieving invoices:", error);
    return errorResponse(res, "Error retrieving invoices", 500, error.message);
  }
};

export const deleteInvoice = async (req, res) => {
  const { id } = req.params;

  try {
    const invoice = await prisma.invoice.findFirst({
      where: {
        id: Number(id),
      },
    });

    if (!invoice) {
      return errorResponse(res, "Invoice not found in this company.", 404);
    }

    if (invoice.status === "PAID") {
      return errorResponse(res, "Cannot delete a paid invoice.", 400);
    }

    await prisma.$transaction(async (tx) => {
      await tx.invoiceItem.deleteMany({
        where: {
          invoiceId: Number(id),
        },
      });

      const deletedInvoice = await tx.invoice.delete({
        where: {
          id: Number(id),
        },
      });

      return successResponse(
        res,
        deletedInvoice,
        "Invoice deleted successfully",
        200
      );
    });
  } catch (error) {
    console.error("Error deleting invoice:", error);
    return errorResponse(res, "Error deleting invoice", 500, error.message);
  }
};
