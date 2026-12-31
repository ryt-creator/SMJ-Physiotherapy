
export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const {
      message,
      booking
    } = req.body || {};

    const apiKey = process.env.GEMINI_API_KEY;
    const sheetUrl = process.env.SHEET_WEBHOOK_URL;
    const sheetSecret = process.env.SHEET_WEBHOOK_SECRET;

    if (!apiKey) {
      throw new Error("Gemini API key is missing.");
    }

    let reply = "";

    if (message) {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            systemInstruction: {
              parts: [{
                text: "You are the SMJ Physiotherapy receptionist in Mulbarton, Johannesburg South. Be polite and concise. Cash consultation R699, pensioner R400. Opening hours Monday-Friday 08:00-17:00, Saturday 08:00-13:00, Sunday closed. Booking requests require clinic confirmation. Never claim an appointment is confirmed."
              }]
            },
            contents: [{
              role: "user",
              parts: [{ text: String(message) }]
            }]
          })
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error?.message || "Gemini request failed.");
      }

      reply = data.candidates?.[0]?.content?.parts
        ?.map(part => part.text || "")
        .join("") || "Sorry, I couldn't generate a response.";
    }

    let bookingStatus = "not_submitted";

    if (booking) {
      if (!sheetUrl || !sheetSecret) {
        throw new Error("Booking webhook settings are missing.");
      }

      const sheetResponse = await fetch(sheetUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          secret: sheetSecret,
          booking
        })
      });

      if (!sheetResponse.ok) {
        throw new Error("Google Sheets submission failed.");
      }

      bookingStatus = "submitted";
    }

    return res.status(200).json({
      reply,
      bookingStatus
    });

  } catch (error) {
    console.error("SMJ backend error:", error.message);

    return res.status(500).json({
      error: "Something went wrong. Please try again."
    });
  }
}

