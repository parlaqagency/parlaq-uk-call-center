# 💸 Canlıya Geçiş ve Ücretli Entegrasyonlar Kılavuzu (Production)

Yerel testlerinizi başarıyla tamamladıktan sonra, sistemi Birleşik Krallık'taki (UK) gerçek diş kliniklerine giden aramalar yapacak şekilde canlıya (Production) almak için yapılması gereken ücretli entegrasyonlar ve adımlar bu kılavuzda listelenmiştir.

---

## 📞 1. Twilio Birleşik Krallık (UK) Telefon Numarası Satın Alma
AI asistanınızın karşı tarafı aradığında görünecek İngiltere (+44) alan kodlu bir telefona ihtiyacı vardır.

1. **Twilio Hesabı Açın:** [Twilio](https://www.twilio.com) üzerinde bir hesap oluşturun.
2. **UK Telefon Numarası Alın:** Twilio Console -> Phone Numbers -> Buy a Number sekmesinden Birleşik Krallık (+44) seçerek yerel bir numara satın alın. (Aylık yaklaşık $1.00 - $2.00).
3. **SIP Trunking Yapılandırması (Vapi Entegrasyonu):** 
   - Vapi Dashboard -> Phone Numbers sekmesine gidin.
   - **Import Twilio Number** seçeneğini tıklayın.
   - Twilio Account SID ve Auth Token bilgilerinizi Vapi'ye girerek satın aldığınız numarayı Vapi sistemine tanımlayın.
4. Bu işlemden sonra size bir **VAPI_PHONE_NUMBER_ID** verilecektir. Bunu backend `.env` dosyanıza ekleyin.

---

## 🎙️ 2. Premium Ses Seçenekleri (Cartesia veya ElevenLabs)
Aramaların kulağa son derece doğal, duraksamalı ve profesyonel gelmesi için Cartesia veya ElevenLabs İngiliz aksanı sesleri bağlamamız gerekir.

### A. Cartesia AI (Hızlı ve Düşük Gecikmeli - Şiddetle Önerilir 🌟)
1. [Cartesia.ai](https://cartesia.ai) adresinde bir geliştirici hesabı açın.
2. Cartesia, kelime başına ücretlendirme yapar (dakikası yaklaşık **£0.010**).
3. Vapi Agent JSON yapılandırmamızda hazır tanımlanmış olan `e13f8fb7-4da1-49b9-8e42-1e0e8b7ef1aa` voiceId'si, Cartesia'nın en popüler İngiliz Doktor (British Doctor/Professional Male) sesidir. Dilerseniz kadın sesi olan "British Nurse" seslerini de panelden seçebilirsiniz.

### B. ElevenLabs (Zengin Duygu Tonları)
1. [ElevenLabs](https://elevenlabs.io) adresinden aylık $5.00'lık başlangıç paketini satın alarak "Brian" veya "Rachel" (İngiliz Aksanı) gibi özel ses modellerini kullanabilirsiniz.
2. ElevenLabs API Key'inizi Vapi Dashboard -> Integrations sekmesine ekleyin.

---

## 🧠 3. OpenAI GPT-4o-mini API Geçişi (Canlı Analiz)
Ücretsiz Gemini yerine canlıda OpenAI GPT-4o veya GPT-4o-mini kullanmak isterseniz:

1. [OpenAI Platform](https://platform.openai.com) adresinden geliştirici hesabınıza giriş yapın.
2. Hesabınıza en az **$5.00** tutarında ön ödemeli kredi yükleyin.
3. API Keys sekmesinden yeni bir gizli anahtar oluşturun.
4. Sunucunuzun `.env` dosyasını şu şekilde güncelleyin:
   ```env
   OPENAI_API_KEY="sk-proj-YOUR_ACTUAL_OPENAI_KEY..."
   AI_ENGINE="openai"
   ```
5. Bu adımdan sonra, sunucu aramalar bittiğinde analiz için otomatik olarak OpenAI GPT-4o-mini kullanmaya başlayacaktır.

---

## 📅 4. Cal.com Profesyonel Entegrasyon
Görüşme sırasında takviminizden otomatik rezervasyon yapılması için:

1. [Cal.com](https://cal.com) hesabınızda oturum açın.
2. **Event Type Oluşturun:** "AI Demo Booking (15 Minutes)" adında yeni bir etkinlik oluşturun.
3. Bu etkinliğin **ID** numarasını (Örn: `123456`) bulun ve `.env` dosyanızdaki `CAL_EVENT_TYPE_ID` alanına yazın.
4. **API Key Alın:** Cal.com -> Settings -> Developer -> API Keys sekmesinden bir API Key üreterek `.env` dosyanızdaki `CAL_API_KEY` alanına yapıştırın.

---

## 🚀 5. Sunucuyu Canlıya Alma (Hosting)
Yerel bilgisayarınız kapandığında sistemin durmaması için backend sunucunuzu ve n8n'inizi bulutta çalıştırmanız gerekir.

### Öneri A: Render.com veya Railway.app (Hızlı ve Pratik)
* Backend sunucunuzu (Express.js) GitHub'a yükleyin.
* Render.com veya Railway.app üzerinde ücretsiz/ucuz bir web servisi oluşturarak GitHub deponuzu bağlayın. Sistem saniyeler içinde canlıya alınacaktır.

### Öneri B: Hetzner veya DigitalOcean VPS ($5/Ay VPS - En Ekonomik)
* $4 - $5 değerinde küçük bir bulut sunucu kiralayın.
* İçine **Docker** ve **Nginx** kurarak hem backend sunucunuzu hem de **n8n** sisteminizi tek bir sunucu içinde tamamen ücretsiz ve sınırsız olarak barındırabilirsiniz. (Bu en profesyonel ve kurumsal AAA yöntemidir).
