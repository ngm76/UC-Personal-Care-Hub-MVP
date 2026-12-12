const button = document.querySelector("#run");
const result = document.querySelector("#result");

button.addEventListener("click", async () => {
  button.disabled = true;
  result.textContent = "Checking connection…";
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch(window.API_ORIGIN + "/api/check", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fixture: "synthetic-ping" }),
      signal: controller.signal
    });
    if (response.status === 429) {
      result.textContent = "Request limit reached. Try again in a minute.";
      return;
    }
    if (!response.ok) throw new Error();
    const reply = await response.json();
    if (reply.mode !== "mock" || reply.signal !== "pong") throw new Error();
    result.textContent = "Connected. Mock backend replied with pong.";
  } catch {
    result.textContent = "Check failed. Verify the backend is running and try again.";
  } finally {
    clearTimeout(timeout);
    button.disabled = false;
  }
});
