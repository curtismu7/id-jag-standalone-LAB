import { prepareAgentEntry } from "../main.jsx";

vi.mock("react-dom/client", () => ({ createRoot: () => ({ render: vi.fn() }) }));

afterEach(() => window.history.replaceState(null, "", "/"));

test("a direct Details address supplies the kit initializer without losing other parameters", () => {
  window.history.replaceState(null, "", "/details?from=entry-test");
  prepareAgentEntry();
  expect(window.location.pathname).toBe("/details");
  expect(window.location.search).toBe("?from=entry-test&details=");
});

test("other destinations and an explicit kit initializer are left untouched", () => {
  window.history.replaceState(null, "", "/?details=");
  prepareAgentEntry("/");
  expect(window.location.search).toBe("?details=");
});
