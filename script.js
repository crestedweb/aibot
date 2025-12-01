document.addEventListener("DOMContentLoaded", () => {
  // ---------------- Elements ----------------
  const chatButton = document.getElementById("chatButton");
  const chatPanel = document.getElementById("chatPanel");
  const closeChat = document.getElementById("closeChat");
  const chatTeaser = document.getElementById("chatTeaser");
  const chatBody = document.getElementById("chatBody");
  const messageInput = document.getElementById("messageInput");
  const sendMessageButton = document.getElementById("send-message");

  // ---------------- Session ----------------
  let userEmail = null;
  let userPhone = null;
  let sessionStarted = false;

  // ---------------- Show Welcome ----------------
  const showWelcomeMessage = () => {
    const msg = createMessageElement(
      `Please provide your email and phone number to continue (e.g., example@mail.com, +234123456789).`,
      ["bot-message"]
    );
    chatBody.appendChild(msg);
  };
  showWelcomeMessage();

  // ---------------- Create Chat Bubble ----------------
  function createMessageElement(content, classes = []) {
    const div = document.createElement("div");
    div.classList.add("chat-message", ...classes);
    div.innerHTML = content;
    return div;
  }

  // ---------------- Parse Email + Phone ----------------
  function extractContactInfo(message) {
    let email = null;
    let phone = null;
    const parts = message.split(/[\s,]+/);
    for (let part of parts) {
      part = part.trim().replace(/[.)]+$/g, "");
      if (!email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(part)) email = part;
      if (!phone && /^[+]?[\d]{6,15}$/.test(part)) phone = part;
    }
    return { email, phone };
  }

  // ---------------- Send Message Handler ----------------
  const handleOutgoingMessage = async (e) => {
    e?.preventDefault();
    const userMessage = messageInput.value.trim();
    if (!userMessage) return;
    messageInput.value = "";

    // User bubble
    const outgoing = createMessageElement(userMessage, ["user-message"]);
    chatBody.appendChild(outgoing);

    // Bot thinking bubble
    const incoming = createMessageElement(
      `<div class="thinking-indicator">
        <div class="dot"></div>
        <div class="dot"></div>
        <div class="dot"></div>
      </div>`,
      ["bot-message", "thinking"]
    );
    chatBody.appendChild(incoming);
    chatBody.scrollTop = chatBody.scrollHeight;

    // ---------------- Collect email/phone ----------------
    if (!sessionStarted) {
      const { email, phone } = extractContactInfo(userMessage);
      if (email) userEmail = email;
      if (phone) userPhone = phone;

      if (!userEmail || !userPhone) {
        incoming.innerHTML = `Please provide your email and phone number to continue (e.g., example@mail.com, +234123456789).`;
        incoming.classList.remove("thinking");
        return;
      }

      sessionStarted = true;
      setTimeout(() => {
        incoming.innerHTML = `Hello! Thank you! How can I help you at Ezrillee today?`;
        incoming.classList.remove("thinking");
        chatBody.scrollTop = chatBody.scrollHeight;
      }, 700);
      return;
    }

    // ---------------- Send question to backend ----------------
    try {
      const response = await fetch("http://localhost:5000/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: userEmail,
          phone: userPhone,
          question: userMessage,
          sessionStarted: true,
        }),
      });

      const data = await response.json();

      // Typing delay for realism
      setTimeout(() => {
        incoming.innerHTML = `${
          data.answer || "Sorry, I could not find an answer to your question."
        }<br><small style="opacity:0.6">${data.source || ""}</small>`;
        incoming.classList.remove("thinking");
        chatBody.scrollTop = chatBody.scrollHeight;
      }, 700);
    } catch (err) {
      incoming.innerHTML = "Error connecting to server.";
      incoming.classList.remove("thinking");
    }
  };

  // ---------------- Event Listeners ----------------
  sendMessageButton.addEventListener("click", handleOutgoingMessage);
  messageInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) handleOutgoingMessage(e);
  });

  // ---------------- Teaser ----------------
  setTimeout(() => chatTeaser.classList.add("show"), 2000);
  chatTeaser.addEventListener("click", () => {
    chatPanel.classList.add("show");
    chatTeaser.style.display = "none";
  });

  // ---------------- Open/Close Panel ----------------
  chatButton.addEventListener("click", () =>
    chatPanel.classList.toggle("show")
  );
  closeChat.addEventListener("click", () => chatPanel.classList.remove("show"));
});
