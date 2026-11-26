require('dotenv').config();
const bcrypt = require('bcryptjs');
const { PrismaClient } = require('@prisma/client');
const { DEFAULT_CATEGORIES } = require('../src/db/defaultCategories');

const prisma = new PrismaClient();

async function seedCategoriesForUser(userId) {
  await prisma.category.createMany({
    data: DEFAULT_CATEGORIES.map((cat) => ({
      userId,
      name: cat.name,
      icon: cat.icon,
      color: cat.color,
      isDefault: true,
      keywords: cat.keywords,
    })),
    skipDuplicates: true,
  });
}

async function main() {
  // 1. Ensure all existing users have the 10 default CashCue categories
  const existingUsers = await prisma.user.findMany({ select: { id: true } });
  for (const user of existingUsers) {
    await seedCategoriesForUser(user.id);
  }

  // 2. Upsert a default demo user and sample bank accounts idempotently
  const demoEmail = (process.env.SEED_USER_EMAIL || 'demo@cashcue.app').trim().toLowerCase();
  const demoPassword = process.env.SEED_USER_PASSWORD || 'CashCue@123';
  const passwordHash = await bcrypt.hash(demoPassword, 10);

  const demoUser = await prisma.user.upsert({
    where: { email: demoEmail },
    update: {},
    create: {
      fullName: 'CashCue Demo User',
      email: demoEmail,
      passwordHash,
      phone: '',
      currency: 'INR',
      theme: 'light',
    },
  });

  await seedCategoriesForUser(demoUser.id);

  const sampleBanks = [
    {
      bankName: 'HDFC Bank',
      accountNumberMasked: 'XXXX1234',
      accountType: 'Savings',
      trackingEnabled: true,
    },
    {
      bankName: 'State Bank of India',
      accountNumberMasked: 'XXXX5678',
      accountType: 'Savings',
      trackingEnabled: true,
    },
  ];

  for (const bank of sampleBanks) {
    await prisma.bankAccount.upsert({
      where: {
        userId_bankName_accountNumberMasked: {
          userId: demoUser.id,
          bankName: bank.bankName,
          accountNumberMasked: bank.accountNumberMasked,
        },
      },
      update: {},
      create: {
        userId: demoUser.id,
        ...bank,
      },
    });
  }

  console.log(`Seed complete: ensured default categories for ${existingUsers.length} existing user(s) and demo user ${demoUser.email}.`);
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
