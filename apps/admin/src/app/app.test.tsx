import { createMemoryHistory, RouterProvider } from "@tanstack/react-router";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { createAppRouter } from "./router";

const fetchStub = vi.fn<typeof fetch>();

beforeEach(() => {
  vi.stubGlobal("fetch", fetchStub);
  // The router scrolls to the top after a page change; jsdom cannot scroll.
  vi.stubGlobal("scrollTo", vi.fn());
});

afterEach(() => {
  cleanup();
  fetchStub.mockReset();
  vi.unstubAllGlobals();
});

function healthAnswers(version: string) {
  fetchStub.mockImplementation(() =>
    Promise.resolve(Response.json({ status: "ok", version })),
  );
}

function openAdmin(path = "/") {
  const history = createMemoryHistory({ initialEntries: [path] });
  render(<RouterProvider router={createAppRouter(history)} />);
}

test("the menu shows the eight entries in order", async () => {
  healthAnswers("1.2.3");
  openAdmin();

  const nav = await screen.findByRole("navigation", { name: "Main" });
  const labels = within(nav)
    .getAllByRole("link")
    .map((link) => link.textContent);

  expect(labels).toEqual([
    "Home",
    "Orders",
    "Products",
    "Customers",
    "Discounts",
    "Content",
    "Reports",
    "Settings",
  ]);
});

test("choosing Products shows the Products page and its step", async () => {
  healthAnswers("1.2.3");
  openAdmin();

  fireEvent.click(await screen.findByRole("link", { name: "Products" }));

  expect(
    await screen.findByRole("heading", { level: 1, name: "Products" }),
  ).toBeDefined();
  expect(screen.getByText("This page is built in step 2.")).toBeDefined();
});

test("on a phone one button opens the menu; Escape or a choice closes it", async () => {
  healthAnswers("1.2.3");
  openAdmin();
  const button = await screen.findByRole("button", { name: "Menu" });
  const expanded = () => button.getAttribute("aria-expanded");
  expect(expanded()).toBe("false");

  fireEvent.click(button);
  expect(expanded()).toBe("true");
  fireEvent.keyDown(button, { key: "Escape" });
  expect(expanded()).toBe("false");

  fireEvent.click(button);
  fireEvent.click(screen.getByRole("link", { name: "Orders" }));
  await screen.findByRole("heading", { level: 1, name: "Orders" });
  expect(expanded()).toBe("false");
});

test("Home shows the version when the API answers", async () => {
  healthAnswers("1.2.3");
  openAdmin();

  expect(await screen.findByText("Running, version 1.2.3")).toBeDefined();
  const [input, init] = fetchStub.mock.calls[0] ?? [];
  const request = new Request(input ?? "", init);
  expect(request.method).toBe("GET");
  expect(new URL(request.url).pathname).toBe("/api/health/live");
});

test("Home shows a loading state until the API answers", async () => {
  fetchStub.mockImplementation(() => new Promise(() => {}));
  openAdmin();

  expect(await screen.findByText("Checking…")).toBeDefined();
});

test("Home says when the API is not reachable, and Try again asks again", async () => {
  fetchStub.mockRejectedValue(new TypeError("Failed to fetch"));
  openAdmin();

  expect(await screen.findByText("Not reachable")).toBeDefined();

  healthAnswers("1.2.3");
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));

  expect(await screen.findByText("Running, version 1.2.3")).toBeDefined();
  expect(screen.queryByText("Not reachable")).toBeNull();
});

test("Home says not reachable when the API answers with an error", async () => {
  fetchStub.mockImplementation(() =>
    Promise.resolve(Response.json({ message: "down" }, { status: 503 })),
  );
  openAdmin();

  expect(await screen.findByText("Not reachable")).toBeDefined();
});
