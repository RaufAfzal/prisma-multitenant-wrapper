import { createTenantPrismaClient } from "../prisma/extensions/tenant.js";
import { successResponse, errorResponse } from "../utils/apiResponse.js";

const prisma = createTenantPrismaClient();

export const createClient = async (req, res) => {
  const { name, address, country, postalCode, phone, website, logo, status } =
    req.body;

  const { companyId } = req.user;

  if (!name || !address || !country || !postalCode || !phone || !status) {
    return errorResponse(
      res,
      "name, address, country, postalCode, phone, and status are required.",
      400
    );
  }

  try {
    const existingClient = await prisma.client.findFirst({
      where: {
        name,
      },
    });

    if (existingClient) {
      return errorResponse(
        res,
        `Client with the name "${name}" already exists for this company ${companyId}.`,
        409
      );
    }

    const client = await prisma.client.create({
      data: {
        name,
        address,
        country,
        postalCode,
        phone,
        website: website || null,
        logo: logo || null,
        status,
      },
    });

    return successResponse(res, client, "Client created successfully", 201);
  } catch (error) {
    console.error("Error creating client:", error);
    return errorResponse(res, "Error creating client", 500, error.message);
  }
};

export const updateClient = async (req, res) => {
  const { id } = req.params;
  const { name, address, country, postalCode, phone, website, logo, status } =
    req.body;

  const { companyId } = req.user;

  if (
    !name ||
    !address ||
    !country ||
    !postalCode ||
    !phone ||
    status === undefined
  ) {
    return errorResponse(
      res,
      "name, address, country, postalCode, phone, and status are required.",
      400
    );
  }

  try {
    const client = await prisma.client.findUnique({
      where: { id: Number(id) },
    });

    if (!client) {
      return errorResponse(
        res,
        `Client not found in this company ${companyId}`,
        404
      );
    }

    if (name && name !== client.name) {
      const existingClient = await prisma.client.findFirst({
        where: {
          name,
        },
      });

      if (existingClient) {
        return errorResponse(
          res,
          `Client with the name '${name}' already exists in this company ${companyId}`,
          409
        );
      }
    }

    const updatedData = {
      name,
      address,
      country,
      postalCode,
      phone,
      status,
      website: website ?? null,
      logo: logo ?? null,
    };

    const updatedClient = await prisma.client.update({
      where: { id: Number(id) },
      data: updatedData,
      select: {
        id: true,
        companyId: true,
        name: true,
        address: true,
        country: true,
        postalCode: true,
        phone: true,
        website: true,
        logo: true,
        status: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    return successResponse(
      res,
      updatedClient,
      "Client updated successfully",
      200
    );
  } catch (error) {
    console.error("Error updating client:", error);
    return errorResponse(res, "Error updating client", 500, error.message);
  }
};

export const deleteClient = async (req, res) => {
  const { id } = req.params;
  const { companyId } = req.user;

  try {
    const client = await prisma.client.findUnique({
      where: { id: Number(id) },
    });

    if (!client || client.companyId !== Number(companyId)) {
      return errorResponse(
        res,
        `Client not found in this company ${companyId}`,
        404
      );
    }

    const deletedClient = await prisma.client.delete({
      where: { id: Number(id) },
    });

    return successResponse(
      res,
      deletedClient,
      "Client deleted successfully",
      200
    );
  } catch (err) {
    console.error("Error deleting client:", err);
    return errorResponse(res, "Internal server error", 500, err.message);
  }
};

export const getClient = async (req, res) => {
  const { companyId } = req.user;

  try {
    const clients = await prisma.client.findMany({
      select: {
        id: true,
        companyId: true,
        name: true,
        address: true,
        country: true,
        postalCode: true,
        phone: true,
        website: true,
        logo: true,
        status: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    if (clients.length === 0) {
      return errorResponse(
        res,
        `No clients found for this company ${companyId}`,
        404
      );
    }

    return successResponse(res, clients, "Clients fetched successfully", 200);
  } catch (error) {
    console.error("Error fetching clients:", error);
    return errorResponse(res, "Error fetching clients", 500, error.message);
  }
};
