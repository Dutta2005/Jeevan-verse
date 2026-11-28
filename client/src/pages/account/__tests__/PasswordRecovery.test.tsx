// @vitest-environment jsdom
import { StrictMode } from "react";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import { MemoryRouter } from "react-router";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import auth, { login } from "@/store/authSlice";
import theme from "@/store/themeSlice";
import notification, { setNotificationOwner } from "@/store/notificationSlice";
import PasswordRecovery from "../PasswordRecovery";
const post = vi.hoisted(() => vi.fn());
vi.mock("@/api/api", () => ({ api: { post } }));
function mount(path = "/forgot-password", fragment = "") {
  window.history.replaceState(null, "", `${path}${fragment}`);
  const store = configureStore({ reducer: { auth, theme, notification } });
  const view = render(
    <StrictMode>
      <Provider store={store}>
        <MemoryRouter initialEntries={[path]}>
          <PasswordRecovery />
        </MemoryRouter>
      </Provider>
    </StrictMode>,
  );
  return { ...view, store };
}
function submit() {
  fireEvent.submit(
    screen.getByRole("button", { name: /Send reset link|Reset password/ }).closest("form")!,
  );
}
function passwords(password = "Strongpass1", confirm = password) {
  fireEvent.change(screen.getByLabelText("New password"), { target: { value: password } });
  fireEvent.change(screen.getByLabelText("Confirm password"), { target: { value: confirm } });
}
beforeEach(() => {
  post.mockReset();
});
describe("password recovery", () => {
  it.each([
    ["/forgot-password", "/users", "/login"],
    ["/organisation/forgot-password", "/organizations", "/signin"],
  ])("requests a generic recovery email from %s", async (path, api, signInPath) => {
    let resolve!: (value: unknown) => void;
    post.mockReturnValue(
      new Promise((r) => {
        resolve = r;
      }),
    );
    mount(path);
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "person@example.test" } });
    submit();
    expect(screen.getByRole("button", { name: "Sending..." })).toBeDisabled();
    expect(post).toHaveBeenCalledWith(`${api}/forgot-password`, { email: "person@example.test" });
    await act(async () => resolve({ data: { message: "Account information must not be shown" } }));
    expect(screen.getByRole("status")).toHaveTextContent(
      "If an account exists with that email address",
    );
    expect(screen.getByRole("link", { name: "Return to sign in" })).toHaveAttribute(
      "href",
      signInPath,
    );
  });
  it("validates email and allows retry after a safe network failure", async () => {
    post.mockRejectedValue(new Error("private provider details"));
    mount();
    submit();
    expect(screen.getByLabelText("Email")).toHaveAttribute("aria-invalid", "true");
    expect(post).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "a@b.test" } });
    submit();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Unable to send the request. Please try again.",
    );
    expect(screen.getByRole("button", { name: "Send reset link" })).toBeEnabled();
  });
  it.each(["", "#token=bad", "#other=value"])(
    "rejects absent or malformed reset token %s",
    (fragment) => {
      mount("/reset-password", fragment);
      expect(screen.getByRole("alert")).toHaveTextContent("invalid or expired");
      expect(screen.getByRole("link", { name: "Request another link" })).toHaveAttribute(
        "href",
        "/forgot-password",
      );
      expect(post).not.toHaveBeenCalled();
      expect(window.location.hash).toBe("");
    },
  );
  it.each([
    ["/reset-password", "/users", "/login"],
    ["/organisation/reset-password", "/organizations", "/signin"],
  ])(
    "keeps a fragment token under StrictMode and clears local state on %s",
    async (path, api, signInPath) => {
      const { store } = mount(path, `#token=${"a".repeat(64)}`);
      act(() => {
        store.dispatch(login({ _id: "stale", name: "Old session", info: { bloodGroup: "O+" } }));
        store.dispatch(setNotificationOwner("stale"));
      });
      expect(store.getState().auth.isAuthenticated).toBe(true);
      expect(window.location.hash).toBe("");
      expect(post).not.toHaveBeenCalled();
      post.mockResolvedValue({ data: { message: "Password reset successfully" } });
      passwords();
      submit();
      expect(await screen.findByRole("status")).toHaveTextContent("Password reset successfully");
      expect(post).toHaveBeenCalledWith(`${api}/reset-password`, {
        token: "a".repeat(64),
        newPassword: "Strongpass1",
        confirmPassword: "Strongpass1",
      });
      expect(store.getState().auth.isAuthenticated).toBe(false);
      expect(store.getState().notification.owner).toBeNull();
      expect(screen.getByRole("link", { name: "Return to sign in" })).toHaveAttribute(
        "href",
        signInPath,
      );
    },
  );
  it.each([
    ["short", "short", "Use at least 8 characters"],
    ["strongpass1", "strongpass1", "Use at least 8 characters"],
    ["Strongpass1", "Different1", "Passwords must match."],
    [`Strong1${"\u00e9".repeat(34)}`, `Strong1${"\u00e9".repeat(34)}`, "72 bytes"],
  ])("validates password before sending %s", (password, confirm, message) => {
    mount("/reset-password", `#token=${"a".repeat(64)}`);
    passwords(password, confirm);
    submit();
    expect(screen.getByRole("alert")).toHaveTextContent(message);
    expect(post).not.toHaveBeenCalled();
  });
  it("disables pending reset and prevents duplicate submissions", async () => {
    let resolve!: (value: unknown) => void;
    post.mockReturnValue(
      new Promise((r) => {
        resolve = r;
      }),
    );
    mount("/reset-password", `#token=${"a".repeat(64)}`);
    passwords();
    const form = screen.getByRole("button", { name: "Reset password" }).closest("form")!;
    fireEvent.submit(form);
    expect(screen.getByRole("button", { name: "Resetting..." })).toBeDisabled();
    expect(screen.getByLabelText("New password")).toBeDisabled();
    fireEvent.submit(form);
    expect(post).toHaveBeenCalledTimes(1);
    await act(async () => resolve({ data: { message: "Password reset successfully" } }));
    expect(screen.getByRole("status")).toHaveTextContent("Password reset successfully");
  });
  it.each([400, 429, 500])(
    "handles reset failure %s without exposing provider details",
    async (status) => {
      post.mockRejectedValue({
        isAxiosError: true,
        response: { status, data: { message: "private details" } },
      });
      mount("/organisation/reset-password", `#token=${"a".repeat(64)}`);
      passwords();
      submit();
      expect(await screen.findByRole("alert")).not.toHaveTextContent("private details");
      if (status === 400)
        expect(screen.getByRole("link", { name: "Request another link" })).toHaveAttribute(
          "href",
          "/organisation/forgot-password",
        );
      else expect(screen.getByRole("button", { name: "Reset password" })).toBeEnabled();
    },
  );
});
