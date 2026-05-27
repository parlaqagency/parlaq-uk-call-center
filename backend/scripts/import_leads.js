const fs = require('fs');
const path = require('path');
const readline = require('readline');
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

// Keywords to identify valid dental clinics (ignores medical/sports/aesthetic clinics)
const DENTAL_KEYWORDS = [
  'dentist',
  'dental',
  'dentistry',
  'orthodontist',
  'endodontist',
  'periodontist',
  'denture',
  'implant'
];

// Clean and normalize UK phone numbers to E.164 (+44...)
function cleanPhoneNumber(phone) {
  if (!phone || phone.trim() === '') return null;
  
  // Remove all spaces, brackets, hyphens
  let clean = phone.replace(/[\s\(\)\-\.]/g, '');
  
  // Handle local UK format (e.g. 01618813599 -> +441618813599)
  if (clean.startsWith('0') && !clean.startsWith('00')) {
    clean = '+44' + clean.slice(1);
  }
  
  // Handle absolute international format without leading plus (e.g. 44161... -> +44161...)
  if (clean.startsWith('44') && clean.length >= 10 && !clean.startsWith('+')) {
    clean = '+' + clean;
  }
  
  // If it starts with +44 and only has digits afterwards, it's valid
  const digitsOnly = clean.replace(/^\+/, '');
  if (/^\d+$/.test(digitsOnly) && clean.startsWith('+')) {
    return clean;
  }
  
  // Return null if invalid number format
  return null;
}

// Custom line-by-line CSV parser to support quoted commas
function parseCSVLine(line) {
  const result = [];
  let current = '';
  let inQuotes = false;
  
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      inQuotes = !inQuotes;
    } else if (char === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  result.push(current.trim());
  
  // Clean double quotes
  return result.map(v => v.replace(/^"|"$/g, '').replace(/""/g, '"'));
}

async function importCSVFile(filePath, campaignId) {
  console.log(`\nReading file: ${path.basename(filePath)}...`);
  
  if (!fs.existsSync(filePath)) {
    console.error(`Error: File does not exist at ${filePath}`);
    return { success: 0, skipped: 0, filtered: 0 };
  }

  const fileStream = fs.createReadStream(filePath);
  const rl = readline.createInterface({
    input: fileStream,
    crlfDelay: Infinity
  });

  let isHeader = true;
  let headers = [];
  
  let stats = {
    total: 0,
    filtered: 0, // Skipped due to not being dental
    invalidPhone: 0, // Skipped due to no phone number or invalid format
    success: 0, // Successfully upserted
    duplicates: 0 // Existing records updated
  };

  for await (const line of rl) {
    if (isHeader) {
      headers = parseCSVLine(line);
      isHeader = false;
      continue;
    }

    const row = parseCSVLine(line);
    if (row.length < 2 || row.join('').trim() === '') continue; // Skip empty rows

    stats.total++;

    // Map headers to values dynamically
    const titleIdx = headers.indexOf('title');
    const websiteIdx = headers.indexOf('website');
    const phoneIdx = headers.indexOf('phone');
    const streetIdx = headers.indexOf('street');
    const cityIdx = headers.indexOf('city');

    const title = titleIdx !== -1 ? row[titleIdx] : '';
    const website = websiteIdx !== -1 ? row[websiteIdx] : '';
    const rawPhone = phoneIdx !== -1 ? row[phoneIdx] : '';
    const street = streetIdx !== -1 ? row[streetIdx] : '';
    const city = cityIdx !== -1 ? row[cityIdx] : '';

    // Collect all category fields
    const categories = [];
    headers.forEach((h, idx) => {
      if (h.startsWith('categories/') || h === 'categoryName') {
        if (row[idx] && row[idx].trim() !== '') {
          categories.push(row[idx].toLowerCase());
        }
      }
    });

    // 1. FILTER: Must belong to dental category
    const isDental = categories.some(cat => 
      DENTAL_KEYWORDS.some(kw => cat.includes(kw))
    ) || DENTAL_KEYWORDS.some(kw => title.toLowerCase().includes(kw));

    if (!isDental) {
      stats.filtered++;
      continue;
    }

    // 2. FILTER & CLEANSE: Phone number check & normalization
    const cleanPhone = cleanPhoneNumber(rawPhone);
    if (!cleanPhone) {
      stats.invalidPhone++;
      continue;
    }

    // Prepare full address
    const fullAddress = `${street || ''}, ${city || ''}`.trim().replace(/^,|,$/g, '');

    try {
      // 3. DATABASE UPSERT: Insert lead or update if phone already exists!
      await prisma.lead.upsert({
        where: { phoneNumber: cleanPhone },
        update: {
          clinicName: title,
          website: website || null,
          address: fullAddress || null,
          campaignId: campaignId
        },
        create: {
          clinicName: title,
          phoneNumber: cleanPhone,
          website: website || null,
          address: fullAddress || null,
          status: 'new',
          campaignId: campaignId
        }
      });
      stats.success++;
    } catch (dbError) {
      console.error(`Failed to upsert lead: ${title} (${cleanPhone})`, dbError.message);
    }
  }

  return stats;
}

async function main() {
  console.log('=====================================================');
  console.log('🚀 PARLAQ UK - DENTAL LEADS CSV IMPORT UTILITY 🚀');
  console.log('=====================================================');

  // Fetch or create the default Campaign
  let campaign = await prisma.campaign.findFirst({
    where: { name: 'UK Dental Clinics Pilot Outreach Campaign' }
  });

  if (!campaign) {
    console.log('Creating default Pilot campaign...');
    campaign = await prisma.campaign.create({
      data: {
        name: 'UK Dental Clinics Pilot Outreach Campaign',
        status: 'pending',
        totalLeads: 0
      }
    });
  }

  console.log(`Target Campaign: ${campaign.name} [ID: ${campaign.id}]`);

  // CSV File Paths inside root directory
  const csvFiles = [
    path.join(__dirname, '..', '..', 'dataset_crawler-google-places_2026-05-14_05-44-26-739.csv'),
    path.join(__dirname, '..', '..', 'dataset_crawler-google-places_2026-05-14_06-24-27-703.csv')
  ];

  let grandTotalStats = {
    totalParsed: 0,
    totalImported: 0,
    totalFiltered: 0,
    totalInvalidPhone: 0
  };

  for (const file of csvFiles) {
    const stats = await importCSVFile(file, campaign.id);
    
    console.log(`-----------------------------------------------------`);
    console.log(`Results for ${path.basename(file)}:`);
    console.log(`- Scraped Leads Parsed: ${stats.total}`);
    console.log(`- Valid Dental Leads Imported/Updated: ${stats.success}`);
    console.log(`- Filtered Out (Non-Dental): ${stats.filtered}`);
    console.log(`- Invalid or Missing Phone Numbers: ${stats.invalidPhone}`);

    grandTotalStats.totalParsed += stats.total;
    grandTotalStats.totalImported += stats.success;
    grandTotalStats.totalFiltered += stats.filtered;
    grandTotalStats.totalInvalidPhone += stats.invalidPhone;
  }

  // Update Campaign total count in the database
  const finalLeadCount = await prisma.lead.count({
    where: { campaignId: campaign.id }
  });

  await prisma.campaign.update({
    where: { id: campaign.id },
    data: { totalLeads: finalLeadCount }
  });

  console.log(`\n=====================================================`);
  console.log(`🏁 GRAND IMPORT SUMMARY 🏁`);
  console.log(`=====================================================`);
  console.log(`- Grand Total Scraped Items Parsed: ${grandTotalStats.totalParsed}`);
  console.log(`- Grand Total Valid Dental Leads Active in DB: ${finalLeadCount}`);
  console.log(`- Total Skipped (Non-Dental): ${grandTotalStats.totalFiltered}`);
  console.log(`- Total Skipped (No/Invalid Phone): ${grandTotalStats.totalInvalidPhone}`);
  console.log(`- Status: Database successfully synchronized! 🎉`);
  console.log(`=====================================================`);
}

main()
  .catch(e => {
    console.error('Fatal import error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
