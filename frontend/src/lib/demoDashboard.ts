// Starts a READ-ONLY demo organizer-dashboard session for a prospect. Mints a
// demo token for the demo organization (scoped to a demo event if given),
// stores it, and hard-navigates into the real dashboard — which detects the
// `demo` claim and disables every write.
export async function startDemoDashboard(eventId?: string): Promise<void> {
  try {
    const res = await fetch(`${__API_URL__}/events/demo-session`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ eventId }),
    });
    const json = await res.json();
    if (json?.success && json?.token) {
      sessionStorage.setItem("token", json.token);
      // Full navigation so the auth/subscription providers re-init with the
      // demo token and render the organizer dashboard.
      window.location.href = "/organizer-dashboard";
    }
  } catch {
    // Non-fatal — the button just does nothing if the demo org is unavailable.
  }
}

export const DEMO_WRITE_EVENT = "eventsh:demo-write";

// In a demo session every screen and form opens; only saving is stopped. Any
// write is answered here with the same 403 the backend's DemoReadonlyGuard
// would send, and announced so the dashboard can show its register prompt.
// Returns a function that restores the normal fetch.
export function blockDemoWrites(): () => void {
  const realFetch = window.fetch;
  window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    const method = (
      init?.method || (input instanceof Request ? input.method : "GET")
    ).toUpperCase();
    const url = input instanceof Request ? input.url : String(input);
    const reading =
      ["GET", "HEAD", "OPTIONS"].includes(method) || url.includes("/chatbot/");
    if (reading) return realFetch(input, init);
    window.dispatchEvent(new Event(DEMO_WRITE_EVENT));
    return Promise.resolve(
      new Response(
        JSON.stringify({
          success: false,
          demo: true,
          message: "This is a read-only demo. Register to make changes.",
        }),
        { status: 403, headers: { "Content-Type": "application/json" } },
      ),
    );
  };
  return () => {
    window.fetch = realFetch;
  };
}
