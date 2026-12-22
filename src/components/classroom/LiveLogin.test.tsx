import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { LiveLogin } from "./LiveLogin";

const fixture = vi.hoisted(() => ({
  replace: vi.fn(),
  signedIn: false,
  callback: null as ((event: string) => void) | null,
  roleLookups: [] as Array<() => void>,
}));
vi.mock("next/navigation", () => {
  const router = { replace: fixture.replace };
  return { useRouter: () => router };
});
vi.mock("@/lib/classroom-browser", () => ({
  classroomClient: () => ({
    auth: {
      getUser: async () => ({ data: { user: fixture.signedIn ? { id: "member" } : null } }),
      signInWithPassword: async () => {
        fixture.signedIn = true;
        fixture.callback?.("SIGNED_IN");
        return { data: { user: { id: "member" } }, error: null };
      },
      onAuthStateChange: (callback: (event: string) => void) => {
        fixture.callback = callback;
        return { data: { subscription: { unsubscribe: vi.fn() } } };
      },
    },
    from: () => ({ select: () => ({ eq: () => ({
      single: () => new Promise((resolve) => fixture.roleLookups.push(() => resolve({ data: { role: "student" } }))),
    }) }) }),
  }),
}));

afterEach(() => {
  cleanup();
  sessionStorage.clear();
  fixture.signedIn = false;
  fixture.callback = null;
  fixture.roleLookups.length = 0;
  fixture.replace.mockClear();
});

it.each(["/", "/admin/feed/"])("consumes the sign-in return path %s only once", async (returnPath) => {
  sessionStorage.setItem("baanphys:returnTo", returnPath);
  render(<LiveLogin />);
  fireEvent.change(screen.getByLabelText("Username หรืออีเมลแอดมิน"), { target: { value: "feed-tester" } });
  fireEvent.change(screen.getByLabelText("รหัสผ่าน"), { target: { value: "test-password" } });
  fireEvent.click(screen.getByRole("button", { name: "เข้าสู่ระบบ" }));
  await waitFor(() => expect(fixture.roleLookups).toHaveLength(2));
  await act(async () => { for (const finish of fixture.roleLookups) finish(); });
  expect(fixture.replace).toHaveBeenCalledExactlyOnceWith(returnPath);
  expect(sessionStorage.getItem("baanphys:returnTo")).toBeNull();
});
