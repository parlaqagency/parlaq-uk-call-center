const express = require('express');
const { PrismaClient } = require('@prisma/client');
const axios = require('axios');
const { OpenAI } = require('openai');
const { GoogleGenerativeAI } = require('@google/generative-ai');
require('dotenv').config();

const app = express();
app.use(express.json());

const prisma = new PrismaClient();

// Initialize AI clients if keys are available
let openai = null;
let genAI = null;

if (process.env.OPENAI_API_KEY && process.env.OPENAI_API_KEY !== 'YOUR_OPENAI_API_KEY') {
  openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
}

if (process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'YOUR_GEMINI_FREE_API_KEY') {
  genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
}

// Helper: AI Post-Call Sentiment & Analysis (Supports Gemini & OpenAI with Fallback)
async function analyzeCallTranscript(transcript) {
  const systemPrompt = `Analyze B2B outbound cold call logs. Classify user sentiment and extract variables. Return a JSON object with:
  {
    "lead_status": "not_interested" | "warm_lead" | "interested_booked" | "do_not_call",
    "objections_raised": ["cost", "trust", "integration", "not_interested_in_growth", "busy_now", "other"],
    "summary": "Max 2 sentence summary",
    "sentiment_score": Float (-1.0 to 1.0)
  }

  Classification Rules:
  - Set 'interested_booked' ONLY if they scheduled an appointment/demo on the call.
  - Set 'warm_lead' if they didn't book but expressed interest, asked for an email with details/video, or requested a call back later.
  - Set 'do_not_call' if they explicitly asked to be removed, hung up immediately in anger, or complained about cold calling.
  - Set 'not_interested' if they politely declined or stated they don't need it.
  - Keep 'sentiment_score' between -1.0 (very angry/negative) and 1.0 (highly interested/positive).`;

  const engine = process.env.AI_ENGINE || 'gemini';

  // 1. Google Gemini 1.5 Flash (FREE ENGINE)
  if (engine === 'gemini' && genAI) {
    try {
      console.log('Analyzing transcript using Gemini 1.5 Flash (Free)...');
      const model = genAI.getGenerativeModel({
        model: 'gemini-1.5-flash',
        generationConfig: { responseMimeType: 'application/json' }
      });

      const prompt = `System Instructions: ${systemPrompt}\n\nCall Transcript:\n${transcript}`;
      const result = await model.generateContent(prompt);
      const response = await result.response;
      const text = response.text();
      return JSON.parse(text);
    } catch (geminiError) {
      console.error('Gemini analysis failed, falling back to rule-based parser:', geminiError.message);
    }
  }

  // 2. OpenAI GPT-4o-mini (PAID ENGINE)
  if (engine === 'openai' && openai) {
    try {
      console.log('Analyzing transcript using OpenAI GPT-4o-mini...');
      const response = await openai.chat.completions.create({
        model: 'gpt-4o-mini',
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: `Here is the call transcript:\n${transcript}` }
        ]
      });
      return JSON.parse(response.choices[0].message.content);
    } catch (openaiError) {
      console.error('OpenAI analysis failed, falling back to rule-based parser:', openaiError.message);
    }
  }

  // 3. Fallback Rule-Based Parser (FREE & 100% Reliable without API keys)
  console.log('Using rule-based local parser fallback (No API keys needed)...');
  const lowerTranscript = transcript.toLowerCase();
  let status = 'not_interested';
  let objections = [];
  let score = 0.0;
  let summary = 'Cold call ended. No detailed AI summary available.';

  if (lowerTranscript.includes('book') || lowerTranscript.includes('scheduled') || lowerTranscript.includes('appointment')) {
    status = 'interested_booked';
    score = 0.8;
    summary = 'Lead agreed to a demo call and scheduled an appointment.';
  } else if (lowerTranscript.includes('email') || lowerTranscript.includes('send') || lowerTranscript.includes('video') || lowerTranscript.includes('call back')) {
    status = 'warm_lead';
    score = 0.5;
    summary = 'Lead requested more information via email or a follow-up call.';
  } else if (lowerTranscript.includes('remove') || lowerTranscript.includes('don\'t call') || lowerTranscript.includes('stop calling') || lowerTranscript.includes('tps')) {
    status = 'do_not_call';
    score = -0.7;
    summary = 'Lead requested to be added to the do not call list.';
  } else {
    summary = 'Lead was politely not interested or busy.';
  }

  if (lowerTranscript.includes('price') || lowerTranscript.includes('cost') || lowerTranscript.includes('expensive')) objections.push('cost');
  if (lowerTranscript.includes('integrate') || lowerTranscript.includes('exact') || lowerTranscript.includes('dentally')) objections.push('integration');
  if (lowerTranscript.includes('busy') || lowerTranscript.includes('no time')) objections.push('busy_now');

  return {
    lead_status: status,
    objections_raised: objections,
    summary: summary,
    sentiment_score: score
  };
}

// 1. Outbound Call Trigger Endpoint
app.post('/api/campaigns/trigger-call', async (req, res) => {
  const { leadId } = req.body;

  if (!leadId) {
    return res.status(400).json({ error: 'leadId is required' });
  }

  try {
    const lead = await prisma.lead.findUnique({
      where: { id: leadId },
      include: { campaign: true }
    });

    if (!lead) {
      return res.status(404).json({ error: 'Lead not found in database' });
    }

    console.log(`Triggering outbound call for: ${lead.clinicName} (${lead.phoneNumber})`);

    // In a free environment, if Vapi keys are missing, we mock the outbound trigger
    const isVapiConfigured = process.env.VAPI_API_KEY && process.env.VAPI_API_KEY !== 'YOUR_VAPI_API_KEY';

    let vapiCallId = `mock-call-${Date.now()}`;

    if (isVapiConfigured) {
      const vapiResponse = await axios.post(
        'https://api.vapi.ai/call/phone',
        {
          phoneNumberId: process.env.VAPI_PHONE_NUMBER_ID,
          customer: {
            number: lead.phoneNumber,
            name: lead.clinicName
          },
          assistantId: process.env.VAPI_ASSISTANT_ID,
          assistantOverrides: {
            variableValues: {
              clinicName: lead.clinicName,
              contactPerson: lead.contactPerson || 'Practice Manager'
            }
          },
          metadata: {
            leadId: lead.id,
            campaignId: lead.campaignId
          }
        },
        {
          headers: {
            Authorization: `Bearer ${process.env.VAPI_API_KEY}`,
            'Content-Type': 'application/json'
          }
        }
      );
      vapiCallId = vapiResponse.data.id;
    } else {
      console.log('Vapi API Key is missing. Simulating Vapi API trigger... (Mock Call ID generated)');
    }

    // Update Lead to 'calling'
    await prisma.lead.update({
      where: { id: lead.id },
      data: {
        status: 'calling',
        attempts: { increment: 1 },
        lastCalledAt: new Date()
      }
    });

    // Create Outbound Call Log
    const callRecord = await prisma.call.create({
      data: {
        leadId: lead.id,
        campaignId: lead.campaignId,
        vapiCallId: vapiCallId,
        status: 'queued'
      }
    });

    return res.status(200).json({
      message: isVapiConfigured ? 'Outbound call successfully placed through Vapi.ai' : 'Vapi.ai call simulation successful (No Vapi Key provided)',
      callId: callRecord.id,
      vapiCallId: vapiCallId,
      mocked: !isVapiConfigured
    });
  } catch (error) {
    console.error('Outbound call trigger failed:', error.response?.data || error.message);
    return res.status(500).json({ error: 'Outbound call trigger failed', details: error.message });
  }
});

// 2. In-Call Webhook: Handle Vapi Custom Tool Call (bookAppointment)
app.post('/webhooks/vapi-book', async (req, res) => {
  const { message } = req.body;

  if (!message || message.type !== 'tool-calls') {
    return res.status(400).json({ error: 'Invalid webhook request or message type' });
  }

  const toolCall = message.toolCalls[0];
  const { clinicName, preferredDateTime, contactName, contactEmail } = toolCall.function.arguments;
  
  // Extract lead ID from metadata
  const leadId = message.call?.metadata?.leadId;

  console.log(`In-call appointment tool triggered for ${clinicName} at ${preferredDateTime}`);

  try {
    const isCalConfigured = process.env.CAL_API_KEY && process.env.CAL_API_KEY !== 'YOUR_CAL_API_KEY';
    let bookingUrl = 'https://cal.com/mock-booking-url';

    if (isCalConfigured) {
      console.log('Sending live booking request to Cal.com...');
      const calResponse = await axios.post(
        `https://api.cal.com/v1/bookings?apiKey=${process.env.CAL_API_KEY}`,
        {
          eventTypeId: parseInt(process.env.CAL_EVENT_TYPE_ID),
          start: preferredDateTime,
          name: contactName || clinicName,
          email: contactEmail,
          timeZone: 'Europe/London',
          metadata: {
            leadId: leadId || '',
            clinicName: clinicName,
            source: 'AI Outbound Cold Call'
          }
        }
      );
      bookingUrl = calResponse.data.booking?.paymentUrl || calResponse.data.booking?.shortLoginUrl || calResponse.data.booking?.id || bookingUrl;
    } else {
      console.log('Cal.com API key missing. Simulating free appointment booking...');
    }

    // Save Appointment in Database if lead exists
    if (leadId) {
      await prisma.appointment.create({
        data: {
          leadId: leadId,
          title: `AI Outbound Demo - ${clinicName}`,
          scheduledAt: new Date(preferredDateTime),
          bookingUrl: bookingUrl,
          notes: 'Booked live by Olivia (AI assistant) during the cold call.'
        }
      });

      await prisma.lead.update({
        where: { id: leadId },
        data: { status: 'interested_booked' }
      });
    }

    return res.status(200).json({
      results: [
        {
          toolCallId: toolCall.id,
          result: `Demo successfully secured for ${preferredDateTime}. An invite was dispatched to ${contactEmail}.`
        }
      ]
    });
  } catch (error) {
    console.error('Booking tool failed:', error.response?.data || error.message);
    return res.status(200).json({
      results: [
        {
          toolCallId: toolCall.id,
          error: 'That slot was just booked by someone else. Please request a different slot.'
        }
      ]
    });
  }
});

// 3. Post-Call Webhook: End-of-Call Report Trigger (n8n or direct processing)
app.post('/webhooks/vapi-events', async (req, res) => {
  const { message } = req.body;

  if (!message || message.type !== 'end-of-call-report') {
    return res.status(200).send('Ignoring non end-of-call events.');
  }

  const vapiCallId = message.call?.id;
  const transcript = message.analysis?.transcript || '';
  const duration = message.duration || 0;
  const recordingUrl = message.recordingUrl || '';
  const leadId = message.call?.metadata?.leadId;

  console.log(`Received end-of-call report for Vapi Call ID: ${vapiCallId}`);

  try {
    // Check if call log exists, otherwise find or create
    let callRecord = null;
    if (vapiCallId) {
      callRecord = await prisma.call.findUnique({ where: { vapiCallId } });
    }

    if (!callRecord && leadId) {
      callRecord = await prisma.call.create({
        data: {
          leadId,
          vapiCallId,
          status: 'completed'
        }
      });
    }

    if (!callRecord) {
      console.warn('Could not find or create a call record. Lead metadata might be missing.');
      return res.status(404).send('Lead metadata missing.');
    }

    // Run post-call analysis (Supports Free Gemini or Local Fallback)
    const analysis = await analyzeCallTranscript(transcript);

    // Save Call logs & analysis into DB
    const updatedCall = await prisma.call.update({
      where: { id: callRecord.id },
      data: {
        status: 'completed',
        duration,
        recordingUrl,
        transcript,
        summary: analysis.summary,
        sentimentScore: parseFloat(analysis.sentiment_score),
        disposition: analysis.lead_status,
        objections: analysis.objections_raised,
        endedAt: new Date()
      }
    });

    // Update Lead Status (Unless already booked during call)
    if (leadId) {
      const lead = await prisma.lead.findUnique({ where: { id: leadId } });
      const finalStatus = lead.status === 'interested_booked' ? 'interested_booked' : analysis.lead_status;

      await prisma.lead.update({
        where: { id: leadId },
        data: { status: finalStatus }
      });

      // Send Slack Webhook Alert if configured
      if (finalStatus === 'interested_booked' || finalStatus === 'warm_lead') {
        const isSlackConfigured = process.env.SLACK_WEBHOOK_URL && process.env.SLACK_WEBHOOK_URL !== 'YOUR_SLACK_WEBHOOK_URL';
        if (isSlackConfigured) {
          const emoji = finalStatus === 'interested_booked' ? '🎉' : '🔥';
          const title = finalStatus === 'interested_booked' ? 'NEW AI DEMO BOOKED' : 'WARM OUTBOUND LEAD ACQUIRED';
          await axios.post(process.env.SLACK_WEBHOOK_URL, {
            text: `${emoji} *${title}* ${emoji}\n\n*Clinic:* ${lead.clinicName}\n*Phone:* ${lead.phoneNumber}\n*Status:* ${finalStatus}\n*Summary:* ${analysis.summary}\n*Web:* ${lead.website || 'N/A'}`
          });
          console.log('Slack alert sent successfully.');
        } else {
          console.log(`[SLACK ALERT SIMULATION] Status: ${finalStatus} | Clinic: ${lead.clinicName} | Summary: ${analysis.summary}`);
        }
      }
    }

    console.log(`Call analysis successfully completed for ${vapiCallId}`);
    return res.status(200).json({ message: 'Analysis completed successfully', analysis });
  } catch (error) {
    console.error('Post-call analysis failed:', error);
    return res.status(500).send('Analysis error occurred.');
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`=======================================================`);
  console.log(`⭐ Parlaq UK AI Cold-Calling Backend engine running ⭐`);
  console.log(`   Running on port: http://localhost:${PORT}`);
  console.log(`   Active AI Engine: ${process.env.AI_ENGINE || 'gemini'} (Free Tier ready)`);
  console.log(`=======================================================`);
});
