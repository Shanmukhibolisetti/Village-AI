import nodemailer from "nodemailer";

// Needs EMAIL_USER and EMAIL_PASS (a Google App Password) in Vercel > Settings > Environment Variables.
const FIELDS = [
  ["school", "School"], ["name", "Contact person"], ["designation", "Designation"],
  ["city", "City"], ["state", "State"], ["strength", "Student strength"],
  ["grades", "Grades offered"], ["phone", "Phone"], ["email", "Email"], ["message", "Message"]
];
const safe = (v) => v
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
  .replace(/"/g, "&quot;").replace(/'/g, "&#39;");

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ success: false, message: "Method not allowed" });
  }
  const body = req.body && typeof req.body === "object" ? req.body : {};

  // Spam: a hidden field that people never see, and forms completed faster than a person can type
  if (body.website || !(Number(body.seconds) >= 3)) {
    return res.status(400).json({ success: false, message: "Could not be verified" });
  }

  const data = {};
  for (const [key] of FIELDS) {
    data[key] = (typeof body[key] === "string" ? body[key] : "").trim().slice(0, key === "message" ? 2000 : 150);
  }
  const complete = FIELDS.every(([key]) => data[key]);
  const phoneOk = /^\d{10,15}$/.test(data.phone.replace(/\D/g, ""));
  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(data.email);
  if (!complete || !phoneOk || !emailOk) {
    return res.status(400).json({ success: false, message: "All fields are required" });
  }

  try {
    const transporter = nodemailer.createTransport({
      service: "gmail",
      auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS }
    });
    await transporter.sendMail({
      from: process.env.EMAIL_USER,
      to: "villageaiedu@gmail.com",
      replyTo: data.email,
      subject: `School enquiry: ${data.school}, ${data.city}`.replace(/[\r\n]+/g, " "),
      html: "<h2>New school partnership enquiry</h2>" + FIELDS.map(([key, label]) =>
        `<p><strong>${label}:</strong> ${safe(data[key]).replace(/\n/g, "<br>")}</p>`).join("")
    });
    return res.status(200).json({ success: true });
  } catch (error) {
    // The full reason shows in Vercel > Project > Logs
    console.error("Enquiry email failed:", error.code, error.message);
    return res.status(500).json({ success: false, message: "Could not send email" });
  }
}
