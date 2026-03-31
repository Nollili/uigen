import { test, expect, vi, beforeEach } from "vitest";
import { renderHook, act, waitFor } from "@testing-library/react";
import { useAuth } from "@/hooks/use-auth";

const mockPush = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush }),
}));

vi.mock("@/actions", () => ({
  signIn: vi.fn(),
  signUp: vi.fn(),
}));

vi.mock("@/lib/anon-work-tracker", () => ({
  getAnonWorkData: vi.fn(),
  clearAnonWork: vi.fn(),
}));

vi.mock("@/actions/get-projects", () => ({
  getProjects: vi.fn(),
}));

vi.mock("@/actions/create-project", () => ({
  createProject: vi.fn(),
}));

import { signIn as signInAction, signUp as signUpAction } from "@/actions";
import { getAnonWorkData, clearAnonWork } from "@/lib/anon-work-tracker";
import { getProjects } from "@/actions/get-projects";
import { createProject } from "@/actions/create-project";

beforeEach(() => {
  vi.resetAllMocks();
});

// ─── Initial state ───────────────────────────────────────────────────────────

test("isLoading is false initially", () => {
  const { result } = renderHook(() => useAuth());
  expect(result.current.isLoading).toBe(false);
});

test("exposes signIn, signUp, and isLoading", () => {
  const { result } = renderHook(() => useAuth());
  expect(typeof result.current.signIn).toBe("function");
  expect(typeof result.current.signUp).toBe("function");
  expect(typeof result.current.isLoading).toBe("boolean");
});

// ─── signIn: loading state ────────────────────────────────────────────────────

test("signIn sets isLoading to true while pending", async () => {
  let resolveSignIn!: (v: any) => void;
  vi.mocked(signInAction).mockImplementation(
    () => new Promise((r) => { resolveSignIn = r; })
  );

  const { result } = renderHook(() => useAuth());

  let promise: Promise<any>;
  act(() => {
    promise = result.current.signIn("user@example.com", "password");
  });

  await waitFor(() => expect(result.current.isLoading).toBe(true));

  await act(async () => {
    resolveSignIn({ success: false, error: "fail" });
    await promise;
  });
});

test("signIn sets isLoading to false after completion", async () => {
  vi.mocked(signInAction).mockResolvedValue({ success: false, error: "Invalid credentials" });

  const { result } = renderHook(() => useAuth());

  await act(async () => {
    await result.current.signIn("user@example.com", "password");
  });

  expect(result.current.isLoading).toBe(false);
});

test("signIn resets isLoading to false even when signInAction throws", async () => {
  vi.mocked(signInAction).mockRejectedValue(new Error("Network error"));

  const { result } = renderHook(() => useAuth());

  await act(async () => {
    try {
      await result.current.signIn("user@example.com", "password");
    } catch {
      // expected
    }
  });

  expect(result.current.isLoading).toBe(false);
});

// ─── signIn: failure ──────────────────────────────────────────────────────────

test("signIn returns the failure result from signInAction", async () => {
  const failResult = { success: false, error: "Invalid credentials" };
  vi.mocked(signInAction).mockResolvedValue(failResult);

  const { result } = renderHook(() => useAuth());

  let returnValue: any;
  await act(async () => {
    returnValue = await result.current.signIn("user@example.com", "wrong");
  });

  expect(returnValue).toEqual(failResult);
});

test("signIn does not navigate on failure", async () => {
  vi.mocked(signInAction).mockResolvedValue({ success: false, error: "Invalid credentials" });

  const { result } = renderHook(() => useAuth());

  await act(async () => {
    await result.current.signIn("user@example.com", "wrong");
  });

  expect(mockPush).not.toHaveBeenCalled();
});

test("signIn does not check anon work or projects on failure", async () => {
  vi.mocked(signInAction).mockResolvedValue({ success: false, error: "Invalid credentials" });

  const { result } = renderHook(() => useAuth());

  await act(async () => {
    await result.current.signIn("user@example.com", "wrong");
  });

  expect(getAnonWorkData).not.toHaveBeenCalled();
  expect(getProjects).not.toHaveBeenCalled();
  expect(createProject).not.toHaveBeenCalled();
});

// ─── signIn: success + anon work ─────────────────────────────────────────────

test("signIn with anon work: creates project with anon messages and file data", async () => {
  const anonMessages = [{ role: "user", content: "make a button" }];
  const anonData = { "/": {}, "/src/App.tsx": "code" };

  vi.mocked(signInAction).mockResolvedValue({ success: true });
  vi.mocked(getAnonWorkData).mockReturnValue({ messages: anonMessages, fileSystemData: anonData });
  vi.mocked(createProject).mockResolvedValue({ id: "proj-123" } as any);

  const { result } = renderHook(() => useAuth());

  await act(async () => {
    await result.current.signIn("user@example.com", "password");
  });

  expect(createProject).toHaveBeenCalledWith(
    expect.objectContaining({ messages: anonMessages, data: anonData })
  );
});

test("signIn with anon work: project name starts with 'Design from'", async () => {
  vi.mocked(signInAction).mockResolvedValue({ success: true });
  vi.mocked(getAnonWorkData).mockReturnValue({
    messages: [{ role: "user", content: "hello" }],
    fileSystemData: {},
  });
  vi.mocked(createProject).mockResolvedValue({ id: "proj-abc" } as any);

  const { result } = renderHook(() => useAuth());

  await act(async () => {
    await result.current.signIn("user@example.com", "password");
  });

  expect(createProject).toHaveBeenCalledWith(
    expect.objectContaining({ name: expect.stringMatching(/^Design from /) })
  );
});

test("signIn with anon work: clears anon work after creating project", async () => {
  vi.mocked(signInAction).mockResolvedValue({ success: true });
  vi.mocked(getAnonWorkData).mockReturnValue({
    messages: [{ role: "user", content: "hello" }],
    fileSystemData: {},
  });
  vi.mocked(createProject).mockResolvedValue({ id: "proj-123" } as any);

  const { result } = renderHook(() => useAuth());

  await act(async () => {
    await result.current.signIn("user@example.com", "password");
  });

  expect(clearAnonWork).toHaveBeenCalled();
});

test("signIn with anon work: redirects to the new project", async () => {
  vi.mocked(signInAction).mockResolvedValue({ success: true });
  vi.mocked(getAnonWorkData).mockReturnValue({
    messages: [{ role: "user", content: "hello" }],
    fileSystemData: {},
  });
  vi.mocked(createProject).mockResolvedValue({ id: "proj-123" } as any);

  const { result } = renderHook(() => useAuth());

  await act(async () => {
    await result.current.signIn("user@example.com", "password");
  });

  expect(mockPush).toHaveBeenCalledWith("/proj-123");
  expect(getProjects).not.toHaveBeenCalled();
});

// ─── signIn: success + no anon work, existing projects ───────────────────────

test("signIn with no anon work and existing projects: redirects to most recent project", async () => {
  vi.mocked(signInAction).mockResolvedValue({ success: true });
  vi.mocked(getAnonWorkData).mockReturnValue(null);
  vi.mocked(getProjects).mockResolvedValue([
    { id: "recent-proj", name: "Recent", createdAt: new Date(), updatedAt: new Date() },
    { id: "older-proj", name: "Older", createdAt: new Date(), updatedAt: new Date() },
  ] as any);

  const { result } = renderHook(() => useAuth());

  await act(async () => {
    await result.current.signIn("user@example.com", "password");
  });

  expect(mockPush).toHaveBeenCalledWith("/recent-proj");
  expect(createProject).not.toHaveBeenCalled();
});

test("signIn with empty anon messages: falls through to existing projects", async () => {
  vi.mocked(signInAction).mockResolvedValue({ success: true });
  vi.mocked(getAnonWorkData).mockReturnValue({ messages: [], fileSystemData: {} });
  vi.mocked(getProjects).mockResolvedValue([
    { id: "proj-x", name: "X", createdAt: new Date(), updatedAt: new Date() },
  ] as any);

  const { result } = renderHook(() => useAuth());

  await act(async () => {
    await result.current.signIn("user@example.com", "password");
  });

  expect(mockPush).toHaveBeenCalledWith("/proj-x");
  expect(createProject).not.toHaveBeenCalled();
});

// ─── signIn: success + no anon work, no projects ─────────────────────────────

test("signIn with no anon work and no projects: creates a new project", async () => {
  vi.mocked(signInAction).mockResolvedValue({ success: true });
  vi.mocked(getAnonWorkData).mockReturnValue(null);
  vi.mocked(getProjects).mockResolvedValue([]);
  vi.mocked(createProject).mockResolvedValue({ id: "brand-new" } as any);

  const { result } = renderHook(() => useAuth());

  await act(async () => {
    await result.current.signIn("user@example.com", "password");
  });

  expect(createProject).toHaveBeenCalledWith(
    expect.objectContaining({ messages: [], data: {} })
  );
  expect(mockPush).toHaveBeenCalledWith("/brand-new");
});

test("signIn with no projects: new project name starts with 'New Design #'", async () => {
  vi.mocked(signInAction).mockResolvedValue({ success: true });
  vi.mocked(getAnonWorkData).mockReturnValue(null);
  vi.mocked(getProjects).mockResolvedValue([]);
  vi.mocked(createProject).mockResolvedValue({ id: "brand-new" } as any);

  const { result } = renderHook(() => useAuth());

  await act(async () => {
    await result.current.signIn("user@example.com", "password");
  });

  expect(createProject).toHaveBeenCalledWith(
    expect.objectContaining({ name: expect.stringMatching(/^New Design #\d+$/) })
  );
});

// ─── signUp: loading state ────────────────────────────────────────────────────

test("signUp sets isLoading to true while pending", async () => {
  let resolveSignUp!: (v: any) => void;
  vi.mocked(signUpAction).mockImplementation(
    () => new Promise((r) => { resolveSignUp = r; })
  );

  const { result } = renderHook(() => useAuth());

  let promise: Promise<any>;
  act(() => {
    promise = result.current.signUp("new@example.com", "password123");
  });

  await waitFor(() => expect(result.current.isLoading).toBe(true));

  await act(async () => {
    resolveSignUp({ success: false });
    await promise;
  });
});

test("signUp sets isLoading to false after completion", async () => {
  vi.mocked(signUpAction).mockResolvedValue({ success: false, error: "Email already registered" });

  const { result } = renderHook(() => useAuth());

  await act(async () => {
    await result.current.signUp("new@example.com", "password123");
  });

  expect(result.current.isLoading).toBe(false);
});

test("signUp resets isLoading to false even when signUpAction throws", async () => {
  vi.mocked(signUpAction).mockRejectedValue(new Error("Server error"));

  const { result } = renderHook(() => useAuth());

  await act(async () => {
    try {
      await result.current.signUp("new@example.com", "password123");
    } catch {
      // expected
    }
  });

  expect(result.current.isLoading).toBe(false);
});

// ─── signUp: failure ──────────────────────────────────────────────────────────

test("signUp returns the failure result from signUpAction", async () => {
  const failResult = { success: false, error: "Email already registered" };
  vi.mocked(signUpAction).mockResolvedValue(failResult);

  const { result } = renderHook(() => useAuth());

  let returnValue: any;
  await act(async () => {
    returnValue = await result.current.signUp("existing@example.com", "password123");
  });

  expect(returnValue).toEqual(failResult);
});

test("signUp does not navigate on failure", async () => {
  vi.mocked(signUpAction).mockResolvedValue({ success: false, error: "Email already registered" });

  const { result } = renderHook(() => useAuth());

  await act(async () => {
    await result.current.signUp("existing@example.com", "password123");
  });

  expect(mockPush).not.toHaveBeenCalled();
});

test("signUp does not check anon work or projects on failure", async () => {
  vi.mocked(signUpAction).mockResolvedValue({ success: false, error: "Email already registered" });

  const { result } = renderHook(() => useAuth());

  await act(async () => {
    await result.current.signUp("existing@example.com", "password123");
  });

  expect(getAnonWorkData).not.toHaveBeenCalled();
  expect(getProjects).not.toHaveBeenCalled();
  expect(createProject).not.toHaveBeenCalled();
});

// ─── signUp: success + anon work ─────────────────────────────────────────────

test("signUp with anon work: creates project with anon messages and file data", async () => {
  const anonMessages = [{ role: "user", content: "make a card" }];
  const anonData = { "/": {} };

  vi.mocked(signUpAction).mockResolvedValue({ success: true });
  vi.mocked(getAnonWorkData).mockReturnValue({ messages: anonMessages, fileSystemData: anonData });
  vi.mocked(createProject).mockResolvedValue({ id: "signup-proj" } as any);

  const { result } = renderHook(() => useAuth());

  await act(async () => {
    await result.current.signUp("new@example.com", "password123");
  });

  expect(createProject).toHaveBeenCalledWith(
    expect.objectContaining({ messages: anonMessages, data: anonData })
  );
  expect(clearAnonWork).toHaveBeenCalled();
  expect(mockPush).toHaveBeenCalledWith("/signup-proj");
});

// ─── signUp: success + no anon work, existing projects ───────────────────────

test("signUp with no anon work and existing projects: redirects to most recent project", async () => {
  vi.mocked(signUpAction).mockResolvedValue({ success: true });
  vi.mocked(getAnonWorkData).mockReturnValue(null);
  vi.mocked(getProjects).mockResolvedValue([
    { id: "proj-1", name: "P1", createdAt: new Date(), updatedAt: new Date() },
  ] as any);

  const { result } = renderHook(() => useAuth());

  await act(async () => {
    await result.current.signUp("new@example.com", "password123");
  });

  expect(mockPush).toHaveBeenCalledWith("/proj-1");
  expect(createProject).not.toHaveBeenCalled();
});

// ─── signUp: success + no anon work, no projects ─────────────────────────────

test("signUp with no anon work and no projects: creates a new project", async () => {
  vi.mocked(signUpAction).mockResolvedValue({ success: true });
  vi.mocked(getAnonWorkData).mockReturnValue(null);
  vi.mocked(getProjects).mockResolvedValue([]);
  vi.mocked(createProject).mockResolvedValue({ id: "fresh-proj" } as any);

  const { result } = renderHook(() => useAuth());

  await act(async () => {
    await result.current.signUp("new@example.com", "password123");
  });

  expect(createProject).toHaveBeenCalledWith(
    expect.objectContaining({ messages: [], data: {} })
  );
  expect(mockPush).toHaveBeenCalledWith("/fresh-proj");
});
