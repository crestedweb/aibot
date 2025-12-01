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
  let sessionStarted = false;

  // ---------------- Create Chat Bubble ----------------
  function createMessageElement(content, classes = []) {
    const div = document.createElement("div");
    div.classList.add("chat-message", ...classes);
    div.innerHTML = content;
    return div;
  }

  // ---------------- Send Message Handler ----------------
  const handleOutgoingMessage = async (e) => {
    e?.preventDefault();
    const userMessage = messageInput.value.trim();
    if (!userMessage) return;
    messageInput.value = "";

    // Add user message bubble
    const outgoing = createMessageElement(userMessage, ["user-message"]);
    chatBody.appendChild(outgoing);

    // Add bot thinking bubble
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

    try {
      // Send question to backend
      const response = await fetch("http://localhost:5000/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: userMessage }),
      });

      const data = await response.json();

      // Show bot answer
      setTimeout(() => {
        incoming.innerHTML = `${data.answer || "Sorry, I could not find an answer."}
          <br><small style="opacity:0.6">${data.source || ""}</small>`;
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
