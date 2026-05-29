const { PrismaClient } = require('@prisma/client');
const axios = require('axios');
require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });

const prisma = new PrismaClient();

async function main() {
  console.log('🔄 Simülasyon başlatılıyor...');

  // 1. Veritabanından test için bir kampanya ve lead bulalım veya oluşturalım
  let campaign = await prisma.campaign.findFirst();
  if (!campaign) {
    campaign = await prisma.campaign.create({
      data: {
        name: 'Test Outreach Campaign',
        status: 'running'
      }
    });
    console.log(`🆕 Yeni kampanya oluşturuldu: ${campaign.name}`);
  }

  // Test için bir lead bulalım veya oluşturalım
  let lead = await prisma.lead.findFirst({
    where: { email: 'test-clinic@example.co.uk' }
  });

  if (!lead) {
    lead = await prisma.lead.create({
      data: {
        campaignId: campaign.id,
        clinicName: 'Smile Dental Clinic (Test)',
        phoneNumber: '+447000000000',
        email: 'test-clinic@example.co.uk',
        website: 'https://smiledental-test.co.uk',
        contactPerson: 'Dr. Sarah',
        status: 'new'
      }
    });
    console.log(`🆕 Test Lead oluşturuldu: ${lead.clinicName}`);
  } else {
    // Lead durumunu sıfırlayalım
    lead = await prisma.lead.update({
      where: { id: lead.id },
      data: { status: 'new' }
    });
    console.log(`🔄 Mevcut Test Lead durumu sıfırlandı: ${lead.clinicName}`);
  }

  // 2. Vapi Arama kaydı oluşturalım (Database referansı için)
  const vapiCallId = `test-vapi-call-${Date.now()}`;
  const callRecord = await prisma.call.create({
    data: {
      leadId: lead.id,
      campaignId: campaign.id,
      vapiCallId: vapiCallId,
      status: 'queued'
    }
  });
  console.log(`📞 Veritabanında çağrı kaydı oluşturuldu (ID: ${callRecord.id}, Vapi Call ID: ${vapiCallId})`);

  // 3. n8n'e göndereceğimiz Vapi Webhook Payload'unu hazırlayalım
  const mockWebhookPayload = {
    message: {
      type: 'end-of-call-report',
      duration: 52,
      call: {
        id: vapiCallId,
        metadata: {
          leadId: lead.id,
          campaignId: campaign.id
        }
      },
      analysis: {
        transcript: `Olivia: Hi, is this the practice manager of Smile Dental Clinic?
Customer: Yes, this is Dr. Sarah.
Olivia: Brilliant. I was calling to show you our new Dental AI Receptionist that helps capture missed patient bookings and answers queries. Would you be interested in a brief 15-minute screen-share demo next Tuesday?
Customer: Actually yes, that sounds very interesting. Can you send me the details and a demo link to my email test-clinic@example.co.uk?
Olivia: Splendid! I'll dispatch that to you immediately. Have a brilliant day!
Customer: Thank you, cheers.`
      }
    }
  };

  // 4. n8n local webhook adresine POST isteği gönderelim
  // Test webhook adresi -> http://localhost:5678/webhook-test/vapi-events (Görsel test için)
  const n8nWebhookUrl = 'http://localhost:5678/webhook-test/vapi-events';
  console.log(`📤 n8n webhook'una test çağrı raporu gönderiliyor: ${n8nWebhookUrl}`);

  try {
    const response = await axios.post(n8nWebhookUrl, mockWebhookPayload);
    console.log('✅ n8n Webhook yanıtı:', response.status, response.data);
    console.log('🎉 Simülasyon başarılı! Şimdi veritabanını kontrol edip güncellenip güncellenmediğine bakalım...');
    
    // 5 saniye bekleyip veritabanını sorgulayalım (n8n asenkron çalışmış olabilir)
    console.log('⏳ Veritabanı güncellemeleri kontrol ediliyor, 3 saniye bekleniyor...');
    await new Promise((resolve) => setTimeout(resolve, 3000));

    const updatedCall = await prisma.call.findUnique({
      where: { id: callRecord.id }
    });

    const updatedLead = await prisma.lead.findUnique({
      where: { id: lead.id }
    });

    console.log('\n📊 --- TEST SONUÇLARI ---');
    console.log(`Lead Adı: ${updatedLead.clinicName}`);
    console.log(`Lead Yeni Durumu (Dispositon): ${updatedLead.status} (Beklenen: warm_lead)`);
    console.log(`Çağrı Özeti: ${updatedCall.summary}`);
    console.log(`Duygu Analizi Skoru (Sentiment Score): ${updatedCall.sentimentScore}`);
    console.log(`Tespit Edilen İtirazlar (Objections):`, updatedCall.objections);
    console.log('-------------------------\n');
    
  } catch (error) {
    console.error('❌ Webhook gönderimi veya veritabanı kontrolü başarısız oldu:', error.response?.data || error.message);
  } finally {
    await prisma.$disconnect();
  }
}

main();
