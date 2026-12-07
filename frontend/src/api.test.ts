import { accessToken, signOut } from "./auth/supabase";
import { api, ApiError } from "./api";

vi.mock("./auth/supabase", () => ({
  accessToken: vi.fn(async () => null),
  signOut: vi.fn(async () => {}),
}));

function stubFetch(response: Response) {
  const fetchMock = vi.fn<typeof fetch>(async () => response);
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

describe("api", () => {
  it("returns the parsed JSON of a successful reply", async () => {
    stubFetch(Response.json({ id: 1, name: "Acme" }));
    await expect(api.get("/api/organizations/1")).resolves.toEqual({ id: 1, name: "Acme" });
  });

  it("sends a JSON body with its content type on a post", async () => {
    const fetchMock = stubFetch(Response.json({ id: 2 }));
    await api.post("/api/contacts", { name: "Grace" });
    expect(fetchMock).toHaveBeenCalledWith("/api/contacts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Grace" }),
    });
  });

  it("posts an empty object when a post has no body", async () => {
    const fetchMock = stubFetch(Response.json({ id: 2 }));
    await api.post("/api/deals/1/move");
    expect(fetchMock.mock.calls[0][1]).toMatchObject({ body: "{}" });
  });

  it("sends the changed fields on a patch", async () => {
    const fetchMock = stubFetch(Response.json({ id: 3 }));
    await api.patch("/api/deals/3", { stage: "Won" });
    expect(fetchMock.mock.calls[0][1]).toMatchObject({ method: "PATCH", body: JSON.stringify({ stage: "Won" }) });
  });

  it("returns nothing for a reply with no content", async () => {
    const fetchMock = stubFetch(new Response(null, { status: 204 }));
    await expect(api.delete("/api/deals/3")).resolves.toBeUndefined();
    expect(fetchMock.mock.calls[0][1]).toMatchObject({ method: "DELETE", body: undefined });
  });

  it("throws an ApiError with the server's code, message and field errors", async () => {
    stubFetch(
      Response.json(
        { error: { code: "validation", message: "Check the form.", fields: { name: "Enter a name." } } },
        { status: 422 },
      ),
    );
    const error = await api.post("/api/contacts", {}).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ code: "validation", message: "Check the form.", fields: { name: "Enter a name." } });
  });

  it("uses a generic message when the error reply is not JSON", async () => {
    stubFetch(new Response("<html>Bad gateway</html>", { status: 502 }));
    await expect(api.get("/api/dashboard")).rejects.toMatchObject({
      code: "error",
      message: "Something went wrong.",
      fields: {},
    });
  });

  it("uses the defaults when the error reply has no details", async () => {
    stubFetch(Response.json({}, { status: 400 }));
    await expect(api.get("/api/dashboard")).rejects.toMatchObject({
      code: "error",
      message: "Something went wrong.",
      fields: {},
    });
  });

  it("sends the signed-in person's token as a bearer token", async () => {
    vi.mocked(accessToken).mockResolvedValueOnce("token-123");
    const fetchMock = stubFetch(Response.json([]));
    await api.get("/api/organizations");
    expect(fetchMock.mock.calls[0][1]).toMatchObject({ headers: { Authorization: "Bearer token-123" } });
  });

  it("sends the token with the content type on a post", async () => {
    vi.mocked(accessToken).mockResolvedValueOnce("token-123");
    const fetchMock = stubFetch(Response.json({ id: 2 }));
    await api.post("/api/contacts", { name: "Grace" });
    expect(fetchMock.mock.calls[0][1]).toMatchObject({
      headers: { "Content-Type": "application/json", Authorization: "Bearer token-123" },
    });
  });

  it("signs out when the server refuses the token", async () => {
    stubFetch(Response.json({ error: { code: "unauthenticated", message: "Sign in to continue." } }, { status: 401 }));
    await expect(api.get("/api/organizations")).rejects.toMatchObject({ code: "unauthenticated" });
    expect(signOut).toHaveBeenCalledTimes(1);
  });

  it("does not sign out on other errors", async () => {
    stubFetch(Response.json({ error: { code: "not_found", message: "Organization not found." } }, { status: 404 }));
    await expect(api.get("/api/organizations/9")).rejects.toMatchObject({ code: "not_found" });
    expect(signOut).not.toHaveBeenCalled();
  });
});
