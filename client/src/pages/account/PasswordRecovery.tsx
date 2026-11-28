import { useEffect, useState, type FormEvent } from "react";
import { Link, useLocation } from "react-router";
import { useDispatch } from "react-redux";
import { isAxiosError } from "axios";
import { api } from "@/api/api";
import { AuthLayout } from "@/components/auth/AuthLayout";
import { AuthField } from "@/components/auth/AuthField";
import { authFieldProps } from "@/components/auth/auth-field-props";
import styles from "@/components/auth/AuthLayout.module.css";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FieldGroup } from "@/components/ui/field";
import { logout } from "@/store/authSlice";
import { setNotificationOwner } from "@/store/notificationSlice";

const confirmation =
  "If an account exists with that email address, you will receive a password reset link.";
const passwordHint =
  "Use at least 8 characters with uppercase, lowercase, and a number. Maximum 72 bytes.";

export default function PasswordRecovery() {
  const { pathname } = useLocation();
  const organization = pathname.startsWith("/organisation/");
  const reset = pathname.endsWith("/reset-password");
  const audience = organization ? "organization" : "individual";
  const base = organization ? "/organizations" : "/users";
  const requestPath = organization ? "/organisation/forgot-password" : "/forgot-password";
  const signInPath = organization ? "/signin" : "/login";
  const dispatch = useDispatch();
  // Pure initialization is safe when StrictMode invokes the initializer twice.
  const [token] = useState(
    () => new URLSearchParams(window.location.hash.slice(1)).get("token") ?? "",
  );
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");
  const [expired, setExpired] = useState(false);
  const invalidLink = reset && (!/^[a-f0-9]{64}$/i.test(token) || expired);

  useEffect(() => {
    if (reset) {
      window.history.replaceState(
        window.history.state,
        "",
        window.location.pathname + window.location.search,
      );
    }
  }, [reset]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (pending) return;
    setError("");
    if (!reset && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Enter a valid email address.");
      return;
    }
    if (reset) {
      if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/s.test(password)) {
        setError(passwordHint);
        return;
      }
      if (new TextEncoder().encode(password).length > 72) {
        setError("Your password must not exceed 72 bytes. Try fewer characters.");
        return;
      }
      if (password !== confirmPassword) {
        setError("Passwords must match.");
        return;
      }
    }
    setPending(true);
    try {
      await api.post(
        `${base}/${reset ? "reset-password" : "forgot-password"}`,
        reset ? { token, newPassword: password, confirmPassword } : { email: email.trim() },
      );
      if (reset) {
        dispatch(logout());
        dispatch(setNotificationOwner(null));
        setPassword("");
        setConfirmPassword("");
      }
      setSuccess(true);
    } catch (failure: unknown) {
      const status = isAxiosError(failure) ? failure.response?.status : undefined;
      if (reset && status === 400) setExpired(true);
      else if (status === 429) setError("Too many attempts. Please wait before trying again.");
      else
        setError(
          reset
            ? "Unable to reset your password. Please try again."
            : "Unable to send the request. Please try again.",
        );
    } finally {
      setPending(false);
    }
  }

  return (
    <AuthLayout
      audience={audience}
      mode="recovery"
      title={reset ? "Reset your password" : "Forgot your password?"}
      description={`${organization ? "Organization" : "Individual"} account recovery. ${reset ? "Choose a new password to regain access." : "Enter your registered email to request a reset link."}`}
    >
      {success ? (
        <Alert role="status">
          <AlertDescription>
            {reset ? "Password reset successfully. Sign in with your new password." : confirmation}
          </AlertDescription>
        </Alert>
      ) : invalidLink ? (
        <Alert variant="destructive">
          <AlertDescription>
            This reset link is invalid or expired. Request another link to continue.
          </AlertDescription>
        </Alert>
      ) : (
        <form onSubmit={handleSubmit} noValidate className={styles.form} aria-busy={pending}>
          {error && (
            <Alert variant="destructive" id="recovery-error">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          <FieldGroup>
            {reset ? (
              <>
                <AuthField id="newPassword" label="New password" description={passwordHint}>
                  <Input
                    id="newPassword"
                    type="password"
                    autoComplete="new-password"
                    required
                    disabled={pending}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    aria-invalid={Boolean(error)}
                    aria-describedby={
                      error ? "recovery-error newPassword-description" : "newPassword-description"
                    }
                  />
                </AuthField>
                <AuthField id="confirmPassword" label="Confirm password">
                  <Input
                    id="confirmPassword"
                    type="password"
                    autoComplete="new-password"
                    required
                    disabled={pending}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    aria-invalid={Boolean(error)}
                    aria-describedby={error ? "recovery-error" : undefined}
                  />
                </AuthField>
              </>
            ) : (
              <AuthField
                id="email"
                label="Email"
                error={error === "Enter a valid email address." ? error : undefined}
              >
                <Input
                  {...authFieldProps(
                    "email",
                    error === "Enter a valid email address." ? error : undefined,
                  )}
                  type="email"
                  autoComplete="email"
                  required
                  disabled={pending}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </AuthField>
            )}
          </FieldGroup>
          <Button type="submit" className="w-full" disabled={pending}>
            {pending
              ? reset
                ? "Resetting..."
                : "Sending..."
              : reset
                ? "Reset password"
                : "Send reset link"}
          </Button>
        </form>
      )}
      {invalidLink && (
        <p className={styles.footer}>
          <Link to={requestPath}>Request another link</Link>
        </p>
      )}
      <p className={styles.footer}>
        <Link to={signInPath}>Return to sign in</Link>
      </p>
    </AuthLayout>
  );
}
