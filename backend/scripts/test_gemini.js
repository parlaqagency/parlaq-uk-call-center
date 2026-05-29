const axios = require('axios');

async function testGemini() {
  const apiKey = 'AIzaSyA3f6IYybpyTUhPBdjt2WwruYSnLP1_Va8';
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`;

  console.log(`\nTesting gemini-2.5-flash endpoint...`);
  try {
    const response = await axios.post(url, {
      contents: [{ parts: [{ text: 'Hello! Respond in exactly one word.' }] }]
    });
    console.log('✅ Success!');
    console.log('Response:', JSON.stringify(response.data.candidates[0].content.parts[0].text, null, 2));
  } catch (error) {
    console.log('❌ Failed!');
    console.log('Status:', error.response?.status);
    console.log('Error:', error.response?.data);
  }
}

testGemini();
