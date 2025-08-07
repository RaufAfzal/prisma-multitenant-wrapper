const prismaClient = new PrismaClient({});

const connectAllPrismaClients = async () => {
  try {
    await Promise.all([prismaClient.$connect()]);
    console.log("Prisma clients connected successfully");
  } catch (error) {
    console.error(`Prisma connection error on ${error.client}:`, error);
    process.exit(1);
  }
};

connectAllPrismaClients();

export default prismaClient;
