const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  console.log('Clearing existing data...');
  await prisma.appointment.deleteMany({});
  await prisma.call.deleteMany({});
  await prisma.lead.deleteMany({});
  await prisma.campaign.deleteMany({});

  console.log('Creating default campaign...');
  const campaign = await prisma.campaign.create({
    data: {
      name: 'UK Dental Clinics Pilot Outreach Campaign',
      status: 'pending',
      totalLeads: 5,
    },
  });

  console.log(`Campaign created: ${campaign.name} [ID: ${campaign.id}]`);

  const mockLeads = [
    {
      clinicName: 'London Harley Street Dental Studio',
      phoneNumber: '+442079350000',
      website: 'https://www.harleystreetdentalstudio.co.uk',
      email: 'info@harleystreetdental.co.uk',
      address: '52 Harley St, London W1G 9QY',
      contactPerson: 'Dr. Sarah Connor (Practice Owner)',
      status: 'new',
      campaignId: campaign.id,
    },
    {
      clinicName: 'Manchester Northern Quarter Dental',
      phoneNumber: '+441618341000',
      website: 'https://www.northernquarterdental.co.uk',
      email: 'hello@nqdental.co.uk',
      address: '32 Thomas St, Manchester M4 1ER',
      contactPerson: 'James Smith (Practice Manager)',
      status: 'new',
      campaignId: campaign.id,
    },
    {
      clinicName: 'Cheshire Aesthetic & Implant Clinic',
      phoneNumber: '+441625800000',
      website: 'https://www.cheshireaestheticdentistry.co.uk',
      email: 'contact@cheshiredentalclinic.co.uk',
      address: '8 Alderley Rd, Wilmslow SK9 1JX',
      contactPerson: 'Victoria Beck (Clinical Coordinator)',
      status: 'new',
      campaignId: campaign.id,
    },
    {
      clinicName: 'Surrey Hills Family Dentistry',
      phoneNumber: '+441483500000',
      website: 'https://www.surreyhillsdental.co.uk',
      email: 'reception@surreydental.co.uk',
      address: '14 High St, Guildford GU1 3AD',
      contactPerson: 'Emma Watson (Practice Lead)',
      status: 'new',
      campaignId: campaign.id,
    },
    {
      clinicName: 'Birmingham City Dental Care',
      phoneNumber: '+441212360000',
      website: 'https://www.birminghamcitydental.co.uk',
      email: 'admin@birminghamcitydental.co.uk',
      address: '88 Colmore Row, Birmingham B3 2AP',
      contactPerson: 'Dr. John Watson (Owner)',
      status: 'new',
      campaignId: campaign.id,
    },
  ];

  console.log('Seeding mock leads...');
  for (const lead of mockLeads) {
    const createdLead = await prisma.lead.create({
      data: lead,
    });
    console.log(`- Seeded: ${createdLead.clinicName} (${createdLead.phoneNumber})`);
  }

  console.log('Database seeding completed successfully! 🎉');
}

main()
  .catch((e) => {
    console.error('Error seeding database:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
