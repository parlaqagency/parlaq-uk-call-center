# 🛠️ n8n Yerel Kurulum ve Görsel Otomasyon Şablonu Rehberi

Bu kılavuz, n8n'i kendi bilgisayarınızda **tamamen ücretsiz (%100 Free)** olarak nasıl başlatacağınızı, Chrome tarayıcınızda arayüzünü nasıl açacağınızı ve hazırladığım profesyonel otomasyon akışını n8n'e nasıl aktaracağınızı (import) adım adım göstermektedir.

---

## 💻 Bölüm 1: n8n'i Bilgisayarınızda Ücretsiz Başlatma

n8n'i yerel bilgisayarınızda kurmak için ek bir program indirmenize gerek yoktur. Bilgisayarınızda **Node.js** yüklü ise terminalden tek bir komutla çalıştırabilirsiniz.

1. **PowerShell** veya **Terminal** ekranınızı açın.
2. Aşağıdaki komutu yazıp Enter'a basın:
   ```bash
   npx n8n
   ```
3. n8n gerekli dosyaları indirecek ve yerel sunucunuzda n8n'i başlatacaktır. Ekranınızda şöyle bir çıktı göreceksiniz:
   > *n8n ready. Open http://localhost:5678 to get started.*
4. **Google Chrome** tarayıcınızı açın ve adres çubuğuna şu adresi yazın:
   👉 [http://localhost:5678](http://localhost:5678)
5. Karşınıza çıkacak ekranda ücretsiz bir yerel kullanıcı hesabı oluşturun. **Tebrikler! Artık tamamen ücretsiz, sınırsız n8n arayüzündesiniz.**

---

## 🎨 Bölüm 2: n8n Workflow Şablonu (Sürükle - Yapıştır)

Aşağıdaki JSON kodu, Birleşik Krallık AI arama sistemimizin tüm akışını içeren **üretim seviyesinde bir n8n workflow şablonudur**.

### Nasıl İçe Aktarılır (Import)?
1. Aşağıdaki büyük JSON kod bloğunun tamamını kopyalayın.
2. Chrome'da açık olan **n8n** sayfasına gidin.
3. Boş bir tuvale (Canvas) tıklayın ve klavyenizden **Ctrl + V** (Yapıştır) tuşlarına basın.
4. *İşte bu kadar!* Tüm akış (Webhook -> Gemini AI Analizi -> PostgreSQL Kaydı -> Slack Bildirimi -> Gmail/E-posta Otomasyonu) otomatik olarak ekranınızda belirecektir.

### 📋 Kopyalanacak n8n JSON Şablonu:
```json
{
  "name": "Parlaq Agency UK — Outbound Call Automation Pipeline",
  "nodes": [
    {
      "parameters": {
        "httpMethod": "POST",
        "path": "vapi-events",
        "options": {}
      },
      "id": "1d8ea028-1014-41d3-bb2b-7c70eef1855b",
      "name": "Vapi Webhook Receiver",
      "type": "n8n-nodes-base.webhook",
      "typeVersion": 1.1,
      "position": [
        100,
        300
      ],
      "webhookId": "vapi-webhook"
    },
    {
      "parameters": {
        "conditions": {
          "string": [
            {
              "value1": "={{ $json.body.message.type }}",
              "value2": "end-of-call-report"
            }
          ]
        }
      },
      "id": "673f4459-2d10-449e-b9ef-d2c6792348de",
      "name": "Is End-of-Call Report?",
      "type": "n8n-nodes-base.if",
      "typeVersion": 1,
      "position": [
        320,
        300
      ]
    },
    {
      "parameters": {
        "method": "POST",
        "url": "=https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key={{ $env.GEMINI_API_KEY }}",
        "sendBody": true,
        "specifyBody": "json",
        "jsonBody": "={\n  \"contents\": [{\n    \"parts\": [{\n      \"text\": \"System Instructions: Analyze B2B outbound cold call logs. Classify user sentiment and extract variables. Return a JSON object with:\\n{\\n  \\\"lead_status\\\": \\\"not_interested\\\" | \\\"warm_lead\\\" | \\\"interested_booked\\\" | \\\"do_not_call\\\",\\n  \\\"objections_raised\\\": [\\\"cost\\\", \\\"trust\\\", \\\"integration\\\", \\\"not_interested_in_growth\\\", \\\"busy_now\\\", \\\"other\\\"],\\n  \\\"summary\\\": \\\"Max 2 sentence summary\\\",\\n  \\\"sentiment_score\\\": Float (-1.0 to 1.0)\\n}\\n\\nCall Transcript:\\n{{ $json.body.message.analysis.transcript.replace(/\\n/g, ' ') }}\"\n    }]\n  }],\n  \"generationConfig\": {\n    \"responseMimeType\": \"application/json\"\n  }\n}",
        "options": {}
      },
      "id": "fe9807fa-3de2-4c28-97c0-2f1f0a20a4be",
      "name": "Gemini Free AI Analyzer",
      "type": "n8n-nodes-base.httpRequest",
      "typeVersion": 4.2,
      "position": [
        540,
        280
      ]
    },
    {
      "parameters": {
        "operation": "executeQuery",
        "query": "=UPDATE \"calls\"\nSET \"status\" = 'completed',\n    \"duration\" = {{ $node[\"Is End-of-Call Report?\"].json.body.message.duration || 0 }},\n    \"transcript\" = '{{ $node[\"Is End-of-Call Report?\"].json.body.message.analysis.transcript.replace(/'/g, \"''\") }}',\n    \"summary\" = '{{ JSON.parse($json.text).summary.replace(/'/g, \"''\") }}',\n    \"sentiment_score\" = {{ JSON.parse($json.text).sentiment_score || 0.0 }},\n    \"disposition\" = '{{ JSON.parse($json.text).lead_status }}',\n    \"ended_at\" = NOW()\nWHERE \"vapi_call_id\" = '{{ $node[\"Is End-of-Call Report?\"].json.body.message.call.id }}'\nRETURNING *;",
        "options": {}
      },
      "id": "e81d77cb-8c90-4824-a74e-6e4f3a0cb1db",
      "name": "Update Call in PostgreSQL",
      "type": "n8n-nodes-base.postgres",
      "typeVersion": 2.2,
      "position": [
        780,
        280
      ],
      "credentials": {
        "postgres": {
          "id": "your-postgres-cred-id",
          "name": "Local PostgreSQL"
        }
      }
    },
    {
      "parameters": {
        "operation": "executeQuery",
        "query": "=UPDATE \"leads\"\nSET \"status\" = '{{ $node[\"Update Call in PostgreSQL\"].json.disposition }}'\nWHERE \"id\" = '{{ $node[\"Is End-of-Call Report?\"].json.body.message.call.metadata.leadId }}'\nRETURNING *;",
        "options": {}
      },
      "id": "9283f511-dfab-41cf-bcab-48d88c93a89e",
      "name": "Update Lead Status",
      "type": "n8n-nodes-base.postgres",
      "typeVersion": 2.2,
      "position": [
        1000,
        280
      ],
      "credentials": {
        "postgres": {
          "id": "your-postgres-cred-id",
          "name": "Local PostgreSQL"
        }
      }
    },
    {
      "parameters": {
        "conditions": {
          "string": [
            {
              "value1": "={{ $json.status }}",
              "value2": "interested_booked"
            },
            {
              "value1": "={{ $json.status }}",
              "value2": "warm_lead"
            }
          ]
        },
        "combineOperation": "any"
      },
      "id": "d044ad40-27de-4933-9118-2e06c7cf7211",
      "name": "Is Hot Lead?",
      "type": "n8n-nodes-base.if",
      "typeVersion": 1,
      "position": [
        1220,
        280
      ]
    },
    {
      "parameters": {
        "method": "POST",
        "url": "={{ $env.SLACK_WEBHOOK_URL }}",
        "sendBody": true,
        "specifyBody": "json",
        "jsonBody": "={\n  \"text\": \"🔥 *SIcak Müşteri Kazanıldı!* 🔥\\n\\n*Klinik:* {{ $node[\"Update Lead Status\"].json.clinic_name }}\\n*Telefon:* {{ $node[\"Update Lead Status\"].json.phone_number }}\\n*Durum:* {{ $json.status }}\\n*Özet:* {{ $node[\"Update Call in PostgreSQL\"].json.summary }}\\n*Web:* {{ $node[\"Update Lead Status\"].json.website || 'N/A' }}\"\n}",
        "options": {}
      },
      "id": "7ac2e18d-4a11-4b11-a83d-6bdecf588a4c",
      "name": "Send Slack Alert",
      "type": "n8n-nodes-base.httpRequest",
      "typeVersion": 4.2,
      "position": [
        1440,
        200
      ]
    },
    {
      "parameters": {
        "sendTo": "={{ $node[\"Update Lead Status\"].json.email || 'sales@parlaq-agency.co.uk' }}",
        "subject": "=Parlaq AI Receptionist — Next Steps for {{ $node[\"Update Lead Status\"].json.clinic_name }}",
        "messageType": "html",
        "message": "=<h3>Hi there,</h3>\n<p>Thank you for speaking with our AI Assistant, Olivia, today regarding the **Parlaq AI Receptionist** overflow system.</p>\n<p>As requested, here is our 90-second video demo showing how our AI handles patient bookings and saves thousands in missed clinic revenue:</p>\n<p><a href='https://parlaq-agency.co.uk/demo-video' style='display:inline-block;background:#10b981;color:white;padding:10px 20px;text-decoration:none;border-radius:5px;'>Watch 90-Second Demo Video</a></p>\n<p>We look forward to connecting with you. If you have any questions, feel free to reply directly to this email.</p>\n<p>Best regards,<br><b>Kaan — Lead Automation Engineer</b><br>Parlaq Agency UK</p>",
        "options": {}
      },
      "id": "31bfa821-ca1c-4b1c-99d6-f283f5112cc4",
      "name": "Send Follow-Up Email",
      "type": "n8n-nodes-base.email",
      "typeVersion": 1,
      "position": [
        1440,
        360
      ]
    }
  ],
  "connections": {
    "Vapi Webhook Receiver": {
      "main": [
        [
          {
            "node": "Is End-of-Call Report?",
            "index": 0
          }
        ]
      ]
    },
    "Is End-of-Call Report?": {
      "main": [
        [
          {
            "node": "Gemini Free AI Analyzer",
            "index": 0
          }
        ]
      ]
    },
    "Gemini Free AI Analyzer": {
      "main": [
        [
          {
            "node": "Update Call in PostgreSQL",
            "index": 0
          }
        ]
      ]
    },
    "Update Call in PostgreSQL": {
      "main": [
        [
          {
            "node": "Update Lead Status",
            "index": 0
          }
        ]
      ]
    },
    "Update Lead Status": {
      "main": [
        [
          {
            "node": "Is Hot Lead?",
            "index": 0
          }
        ]
      ]
    },
    "Is Hot Lead?": {
      "main": [
        [
          {
            "node": "Send Slack Alert",
            "index": 0
          }
        ],
        [
          {
            "node": "Send Follow-Up Email",
            "index": 0
          }
        ]
      ]
    }
  }
}
```

---

## 🎓 Bölüm 3: n8n'de Usta Olmak İçin Pratik Tavsiyeleri

n8n arayüzünde hızlıca uzmanlaşmak için şu egzersizleri yapabilirsiniz:

1. **"Execution History" (Çalıştırma Geçmişi) İncelemesi:**
   Her test araması yaptığınızda veya sahte webhook gönderdiğinizde, n8n'in sol tarafındaki **Executions** sekmesine tıklayın. Orada veri akışının her bir kutucuktan geçerken nasıl şekil değiştirdiğini (Vapi'den gelen ham transkriptin, Gemini'dan çıkıp nasıl temiz bir JSON objesine dönüştüğünü) adım adım gözlemleyin. n8n'i öğrenmenin en iyi yolu budur!
2. **Kutucukları İnceleme:**
   Her bir n8n kutucuğuna (Node) çift tıklayarak ayarlarını inceleyin. Örneğin, **Gemini Free AI Analyzer** kutusunun içindeki `{{ $json.body... }}` ifadelerine bakın. n8n'de diğer kutulardaki verilere erişmek için kullanılan bu pratik ifadelere **Expression** denir. Bunları kurcalayarak n8n diline kolayca hakim olabilirsiniz.
3. **Yeni Adımlar Ekleyin:**
   Örneğin, **Is Hot Lead?** kutusunun `True` çıkışına bir **WhatsApp Node** eklemeyi deneyin. Ya da sıcak müşterileri otomatik olarak ücretsiz bir CRM tablosuna (örn: **Airtable**) ekleyen yeni bir PostgreSQL veya Airtable bağlantısı kurun!
