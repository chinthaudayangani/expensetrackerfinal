import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Eye, EyeOff, LoaderCircle, LockKeyhole, Mail, MailCheck, Sprout, UserRound } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Panel } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { isValidEmail, isValidPassword, isValidUsername, normalizeUsername, safeAuthDestination } from "@/lib/auth-validation";

export const Route = createFileRoute("/auth")({
  validateSearch: (search): { redirect?: string } =>
    typeof search["redirect"] === "string" ? { redirect: search["redirect"] } : {},
  head: () => ({
    meta: [
      { title: "Sign In · Personal Expense Tracker" },
      { name: "description", content: "Sign in or create your Personal Expense Tracker account." },
      { property: "og:title", content: "Sign In · Personal Expense Tracker" },
      { property: "og:description", content: "Sign in or create your Personal Expense Tracker account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AuthPage,
});

type Mode = "signin" | "signup" | "forgot";

function friendlyAuthError(message: string) {
  if (/invalid login credentials/i.test(message)) return "Email or password is incorrect.";
  if (/already registered/i.test(message)) return "An account already uses this email. Try signing in instead.";
  if (/database error saving new user|username/i.test(message)) {
    return "That username may already be taken. Try another using 3–20 letters, numbers or underscores.";
  }
  if (/password/i.test(message)) return "Please choose a stronger password with at least 8 characters.";
  return "We couldn't complete that request. Please check your details and try again.";
}

function AuthPage() {
  const navigate = useNavigate();
  const { session, loading } = useAuth();
  const search = Route.useSearch();
  const destination = safeAuthDestination(search.redirect);
  const [mode, setMode] = useState<Mode>("signin");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (!loading && session) void navigate({ href: destination, replace: true });
  }, [destination, loading, navigate, session]);

  function changeMode(next: Mode) {
    setMode(next);
    setError("");
    setNotice("");
    setPassword("");
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setNotice("");

    const cleanEmail = email.trim().toLowerCase();
    const cleanUsername = normalizeUsername(username);
    if (!isValidEmail(cleanEmail)) {
      setError("Enter a valid email address.");
      return;
    }
    if (mode === "signup" && !isValidUsername(cleanUsername)) {
      setError("Username must be 3–20 characters using letters, numbers or underscores.");
      return;
    }
    if (mode !== "forgot" && !isValidPassword(password)) {
      setError("Password must be at least 8 characters.");
      return;
    }

    setBusy(true);
    try {
      if (mode === "signup") {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            data: { username: cleanUsername },
            emailRedirectTo: window.location.origin,
          },
        });
        if (signUpError) throw signUpError;
        if (!data.session) {
          setNotice(`We sent a confirmation link to ${cleanEmail}. Open it before signing in.`);
        } else {
          await navigate({ href: destination, replace: true });
        }
      } else if (mode === "signin") {
        const { error: signInError } = await supabase.auth.signInWithPassword({ email: cleanEmail, password });
        if (signInError) throw signInError;
        await navigate({ href: destination, replace: true });
      } else {
        const { error: resetError } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (resetError) throw resetError;
        setNotice(`If an account uses ${cleanEmail}, a password reset link is on its way.`);
      }
    } catch (caught) {
      setError(friendlyAuthError(caught instanceof Error ? caught.message : ""));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-[calc(100vh-12rem)] max-w-md items-center py-4">
      <Panel className="w-full overflow-hidden">
        <div className="bg-hero-gradient px-6 py-8 text-center text-primary-foreground sm:px-8">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-foreground/15">
            <Sprout className="h-8 w-8" />
          </span>
          <h1 className="mt-4 font-display text-2xl font-bold">
            {mode === "signup" ? "Create your account" : mode === "forgot" ? "Reset your password" : "Welcome back"}
          </h1>
          <p className="mt-2 text-sm opacity-90">
            {mode === "signup"
              ? "Choose a username and start tracking your money."
              : mode === "forgot"
                ? "We'll email you a secure reset link."
                : "Sign in to open your personal expense tracker."}
          </p>
        </div>

        <div className="p-5 sm:p-8">
          {notice ? (
            <div className="text-center" role="status">
              <MailCheck className="mx-auto h-10 w-10 text-primary" />
              <h2 className="mt-4 text-lg font-semibold">Check your email</h2>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">{notice}</p>
              <Button type="button" className="mt-6 w-full" onClick={() => changeMode("signin")}>
                Back to sign in
              </Button>
            </div>
          ) : (
            <>
              {mode !== "forgot" && (
                <div className="mb-6 grid grid-cols-2 rounded-full bg-muted p-1" aria-label="Account action">
                  <button
                    type="button"
                    onClick={() => changeMode("signin")}
                    aria-pressed={mode === "signin"}
                    className={`rounded-full px-4 py-2 text-sm font-medium transition-colors ${mode === "signin" ? "bg-card text-foreground shadow-card" : "text-muted-foreground"}`}
                  >
                    Sign in
                  </button>
                  <button
                    type="button"
                    onClick={() => changeMode("signup")}
                    aria-pressed={mode === "signup"}
                    className={`rounded-full px-4 py-2 text-sm font-medium transition-colors ${mode === "signup" ? "bg-card text-foreground shadow-card" : "text-muted-foreground"}`}
                  >
                    Create account
                  </button>
                </div>
              )}

              <form onSubmit={handleSubmit} noValidate className="space-y-4">
                {mode === "signup" && (
                  <div className="space-y-2">
                    <Label htmlFor="username">Username</Label>
                    <div className="relative">
                      <UserRound className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-muted-foreground" />
                      <Input
                        id="username"
                        value={username}
                        onChange={(event) => setUsername(event.target.value)}
                        autoComplete="username"
                        autoCapitalize="none"
                        placeholder="e.g. chintha"
                        className="h-11 pl-10"
                        maxLength={20}
                        required
                      />
                    </div>
                    <p className="text-xs text-muted-foreground">3–20 letters, numbers or underscores.</p>
                  </div>
                )}

                <div className="space-y-2">
                  <Label htmlFor="email">Email address</Label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="email"
                      type="email"
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      autoComplete="email"
                      placeholder="you@example.com"
                      className="h-11 pl-10"
                      required
                    />
                  </div>
                </div>

                {mode !== "forgot" && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-3">
                      <Label htmlFor="password">Password</Label>
                      {mode === "signin" && (
                        <button type="button" onClick={() => changeMode("forgot")} className="text-xs font-medium text-primary hover:underline">
                          Forgot password?
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <LockKeyhole className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-muted-foreground" />
                      <Input
                        id="password"
                        type={showPassword ? "text" : "password"}
                        value={password}
                        onChange={(event) => setPassword(event.target.value)}
                        autoComplete={mode === "signup" ? "new-password" : "current-password"}
                        placeholder="At least 8 characters"
                        className="h-11 pl-10 pr-11"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((visible) => !visible)}
                        aria-label={showPassword ? "Hide password" : "Show password"}
                        className="absolute right-3 top-3 text-muted-foreground hover:text-foreground"
                      >
                        {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                      </button>
                    </div>
                  </div>
                )}

                {error && <p role="alert" className="rounded-xl bg-expense-soft px-4 py-3 text-sm text-expense">{error}</p>}

                <Button type="submit" size="lg" className="h-12 w-full" disabled={busy || loading}>
                  {busy && <LoaderCircle className="animate-spin" />}
                  {mode === "signup" ? "Create account" : mode === "forgot" ? "Send reset link" : "Sign in"}
                </Button>

                {mode === "forgot" && (
                  <Button type="button" variant="ghost" className="w-full" onClick={() => changeMode("signin")}>
                    Back to sign in
                  </Button>
                )}
              </form>
            </>
          )}
        </div>
      </Panel>
    </div>
  );
}
